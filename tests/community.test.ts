import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../server/manage.ts';
import {communityPublication} from '../server/community.ts';

const team='team_test';
function project(id='prj_shop',name='tienda-ejemplo',meta:any={mercadoSimple:'public-v2',publisherFingerprint:'private'}){
 const deployment={id:'dpl_live',projectId:id,createdAt:Date.UTC(2026,0,1),readyState:'READY',target:'production',alias:[name+'.vercel.app'],meta};
 return {id,name,accountId:team,latestDeployments:[deployment],targets:{production:{...deployment,meta:undefined}}};
}
test('identificación colectiva: producción actual, marcas v2 y v3, equipo y datos mínimos',()=>{
 const legacy=communityPublication(project(),team);
 assert.deepEqual(legacy,{projectId:'prj_shop',deploymentId:'dpl_live',slug:'tienda-ejemplo',title:'Tienda Ejemplo',createdAt:'2026-01-01T00:00:00.000Z',url:'https://tienda-ejemplo.vercel.app',state:'READY'});
 assert.equal(communityPublication(project('prj_new','tienda-nueva',{mercadoSimple:'community-v3',storeSlug:'tienda-nueva',storeTitle:'Tienda Ñ',publisherFingerprint:'private'}),team)?.title,'Tienda Ñ');
 assert.equal(communityPublication(project('prj_portfolio','portfolio',{}),team),null);
 assert.equal(communityPublication({...project(),accountId:'team_other'},team),null);
 assert.equal(communityPublication(project('prj_new','tienda-nueva',{mercadoSimple:'community-v3',storeSlug:'different'}),team),null);
 assert.equal(communityPublication({...project(),targets:{production:{id:'dpl_unrelated'}}},team),null);
 assert.equal(communityPublication({...project(),targets:{production:{...project().targets.production,alias:[]}}},team)?.state,'DOMAIN_PENDING');
});

test('API colectiva pública: paginación, aislamiento y eliminación verificada (Vercel simulado)',async t=>{
 const previous={...process.env};const original=globalThis.fetch;
 Object.assign(process.env,{VERCEL_TOKEN:'fake-token',VERCEL_TEAM_ID:team,RECEIPT_SECRET:'test-only-secret-'.repeat(4)});
 const calls:string[]=[];
 let live:any=project();
 let pageError=false;
 globalThis.fetch=async(input,options)=>{
  const url=new URL(String(input));const method=options?.method||'GET';calls.push(method+' '+url.pathname);
  assert.equal(url.searchParams.get('teamId'),team);
  let data:any,status=200;
  if(url.pathname==='/v9/projects') {
   if(pageError){status=500;data={error:{message:'simulated'}}}
   else if(url.searchParams.has('from'))data={projects:[project('prj_new','tienda-nueva',{mercadoSimple:'community-v3',storeSlug:'tienda-nueva',storeTitle:'Tienda Ñ'})],pagination:{next:null}};
   else data={projects:[project(),project('prj_other','portfolio',{})],pagination:{next:123}};
  }else if(url.pathname.startsWith('/v9/projects/')&&method==='GET')data=live;
  else if(url.pathname==='/v9/projects/prj_shop'&&method==='DELETE')data={};
  else throw new Error('Unexpected call');
  return new Response(JSON.stringify(data),{status});
 };
 async function invoke(body:any){
  let status=0,payload:any;
  const res={setHeader(){},status(n:number){status=n;return res},json(data:unknown){payload=data}};
  await handler({method:'POST',body},res);return {status,body:payload};
 }
 const deletion={action:'deleteCommunity',projectId:'prj_shop',deploymentId:'dpl_live',slug:'tienda-ejemplo'};
 try{
  await t.test('listado común sin token incluye solo tiendas marcadas y todas las páginas',async()=>{
   calls.length=0;const r=await invoke({action:'listCommunity'});
   assert.equal(r.status,200);assert.equal(r.body.publications.length,2);assert.equal(calls.length,2);
   assert.ok(r.body.publications.some((p:any)=>p.title==='Tienda Ñ'));
   assert.ok(r.body.publications.every((p:any)=>!('token' in p)&&!('meta' in p)&&!('publisherFingerprint' in p)));
  });
  await t.test('fallo de Vercel no se comunica como lista vacía',async()=>{
   pageError=true;assert.equal((await invoke({action:'listCommunity'})).status,502);pageError=false;
  });
  await t.test('eliminación pública confirma identidad exacta y llama solo al proyecto permitido',async()=>{
   calls.length=0;
   assert.deepEqual(await invoke(deletion),{status:200,body:{deleted:true}});
   assert.deepEqual(calls,['GET /v9/projects/prj_shop','DELETE /v9/projects/prj_shop']);
  });
  await t.test('rechaza proyecto no marcado, otro equipo, ID inválido y datos obsoletos sin DELETE',async()=>{
   calls.length=0;
   live=project('prj_shop','tienda-ejemplo',{});assert.equal((await invoke(deletion)).status,403);
   live={...project(),accountId:'team_other'};assert.equal((await invoke(deletion)).status,403);
   live=project();assert.equal((await invoke({...deletion,projectId:'../portfolio'})).status,400);
   assert.equal((await invoke({...deletion,deploymentId:'dpl_old'})).status,409);
   assert.equal((await invoke({...deletion,slug:'otra-tienda'})).status,409);
   assert.ok(calls.every(c=>c.startsWith('GET')));
  });
 }finally{globalThis.fetch=original;for(const v of ['VERCEL_TOKEN','VERCEL_TEAM_ID','RECEIPT_SECRET']){if(previous[v]===undefined)delete process.env[v];else process.env[v]=previous[v]}}
});
