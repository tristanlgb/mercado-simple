import {parseImage,type ImageKind} from '../shared/images.ts';
import type {Store} from '../shared/store.ts';
export type AssetFile={file:string;data:string;encoding:'base64'};
// Use server-assigned filenames; users cannot set a deployment path.
// Decode using Vercel's inline binary file encoding, not HTML text or remote links.
export function prepareStoreAssets(input:Store){
 const files:AssetFile[]=[];
 function save(value:string|undefined,name:string,kind:ImageKind){
  if(!value)return '';
  const image=parseImage(value,kind);
  if(!image){if(value.startsWith('data:'))throw new Error('Imagen de archivo inválida.');return value;}
  const file='assets/'+name+'.'+image.ext;
  files.push({file,data:image.data,encoding:'base64'});
  return '/'+file;
 }
 const store:Store={...input,logo:save(input.logo,'logo','logo'),heroImage:save(input.heroImage,'cover','hero'),products:input.products.map((p,i)=>({...p,image:save(p.image,'product-'+(i+1),'product')}))};
 return {store,files};
}
