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
