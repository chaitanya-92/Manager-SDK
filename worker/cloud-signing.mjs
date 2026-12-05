import {createCipheriv,createDecipheriv,randomBytes,X509Certificate} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {signUnsignedApk,requireUnsignedZip} from './apk-signing.mjs';

const exec=promisify(execFile);
const packagePattern=/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
function packageId(id){if(typeof id!=='string'||id.length>255||!packagePattern.test(id))throw Error('Invalid application ID');return id;}
function masterKey(value){if(typeof value!=='string'||!/^[a-f0-9]{64}$/i.test(value))throw Error('Signing master key must be 32 random bytes in hexadecimal');return Buffer.from(value,'hex');}
function aad(id){return Buffer.from('rootlab-android-signing-v1:'+packageId(id));}
export function sealIdentity(id,identity,key){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(aad(id));
 const ciphertext=Buffer.concat([cipher.update(JSON.stringify(identity),'utf8'),cipher.final()]);
 return {v:1,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')};
}
export function openIdentity(id,sealed,key){
 if(sealed?.v!==1)throw Error('Unknown signing envelope version');
 const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(sealed.iv,'base64'));
 decipher.setAAD(aad(id));decipher.setAuthTag(Buffer.from(sealed.tag,'base64'));
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(sealed.ciphertext,'base64')),decipher.final()]).toString('utf8'));
}
export async function generateAndroidIdentity(){
 const dir=await mkdtemp(join(tmpdir(),'android-signing-'));
 const pass=randomBytes(32).toString('hex'),alias='android-release';
 const key=join(dir,'private.pem'),cert=join(dir,'certificate.pem'),p12=join(dir,'release.p12');
 const env={PATH:process.env.PATH||'/usr/bin:/bin'};
 try{
  await exec('openssl',['req','-x509','-newkey','rsa:3072','-nodes','-sha256','-days','10000','-subj','/CN=Android Release Signing','-keyout',key,'-out',cert],{env,timeout:30000,maxBuffer:65536});
  await exec('openssl',['pkcs12','-export','-inkey',key,'-in',cert,'-out',p12,'-name',alias,'-passout','env:ROOTLAB_P12_PASSWORD'],{env:{...env,ROOTLAB_P12_PASSWORD:pass},timeout:30000,maxBuffer:65536});
  return {format:'PKCS12',alias,password:pass,keystore:(await readFile(p12)).toString('base64'),certificate:await readFile(cert,'utf8')};
 }catch{throw Error('Android signing identity generation failed');}
 finally{await rm(dir,{recursive:true,force:true});}
}
function publicIdentity(id,identity){
 if(identity.format!=='PKCS12'||identity.alias!=='android-release'||!identity.keystore||!/^[a-f0-9]{64}$/.test(identity.password))throw Error('Invalid stored signing identity');
 const cert=new X509Certificate(identity.certificate);
 return {applicationId:id,format:identity.format,alias:identity.alias,certificateSha256:cert.fingerprint256.replaceAll(':','').toLowerCase(),certificate:cert.toString(),validTo:cert.validTo};
}
export function createSigningService({repository,secret,generate=generateAndroidIdentity}){
 const key=masterKey(secret);
 const pending=new Map();
 async function ensure(id){
  packageId(id);
  if(pending.has(id))return pending.get(id);
  const task=(async()=>{
   let row=await repository.get(id);
   let created=false;
   if(!row){
    const identity=await generate();publicIdentity(id,identity);
    const inserted=await repository.insert(id,sealIdentity(id,identity,key));
    created=Boolean(inserted);
    row=inserted||await repository.get(id);
    if(!row)throw Error('Signing identity persistence could not be confirmed');
   }
   // Authenticate the existing envelope before returning metadata; never replace unreadable keys.
   return {...publicIdentity(id,openIdentity(id,row.sealed,key)),created};
  })();
  pending.set(id,task);
  try{return await task;}finally{pending.delete(id);}
 }
 async function signApk(id,bytes){
  packageId(id);requireUnsignedZip(bytes);
  const row=await repository.get(id);
  if(!row)throw Error('Create a signing identity first.');
  const identity=openIdentity(id,row.sealed,key);
  return signUnsignedApk(id,bytes,identity,publicIdentity(id,identity).certificateSha256);
 }
 return {ensure,signApk};
}
export function createSigningRepository(url,key,request=fetch){
 const base=new URL(url);
 if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co')||base.pathname!=='/'||base.username||base.password||base.port||base.search||base.hash||!key)throw Error('Invalid signing storage configuration');
 const headers={apikey:key,'Content-Type':'application/json',...(!key.startsWith('sb_secret_')?{Authorization:'Bearer '+key}:{})};
 async function call(query,options={}){
  const res=await request(base.origin+'/rest/v1/manager_sdk_signing_identities'+query,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Signing storage unavailable ('+res.status+')');
  return res.json();
 }
 return {
  async get(id){const rows=await call('?select=sealed&package_id=eq.'+encodeURIComponent(packageId(id))+'&limit=1');return rows[0]||null;},
  async insert(id,sealed){const rows=await call('?on_conflict=package_id&select=sealed',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({package_id:packageId(id),sealed})});return rows[0]||null;}
 };
}
export function configuredSigning(env=process.env){
 if(!env.ROOTLAB_SIGNING_MASTER_KEY)return null;
 return createSigningService({secret:env.ROOTLAB_SIGNING_MASTER_KEY,repository:createSigningRepository(env.SUPABASE_URL,env.SUPABASE_SERVER_KEY)});
}
