import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {generateAndroidIdentity,createSigningService,sealIdentity,openIdentity} from '../worker/cloud-signing.mjs';
test('encrypted envelope rejects altered ciphertext, wrong key and wrong application',()=>{
 const key=randomBytes(32),id='com.example.demo',data={password:'sample'};
 const sealed=sealIdentity(id,data,key);
 assert.deepEqual(openIdentity(id,sealed,key),data);
 assert.throws(()=>openIdentity('com.example.other',sealed,key));
 assert.throws(()=>openIdentity(id,sealed,randomBytes(32)));
 assert.throws(()=>openIdentity(id,{...sealed,tag:Buffer.alloc(16).toString('base64')},key));
});
test('real PKCS12 identities persist per application and expose public metadata only',async()=>{
 const rows=new Map(),secret=randomBytes(32).toString('hex');
 const repository={get:async id=>rows.get(id),insert:async(id,sealed)=>{if(rows.has(id))return null;const row={sealed};rows.set(id,row);return row;}};
 const service=createSigningService({repository,secret});
 const first=await service.ensure('com.example.first');
 const same=await createSigningService({repository,secret}).ensure('com.example.first');
 const second=await service.ensure('com.example.second');
 assert.equal(first.created,true);assert.equal(same.created,false);
 assert.equal(first.certificateSha256,same.certificateSha256);
 assert.notEqual(first.certificateSha256,second.certificateSha256);
 assert.match(first.certificateSha256,/^[a-f0-9]{64}$/);
 assert.equal(first.password,undefined);assert.equal(first.keystore,undefined);
 const stored=openIdentity('com.example.first',rows.get('com.example.first').sealed,Buffer.from(secret,'hex'));
 assert.ok(Buffer.from(stored.keystore,'base64').length>1000);
 await assert.rejects(createSigningService({repository,secret:randomBytes(32).toString('hex')}).ensure('com.example.first'));
 assert.equal(rows.size,2);
});
