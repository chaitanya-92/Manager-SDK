import test from 'node:test';
import assert from 'node:assert/strict';
import {createRemoteWorker,allowedWorkerRoute} from '../worker/remote-worker.mjs';
import {createRenderServer} from '../worker/render-web.mjs';
import {once} from 'node:events';
const env={MANAGER_SDK_WORKER_URL:'https://worker.example.com',MANAGER_SDK_WORKER_PASSWORD:'x'.repeat(32)};
test('remote client accepts only fixed routes and HTTPS origins',async()=>{
 assert.equal(createRemoteWorker({}),null);
 assert.throws(()=>createRemoteWorker({...env,MANAGER_SDK_WORKER_URL:'http://worker.example.com'}));
 assert.throws(()=>createRemoteWorker({...env,MANAGER_SDK_WORKER_URL:'https://worker.example.com/api'}));
 assert.equal(allowedWorkerRoute('GET','/api/factory/jobs/../../secret'),false);
 const client=createRemoteWorker(env,async(url,opts)=>{
  assert.equal(url,'https://worker.example.com/api/factory/status');
  assert.equal(opts.redirect,'error');
  assert.ok(opts.headers.Authorization.startsWith('Basic '));
  return new Response(JSON.stringify({mode:'cloud',ready:true,active:false,reviewedSources:['private metadata']}));
 });
 const state=await client.status();
 assert.equal(state.ready,true);
 assert.equal(state.reviewedSources,undefined);
 await assert.rejects(client.call('GET','/secret'));
});
test('Render exposes authenticated worker status without provisioning a worker',async()=>{
 const origin='https://manager.example.com',password='p'.repeat(32);
 const remote={status:async()=>({ready:true,active:false,frameworks:{kernelsu:{ready:true}}})};
 const server=createRenderServer({password,origin,remote});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port+'/api/factory/status';
 try{
  assert.equal((await fetch(url)).status,401);
  const res=await fetch(url,{headers:{Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')}});
  const state=await res.json();
  assert.equal(state.ready,true);assert.equal(state.mode,'render');assert.equal(state.remoteBuilds,true);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
