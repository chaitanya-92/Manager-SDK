import {mkdir,lstat,chmod,readFile,writeFile,mkdtemp,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';

async function entry(path){
 try{return await lstat(path);}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function privateDirectory(path){
 const s=await entry(path);
 if(!s?.isDirectory()||s.isSymbolicLink())throw new Error('Signing directory must be a real private directory.');
 await chmod(path,0o700);
}
async function loadIdentity(dir){
 const s=await entry(dir);
 if(!s)return null;
 await privateDirectory(dir);
 const key=join(dir,'client.p12'),passwordFile=join(dir,'password');
 const [k,p]=await Promise.all([entry(key),entry(passwordFile)]);
 if(!k?.isFile()||!p?.isFile()||k.isSymbolicLink()||p.isSymbolicLink()||!k.size)throw new Error('Incomplete signing identity: restore backup rather than generating a replacement.');
 await Promise.all([chmod(key,0o600),chmod(passwordFile,0o600)]);
 const pass=(await readFile(passwordFile,'utf8')).trim();
 if(!/^[a-f0-9]{64}$/.test(pass))throw new Error('Invalid signing identity password file; restore backup.');
 return {key,pass,alias:'manager'};
}

/** Persist an identity atomically; never replace an existing or incomplete key. */
export async function ensureSigningIdentity(root,id,generate){
 if(!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid signing identity ID');
 await mkdir(root,{recursive:true,mode:0o700});
 await privateDirectory(root);
 const dir=join(root,id),lock=join(root,id+'.lock');
 try{await mkdir(lock,{mode:0o700});}
 catch(e){if(e.code==='EEXIST')throw new Error('Signing identity locked; verify no build is running before recovering the lock.');throw e;}
 let stage;
 try{
  const existing=await loadIdentity(dir);
  if(existing)return existing;
  stage=await mkdtemp(join(root,'.staging-'));
  await privateDirectory(stage);
  const pass=randomBytes(32).toString('hex'),key=join(stage,'client.p12');
  await writeFile(join(stage,'password'),pass,{mode:0o600,flag:'wx'});
  await generate({key,pass,alias:'manager'});
  await loadIdentity(stage);
  if(await entry(dir))throw new Error('Signing identity appeared during creation; refusing to replace it.');
  await rename(stage,dir);
  stage=null;
  return await loadIdentity(dir);
 }finally{
  try{if(stage)await rm(stage,{recursive:true,force:true});}
  finally{await rm(lock,{recursive:true,force:true});}
 }
}
