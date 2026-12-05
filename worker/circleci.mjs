const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slugPattern=/^(?:gh|github|circleci)\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export function createCircleClient(env=process.env,request=fetch){
 const {CIRCLECI_TOKEN:token,CIRCLECI_PROJECT_SLUG:slug,CIRCLECI_PIPELINE_DEFINITION_ID:definition}=env;
 if(!token&&!slug&&!definition)return null;
 if(!token||!slugPattern.test(slug||'')||!uuid.test(definition||''))return null;
 const project='/project/'+slug;
 const normalizeSlug=s=>String(s||'').replace(/^gh\//,'github/');
 const diagnosticJobs=new Set(['android-apk-smoke-test','upstream-packaging-check','kowsu-branding-check']);
 const filesAllowed=new Set(['android-build-test.apk','signature-report.txt','package-report.txt','manifest-report.txt','icon-report.txt','SHA256SUMS','result.txt']);
 function safeArtifact(a){
  if(typeof a.path!=='string'||!filesAllowed.has(a.path.split('/').at(-1)))return null;
  if(!/^(?:android-apk-smoke|upstream-packaging-report|kowsu-branding-report)\//.test(a.path))return null;
  try{
   const u=new URL(a.url);
   if(u.protocol!=='https:'||u.username||u.password||u.port||!(/^(?:[a-z0-9-]+\.)*circle-artifacts\.com$/i.test(u.hostname)))return null;
   return {path:a.path,url:u.href};
  }catch{return null;}
 }
 async function call(path,options={}){
  const res=await request('https://circleci.com/api/v2'+path,{...options,headers:{'Circle-Token':token,'Accept':'application/json','Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw new Error('CircleCI API returned HTTP '+res.status);
  return res.json();
 }
 const projectPath=slug.replace(/^gh\//,'github/');
 const dashboard='https://app.circleci.com/pipelines/'+projectPath;
 const summarize=p=>({id:p.id,number:p.number,state:p.state,createdAt:p.created_at,branch:p.vcs?.branch||null,url:Number.isSafeInteger(p.number)&&p.number>0?dashboard+'/'+p.number:null});
 return {
  async history(pageToken=null){
   if(pageToken!==null&&(typeof pageToken!=='string'||pageToken.length>2048||!pageToken))throw new Error('Invalid history cursor');
   const data=await call(project+'/pipeline?branch=main'+(pageToken?'&page-token='+encodeURIComponent(pageToken):''));
   return {pipelines:(data.items||[]).filter(p=>uuid.test(p.id||'')).map(summarize),nextPageToken:typeof data.next_page_token==='string'&&data.next_page_token.length<=2048?data.next_page_token:null};
  },
  async list(){return (await this.history()).pipelines.slice(0,8);},
  async findPipeline(id){
   if(!uuid.test(id))throw new Error('Invalid pipeline ID');
   const p=await call('/pipeline/'+id);
   if(p.id!==id||normalizeSlug(p.project_slug)!==normalizeSlug(slug)||p.vcs?.branch!=='main')throw new Error('Pipeline is not in the configured project main branch');
   return summarize(p);
  },
  async workflows(id){if(!uuid.test(id))throw new Error('Invalid pipeline ID');const data=await call('/pipeline/'+id+'/workflow');return (data.items||[]).map(w=>({name:w.name,status:w.status,id:uuid.test(w.id||'')?w.id:null}));},
  async artifacts(pipelineId){
   if(!uuid.test(pipelineId))throw new Error('Invalid pipeline ID');
   await this.findPipeline(pipelineId);
   const workflows=await this.workflows(pipelineId);
   const result=[];
   for(const w of workflows.filter(w=>w.status==='success'&&w.id&&['android-apk-smoke','upstream-packaging-validation','kowsu-branding-validation'].includes(w.name))){
    const data=await call('/workflow/'+w.id+'/job');
    for(const job of (data.items||[]).slice(0,12)){
     if(job.status!=='success'||!diagnosticJobs.has(job.name)||normalizeSlug(job.project_slug)!==normalizeSlug(slug)||!Number.isSafeInteger(job.job_number)||job.job_number<1)continue;
     const assets=await call(project+'/'+job.job_number+'/artifacts');
     for(const a of (assets.items||[]).slice(0,30)){
      const item=safeArtifact(a);if(item)result.push({...item,job:job.name});
     }
    }
   }
   return result;
  },
  async trigger(kind='workspace-verification'){
  if(!['workspace-verification','android-apk-smoke','upstream-packaging-validation','kowsu-branding-validation'].includes(kind))throw new Error('Unsupported verification kind');
  const payload={definition_id:definition,config:{branch:'main'},checkout:{branch:'main'}};
  if(kind==='android-apk-smoke')payload.parameters={'android-environment-check':false,'android-apk-smoke-test':true};
  if(kind==='upstream-packaging-validation')payload.parameters={'upstream-packaging-check':true};
  if(kind==='kowsu-branding-validation')payload.parameters={'kowsu-branding-check':true};
  const data=await call(project+'/pipeline/run',{method:'POST',body:JSON.stringify(payload)});if(!uuid.test(data.id||''))throw new Error('CircleCI did not create a pipeline');return summarize(data);}
 };
}