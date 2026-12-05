import React,{useState,useEffect,useRef,useCallback} from 'react';
import {RefreshCw,Play,ExternalLink,PackageCheck} from 'lucide-react';
import {Button} from './ui/button.jsx';
import {ConfirmDialog} from './ui/confirm-dialog.jsx';
import {toast} from 'sonner';

const routes={workspace:'/api/ci/verify',smoke:'/api/ci/apk-smoke',packaging:'/api/ci/upstream-packaging',kowsu:'/api/ci/kowsu-branding'};
async function call(path,options){
 const res=await fetch(path,options);const d=await res.json();
 if(!res.ok)throw new Error(d.error||'CircleCI request failed');
 return d;
}
export default function CircleConnection({configured}){
 const [busy,setBusy]=useState(false),[items,setItems]=useState([]),[message,setMessage]=useState('');
 const requestBusy=useRef(false);
 const [artifactState,setArtifactState]=useState({});
 const [archive,setArchive]=useState([]),[cursor,setCursor]=useState(null),[historyLoaded,setHistoryLoaded]=useState(false),[historyBusy,setHistoryBusy]=useState(false),[historyError,setHistoryError]=useState('');
 async function loadHistory(){
   if(historyBusy)return;
   setHistoryBusy(true);setHistoryError('');
   try{
    const d=await call('/api/ci/history'+(historyLoaded&&cursor?'?cursor='+encodeURIComponent(cursor):''));
    setArchive(old=>[...new Map([...old,...(d.pipelines||[])].map(p=>[p.id,p])).values()]);
    setCursor(d.nextPageToken||null);setHistoryLoaded(true);
   }catch(e){setHistoryError(e.message);}
   finally{setHistoryBusy(false);}
 }
 async function openArchived(p){
   if(historyBusy)return;
   setHistoryBusy(true);setHistoryError('');
   try{
    const d=await call('/api/ci/pipelines/'+encodeURIComponent(p.id));
    setArchive(old=>old.map(x=>x.id===p.id?d.pipeline:x));
   }catch(e){setHistoryError(e.message);}
   finally{setHistoryBusy(false);}
 }
 async function showArtifacts(p){
   setArtifactState(old=>({...old,[p.id]:{loading:true}}));
   try{const d=await call('/api/ci/pipelines/'+encodeURIComponent(p.id)+'/artifacts');setArtifactState(old=>({...old,[p.id]:{items:d.artifacts||[]}}));}
   catch(e){setArtifactState(old=>({...old,[p.id]:{error:e.message}}));}
 }
 const refresh=useCallback(async(quiet=false)=>{
   if(requestBusy.current)return;
   requestBusy.current=true;
   if(!quiet)setBusy(true);
   try{const d=await call('/api/ci/pipelines');setItems(d.pipelines||[]);setMessage('CircleCI connection verified.');}
   catch(e){setMessage(e.message);if(!quiet)toast.error(e.message);}
   finally{requestBusy.current=false;if(!quiet)setBusy(false);}
 },[]);
 const active=items.some(p=>p.active||['submitted','active','pending'].includes(p.status));
 useEffect(()=>{if(configured)refresh(true);},[configured,refresh]);
 useEffect(()=>{
   if(!configured||!active)return;
   const timer=setInterval(()=>{if(document.visibilityState==='visible')refresh(true);},20000);
   return ()=>clearInterval(timer);
 },[configured,active,refresh]);
 async function trigger(kind='workspace'){
   if(requestBusy.current||active)return;
   requestBusy.current=true;setBusy(true);setMessage('');
   try{
     const d=await call(routes[kind],{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     setItems(old=>[{...d.pipeline,status:'submitted',workflows:[{name:d.kind,status:'submitted'}]},...old.filter(p=>p.id!==d.pipeline.id)].slice(0,8));
     setMessage('Pipeline submitted. Status refreshes automatically while this page is visible.');toast.success('Pipeline submitted');
   }catch(e){setMessage(e.message);toast.error(e.message);}
   finally{requestBusy.current=false;setBusy(false);}
 }
 return <section className="panel fields mt-4">
   <h2>Cloud build diagnostics</h2>
   <p>Monitor workspace checks, ordinary Android APK tests and upstream packaging checks. Manager builds and device verification remain separate.</p>
   {configured?<><div className="flex flex-wrap gap-2">
     <Button variant="outline" size="sm" disabled={busy} onClick={()=>refresh()}><RefreshCw size={14}/> Refresh pipelines</Button>
     <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy||active}><Play size={14}/> Run workspace checks</Button>} title="Verify main branch?" description="Runs one web verification pipeline on main and uses existing CircleCI credits." action="Run checks" onConfirm={()=>trigger('workspace')}/>
     <ConfirmDialog trigger={<Button size="sm" disabled={busy||active}><PackageCheck size={14}/> Build test APK</Button>} title="Build sample APK?" description="Runs one ordinary Android APK test on main with a disposable signing key. Uses existing CircleCI credits; does not build a root manager." action="Run test" onConfirm={()=>trigger('smoke')}/>
     <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy||active}><PackageCheck size={14}/> Check upstream packaging</Button>} title="Validate upstream packaging?" description="Runs one pinned, unmodified upstream Gradle packaging check using CircleCI Large. Confirm available free credits first. Publishes reports only; no production APK or engine authorization." action="Run packaging check" onConfirm={()=>trigger('packaging')}/>
     <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy||active}><PackageCheck size={14}/> Check KowSU branding</Button>} title="Validate KowSU branding and package?" description="Checks a fixed reference name, icon, distinct test package and existing intermediate signature. Uses CircleCI credits; reports only, no engine changes or final APK." action="Run branding check" onConfirm={()=>trigger('kowsu')}/>
   </div>
   {active&&<small role="status">A pipeline is active. Status updates automatically every 20 seconds while this page is visible.</small>}
   {message&&<p role="status">{message}</p>}
   {items.map(p=><div key={p.id} className="gate flex-wrap">
     <span>Pipeline #{p.number||'—'} · {p.status||'unknown'}</span>
     <div className="flex flex-wrap items-center gap-2">
       {p.workflows?.length?p.workflows.map((w,i)=><span key={w.id||i} className="muted">{w.name}: {w.status}{p.url&&w.id&&<> · <a href={p.url+'/workflows/'+w.id} target="_blank" rel="noreferrer">Workflow logs</a></>}</span>):<span className="muted">Workflow status pending</span>}
       {p.url&&<a className="btn btn-sm" href={p.url} target="_blank" rel="noreferrer">Open pipeline <ExternalLink size={13}/></a>}
     </div>
     {p.status==='success'&&p.workflows?.some(w=>['android-apk-smoke','upstream-packaging-validation','kowsu-branding-validation'].includes(w.name))&&<div className="w-full flex flex-col gap-2">
       <Button variant="outline" size="sm" disabled={artifactState[p.id]?.loading} onClick={()=>showArtifacts(p)}>{artifactState[p.id]?.loading?'Loading artifacts…':'View diagnostic artifacts'}</Button>
       {artifactState[p.id]?.error&&<small role="alert">{artifactState[p.id].error}</small>}
       {artifactState[p.id]?.items?.length===0&&<small>No retained artifacts returned. Check the provider job.</small>}
       {artifactState[p.id]?.items?.map(a=><a key={a.url} className="source-link break-all" href={a.url} target="_blank" rel="noreferrer">{a.path.split('/').at(-1)} <ExternalLink size={13}/></a>)}
       {artifactState[p.id]?.items?.length>0&&<small>Provider download may require CircleCI sign-in. Diagnostic APKs are not manager releases.</small>}
     </div>}
   </div>)}
   <div className="fields">
     <h3>Provider job history</h3>
     <small>CircleCI retains job records independently of this browser and Render restarts. Artifacts remain subject to provider retention.</small>
     <Button variant="outline" size="sm" disabled={historyBusy||(historyLoaded&&!cursor)} onClick={loadHistory}>{historyBusy?'Loading…':historyLoaded?cursor?'Load older pipelines':'End of history':'Load pipeline history'}</Button>
     {historyError&&<small role="alert">{historyError}</small>}
     {archive.map(p=><div key={p.id} className="gate flex-wrap">
       <span>Pipeline #{p.number||'—'} · {p.status||'Status not loaded'}</span>
       <Button variant="outline" size="sm" disabled={historyBusy} onClick={()=>openArchived(p)}>Load status</Button>
       {p.url&&<a href={p.url} target="_blank" rel="noreferrer" className="source-link">Open pipeline <ExternalLink size={13}/></a>}
       {p.workflows?.map(w=><small key={w.id||w.name}>{w.name}: {w.status}</small>)}
       {p.status==='success'&&p.workflows?.some(w=>['android-apk-smoke','upstream-packaging-validation','kowsu-branding-validation'].includes(w.name))&&<div className="w-full flex flex-col gap-2">
        <Button variant="outline" size="sm" disabled={artifactState[p.id]?.loading} onClick={()=>showArtifacts(p)}>View diagnostic artifacts</Button>
        {artifactState[p.id]?.error&&<small role="alert">{artifactState[p.id].error}</small>}
        {artifactState[p.id]?.items?.length===0&&<small>No retained artifacts returned.</small>}
        {artifactState[p.id]?.items?.map(a=><a key={a.url} className="source-link break-all" href={a.url} target="_blank" rel="noreferrer">{a.path.split('/').at(-1)} <ExternalLink size={13}/></a>)}
       </div>}
     </div>)}
   </div>
   </>:<small>Configure the CircleCI token, project slug and pipeline definition ID in Render.</small>}
   <a className="source-link" href="https://app.circleci.com/pipelines/github/chaitanya-92/Manager-SDK" target="_blank" rel="noreferrer">Open pipeline logs and APK artifacts <ExternalLink size={13}/></a>
 </section>;
}
