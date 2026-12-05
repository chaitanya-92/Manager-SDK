import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {createRenderServer,pipelineStatus} from '../worker/render-web.mjs';import {cleanProject,createProjectStore} from '../worker/project-store.mjs';
const config={framework:'kernelsu',name:'Demo',package:'com.example.demo',commit:'a'.repeat(40),rootVerified:true};
test('project records contain only validated configuration',()=>{assert.equal(cleanProject(config).rootVerified,undefined);assert.throws(()=>cleanProject({...config,logo:'https://example.com/logo.png'}));assert.throws(()=>cleanProject({...config,commit:'main'}));});
test('store uses server credentials only and fixed resource',async()=>{const s=createProjectStore('https://example.supabase.co','sb_secret_test',async(u,o)=>{assert.match(u,/\/rest\/v1\/manager_sdk_projects/);assert.equal(o.headers.apikey,'sb_secret_test');assert.equal(o.headers.Authorization,undefined);return new Response(JSON.stringify([{id:'test',config:cleanProject(config)}]));});assert.equal((await s.save(config)).id,'test');assert.throws(()=>createProjectStore('https://example.com','secret'));});
test('owner authentication, CSRF protection, durable store interface and fail-closed build state',async()=>{const rows=[];const password='a'.repeat(32),origin='https://manager.example.com';const server=createRenderServer({password,origin,store:{list:async()=>rows,save:async c=>{const p={id:'test',config:c};rows.push(p);return p;}}});server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port,auth={Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')};try{assert.equal((await fetch(base+'/healthz')).status,200);assert.equal((await fetch(base+'/api/projects')).status,401);assert.equal((await fetch(base+'/api/projects',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(config)})).status,403);const r=await fetch(base+'/api/projects',{method:'POST',headers:{...auth,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(config)});assert.equal(r.status,201);assert.equal((await (await fetch(base+'/api/projects',{headers:auth})).json()).projects.length,1);assert.equal((await (await fetch(base+'/api/factory/status',{headers:auth})).json()).ready,false);assert.equal((await fetch(base+'/api/factory/build',{method:'POST',headers:{...auth,Origin:origin,'Content-Type':'application/json'},body:'{}'})).status,503);}finally{await new Promise(r=>server.close(r));}});

test('APK smoke endpoint requires owner auth, uses fixed kind and shares trigger cooldown',async()=>{
 const password='b'.repeat(32),origin='https://manager.example.com',kinds=[];
 const ci={list:async()=>[],workflows:async()=>[],trigger:async kind=>{kinds.push(kind);return {number:21,state:'created'};}};
 const server=createRenderServer({password,origin,ci});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64'),Origin:origin,'Content-Type':'application/json'};
 try{
  const call=(path,h=headers)=>fetch(base+path,{method:'POST',headers:h,body:JSON.stringify({kind:'unsupported',branch:'other'})});
  assert.equal((await call('/api/ci/apk-smoke',{'Content-Type':'application/json'})).status,401);
  assert.equal((await call('/api/ci/apk-smoke',{...headers,Origin:'https://other.example.com'})).status,403);
  assert.equal((await call('/api/ci/apk-smoke')).status,202);
  assert.deepEqual(kinds,['android-apk-smoke']);
  assert.equal((await call('/api/ci/verify')).status,429);
 }finally{await new Promise(r=>server.close(r));}
});

test('created pipeline state does not override completed workflow status',()=>{
 const p={state:'created',createdAt:new Date().toISOString()};
 assert.deepEqual(pipelineStatus(p,[{status:'success'}]),{status:'success',active:false});
 assert.deepEqual(pipelineStatus(p,[{status:'failed'}]),{status:'failed',active:false});
 assert.equal(pipelineStatus(p,[{status:'running'}]).active,true);
 assert.equal(pipelineStatus(p,[]).active,true);
 assert.equal(pipelineStatus(p,null).active,true);
});
test('active workflow rejection does not start submission cooldown',async()=>{
 const password='c'.repeat(32),origin='https://manager.example.com';
 let status='running',count=0;
 const ci={list:async()=>[{id:'test',state:'created',createdAt:new Date().toISOString()}],workflows:async()=>[{status}],trigger:async()=>{count++;return {number:22};}};
 const server=createRenderServer({password,origin,ci});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64'),Origin:origin,'Content-Type':'application/json'};
 try{
  const call=()=>fetch(base+'/api/ci/apk-smoke',{method:'POST',headers,body:'{}'});
  assert.equal((await call()).status,409);
  status='success';
  assert.equal((await call()).status,202);
  assert.equal(count,1);
  assert.equal((await call()).status,429);
 }finally{await new Promise(r=>server.close(r));}
});

test('on-demand history is owner-only and does not enable custom manager builds',async()=>{
 const password='d'.repeat(32),origin='https://manager.example.com';
 const id='454ef1fd-4a7a-4fbe-acdd-b5b2b3b2f0ed';
 const ci={history:async cursor=>({pipelines:[{id,number:5}],nextPageToken:cursor}),findPipeline:async requested=>({id:requested,number:5}),workflows:async()=>[{status:'success'}]};
 const server=createRenderServer({password,origin,ci});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')};
 try{
  assert.equal((await fetch(base+'/api/ci/history')).status,401);
  const status=await (await fetch(base+'/api/factory/status',{headers})).json();
  assert.equal(status.execution.model,'on-demand');assert.equal(status.execution.customManagerJobsEnabled,false);assert.equal(status.ready,false);
  const history=await (await fetch(base+'/api/ci/history?cursor=older',{headers})).json();assert.equal(history.nextPageToken,'older');
  const detail=await (await fetch(base+'/api/ci/pipelines/'+id,{headers})).json();assert.equal(detail.pipeline.status,'success');
 }finally{await new Promise(r=>server.close(r));}
});
