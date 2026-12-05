import React, {useEffect, useRef, useState} from 'react';
import {Upload, Check} from 'lucide-react';
import {logoPresets, presetPng} from '../branding.mjs';
import {toast} from 'sonner';

export default function LogoPicker({value,onChange}) {
  const [presets,setPresets]=useState([]);
  const input=useRef(null);
  const pending=useRef(0);
  useEffect(()=>{
    try {setPresets(logoPresets.map(p=>({...p,png:presetPng(p)})));}
    catch(error){toast.error(error.message);}
    return ()=>{pending.current++;};
  },[]);
  useEffect(()=>{
    if(!value&&presets.length)onChange(presets[0].png);
  },[value,presets,onChange]);

  async function upload(event) {
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    const request=++pending.current;
    try {
      if(file.type!=='image/png'||file.size<100||file.size>512*1024)throw new Error('Choose a PNG from 100 bytes to 512 KiB.');
      const data=await file.arrayBuffer();
      const header=new DataView(data);
      const signature=new Uint8Array(data,0,8);
      if(![137,80,78,71,13,10,26,10].every((byte,i)=>signature[i]===byte)||header.getUint32(12)!==0x49484452)throw new Error('Invalid PNG header.');
      const width=header.getUint32(16),height=header.getUint32(20);
      if(width<64||height<64||width>2048||height>2048)throw new Error('Logo must be 64–2048 pixels in both dimensions.');
      const url=URL.createObjectURL(file);
      try {const image=new Image();image.src=url;await image.decode();}finally{URL.revokeObjectURL(url);}
      const png=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Unable to read logo.'));reader.readAsDataURL(file);});
      if(request===pending.current)onChange(png);
    } catch(error){if(request===pending.current)toast.error(error.message);}
  }
  return <div className="logo-picker">
    <div className="logo-picker-header"><label>Manager logo</label><small>Choose a preset or upload PNG</small></div>
    <div role="group" aria-label="Default manager logos" className="logo-grid">
      {presets.map(p=><button type="button" className={'logo-option '+(value===p.png?'logo-selected':'')} key={p.id} onClick={()=>{pending.current++;onChange(p.png);}} aria-pressed={value===p.png} aria-label={p.name}><img src={p.png} alt=""/><span>{p.name}</span>{value===p.png&&<Check className="logo-check" size={13}/>}</button>)}
    </div>
    <label className="upload" htmlFor="logo">{value?<img src={value} alt="Selected logo preview"/>:<Upload size={20}/>}<span>Upload custom PNG<small>64–2048 px · up to 512 KiB</small></span><input ref={input} id="logo" type="file" accept="image/png" onChange={upload}/></label>
  </div>;
}
