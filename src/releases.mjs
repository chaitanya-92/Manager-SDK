import {getFork} from './forks.mjs';

export function releaseEndpoint(framework) {
 return 'https://api.github.com/repos/'+getFork(framework).repository+'/releases/latest';
}

export function normalizeRelease(data,framework) {
 const repository=getFork(framework).repository;
 const tag=typeof data?.tag_name==='string'?data.tag_name:'';
 if(!tag||tag.length>200||data.draft||data.prerelease)throw new Error('No stable upstream release available.');
 const prefix='https://github.com/'+repository+'/releases/download/';
 const assets=(Array.isArray(data.assets)?data.assets:[]).filter(a=>{
  if(typeof a?.name!=='string'||!a.name.toLowerCase().endsWith('.apk')||/spoof/i.test(a.name)||typeof a.browser_download_url!=='string')return false;
  try{
   const url=new URL(a.browser_download_url);
   return url.href.startsWith(prefix)&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash;
  }catch{return false;}
 }).map(a=>({
  name:a.name,url:a.browser_download_url,
  digest:typeof a.digest==='string'&&/^sha256:[a-f0-9]{64}$/i.test(a.digest)?a.digest.toLowerCase():null
 }));
 return {tag,repository,releaseUrl:'https://github.com/'+repository+'/releases/tag/'+tag.split('/').map(encodeURIComponent).join('/'),assets};
}

export async function latestRelease(framework,signal,request=fetch) {
 const res=await request(releaseEndpoint(framework),{signal,headers:{Accept:'application/vnd.github+json'}});
 if(res.status===404)throw new Error('No stable published release found for '+getFork(framework).name+'. The source repository may exist, but the latest release is unavailable. No alternative source was selected.');
 if(!res.ok)throw new Error('GitHub release lookup failed: '+res.status);
 return normalizeRelease(await res.json(),framework);
}

export function matchReleaseAsset(apk,release) {
 if(!apk||!release||!/^[a-f0-9]{64}$/.test(apk.sha256||''))return null;
 return release.assets.find(a=>a.digest==='sha256:'+apk.sha256)||null;
}

export async function inspectApk(file) {
 if(!file.name.toLowerCase().endsWith('.apk'))throw new Error('Select an APK file.');
 if(file.size<4||file.size>200*1024*1024)throw new Error('APK must be between 4 bytes and 200 MB.');
 const buffer=await file.arrayBuffer();const bytes=new Uint8Array(buffer);
 if(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw new Error('Not a ZIP-format APK.');
 const hash=await crypto.subtle.digest('SHA-256',buffer);
 return {name:file.name,size:file.size,sha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''),signatureVerified:false,rootVerified:false};
}
