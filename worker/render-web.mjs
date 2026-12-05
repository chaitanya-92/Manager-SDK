import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,statSync} from 'node:fs';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createCircleClient} from './circleci.mjs';
import {createProjectStore,cleanProject} from './project-store.mjs';
import {createRemoteWorker,allowedWorkerRoute} from './remote-worker.mjs';
import {Readable} from 'node:stream';
import {configuredSigning} from './cloud-signing.mjs';
import {ApkInputError,maxApkBytes} from './apk-signing.mjs';
import {compileBrandingPreview} from './branding-preview.mjs';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const digest=v=>createHash('sha256').update(v).digest();
async function body(req){let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>750000)throw new Error('Request too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
const terminalWorkflowStates=new Set(['success','failed','error','canceled','unauthorized','not_run']);
export function pipelineStatus(p, workflows, now=Date.now()){
 if(!Array.isArray(workflows))return {status:'unknown',active:true};
 if(workflows.length){
  const active=workflows.some(w=>!terminalWorkflowStates.has(w.status));
  if(active)return {status:'active',active:true};
  return {status:workflows.every(w=>w.status==='success')?'success':workflows.some(w=>['failed','error','unauthorized'].includes(w.status))?'failed':'finished',active:false};
 }
 if(['errored','error','failed','canceled'].includes(p.state))return {status:'failed',active:false};
 const age=now-Date.parse(p.createdAt);
 if(!Number.isFinite(age)||age<10*60*1000)return {status:'pending',active:true};
 return {status:'unknown',active:false};
}
export function createRenderServer({dist=resolve('dist'),user='owner',password,origin,store,ci=null,remote=null,signing=null}){
 if(typeof password!=='string'||password.length<24)throw new Error('Set a random owner password (24+ characters)');
 if(!origin||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw new Error('Set exact HTTPS workspace origin');
 const expected=digest('Basic '+Buffer.from(user+':'+password).toString('base64'));
 let lastTrigger=0;let submitting=false;let apkSigning=false;
 const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 return createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
  const p=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET'&&p==='/healthz')return json(res,200,{ok:true});
  if(!timingSafeEqual(digest(req.headers.authorization||''),expected)){res.setHeader('WWW-Authenticate','Basic realm="Manager SDK"');return json(res,401,{error:'Authentication required'});}
  const apkSignMatch=p.match(/^\/api\/projects\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\/sign-apk$/i);
  if(req.method==='POST'&&(req.headers.origin!==origin||!(apkSignMatch?/^application\/vnd\.android\.package-archive$/i:/^application\/json(?:;|$)/i).test(req.headers['content-type']||'')))return json(res,403,{error:'Same-origin request with expected content type required'});
  try{
   if(req.method==='GET'&&p==='/api/factory/status'){
    const meta={mode:'render',projectsAvailable:!!store,signingAvailable:!!signing,ciConfigured:!!ci,remoteBuilds:!!remote,execution:{provider:ci?'circleci':null,model:ci?'on-demand':null,diagnosticJobsConfigured:!!ci,customManagerJobsEnabled:false}};
    if(!remote)return json(res,200,{...meta,ready:false,active:false,reason:'Android build worker not connected'});
    try{return json(res,200,{...await remote.status(),...meta});}
    catch{return json(res,200,{...meta,ready:false,active:false,reason:'Configured worker is unreachable or authentication failed'});}
   }
   if(p.startsWith('/api/factory/')&&remote&&allowedWorkerRoute(req.method,p)){
    const input=req.method==='POST'?await body(req):undefined;
    if(req.method==='POST'&&(!input||typeof input!=='object'||Array.isArray(input)))return json(res,400,{error:'Invalid configuration'});
    const payload=input?{framework:input.framework,name:input.name,package:input.package,logo:input.logo}:undefined;
    const result=await remote.call(req.method,p,payload);
    if(p.endsWith('/apk')&&result.ok){
      if(!result.body||result.headers.get('content-type')?.split(';')[0]!=='application/vnd.android.package-archive')return json(res,502,{error:'Unexpected artifact response'});
      res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':'attachment; filename="Manager.apk"','Cache-Control':'no-store'});
      const stream=Readable.fromWeb(result.body);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);return;
    }
    const resultData=await result.json();
    return json(res,result.status,resultData);
   }
   const artifactMatch=p.match(/^\/api\/ci\/pipelines\/([0-9a-f-]{36})\/artifacts$/i);
   if(artifactMatch&&req.method==='GET'){
    if(!ci)return json(res,503,{error:'CircleCI not configured'});
    return json(res,200,{artifacts:await ci.artifacts(artifactMatch[1])});
   }
   const pipelineMatch=p.match(/^\/api\/ci\/pipelines\/([0-9a-f-]{36})$/i);
   if(pipelineMatch&&req.method==='GET'){
    if(!ci)return json(res,503,{error:'CircleCI not configured'});
    const pipeline=await ci.findPipeline(pipelineMatch[1]);
    const workflows=await ci.workflows(pipeline.id);
    return json(res,200,{pipeline:{...pipeline,workflows,...pipelineStatus(pipeline,workflows)}});
   }
   if(p==='/api/ci/history'&&req.method==='GET'){
    if(!ci)return json(res,503,{error:'CircleCI not configured'});
    const cursor=new URL(req.url,'http://localhost').searchParams.get('cursor');
    const page=await ci.history(cursor);
    return json(res,200,page);
   }
   if(p==='/api/ci/pipelines'&&req.method==='GET'){
    if(!ci)return json(res,503,{error:'CircleCI not configured'});
    const pipelines=await ci.list();
    const results=await Promise.all(pipelines.map(async p=>{
     const workflows=await ci.workflows(p.id).catch(()=>null);
     return {...p,workflows,...pipelineStatus(p,workflows)};
    }));
    return json(res,200,{pipelines:results});
   }
   if(['/api/ci/verify','/api/ci/apk-smoke','/api/ci/upstream-packaging','/api/ci/kowsu-branding'].includes(p)&&req.method==='POST'){
    const kind=p==='/api/ci/kowsu-branding'?'kowsu-branding-validation':p==='/api/ci/upstream-packaging'?'upstream-packaging-validation':p==='/api/ci/apk-smoke'?'android-apk-smoke':'workspace-verification';
    if(!ci)return json(res,503,{error:'CircleCI not configured'});
    if(submitting||Date.now()-lastTrigger<60000)return json(res,429,{error:'Wait at least one minute between verification requests'});
    submitting=true;
    try{const recent=await ci.list();
     const statuses=await Promise.all(recent.map(async p=>pipelineStatus(p,await ci.workflows(p.id))));
     if(statuses.some(s=>s.active))return json(res,409,{error:'A recent workflow is active or awaiting status; check CircleCI first'});
     // Only start the cooldown when a submission is actually attempted.
     // Retain it even if the provider response is lost, to avoid duplicate jobs.
     lastTrigger=Date.now();
     return json(res,202,{pipeline:await ci.trigger(kind),kind});
    }finally{submitting=false;}
   }
   const previewMatch=p.match(/^\/api\/projects\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\/branding-preview$/i);
   if(previewMatch&&req.method==='POST'){
    if(!store||!signing)return json(res,503,{error:'Cloud signing is not configured'});
    if(apkSigning)return json(res,429,{error:'Another APK operation is active'});
    apkSigning=true;
    try{
     const project=await store.get(previewMatch[1]);
     if(!project)return json(res,404,{error:'Saved project not found'});
     const preview=await compileBrandingPreview(project.config);
     const identity=await signing.ensure(preview.applicationId);
     const result=await signing.signApk(preview.applicationId,preview.bytes);
     if(result.certificateSha256!==identity.certificateSha256)throw Error('Preview signer mismatch');
     res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive','Content-Length':result.apk.length,'Content-Disposition':'attachment; filename="branding-preview.apk"','X-APK-SHA256':result.sha256,'X-Signer-SHA256':result.certificateSha256,'X-Preview-Application-ID':preview.applicationId,'Cache-Control':'no-store'});
     return res.end(result.apk);
    }catch(e){console.error('Branding preview failed:',e.code==='ENOENT'?'missing runtime tool or resource':e.killed?'tool timeout':'compilation or signing validation failed');return json(res,422,{error:'Branding preview could not be compiled and signed. No APK released.'});}
    finally{apkSigning=false;}
   }
   if(apkSignMatch&&req.method==='POST'){
    if(!store||!signing)return json(res,503,{error:'Cloud signing is not configured'});
    if(apkSigning)return json(res,429,{error:'Another APK signing request is active'});
    const length=Number(req.headers['content-length']);
    if(!Number.isSafeInteger(length)||length<22||length>maxApkBytes)return json(res,413,{error:'Select an unsigned APK up to 20 MiB'});
    apkSigning=true;
    try{
     const project=await store.get(apkSignMatch[1]);
     if(!project)return json(res,404,{error:'Saved project not found'});
     let size=0;const chunks=[];
     for await(const chunk of req){size+=chunk.length;if(size>length||size>maxApkBytes)throw new ApkInputError('APK upload exceeds size limit');chunks.push(chunk);}
     if(size!==length)throw new ApkInputError('Incomplete APK upload');
     const config=cleanProject(project.config);
     const result=await signing.signApk(config.package,Buffer.concat(chunks));
     res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive','Content-Length':result.apk.length,'Content-Disposition':'attachment; filename="signed.apk"','X-APK-SHA256':result.sha256,'X-Signer-SHA256':result.certificateSha256,'Cache-Control':'no-store'});
     return res.end(result.apk);
    }catch(e){
     if(e instanceof ApkInputError)return json(res,400,{error:e.message});
     return json(res,422,{error:'Signing failed. Ensure an existing signing identity and valid unsigned APK. No artifact released.'});
    }finally{apkSigning=false;}
   }
   const signingMatch=p.match(/^\/api\/projects\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\/signing-identity$/i);
   if(signingMatch&&req.method==='POST'){
    if(!store||!signing)return json(res,503,{error:'Cloud signing is not configured'});
    const project=await store.get(signingMatch[1]);
    if(!project)return json(res,404,{error:'Saved project not found'});
    const identity=await signing.ensure(cleanProject(project.config).package);
    return json(res,identity.created?201:200,{identity});
   }
   if(p==='/api/projects'&&['GET','POST'].includes(req.method)){
    if(!store)return json(res,503,{error:'Database not configured'});
    if(req.method==='GET')return json(res,200,{projects:await store.list()});
    let c;try{c=cleanProject(await body(req));}catch(e){return json(res,400,{error:e.message});}
    return json(res,201,{project:await store.save(c)});
   }
   if(p.startsWith('/api/'))return json(res,503,{error:'Android build worker not connected. No APK job started.'});
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
   const file=p==='/'?'index.html':/^\/assets\/[a-zA-Z0-9._-]+$/.test(p)?p.slice(1):null;
   if(!file)return json(res,404,{error:'Not found'});
   const path=join(dist,file);let st;try{st=statSync(path);if(!st.isFile())throw new Error();}catch{return json(res,404,{error:'Not found'});}
   res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Content-Length':st.size});
   if(req.method==='HEAD')return res.end();
   const stream=createReadStream(path);stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch(e){console.error('Workspace request failed:',e.message);if(!res.headersSent)return json(res,503,{error:'Workspace request failed; check deployment configuration'});res.destroy();}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVER_KEY;
 if(Boolean(url)!==Boolean(key))throw new Error('Configure both Supabase settings');
 const store=url?createProjectStore(url,key):null;
 createRenderServer({password:process.env.MANAGER_SDK_PASSWORD,user:process.env.MANAGER_SDK_USER,origin:process.env.MANAGER_SDK_ORIGIN||process.env.RENDER_EXTERNAL_URL,store,ci:createCircleClient(),remote:createRemoteWorker(),signing:configuredSigning()}).listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('Private workspace online'));
}
