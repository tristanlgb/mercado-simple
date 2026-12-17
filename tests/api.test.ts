import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler, {signReceipt,verifyReceipt} from '../server/manage.ts';
import {demoStore} from '../shared/store.ts';

const store = {...demoStore,slug:'tienda-de-prueba',phone:'+54 9 11 1234 5678'};
const signed = {projectId:'prj_test',deploymentId:'dpl_test',slug:store.slug,title:store.title,createdAt:'2026-01-01T00:00:00Z'};
const key = 'test-only-secret-not-for-production'.repeat(2);
const vars = ['VERCEL_TOKEN','VERCEL_TEAM_ID','RECEIPT_SECRET','MAX_STORES_PER_DAY'] as const;
let ip = 0;

async function invoke(body:unknown, method='POST') {
  let status = 0, payload:any;
  const response = {setHeader(name:string,value:string){assert.equal(name,'Cache-Control');assert.equal(value,'no-store')},status(n:number){status=n;return response},json(data:unknown){payload=data}};
  await handler({method,body,headers:{'x-vercel-forwarded-for':'198.51.100.'+ ++ip}},response);
  return {status,body:payload};
}
type Call = {method:string,path:string,body:any};
function respond(status:number,data:unknown) { return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}}) }
async function withVercel(run:(call:Call)=>Response, action:()=>Promise<void>) {
  const original=globalThis.fetch;
  globalThis.fetch=async (input,init)=>{
    const url=new URL(String(input));
    assert.equal(url.origin,'https://api.vercel.com');
    assert.equal(url.searchParams.get('teamId'),'team_test');
    assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer test-token-not-real');
    return run({method:init?.method??'GET',path:url.pathname,body:init?.body?JSON.parse(String(init.body)):undefined});
  };
  try {await action()} finally {globalThis.fetch=original}
}
test('API /api/manage (Vercel simulado)', async t=>{
  const previous=Object.fromEntries(vars.map(v=>[v,process.env[v]]));
  try {
    for (const v of vars) delete process.env[v];
    await t.test('health sin configuración y publicación bloqueada',async()=>{
      assert.deepEqual(await invoke(undefined,'GET'),{status:200,body:{configured:false}});
      assert.equal((await invoke({action:'publish',store})).status,503);
    });
    Object.assign(process.env,{VERCEL_TOKEN:'test-token-not-real',VERCEL_TEAM_ID:'team_test',RECEIPT_SECRET:key,MAX_STORES_PER_DAY:'10'});
    await t.test('health configurado y método inválido',async()=>{
      assert.deepEqual(await invoke(undefined,'GET'),{status:200,body:{configured:true}});
      assert.equal((await invoke({},'PUT')).status,405);
    });
    await t.test('validación, tamaño, operación inexistente y clave falsa',async()=>{
      await withVercel(()=>{throw new Error('No debe llamar a Vercel')},async()=>{
        assert.equal((await invoke({action:'publish',store:{}})).status,400);
        assert.equal((await invoke({action:'publish',store:'x'.repeat(3_900_000)})).status,400);
        assert.equal((await invoke({action:'update',store})).status,400);
        assert.equal((await invoke({action:'delete',token:'bad'})).status,403);
      });
    });
    let receipt:string;
    await t.test('publicación independiente devuelve recibo firmado y estado QUEUED',async()=>{
      const calls:Call[]=[];
      const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXUsAAAAASUVORK5CYII=';
      await withVercel(c=>{
        calls.push(c);
        if(c.path==='/v9/projects')return respond(200,{projects:[]});
        if(c.path==='/v10/projects'){assert.equal(c.body.name,store.slug);return respond(201,{id:signed.projectId})}
        assert.equal(c.path,'/v13/deployments');assert.equal(c.method,'POST');
        assert.equal(c.body.project,signed.projectId);assert.equal(c.body.target,'production');
        assert.equal(c.body.meta.mercadoSimple,'community-v3');assert.equal(c.body.meta.storeSlug,store.slug);assert.equal(c.body.meta.storeTitle,store.title);
        assert.ok(c.body.files.some((f:any)=>f.file==='assets/logo.png'&&f.encoding==='base64'));
        assert.ok(c.body.files.some((f:any)=>f.file==='index.html'&&!f.data.includes('id="create"')));
        return respond(201,{id:signed.deploymentId});
      },async()=>{
        const r=await invoke({action:'publish',store:{...store,logo:png}});
        assert.equal(r.status,201);assert.equal(r.body.state,'QUEUED');
        assert.equal(r.body.url,'https://tienda-de-prueba.vercel.app');
        receipt=r.body.token;assert.equal(verifyReceipt(receipt,key).projectId,signed.projectId);
      });
      assert.deepEqual(calls.map(c=>c.method),['GET','POST','POST']);
    });
    await t.test('nombre ocupado no genera un deployment ni modifica un proyecto',async()=>{
      const calls:string[]=[];
      await withVercel(c=>{calls.push(c.path);return c.path==='/v9/projects'?respond(200,{projects:[]}):respond(409,{error:{message:'Name exists'}})},async()=>{
        assert.equal((await invoke({action:'publish',store})).status,409);
      });
      assert.deepEqual(calls,['/v9/projects','/v10/projects']);
    });
    await t.test('estado READY solo cuando el alias exacto está asignado',async()=>{
      await withVercel(c=>{
        if(c.path==='/v13/deployments/dpl_test')return respond(200,{projectId:signed.projectId,readyState:'READY'});
        assert.equal(c.path,'/v2/deployments/dpl_test/aliases');return respond(200,{aliases:[{alias:store.slug+'.vercel.app'}]});
      },async()=>{const r=await invoke({action:'status',token:receipt});assert.equal(r.status,200);assert.equal(r.body.state,'READY')});
    });
    await t.test('alias no asignado no se anuncia como publicado',async()=>{
      await withVercel(c=>{
        if(c.path==='/v13/deployments/dpl_test')return respond(200,{projectId:signed.projectId,readyState:'READY'});
        if(c.path.endsWith('/aliases'))return respond(200,{aliases:[]});
        assert.equal(c.path,'/v10/projects/prj_test/domains');assert.equal(c.body.name,store.slug+'.vercel.app');return respond(200,{});
      },async()=>{assert.equal((await invoke({action:'status',token:receipt})).body.state,'DOMAIN_PENDING')});
    });
    await t.test('eliminación autorizada solo del proyecto firmado',async()=>{
      await withVercel(c=>{assert.equal(c.path,'/v9/projects/prj_test');assert.equal(c.method,'DELETE');return respond(200,{})},async()=>{
        assert.deepEqual(await invoke({action:'delete',token:signReceipt(signed,key)}),{status:200,body:{deleted:true}});
      });
    });
    await t.test('límite diario bloquea la creación',async()=>{
      await withVercel(c=>{assert.equal(c.path,'/v9/projects');return respond(200,{projects:Array.from({length:10},(_,i)=>({id:'prj_'+i,createdAt:Date.now()}))})},async()=>{
        assert.equal((await invoke({action:'publish',store})).status,429);
      });
    });
    await t.test('deployment fallido intenta limpiar solo el proyecto nuevo',async()=>{
      let deleted=false;
      await withVercel(c=>{
        if(c.path==='/v9/projects')return respond(200,{projects:[]});
        if(c.path==='/v10/projects')return respond(201,{id:'prj_failed'});
        if(c.path==='/v13/deployments')return respond(500,{error:{message:'Simulated failure'}});
        assert.equal(c.path,'/v9/projects/prj_failed');assert.equal(c.method,'DELETE');deleted=true;return respond(200,{});
      },async()=>{assert.equal((await invoke({action:'publish',store})).status,502);assert.equal(deleted,true)});
    });
  } finally {
    for(const v of vars){if(previous[v]===undefined)delete process.env[v];else process.env[v]=previous[v]}
  }
});
