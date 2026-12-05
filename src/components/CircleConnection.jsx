import React,{useState} from 'react';
import {RefreshCw,Play,ExternalLink,PackageCheck} from 'lucide-react';
import {Button} from './ui/button.jsx';
import {ConfirmDialog} from './ui/confirm-dialog.jsx';
import {toast} from 'sonner';
export default function CircleConnection({configured}){
 const [busy,setBusy]=useState(false),[items,setItems]=useState([]),[message,setMessage]=useState('');
 async function call(path,options){
   const res=await fetch(path,options);const d=await res.json();if(!res.ok)throw new Error(d.error||'CircleCI request failed');return d;
 }
 async function refresh(){
   setBusy(true);setMessage('');try{const d=await call('/api/ci/pipelines');setItems(d.pipelines||[]);setMessage('CircleCI connection verified.');}catch(e){setMessage(e.message);toast.error(e.message);}finally{setBusy(false);}
 }
 async function trigger(kind='workspace'){
   setBusy(true);setMessage('');
   try{
     const path=kind==='packaging'?'/api/ci/upstream-packaging':kind==='smoke'?'/api/ci/apk-smoke':'/api/ci/verify';
     const d=await call(path,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     setItems(old=>[{...d.pipeline,status:'submitted',workflows:[{name:d.kind,status:'submitted'}]},...old.filter(p=>p.id!==d.pipeline.id)].slice(0,8));
     setMessage('Pipeline submitted. Refresh for actual workflow status.');toast.success('Pipeline submitted');
   }catch(e){setMessage(e.message);toast.error(e.message);}finally{setBusy(false);}
 }
 return <section className="panel fields mt-4">
   <h2>Cloud build diagnostics</h2>
   <p>Run web checks or generate the ordinary Android test APK through CircleCI. This is separate from manager compilation and engine verification.</p>
   {configured?<><div className="flex flex-wrap gap-2">
     <Button variant="outline" size="sm" disabled={busy} onClick={refresh}><RefreshCw size={14}/> Refresh pipelines</Button>
     <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy}><Play size={14}/> Run workspace checks</Button>} title="Verify main branch?" description="Runs one web verification pipeline on main and uses existing CircleCI credits." action="Run checks" onConfirm={()=>trigger('workspace')}/>
     <ConfirmDialog trigger={<Button size="sm" disabled={busy}><PackageCheck size={14}/> Build test APK</Button>} title="Build sample APK?" description="Runs one ordinary Android APK test on main with a disposable signing key. Uses existing CircleCI credits; does not build a root manager." action="Run test" onConfirm={()=>trigger('smoke')}/>
     <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy}><PackageCheck size={14}/> Check upstream packaging</Button>} title="Validate upstream packaging?" description="Runs one pinned, unmodified upstream Gradle packaging check using CircleCI Large. Confirm available free credits first. Publishes reports only; no production APK or engine authorization." action="Run packaging check" onConfirm={()=>trigger('packaging')}/>
   </div>
   {message&&<p role="status">{message}</p>}
   {items.map(p=><div key={p.id} className="gate"><span>Pipeline #{p.number||'—'} · {p.status||'unknown'}</span><span className="muted">{p.workflows?.map(w=>w.name+': '+w.status).join(' · ')||'Workflow status pending'}</span></div>)}
   </>:<small>Configure the CircleCI token, project slug and pipeline definition ID in Render.</small>}
   <a className="source-link" href="https://app.circleci.com/pipelines/github/chaitanya-92/Manager-SDK" target="_blank" rel="noreferrer">Open pipeline logs and APK artifacts <ExternalLink size={13}/></a>
 </section>;
}
