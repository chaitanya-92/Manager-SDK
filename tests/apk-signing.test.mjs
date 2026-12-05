import test from 'node:test';
import assert from 'node:assert/strict';
import {requireUnsignedZip,verifiedFingerprint} from '../worker/apk-signing.mjs';
function fixture(names,block=false){
 const parts=[],central=[];let pos=0;
 for(const name of names){
  const n=Buffer.from(name),local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(n.length,26);
  parts.push(local,n);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(n.length,28);c.writeUInt32LE(pos,42);central.push(c,n);pos+=local.length+n.length;
 }
 if(block){const b=Buffer.from('APK Sig Block 42');parts.push(b);pos+=b.length;}
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(names.length,8);end.writeUInt16LE(names.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(pos,16);
 return Buffer.concat([...parts,directory,end]);
}
test('APK envelope rejects already-signed, invalid or duplicate entry inputs',()=>{
 assert.doesNotThrow(()=>requireUnsignedZip(fixture(['AndroidManifest.xml'])));
 assert.throws(()=>requireUnsignedZip(fixture(['AndroidManifest.xml'],true)),/signing block/);
 assert.throws(()=>requireUnsignedZip(fixture(['AndroidManifest.xml','META-INF/TEST.RSA'])),/signing files/);
 assert.throws(()=>requireUnsignedZip(fixture(['AndroidManifest.xml','AndroidManifest.xml'])),/duplicate/);
 assert.throws(()=>requireUnsignedZip(fixture(['classes.dex'])),/manifest missing/);
 assert.throws(()=>requireUnsignedZip(Buffer.from('garbage')));
});
test('only exactly one verified SHA256 signer is accepted',()=>{
 const line='Signer #1 certificate SHA-256 digest: '+'a'.repeat(64);
 assert.equal(verifiedFingerprint(line),'a'.repeat(64));
 assert.throws(()=>verifiedFingerprint('Verifies'));
 assert.throws(()=>verifiedFingerprint(line+'\n'+line.replace('#1','#2')));
});
