import {accessSync, constants, readdirSync, statSync} from 'node:fs';
import {join, delimiter} from 'node:path';
import {forks} from '../src/forks.mjs';
import {reviewedSources} from './reviewed-sources.mjs';

function executable(path) {
  try {if(!statSync(path).isFile())return false;accessSync(path,constants.X_OK);return true;}catch{return false;}
}
function directory(path) {
  try{return Boolean(path)&&statSync(path).isDirectory();}catch{return false;}
}

export function workerPreflight(env=process.env, runtime={platform:process.platform,arch:process.arch}, fs={executable,directory,readdir:readdirSync}) {
  const sdk=env.ANDROID_HOME||env.ANDROID_SDK_ROOT;
  const ndk=env.ANDROID_NDK_HOME||env.ANDROID_NDK_ROOT;
  const reviewed=reviewedSources(env.MANAGER_SDK_REVIEWED_COMMITS);
  const command=name=>(env.PATH||'').split(delimiter).filter(Boolean).some(path=>fs.executable(join(path,name)));
  let androidTools=false;
  try {androidTools=Boolean(sdk)&&fs.readdir(join(sdk,'build-tools')).some(v=>/^\d+\.\d+\.\d+$/.test(v)&&['aapt','apksigner'].every(n=>fs.executable(join(sdk,'build-tools',v,n))));}catch{}
  const common=[
    {id:'platform',label:'Linux x86_64 runner',ok:runtime.platform==='linux'&&runtime.arch==='x64'},
    {id:'sdk',label:'Android SDK directory',ok:fs.directory(sdk)},
    {id:'ndk',label:'Android NDK directory',ok:fs.directory(ndk)},
    {id:'android-tools',label:'Android APK tools',ok:androidTools},
    ...['git','java','keytool','python3','bash','rustup','cargo'].map(name=>({id:name,label:name,ok:command(name)}))
  ];
  const frameworks=Object.fromEntries(forks.map(fork=>{
    const checks=[...common,{id:'adapter',label:'Native build adapter available',ok:fork.customBuild},{id:'reviewed',label:'Approved source configured',ok:reviewed.some(entry=>entry.framework===fork.id)}];
    if(fork.id==='next')checks.push(...['clang','cross','docker'].map(name=>({id:name,label:name,ok:command(name)})));
    return [fork.id,{ready:checks.every(c=>c.ok),checks}];
  }));
  return {ready:Object.values(frameworks).some(x=>x.ready),frameworks,reason:common.some(c=>!c.ok)?'Worker prerequisites are missing. See worker diagnostics.':!reviewed.length?'No owner-reviewed source versions configured.':undefined};
}

if(process.argv[1]?.endsWith('/preflight.mjs')) {
  const result=workerPreflight();
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(!result.ready)process.exitCode=1;
}
