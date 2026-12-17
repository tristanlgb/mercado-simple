import {createHmac,timingSafeEqual} from 'node:crypto';
import {validateStore,type Store,type Receipt,type CommunityPublication} from '../shared/store.ts';
import {communityPublication,validProjectId,validDeploymentId} from './community.ts';
import {MAX_PUBLISH_BYTES,imagePayloadSize} from '../shared/images.ts';
import {prepareStoreAssets} from './assets.ts';
import {renderStore} from '../shared/render.ts';
type Signed = Pick<Receipt,'projectId'|'deploymentId'|'slug'|'title'|'createdAt'>;
type Req={method?:string;body?:unknown;headers?:Record<string,string|string[]|undefined>};
type Res={status:(n:number)=>Res;json:(data:unknown)=>void;setHeader:(key:string,val:string)=>void};
const token=()=>process.env.VERCEL_TOKEN||'';
const secret=()=>process.env.RECEIPT_SECRET||'';
const configured=()=>Boolean(token()&&process.env.VERCEL_TEAM_ID&&secret().length>=32);
const safeEqual=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export function signReceipt(data:Signed, key=secret()){const encoded=Buffer.from(JSON.stringify(data)).toString('base64url');return encoded+'.'+createHmac('sha256',key).update(encoded).digest('base64url')}
export function verifyReceipt(value:unknown,key=secret()):Signed{if(typeof value!=='string'||value.length>3000)throw new Error('Clave de gestión inválida.');const [encoded,sig,extra]=value.split('.');if(!encoded||!sig||extra||!safeEqual(sig,createHmac('sha256',key).update(encoded).digest('base64url')))throw new Error('Clave de gestión inválida.');const data=JSON.parse(Buffer.from(encoded,'base64url').toString());if(!data.projectId?.startsWith('prj_')||!data.deploymentId?.startsWith('dpl_')||!/^[a-z0-9-]+$/.test(data.slug))throw new Error('Clave de gestión inválida.');return data}
class VercelError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status}}
async function vercel(path:string,method='GET',body?:unknown){const url=new URL('https://api.vercel.com'+path);if(process.env.VERCEL_TEAM_ID)url.searchParams.set('teamId',process.env.VERCEL_TEAM_ID);const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token(),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const raw=await r.text();let data:any={};try{data=raw?JSON.parse(raw):{}}catch{}if(!r.ok)throw new VercelError(r.status,data.error?.message||'Vercel respondió con un error ('+r.status+').');return data}
// The account owner controls this cap through a server-only environment variable.
const quotaLimit=()=>{const n=Number(process.env.MAX_STORES_PER_DAY||10);return Number.isInteger(n)&&n>=1&&n<=100?n:10};
const fingerprint=(req:Req)=>{const raw=req.headers?.['x-vercel-forwarded-for']||req.headers?.['x-real-ip']||'unknown';return createHmac('sha256',secret()).update(Array.isArray(raw)?raw[0]:raw).digest('hex').slice(0,32)};
const attempts=new Map<string,number>();let activePublications=0;
async function checkQuota(req:Req){const now=Date.now(),ip=fingerprint(req);for(const [k,v] of attempts)if(now-v>60_000)attempts.delete(k);if(attempts.has(ip))throw new VercelError(429,'Esperá un minuto antes de publicar otra tienda.');attempts.set(ip,now);
 const since=now-24*60*60*1000;let cursor:string|undefined;const recent=new Set<string>(),seenCursors=new Set<string>();
 // Count recent team projects, not optional deployment metadata. This conservatively includes manually-created projects.
 for(let i=0;i<20;i++){
  const data=await vercel('/v9/projects?limit=100'+(cursor?'&from='+encodeURIComponent(cursor):''));
  const rows=data.projects;if(!Array.isArray(rows))throw new VercelError(503,'No se pudo comprobar el límite de publicaciones.');
  for(const row of rows)if(typeof row.id==='string'&&Number(row.createdAt)>=since)recent.add(row.id);
  if(recent.size>=quotaLimit())throw new VercelError(429,'Se alcanzó el límite diario de creación de proyectos. Volvé a intentarlo mañana.');
  const next=data.pagination?.next;
  if(!next||rows.length<100)return ip;
  cursor=String(next);if(seenCursors.has(cursor))throw new VercelError(503,'No se pudo comprobar el límite de publicaciones.');seenCursors.add(cursor);
 }
 throw new VercelError(503,'No se pudo comprobar el límite de publicaciones.');
}
const result=(d:Signed,state:string):Receipt=>({...d,token:signReceipt(d),url:'https://'+d.slug+'.vercel.app',state});
async function listCommunity():Promise<CommunityPublication[]>{
 const rows:CommunityPublication[]=[];let cursor:string|undefined;const seen=new Set<string>();
 for(let i=0;i<20;i++){
  const page=await vercel('/v9/projects?limit=100'+(cursor?'&from='+encodeURIComponent(cursor):''));
  if(!Array.isArray(page.projects))throw new VercelError(503,'No se pudo consultar el catálogo colectivo.');
  for(const project of page.projects){
   const publication=communityPublication(project,process.env.VERCEL_TEAM_ID||'');
   if(publication&&!rows.some(r=>r.projectId===publication.projectId))rows.push(publication);
  }
  const next=page.pagination?.next;
  if(!next)return rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  cursor=String(next);if(seen.has(cursor))break;seen.add(cursor);
 }
 throw new VercelError(503,'No se pudo consultar el listado completo de la comunidad.');
}
async function currentCommunity(projectId:string){
 try {
  const project=await vercel('/v9/projects/'+encodeURIComponent(projectId));
  return project.id===projectId?communityPublication(project,process.env.VERCEL_TEAM_ID||''):null;
 }catch(e){if(e instanceof VercelError&&e.status===404)return null;throw e}
}

export default async function handler(req:Req,res:Res){
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({configured:configured()});
 if(req.method!=='POST')return res.status(405).json({error:'Método no permitido.'});
 if(!configured())return res.status(503).json({error:'El servicio de publicación todavía no está habilitado. Contactá al administrador.'});
 try{
   let body:any=req.body;if(typeof body==='string')body=JSON.parse(body);if(!body||typeof body!=='object'||imagePayloadSize(body)>MAX_PUBLISH_BYTES)return res.status(400).json({error:'Solicitud inválida o demasiado grande.'});
   if(body.action==='listCommunity'){
    return res.status(200).json({publications:await listCommunity()});
   }
   if(body.action==='deleteCommunity'){
    // Deliberately collaborative: no user registration or receipt is required.
    // Revalidate the live project and deployment before any destructive call.
    if(!validProjectId(body.projectId)||!validDeploymentId(body.deploymentId)||typeof body.slug!=='string')
     return res.status(400).json({error:'Solicitud de eliminación inválida.'});
    const publication=await currentCommunity(body.projectId);
    if(!publication)return res.status(403).json({error:'Este proyecto no pertenece a Mercado Simple o ya no existe.'});
    if(publication.deploymentId!==body.deploymentId||publication.slug!==body.slug)
     return res.status(409).json({error:'La publicación cambió. Actualizá el listado antes de eliminar.'});
    try{await vercel('/v9/projects/'+encodeURIComponent(publication.projectId),'DELETE')}catch(e){if(!(e instanceof VercelError&&e.status===404))throw e}
    console.info('Community publication deleted:',publication.projectId);
    return res.status(200).json({deleted:true});
   }
   if(body.action==='publish'){
    const store=body.store as Store,errors=validateStore(store);if(errors.length)return res.status(400).json({error:errors.join(' ')});
    if(activePublications>=1)return res.status(429).json({error:'Hay una publicación en curso. Intentá de nuevo en unos segundos.'});
    activePublications++;
    try{
    const ip=await checkQuota(req);
    // Explicitly create a new project. Never overwrite or deploy to an existing tenant.
    let project:any;
    try{project=await vercel('/v10/projects','POST',{name:store.slug,framework:null,ssoProtection:null,buildCommand:'',installCommand:'',outputDirectory:'.'});}
    catch(e){if(e instanceof VercelError&&e.status===409)return res.status(409).json({error:'Ese nombre ya está ocupado. Elegí otro nombre de URL.'});throw e;}
    try{
      const prepared=prepareStoreAssets(store);
      const html=renderStore(prepared.store,false);
      const deployment=await vercel('/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1','POST',{
       name:store.slug,project:project.id,target:'production',meta:{mercadoSimple:'community-v3',storeSlug:store.slug,storeTitle:store.title,publisherFingerprint:ip},
       files:[...prepared.files,{file:'index.html',data:html},{file:'vercel.json',data:JSON.stringify({framework:null,buildCommand:'',installCommand:'',outputDirectory:'.'})}],
       projectSettings:{framework:null,buildCommand:'',installCommand:'',outputDirectory:'.'}
      });
      const data:Signed={projectId:project.id,deploymentId:deployment.id,slug:store.slug,title:store.title,createdAt:new Date().toISOString()};
      // Verify selected alias in status before labelling as published.
      return res.status(201).json(result(data,'QUEUED'));
    }catch(e){try{await vercel('/v9/projects/'+encodeURIComponent(project.id),'DELETE')}catch{}throw e}
    } finally{activePublications--;}
   }
   if(body.action==='status'||body.action==='delete'){
    let data:Signed;try{data=verifyReceipt(body.token)}catch{return res.status(403).json({error:'Clave de gestión inválida o caducada.'})}
    if(body.action==='delete'){
      // The receipt authorizes only this newly-created project.
      try{await vercel('/v9/projects/'+encodeURIComponent(data.projectId),'DELETE')}catch(e){if(!(e instanceof VercelError&&e.status===404))throw e}
      return res.status(200).json({deleted:true});
    }
    const deployment=await vercel('/v13/deployments/'+encodeURIComponent(data.deploymentId));if(deployment.projectId&&deployment.projectId!==data.projectId)return res.status(403).json({error:'La publicación no corresponde a esta clave.'});
    let state=deployment.readyState||'QUEUED';
    if(state==='READY'){
      const chosen=data.slug+'.vercel.app';
      let aliases=await vercel('/v2/deployments/'+encodeURIComponent(data.deploymentId)+'/aliases');
      if(!aliases.aliases?.some((x:any)=>x.alias===chosen)){
       try{
        // Attempt the exact requested project domain only after the deploy is healthy.
        try{await vercel('/v10/projects/'+encodeURIComponent(data.projectId)+'/domains','POST',{name:chosen})}catch(e){if(!(e instanceof VercelError&&e.status===409))throw e}
        // Assignment can fail if a different project owns the domain; never move another project's alias.
        aliases=await vercel('/v2/deployments/'+encodeURIComponent(data.deploymentId)+'/aliases');
        state=aliases.aliases?.some((x:any)=>x.alias===chosen)?'READY':'DOMAIN_PENDING';
       }catch(e){state=e instanceof VercelError&&[400,403,409].includes(e.status)?'DOMAIN_UNAVAILABLE':'DOMAIN_PENDING'}
      }
    }
    return res.status(200).json(result(data,state));
   }
   return res.status(400).json({error:'Operación desconocida.'});
 }catch(e){const status=e instanceof VercelError?(e.status===429?429:e.status===409?409:e.status===503?503:502):500;console.error('Vercel deployment operation failed:',e instanceof VercelError?e.status:'internal');return res.status(status).json({error:e instanceof VercelError&&[429,503].includes(e.status)?e.message:'No se pudo completar la operación. El nombre puede estar ocupado o el servicio temporalmente no disponible.'})}
}
