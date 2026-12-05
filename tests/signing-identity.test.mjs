import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,stat,rm,readdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ensureSigningIdentity} from '../worker/signing-identity.mjs';

const id='a'.repeat(32);
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'rootlab-signing-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 return root;
}
test('signing identity is reused across builds and kept private',async t=>{
 const root=await fixture(t);let calls=0;
 const generate=async({key})=>{calls++;await writeFile(key,'test-only keystore');};
 const a=await ensureSigningIdentity(root,id,generate);
 const b=await ensureSigningIdentity(root,id,generate);
 assert.deepEqual(a,b);assert.equal(calls,1);
 assert.match(a.pass,/^[a-f0-9]{64}$/);
 assert.equal((await stat(a.key)).mode&0o777,0o600);
 assert.equal((await stat(join(root,id))).mode&0o777,0o700);
});
test('failed generation cannot publish a partial identity',async t=>{
 const root=await fixture(t);
 await assert.rejects(ensureSigningIdentity(root,id,async()=>{throw Error('test failure');}),/test failure/);
 assert.deepEqual(await readdir(root),[]);
 const result=await ensureSigningIdentity(root,id,async({key})=>writeFile(key,'test-only keystore'));
 assert.equal(await readFile(result.key,'utf8'),'test-only keystore');
});
test('existing partial identity fails closed and is not replaced',async t=>{
 const root=await fixture(t);await mkdir(join(root,id));await writeFile(join(root,id,'password'),'old');
 await assert.rejects(ensureSigningIdentity(root,id,()=>{throw Error('must not generate');}),/Incomplete signing identity/);
 assert.equal(await readFile(join(root,id,'password'),'utf8'),'old');
});
test('concurrent or stale signing lock fails closed',async t=>{
 const root=await fixture(t);await mkdir(join(root,id+'.lock'));
 await assert.rejects(ensureSigningIdentity(root,id,()=>{throw Error('must not generate');}),/Signing identity locked/);
});
test('symlink identity is rejected',async t=>{
 const root=await fixture(t);await symlink(root,join(root,id),'dir');
 await assert.rejects(ensureSigningIdentity(root,id,()=>{throw Error('must not generate');}),/real private directory/);
});
