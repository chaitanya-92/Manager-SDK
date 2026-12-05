const jobPath=/^\/api\/factory\/jobs\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\/apk)?$/;
export function allowedWorkerRoute(method,path) {
  return (method==='GET'&&(path==='/api/factory/status'||path==='/api/factory/jobs'||jobPath.test(path)))||(method==='POST'&&path==='/api/factory/build');
}

export function createRemoteWorker(env=process.env,request=fetch) {
  const url=env.MANAGER_SDK_WORKER_URL;
  const user=env.MANAGER_SDK_WORKER_USER||'owner';
  const password=env.MANAGER_SDK_WORKER_PASSWORD;
  if(!url&&!password)return null;
  let base;
  try{base=new URL(url);}catch{throw new Error('Configure a valid HTTPS worker origin');}
  if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||!password||password.length<24)throw new Error('Configure a dedicated HTTPS worker origin and 24+ character worker password');
  const authorization='Basic '+Buffer.from(user+':'+password).toString('base64');
  async function call(method,path,input) {
    if(!allowedWorkerRoute(method,path))throw new Error('Unsupported worker route');
    return request(base.origin+path,{method,redirect:'error',signal:AbortSignal.timeout(path.endsWith('/apk')?120000:25000),headers:{Authorization:authorization,...(method==='POST'?{Origin:base.origin,'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(input)}:{})});
  }
  return {call,async status(){
    const res=await call('GET','/api/factory/status');
    if(!res.ok)throw new Error('Worker status unavailable');
    const data=await res.json();
    if(data.mode!=='cloud'||typeof data.ready!=='boolean')throw new Error('Unexpected worker response');
    return {ready:data.ready,active:data.active===true,frameworks:data.frameworks,reason:data.reason};
  }};
}
