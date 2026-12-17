import {IMAGE_LIMITS,parseImage,type ImageKind} from '../shared/images.ts';
const MAX_ORIGINAL=18*1024*1024;
const inputTypes=['image/jpeg','image/png','image/webp','image/gif','image/bmp','image/avif','image/heic','image/heif'];
const dimensions={product:1000,hero:1600,logo:600};
export async function compressImage(file:File,kind:ImageKind):Promise<string>{
 if(!inputTypes.includes(file.type)&&!(/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)&&!file.type))throw new Error('Seleccioná una imagen JPG, PNG, WebP u otro formato de foto compatible. No se admiten SVG.');
 if(file.size>MAX_ORIGINAL)throw new Error('El archivo supera los 18 MB. Elegí una imagen más pequeña.');
 const objectUrl=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=objectUrl;
  await img.decode().catch(()=>{throw new Error('No pudimos abrir esta imagen. Probá con JPG, PNG o WebP.')});
  if(!img.naturalWidth||!img.naturalHeight)throw new Error('La imagen no tiene dimensiones válidas.');
  let scale=Math.min(1,dimensions[kind]/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('No se pudo preparar la imagen.');
  for(let round=0;round<7;round++){
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.9,.78,.65,.53,.43]){
    // WebP retains transparency in logos and keeps photos light.
    let encoded=canvas.toDataURL('image/webp',quality);
    if(!encoded.startsWith('data:image/webp')){encoded=canvas.toDataURL('image/png');if(parseImage(encoded,kind))return encoded;ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';encoded=canvas.toDataURL('image/jpeg',quality);}
    if(parseImage(encoded,kind))return encoded;
   }
   scale*=.76;
  }
  throw new Error('No pudimos reducir la imagen al tamaño admitido. Probá con otra foto.');
 }finally{URL.revokeObjectURL(objectUrl)}
}
