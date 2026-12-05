import { getFork } from './forks.mjs';

export function suggestPackage(name) {
  const slug=String(name??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,48);
  if (!slug) return '';
  return 'com.rootlab.' + (/^[a-z]/.test(slug)?slug:'app'+slug);
}

export function updateBranding(config, key, value) {
  const current=getFork(config.framework);
  if (key==='framework') {
    const target=getFork(value);
    const automatic=!config.package||config.package===suggestPackage(config.name)||config.package===current.applicationId;
    return {...config,framework:value,commit:'',package:target.applicationId||(automatic?suggestPackage(config.name):config.package)};
  }
  if (key==='name') {
    const automatic=!config.package||config.package===suggestPackage(config.name);
    return {...config,name:value,package:current.applicationId||(automatic?suggestPackage(value):config.package)};
  }
  if (key==='package' && current.applicationId) return {...config,package:current.applicationId};
  return {...config,[key]:value};
}

export const logoPresets=Object.freeze([
  {id:'nova',name:'Nova',background:'#153b32',foreground:'#a5f3d2',path:'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z'},
  {id:'shield',name:'Shield',background:'#19334f',foreground:'#b3dcff',path:'M12 3 L20 6 L20 12 Q20 18 12 22 Q4 18 4 12 L4 6 Z M8 12 L11 15 L16 9'},
  {id:'orbit',name:'Orbit',background:'#32234f',foreground:'#ded1ff',path:'M12 8 A4 4 0 1 0 12 16 A4 4 0 1 0 12 8 M3 12 A9 5 0 1 0 21 12 A9 5 0 1 0 3 12'},
  {id:'bolt',name:'Bolt',background:'#48351e',foreground:'#ffe0a1',path:'M14 2 L5 13 L11 13 L10 22 L19 10 L13 10 Z'},
  {id:'hex',name:'Hex',background:'#233a40',foreground:'#b5eff6',path:'M12 2 L21 7 L21 17 L12 22 L3 17 L3 7 Z M12 7 L16 9.5 L16 14.5 L12 17 L8 14.5 L8 9.5 Z'},
  {id:'peak',name:'Peak',background:'#4a2938',foreground:'#ffd0e1',path:'M3 19 L10 5 L14 13 L17 8 L22 19 Z M8 19 L12 12'}
].map(Object.freeze));

export function presetPng(preset) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Logo rendering is unavailable.');
  context.fillStyle=preset.background;
  context.fillRect(0,0,256,256);
  context.save();
  context.translate(32,32);
  context.scale(8,8);
  context.strokeStyle=preset.foreground;
  context.lineWidth=1.55;
  context.lineCap='round';
  context.lineJoin='round';
  context.stroke(new Path2D(preset.path));
  context.restore();
  return canvas.toDataURL('image/png');
}
