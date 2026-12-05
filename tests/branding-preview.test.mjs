import test from 'node:test';
import assert from 'node:assert/strict';
import {previewPackage,previewName,compileBrandingPreview} from '../worker/branding-preview.mjs';
import {createSigningService} from '../worker/cloud-signing.mjs';
import {randomBytes} from 'node:crypto';
test('preview identity is separate and stable',()=>{
 const p=previewPackage('com.example.manager');
 assert.match(p,/^org\.rootlab\.preview\.p[a-f0-9]{32}$/);
 assert.equal(p,previewPackage('com.example.manager'));
 assert.notEqual(p,previewPackage('com.example.other'));
 assert.equal(previewName('Example'),'Preview - Example');
});
test('automated nonprivileged preview compiles and signs with a separate persistent identity',{skip:process.env.ROOTLAB_REAL_APK_TEST!=='1',timeout:90000},async()=>{
 const config={framework:'kernelsu',name:'Example & Co',package:'com.example.manager',commit:'a'.repeat(40),logo:null};
 const rows=new Map(),repository={get:async id=>rows.get(id),insert:async(id,sealed)=>{if(rows.has(id))return null;const row={sealed};rows.set(id,row);return row;}};
 const signing=createSigningService({repository,secret:randomBytes(32).toString('hex')});
 const actual=await signing.ensure(config.package);
 const preview=await compileBrandingPreview(config);
 const identity=await signing.ensure(preview.applicationId);
 const signed=await signing.signApk(preview.applicationId,preview.bytes);
 assert.equal(signed.certificateSha256,identity.certificateSha256);
 assert.notEqual(signed.certificateSha256,actual.certificateSha256);
 assert.equal((await signing.ensure(preview.applicationId)).created,false);
 assert.ok(signed.apk.length>1000);
});
