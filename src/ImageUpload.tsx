import React,{useId,useRef,useState,useEffect} from 'react';
import {compressImage} from './upload.ts';
import {displayImage,parseImage,type ImageKind} from '../shared/images.ts';
type Props={label:string;kind:ImageKind;value:string;onChange:(value:string)=>void;onProcessing:(change:number)=>void;hint?:string};
export function ImageUpload({label,kind,value,onChange,onProcessing,hint}:Props){
 const id=useId(),ref=useRef<HTMLInputElement>(null),alive=useRef(true),working=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[over,setOver]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const handle=async(file?:File)=>{
  if(!file||working.current)return;working.current=true;setBusy(true);setError('');onProcessing(1);
  try{const data=await compressImage(file,kind);if(alive.current){onChange(data);setError('')}}
  catch(e){if(alive.current)setError((e as Error).message)}
  finally{working.current=false;if(alive.current)setBusy(false);onProcessing(-1);if(ref.current)ref.current.value=''}
 };
 const image=displayImage(value);
 const parsed=parseImage(value,kind);
 return <div className="field image-field">
  <span id={id}>{label}</span>
  <div className={'upload-zone '+(over?'drag-over ':'')+(image?'has-image':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);void handle(e.dataTransfer.files[0])}}>
   {image?<div className={'upload-thumb '+kind}><img src={image} alt={'Vista previa: '+label}/></div>:<span className="upload-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 16v4h16v-4M12 3v12M7 8l5-5 5 5"/></svg></span>}
   <div className="upload-details"><strong>{busy?'Preparando imagen…':image?parsed?'Imagen cargada':'Imagen de ejemplo':'Elegí una imagen'}</strong>
    <small>{busy?'Optimizando para tu tienda':image?parsed?Math.ceil(parsed.size/1024)+' KB · lista para publicar':'Podés reemplazarla por un archivo propio':'JPG, PNG o WebP · hasta 18 MB'}</small>
    <div className="upload-actions">
     <button type="button" className="upload-button" aria-label={(image?'Reemplazar ':'Subir ')+label} disabled={busy} onClick={()=>ref.current?.click()}>{image?'Reemplazar imagen':'Subir imagen'}</button>
     {image&&<button type="button" className="remove-image" disabled={busy} onClick={()=>{onChange('');setError('')}}>Quitar</button>}
    </div>
   </div>
   <input id={id+'-file'} ref={ref} type="file" accept="image/*" aria-labelledby={id} className="file-input" onChange={e=>void handle(e.currentTarget.files?.[0])}/>
  </div>
  {hint&&<small>{hint}</small>}{error&&<div className="upload-error" role="alert">{error}</div>}
 </div>
}
