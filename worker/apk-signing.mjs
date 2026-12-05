import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const exec=promisify(execFile);
export const maxApkBytes=20*1024*1024;
export class ApkInputError extends Error {}

export function requireUnsignedZip(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<22||bytes.length>maxApkBytes||bytes.readUInt32LE(0)!==0x04034b50)throw new ApkInputError('Select a valid unsigned APK (maximum 20 MiB).');
 let eocd=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){
  if(bytes.readUInt32LE(i)===0x06054b50&&i+22+bytes.readUInt16LE(i+20)===bytes.length){eocd=i;break;}
 }
 if(eocd<0)throw new ApkInputError('Invalid APK ZIP directory.');
 const offset=bytes.readUInt32LE(eocd+16),size=bytes.readUInt32LE(eocd+12),entries=bytes.readUInt16LE(eocd+10);
 if(bytes.readUInt16LE(eocd+4)||bytes.readUInt16LE(eocd+6)||bytes.readUInt16LE(eocd+8)!==entries||!entries||entries===65535||offset<4||offset+size!==eocd)throw new ApkInputError('Unsupported APK ZIP format.');
 if(offset>=16&&bytes.subarray(offset-16,offset).equals(Buffer.from('APK Sig Block 42')))throw new ApkInputError('APK already has a signing block. Supply an unsigned build.');
 let pos=offset,manifest=false;
 const names=new Set();
 for(let i=0;i<entries;i++){
  if(pos+46>eocd||bytes.readUInt32LE(pos)!==0x02014b50)throw new ApkInputError('Invalid APK central directory.');
  const n=bytes.readUInt16LE(pos+28),extra=bytes.readUInt16LE(pos+30),comment=bytes.readUInt16LE(pos+32),end=pos+46+n+extra+comment;
  if(!n||end>eocd)throw new ApkInputError('Invalid APK entry.');
  const name=bytes.subarray(pos+46,pos+46+n).toString('utf8');
  if(names.has(name))throw new ApkInputError('APK contains duplicate entries.');
  names.add(name);
  if(name==='AndroidManifest.xml')manifest=true;
  if(/^META-INF\/(?:[^/]+\.(?:SF|RSA|DSA|EC)|SIG-[^/]+)$/i.test(name))throw new ApkInputError('APK already contains signing files. Supply an unsigned build.');
  pos=end;
 }
 if(pos!==eocd||!manifest)throw new ApkInputError('APK manifest missing or ZIP directory malformed.');
}
export function verifiedFingerprint(stdout){
 const matches=[...stdout.matchAll(/^Signer #(\d+) certificate SHA-256 digest:\s*([a-f0-9]{64})\s*$/gim)];
 if(matches.length!==1||matches[0][1]!=='1')throw Error('Expected exactly one verified APK signer');
 return matches[0][2].toLowerCase();
}
async function run(command,args,env={}){
 return exec(command,args,{timeout:30000,maxBuffer:2*1024*1024,env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C',LC_ALL:'C',JAVA_TOOL_OPTIONS:'-Xmx128m',...env}});
}
async function apkPackage(path){
 let out;
 try{out=(await run('aapt',['dump','badging',path])).stdout;}
 catch{throw new ApkInputError('APK manifest cannot be read by the installed Android tools.');}
 const id=out.match(/^package: name='([^']+)'/m)?.[1];
 if(!id)throw new ApkInputError('APK application ID not found.');
 return id;
}
/** Standard signing for already compiled, owner-supplied unsigned APKs. No engine edits. */
export async function signUnsignedApk(id,bytes,identity,expectedFingerprint){
 requireUnsignedZip(bytes);
 const dir=await mkdtemp(join(tmpdir(),'rootlab-apk-'));
 const input=join(dir,'unsigned.apk'),key=join(dir,'identity.p12'),output=join(dir,'signed.apk');
 try{
  await writeFile(input,bytes,{mode:0o600,flag:'wx'});
  if(await apkPackage(input)!==id)throw new ApkInputError('APK application ID does not match the saved project.');
  // Never realign or rewrite an already prepared APK. Build it with suitable alignment first.
  try{await run('zipalign',['-c','4',input]);}
  catch{throw new ApkInputError('APK is not zipaligned. Supply an aligned unsigned APK from your build system.');}
  await writeFile(key,Buffer.from(identity.keystore,'base64'),{mode:0o600,flag:'wx'});
  try{
   await run('apksigner',['sign','--ks',key,'--ks-type','PKCS12','--ks-key-alias',identity.alias,'--ks-pass','env:ROOTLAB_APK_PASSWORD','--key-pass','env:ROOTLAB_APK_PASSWORD','--out',output,input],{ROOTLAB_APK_PASSWORD:identity.password});
   const result=await run('apksigner',['verify','--verbose','--print-certs',output]);
   if(verifiedFingerprint(result.stdout)!==expectedFingerprint)throw Error('Signer mismatch');
   if(await apkPackage(output)!==id)throw Error('Package mismatch after signing');
   await run('zipalign',['-c','4',output]);
   const apk=await readFile(output);
   if(apk.length>maxApkBytes+1024*1024)throw Error('Output exceeds size limit');
   return {apk,certificateSha256:expectedFingerprint,sha256:createHash('sha256').update(apk).digest('hex')};
  }catch{throw Error('APK signing or verification failed. No artifact released.');}
 }finally{await rm(dir,{recursive:true,force:true});}
}
