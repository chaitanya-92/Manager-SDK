import test from 'node:test';import assert from 'node:assert/strict';import {createCircleClient} from '../worker/circleci.mjs';
const id='454ef1fd-4a7a-4fbe-acdd-b5b2b3b2f0ed';const env={CIRCLECI_TOKEN:'test-token',CIRCLECI_PROJECT_SLUG:'gh/chaitanya-92/Manager-SDK',CIRCLECI_PIPELINE_DEFINITION_ID:id};
test('CircleCI configuration is fixed and validates identifiers',()=>{assert.equal(createCircleClient({}),null);assert.equal(createCircleClient({...env,CIRCLECI_PROJECT_SLUG:'https://other.example'}),null);assert.equal(createCircleClient({...env,CIRCLECI_PIPELINE_DEFINITION_ID:'bad'}),null);});
test('pipeline verification submits main only, never client data',async()=>{const client=createCircleClient(env,async(url,o)=>{assert.equal(url,'https://circleci.com/api/v2/project/gh/chaitanya-92/Manager-SDK/pipeline/run');assert.equal(o.headers['Circle-Token'],'test-token');assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),{definition_id:id,config:{branch:'main'},checkout:{branch:'main'}});return new Response(JSON.stringify({id,number:1,state:'created'}));});assert.equal((await client.trigger()).id,id);});
test('API errors do not echo secrets',async()=>{const client=createCircleClient(env,async()=>new Response('test-token',{status:401}));await assert.rejects(client.list(),/^Error: CircleCI API returned HTTP 401$/);await assert.rejects(client.workflows('invalid'),/Invalid pipeline ID/);});
test('ordinary APK test uses fixed main and predefined parameters only',async()=>{
 const client=createCircleClient(env,async(url,o)=>{assert.equal(url,'https://circleci.com/api/v2/project/gh/chaitanya-92/Manager-SDK/pipeline/run');assert.deepEqual(JSON.parse(o.body),{definition_id:id,config:{branch:'main'},checkout:{branch:'main'},parameters:{'android-environment-check':false,'android-apk-smoke-test':true}});return new Response(JSON.stringify({id,number:20,state:'created'}));});
 await assert.rejects(client.trigger('unknown'),/Unsupported verification kind/);
 assert.equal((await client.trigger('android-apk-smoke')).number,20);
});

test('upstream packaging validation uses fixed diagnostic parameter on main',async()=>{
 const client=createCircleClient(env,async(url,o)=>{assert.deepEqual(JSON.parse(o.body),{definition_id:id,config:{branch:'main'},checkout:{branch:'main'},parameters:{'upstream-packaging-check':true}});return new Response(JSON.stringify({id,number:26,state:'created'}));});
 assert.equal((await client.trigger('upstream-packaging-validation')).number,26);
});

test('pipeline and workflow links derive from validated project and identifiers',async()=>{
 const client=createCircleClient(env,async url=>new Response(JSON.stringify(url.includes('/workflow')?{items:[{id,name:'upstream-packaging-validation',status:'success'},{id:'invalid',name:'other',status:'failed'}]}:{items:[{id,number:27,state:'created'}]})));
 const p=(await client.list())[0];
 assert.equal(p.url,'https://app.circleci.com/pipelines/github/chaitanya-92/Manager-SDK/27');
 const ws=await client.workflows(id);
 assert.equal(ws[0].id,id);assert.equal(ws[1].id,null);
});

test('artifact discovery is confined to recent project diagnostics and approved file URLs',async()=>{
 const calls=[];
 const client=createCircleClient(env,async url=>{
  calls.push(url);
  let data;
  if(url.endsWith('/pipeline/'+id))data={id,number:20,project_slug:'github/chaitanya-92/Manager-SDK',vcs:{branch:'main'}};
  else if(url.endsWith('/pipeline/00000000-0000-0000-0000-000000000000'))data={id:'00000000-0000-0000-0000-000000000000',project_slug:'gh/other/project',vcs:{branch:'main'}};
  else if(url.endsWith('/workflow'))data={items:[{id,name:'android-apk-smoke',status:'success'}]};
  else if(url.endsWith('/job'))data={items:[{name:'android-apk-smoke-test',status:'success',project_slug:'github/chaitanya-92/Manager-SDK',job_number:20},{name:'android-apk-smoke-test',status:'success',project_slug:'github/other/project',job_number:99}]};
  else if(url.endsWith('/20/artifacts'))data={items:[{path:'android-apk-smoke/android-build-test.apk',url:'https://output.circle-artifacts.com/test.apk'},{path:'android-apk-smoke/secret.txt',url:'https://output.circle-artifacts.com/secret'},{path:'android-apk-smoke/package-report.txt',url:'https://evil.example/report'}]};
  else throw Error('Unexpected request '+url);
  return new Response(JSON.stringify(data));
 });
 assert.deepEqual(await client.artifacts(id),[{path:'android-apk-smoke/android-build-test.apk',url:'https://output.circle-artifacts.com/test.apk',job:'android-apk-smoke-test'}]);
 await assert.rejects(client.artifacts('00000000-0000-0000-0000-000000000000'),/not in the configured project/);
 assert.equal(calls.some(u=>u.endsWith('/99/artifacts')),false);
});

test('history pagination encodes opaque cursors and checks pipeline project membership',async()=>{
 const client=createCircleClient(env,async url=>{
  if(url.includes('?branch=main')){
   assert.equal(new URL(url).searchParams.get('page-token'),'a+b&c');
   return new Response(JSON.stringify({items:[{id,number:5}],next_page_token:'next'}));
  }
  return new Response(JSON.stringify({id,project_slug:'github/chaitanya-92/Manager-SDK',vcs:{branch:'other'}}));
 });
 const page=await client.history('a+b&c');assert.equal(page.pipelines[0].number,5);assert.equal(page.nextPageToken,'next');
 await assert.rejects(client.findPipeline(id),/not in the configured project main branch/);
 await assert.rejects(client.history('x'.repeat(2049)),/Invalid history cursor/);
});

test('KowSU branding validation submits only a fixed opt-in main parameter',async()=>{
 const client=createCircleClient(env,async(url,o)=>{
  assert.deepEqual(JSON.parse(o.body),{definition_id:id,config:{branch:'main'},checkout:{branch:'main'},parameters:{'kowsu-branding-check':true}});
  return new Response(JSON.stringify({id,number:30,state:'created'}));
 });
 assert.equal((await client.trigger('kowsu-branding-validation')).number,30);
});
