import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {cleanProject} from './project-store.mjs';
import {requireUnsignedZip} from './apk-signing.mjs';
const exec=promisify(execFile);
const framework='/usr/share/android-framework-res/framework-res.apk';

// Dedicated package namespace prevents a preview from replacing a real manager.
export function previewPackage(id){
 return 'org.rootlab.preview.p'+createHash('sha256').update(id).digest('hex').slice(0,32);
}
export function previewName(name){
 const normalized=String(name).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
 if(!normalized)throw Error('Preview name is empty');
 return 'Preview - '+normalized;
}
function xml(value){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');}
const activity=
'.class public final Lorg/rootlab/preview/PreviewActivity;\n'+
'.super Landroid/app/Activity;\n'+
'.method public constructor <init>()V\n'+
'  .locals 0\n'+
'  invoke-direct {p0}, Landroid/app/Activity;-><init>()V\n'+
'  return-void\n'+
'.end method\n'+
'.method protected onCreate(Landroid/os/Bundle;)V\n'+
'  .locals 2\n'+
'  invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V\n'+
'  new-instance v0, Landroid/widget/TextView;\n'+
'  invoke-direct {v0, p0}, Landroid/widget/TextView;-><init>(Landroid/content/Context;)V\n'+
'  const-string v1, "Branding preview only. No root access or manager functionality."\n'+
'  invoke-virtual {v0, v1}, Landroid/widget/TextView;->setText(Ljava/lang/CharSequence;)V\n'+
'  const/16 v1, 17\n'+
'  invoke-virtual {v0, v1}, Landroid/widget/TextView;->setGravity(I)V\n'+
'  invoke-virtual {p0, v0}, Landroid/app/Activity;->setContentView(Landroid/view/View;)V\n'+
'  return-void\n'+
'.end method\n';
async function run(tool,args,cwd){
 return exec(tool,args,{cwd,timeout:20000,maxBuffer:1024*1024,env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C',JAVA_TOOL_OPTIONS:'-Xmx128m'}});
}
export async function compileBrandingPreview(raw){
 const config=cleanProject(raw),id=previewPackage(config.package),label=previewName(config.name);
 const dir=await mkdtemp(join(tmpdir(),'rootlab-preview-'));
 try{
  const manifest=join(dir,'AndroidManifest.xml'),rawApk=join(dir,'raw.apk'),aligned=join(dir,'aligned.apk');
  let icon='';
  if(config.logo){
   const png=Buffer.from(config.logo.slice('data:image/png;base64,'.length),'base64');
   if(png.length<33||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||png.toString('ascii',12,16)!=='IHDR'||png.readUInt32BE(16)<1||png.readUInt32BE(20)<1||png.readUInt32BE(16)>512||png.readUInt32BE(20)>512)throw Error('Preview logo must be a PNG up to 512 x 512');
   await mkdir(join(dir,'res','drawable'),{recursive:true});
   await writeFile(join(dir,'res','drawable','preview_icon.png'),png,{mode:0o600});
   icon=' android:icon="@drawable/preview_icon"';
  }
  // XML escaping protects the manifest; no user-supplied code is compiled.
  const text='<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="'+id+'" android:versionCode="1" android:versionName="1.0"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="29"/><application android:label="'+xml(label)+'" android:allowBackup="false" android:debuggable="false"'+icon+'><activity android:name="org.rootlab.preview.PreviewActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>';
  await writeFile(manifest,text,{mode:0o600});
  await writeFile(join(dir,'PreviewActivity.smali'),activity,{mode:0o600});
  await run('smali',['assemble',join(dir,'PreviewActivity.smali'),'-o',join(dir,'classes.dex')],dir);
  await run('aapt',['package','-f','-M',manifest,'-I',framework,...(icon?['-S',join(dir,'res')]:[]),'-F',rawApk],dir);
  await run('aapt',['add',rawApk,'classes.dex'],dir);
  await run('zipalign',['-f','4',rawApk,aligned],dir);
  const bytes=await readFile(aligned);
  requireUnsignedZip(bytes);
  const {stdout}=await run('aapt',['dump','badging',aligned],dir);
  if(!stdout.includes("package: name='"+id+"'")||/^uses-permission/m.test(stdout)||!stdout.includes("launchable-activity: name='org.rootlab.preview.PreviewActivity'"))throw Error('Preview validation failed');
  return {applicationId:id,bytes};
 }finally{await rm(dir,{recursive:true,force:true});}
}
