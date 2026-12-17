import type {CommunityPublication} from '../shared/store.ts';

export const COMMUNITY_MARKERS = new Set(['public-v2','community-v3']);
export const validProjectId = (value:unknown):value is string => typeof value==='string' && /^prj_[A-Za-z0-9]+$/.test(value);
export const validDeploymentId = (value:unknown):value is string => typeof value==='string' && /^dpl_[A-Za-z0-9]+$/.test(value);
const validSlug = (value:unknown):value is string => typeof value==='string' && /^[a-z0-9][a-z0-9-]{1,53}[a-z0-9]$/.test(value) && !value.includes('--');
const isMarker = (meta:any)=>COMMUNITY_MARKERS.has(meta?.mercadoSimple);

// Vercel is the registry. Only metadata on the relevant production deployment,
// written by the publisher with its server-side credential, can identify a shop.
// Never accept a project name, metadata or URL asserted by the browser.
export function communityPublication(project:any,teamId:string):CommunityPublication|null{
 if(!project||project.accountId!==teamId||!validProjectId(project.id)||!validSlug(project.name))return null;
 const slug=project.name;
 const latest=Array.isArray(project.latestDeployments)?project.latestDeployments:[];
 const production=project.targets?.production;
 let snapshot:any;
 if(production && validDeploymentId(production.id)){
  const matching=latest.find((d:any)=>d?.id===production.id);
  snapshot={...matching,...production,meta:production.meta?.mercadoSimple?production.meta:matching?.meta};
 }else{
  // A brand-new deployment can be queued before targets.production exists.
  snapshot=latest.find((d:any)=>d?.target==='production');
 }
 if(!snapshot||!validDeploymentId(snapshot.id)||!isMarker(snapshot.meta))return null;
 if(snapshot.meta.mercadoSimple==='community-v3'&&snapshot.meta.storeSlug!==slug)return null;
 if(snapshot.projectId&&snapshot.projectId!==project.id)return null;
 const created=new Date(snapshot.createdAt??project.createdAt);
 if(!Number.isFinite(created.valueOf()))return null;
 const displayTitle=snapshot.meta.storeTitle;
 const title=typeof displayTitle==='string'&&displayTitle.trim()&&displayTitle.length<=65
  ? displayTitle : slug.split('-').map((s:string)=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ');
 const alias=slug+'.vercel.app';
 let state=typeof snapshot.readyState==='string'?snapshot.readyState:'QUEUED';
 if(state==='READY'&&!(Array.isArray(snapshot.alias)&&snapshot.alias.includes(alias)))state='DOMAIN_PENDING';
 // Expose ONLY these fields. Do not return meta, user IDs, fingerprints, keys or receipts.
 return {projectId:project.id,deploymentId:snapshot.id,slug,title,createdAt:created.toISOString(),url:'https://'+alias,state};
}
