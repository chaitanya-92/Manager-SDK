import test from 'node:test';
import assert from 'node:assert/strict';
import {workerPreflight} from '../worker/preflight.mjs';
import {buildAvailability} from '../src/forks.mjs';
const env={PATH:'/bin',ANDROID_HOME:'/sdk',ANDROID_NDK_HOME:'/ndk',MANAGER_SDK_REVIEWED_COMMITS:'kernelsu:'+'a'.repeat(40)};
const fs={executable:()=>true,directory:()=>true,readdir:()=>['35.0.0']};
test('preflight reports framework-specific prerequisites',()=>{
 const state=workerPreflight(env,{platform:'linux',arch:'x64'},fs);
 assert.equal(state.ready,true);
 assert.equal(state.frameworks.kernelsu.ready,true);
 assert.equal(state.frameworks.next.ready,false);
 assert.equal(state.frameworks.kowsu.ready,false);
 assert.equal(buildAvailability('next',state).ready,false);
});
test('unsupported host and missing tools fail closed',()=>{
 const state=workerPreflight(env,{platform:'darwin',arch:'arm64'},fs);
 assert.equal(state.ready,false);
 assert.equal(state.frameworks.kernelsu.checks.find(c=>c.id==='platform').ok,false);
 const missing=workerPreflight(env,{platform:'linux',arch:'x64'},{...fs,executable:()=>false});
 assert.equal(missing.ready,false);
});
