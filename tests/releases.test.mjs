import test from 'node:test';import assert from 'node:assert/strict';import {normalizeRelease,releaseEndpoint,inspectApk,latestRelease,matchReleaseAsset} from '../src/releases.mjs';
test('release assets must be APKs from selected upstream',()=>{const prefix='https://github.com/tiann/KernelSU/releases/download/v1/';const a=normalizeRelease({tag_name:'v1',assets:[{name:'manager.apk',browser_download_url:prefix+'manager.apk'},{name:'manager.apk',browser_download_url:'https://example.com/manager.apk'},{name:'engine.ko',browser_download_url:prefix+'engine.ko'}]},'kernelsu');assert.equal(a.assets.length,1);assert.throws(()=>releaseEndpoint('unknown'));});
test('local inspection reports checksum not root or signature',async()=>{const file=new File([new Uint8Array([80,75,3,4,1])],'test.apk');const a=await inspectApk(file);assert.match(a.sha256,/^[a-f0-9]{64}$/);assert.equal(a.signatureVerified,false);assert.equal(a.rootVerified,false);await assert.rejects(inspectApk(new File(['invalid'],'bad.apk')));});
test('standard release filtering rejects spoofed variants and invalid checksums',()=>{
 const prefix='https://github.com/KernelSU-Next/KernelSU-Next/releases/download/v1/';
 const sha='a'.repeat(64);
 const r=normalizeRelease({tag_name:'v1',assets:[{name:'standard.apk',browser_download_url:prefix+'standard.apk',digest:'sha256:'+sha},{name:'spoofed.apk',browser_download_url:prefix+'spoofed.apk',digest:'sha256:'+sha},{name:'bad.apk',browser_download_url:prefix+'bad.apk',digest:'bad'}]},'next');
 assert.equal(r.assets.length,2);assert.equal(r.assets[1].digest,null);
 assert.equal(matchReleaseAsset({sha256:sha},r).name,'standard.apk');
 assert.equal(matchReleaseAsset({sha256:'b'.repeat(64)},r),null);
 assert.throws(()=>normalizeRelease({tag_name:'beta',prerelease:true},'next'));
});
test('missing stable release is explicit and never silently substitutes another source',async()=>{
 await assert.rejects(latestRelease('kowsu',undefined,async()=>new Response('{}',{status:404})),/No stable published release found for KowSU/);
});
