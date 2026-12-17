// Bounds keep the entire JSON publication comfortably below the function body limit.
// Each uploaded image is re-encoded locally; SVG and executable file types are never accepted.
export const IMAGE_LIMITS={product:80*1024,hero:140*1024,logo:55*1024} as const;
export const MAX_PUBLISH_BYTES=3_900_000;
export type ImageKind=keyof typeof IMAGE_LIMITS;
const IMAGE_RE=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
export function parseImage(value:unknown,kind:ImageKind){
 if(typeof value!=='string'||value.length>Math.ceil(IMAGE_LIMITS[kind]/3)*4+40)return null;
 const m=IMAGE_RE.exec(value);
 if(!m||m[2].length%4!==0)return null;
 const padding=m[2].endsWith('==')?2:m[2].endsWith('=')?1:0;
 const size=m[2].length/4*3-padding;
 if(size<12||size>IMAGE_LIMITS[kind])return null;
 // Check magic bytes from the encoded header, rather than trusting the MIME label.
 try{
  const head=atob(m[2].slice(0,24));
  const bytes=Array.from(head,c=>c.charCodeAt(0));
  const valid=m[1]==='png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':m[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:head.slice(0,4)==='RIFF'&&head.slice(8,12)==='WEBP';
  if(!valid)return null;
 }catch{return null}
 return {mime:'image/'+m[1],ext:m[1]==='jpeg'?'jpg':m[1],data:m[2],size};
}
export function validImage(value:unknown,kind:ImageKind){
 if(value==='')return true;
 if(typeof value!=='string')return false;
 if(parseImage(value,kind))return true;
 // Legacy published drafts and the example catalog may still use HTTPS images.
 try{return value.length<1800&&/^https:\/\//i.test(value)&&new URL(value).protocol==='https:'}catch{return false}
}
export function displayImage(value:unknown){
 if(typeof value!=='string')return '';
 // Only image data, HTTPS legacy demo images, or known asset paths produced by our publisher.
 if(/^\/assets\/(?:logo|cover|product-[1-9][0-9]*)\.(?:jpg|png|webp)$/.test(value))return value;
 return validImage(value,'hero')?value:'';
}
export function imagePayloadSize(value:unknown){return new TextEncoder().encode(JSON.stringify(value)).length}
