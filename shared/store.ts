import {validImage,imagePayloadSize,MAX_PUBLISH_BYTES} from './images.ts';
export type Product = {id:string; name:string; description:string; category:string; price:number; image:string; stock:number};
export type Store = {title:string; slug:string; tagline:string; description:string; about:string; phone:string; address:string; email:string; currency:'ARS'|'USD'|'EUR'; color:string; logo?:string; heroImage:string; products:Product[]};
export type CommunityPublication = {projectId:string; deploymentId:string; slug:string; title:string; createdAt:string; url:string; state:string};
export type Receipt = CommunityPublication & {token:string};
export const blankProduct = ():Product => ({id:crypto.randomUUID(),name:'',description:'',category:'',price:0,stock:1,image:''});
export const blankStore = ():Store => ({title:'',slug:'',tagline:'',description:'',about:'',phone:'',address:'',email:'',currency:'ARS',color:'#34624b',logo:'',heroImage:'',products:[blankProduct()]});
export const slugify=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,55).replace(/-$/,'');
function str(v:unknown,max:number,required=true):v is string{return typeof v==='string'&&v.length<=max&&(!required||!!v.trim())}
export function validateStore(value:unknown):string[]{
 const s=value as Store;
 if(!s||typeof s!=='object')return ['Datos inválidos.'];
 const errors:string[]=[];
 if(!str(s.title,65))errors.push('Ingresá un nombre de tienda (hasta 65 caracteres).');
 if(typeof s.slug!=='string'|| !/^[a-z0-9][a-z0-9-]{1,53}[a-z0-9]$/.test(s.slug)||s.slug.includes('--'))errors.push('La URL debe tener entre 3 y 55 caracteres, letras minúsculas, números y guiones simples.');
 if(!str(s.tagline,100))errors.push('Ingresá el título principal.');
 if(!str(s.description,500))errors.push('Ingresá una descripción de la tienda.');
 if(!str(s.about,1000,false))errors.push('La información adicional debe tener hasta 1000 caracteres.');
 if(typeof s.phone!=='string'||!/^\+?[0-9\s()-]{8,24}$/.test(s.phone)||s.phone.replace(/\D/g,'').length<8||s.phone.replace(/\D/g,'').length>15)errors.push('Ingresá un número de WhatsApp válido, con código de país.');
 if(!str(s.address,200))errors.push('Ingresá una dirección o zona de entrega.');
 if(!str(s.email,150,false)||(s.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)))errors.push('El correo electrónico no es válido.');
 if(!['ARS','USD','EUR'].includes(s.currency))errors.push('Moneda inválida.');
 if(typeof s.color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color))errors.push('Color inválido.');
 if(!validImage(s.heroImage,'hero'))errors.push('La imagen de portada no tiene un formato o tamaño válido.');
 if(!validImage(s.logo??'','logo'))errors.push('El logo no tiene un formato o tamaño válido.');
 if(!Array.isArray(s.products)||s.products.length<1||s.products.length>30)errors.push('Agregá entre 1 y 30 productos.');
 else {const ids=new Set<string>();s.products.forEach((p,i)=>{if(!p||typeof p!=='object'||!str(p.id,80)||ids.has(p.id)||!str(p.name,100)||!str(p.description,400)||!str(p.category,50)||!Number.isFinite(p.price)||p.price<0||p.price>1e9||!Number.isInteger(p.stock)||p.stock<0||p.stock>100000||!validImage(p.image,'product'))errors.push('Revisá el nombre, categoría, descripción, precio, stock e imagen del producto '+(i+1)+'.'); if(p?.id)ids.add(p.id);});}
 if(imagePayloadSize({action:'publish',store:s})>MAX_PUBLISH_BYTES)errors.push('Las imágenes superan el tamaño total permitido. Reducí o reemplazá algunas fotos.');
 return errors;
}
const img=(id:string)=>'https://images.unsplash.com/'+id+'?auto=format&fit=crop&w=1150&q=85';
export const demoStore:Store={title:'Forma & Casa',slug:'forma-y-casa',tagline:'Pequeños detalles. Grandes espacios.',description:'Objetos cotidianos para transformar tu casa en un lugar que se sienta tuyo. Elegí tus favoritos y consultanos por WhatsApp.',about:'Una selección de objetos de diseño y materiales nobles para disfrutar cada día.',phone:'',address:'Buenos Aires, Argentina',email:'',currency:'ARS',color:'#37634d',heroImage:img('photo-1600210492486-724fe5c67fb0'),products:[
 {id:'1',name:'Jarrón Nube',description:'Cerámica orgánica de acabado mate.',category:'Decoración',price:18500,stock:8,image:img('photo-1578500494198-246f612d3b3d')},
 {id:'2',name:'Lámpara Alba',description:'Luz cálida para tus rincones favoritos.',category:'Iluminación',price:42500,stock:5,image:img('photo-1507473885765-e6ed057f782c')},
 {id:'3',name:'Silla Oliva',description:'Diseño natural, cómodo y atemporal.',category:'Muebles',price:89000,stock:3,image:img('photo-1503602642458-232111445657')},
 {id:'4',name:'Textil Bruma',description:'Texturas suaves y tonos naturales.',category:'Textiles',price:24000,stock:12,image:img('photo-1600369672770-985fd30004eb')}
]};
