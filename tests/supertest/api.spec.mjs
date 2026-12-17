import { expect } from 'chai';
import request from 'supertest';
import { createTestServer } from '../helpers/http-app.mjs';
import { signReceipt, verifyReceipt } from '../../server/manage.ts';
import { store, png, key, signed } from '../helpers/fixtures.mjs';

const envKeys=['VERCEL_TOKEN','VERCEL_TEAM_ID','RECEIPT_SECRET','MAX_STORES_PER_DAY'];
const validEnv={VERCEL_TOKEN:'test-placeholder-not-a-real-key',VERCEL_TEAM_ID:'team_test',RECEIPT_SECRET:key,MAX_STORES_PER_DAY:'10'};
let ip=10;
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});

describe('Supertest | contrato HTTP de /api/manage',()=>{
  let app, previous, original, originalInfo, calls, route;
  beforeEach(()=>{
    previous=Object.fromEntries(envKeys.map(k=>[k,process.env[k]]));
    Object.assign(process.env,validEnv);
    app=createTestServer(); calls=[];
    original=globalThis.fetch; originalInfo=console.info; console.info=()=>{};
    route=()=>{throw new Error('Llamada externa no prevista')};
    globalThis.fetch=async (url,options)=>{
      const u=new URL(url);
      expect(u.origin).to.equal('https://api.vercel.com');
      expect(u.searchParams.get('teamId')).to.equal('team_test');
      const call={path:u.pathname,method:options.method,body:options.body?JSON.parse(options.body):undefined};
      calls.push(call); return route(call);
    };
  });
  afterEach(()=>{
    globalThis.fetch=original; console.info=originalInfo;
    for(const k of envKeys)if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];
  });
  const send= (app,body)=>request(app).post('/api/manage').set('x-vercel-forwarded-for','198.51.100.'+(++ip)).send(body);
  it('GET devuelve configuración false sin credenciales y no-store',async()=>{
    delete process.env.VERCEL_TOKEN;
    const res=await request(app).get('/api/manage').expect(200).expect('Cache-Control','no-store').expect('Content-Type',/json/);
    expect(res.body).to.deep.equal({configured:false}); expect(calls).to.be.empty;
  });
  it('GET devuelve configuración true con variables de test',async()=>{
    const res=await request(app).get('/api/manage').expect(200);
    expect(res.body).to.deep.equal({configured:true});
  });
  it('POST sin configuración devuelve 503',async()=>{
    delete process.env.VERCEL_TEAM_ID;
    await send(app,{action:'publish',store}).expect(503);
    expect(calls).to.be.empty;
  });
  it('PUT devuelve 405',async()=>{await request(app).put('/api/manage').expect(405)});
  it('POST con tienda inválida devuelve 400 sin llamadas externas',async()=>{
    const res=await send(app,{action:'publish',store:{}}).expect(400);
    expect(res.body.error).to.be.a('string');expect(calls).to.be.empty;
  });
  it('POST update no existe y devuelve 400',async()=>{
    await send(app,{action:'update',store}).expect(400);expect(calls).to.be.empty;
  });
  it('rechaza status y delete con token inválido (403)',async()=>{
    await send(app,{action:'status',token:'bad'}).expect(403);
    await send(app,{action:'delete',token:'bad'}).expect(403);
    expect(calls).to.be.empty;
  });
  it('publica un proyecto nuevo con imagen y devuelve recibo firmado (201)',async()=>{
    route=c=>{
      if(c.path==='/v9/projects')return response(200,{projects:[]});
      if(c.path==='/v10/projects'){expect(c.body.name).to.equal(store.slug);return response(201,{id:signed.projectId})}
      expect(c.path).to.equal('/v13/deployments');
      expect(c.body.project).to.equal(signed.projectId);
      expect(c.body.files.some(f=>f.file==='assets/logo.png')).to.equal(true);
      expect(c.body.files.find(f=>f.file==='index.html').data).not.to.contain('id="create"');
      return response(201,{id:signed.deploymentId});
    };
    const res=await send(app,{action:'publish',store:{...store,logo:png}}).expect(201);
    expect(res.body.state).to.equal('QUEUED');
    expect(res.body.url).to.equal('https://tienda-test.vercel.app');
    expect(verifyReceipt(res.body.token,key).projectId).to.equal(signed.projectId);
    expect(calls.map(c=>c.method)).to.deep.equal(['GET','POST','POST']);
  });
  it('no sobrescribe un nombre ocupado (409)',async()=>{
    route=c=>c.path==='/v9/projects'?response(200,{projects:[]}):response(409,{error:{message:'Already exists'}});
    await send(app,{action:'publish',store}).expect(409);
    expect(calls.map(c=>c.path)).to.deep.equal(['/v9/projects','/v10/projects']);
  });
  it('verifica alias antes de devolver READY',async()=>{
    route=c=>c.path.endsWith('/aliases')?response(200,{aliases:[{alias:store.slug+'.vercel.app'}]}):response(200,{projectId:signed.projectId,readyState:'READY'});
    const res=await send(app,{action:'status',token:signReceipt(signed,key)}).expect(200);
    expect(res.body.state).to.equal('READY');
  });
  it('bloquea una publicación que excede la cuota diaria (429)',async()=>{
    route=c=>{expect(c.path).to.equal('/v9/projects');return response(200,{projects:Array.from({length:10},(_,i)=>({id:'prj_'+i,createdAt:Date.now()}))})};
    await send(app,{action:'publish',store}).expect(429);
    expect(calls).to.have.lengthOf(1);
  });
  it('delete elimina únicamente el proyecto autorizado',async()=>{
    route=c=>response(200,{});
    const res=await send(app,{action:'delete',token:signReceipt(signed,key)}).expect(200);
    expect(res.body).to.deep.equal({deleted:true});
    expect(calls).to.deep.equal([{path:'/v9/projects/prj_test',method:'DELETE',body:undefined}]);
  });
  const collectiveProject=()=>{
    const production={id:'dpl_live',createdAt:Date.UTC(2026,0,1),target:'production',readyState:'READY',alias:['tienda-colectiva.vercel.app'],meta:{mercadoSimple:'community-v3',storeSlug:'tienda-colectiva',storeTitle:'Tienda colectiva',publisherFingerprint:'private'}};
    return {id:'prj_community',name:'tienda-colectiva',accountId:'team_test',targets:{production},latestDeployments:[production]};
  };
  it('listCommunity responde sin identificación y no expone datos privados',async()=>{
    route=()=>response(200,{projects:[collectiveProject(),{...collectiveProject(),id:'prj_other',accountId:'team_other'}]});
    const res=await send(app,{action:'listCommunity'}).expect(200);
    expect(res.body.publications).to.have.lengthOf(1);
    expect(res.body.publications[0]).to.include({title:'Tienda colectiva',state:'READY'});
    expect(res.body.publications[0]).not.to.have.any.keys('token','meta','publisherFingerprint');
  });
  it('deleteCommunity verifica el proyecto real antes de eliminarlo, sin token',async()=>{
    route=c=>c.method==='GET'?response(200,collectiveProject()):response(200,{});
    const res=await send(app,{action:'deleteCommunity',projectId:'prj_community',deploymentId:'dpl_live',slug:'tienda-colectiva'}).expect(200);
    expect(res.body).to.deep.equal({deleted:true});
    expect(calls.map(c=>c.method+' '+c.path)).to.deep.equal(['GET /v9/projects/prj_community','DELETE /v9/projects/prj_community']);
  });
  it('deleteCommunity rechaza proyectos ajenos y datos obsoletos sin eliminarlos',async()=>{
    const body={action:'deleteCommunity',projectId:'prj_community',deploymentId:'dpl_live',slug:'tienda-colectiva'};
    route=()=>response(200,{...collectiveProject(),accountId:'team_other'});
    await send(app,body).expect(403);
    route=()=>response(200,collectiveProject());
    await send(app,{...body,deploymentId:'dpl_old'}).expect(409);
    expect(calls.every(c=>c.method==='GET')).to.equal(true);
  });
  it('intenta limpiar el proyecto nuevo si falla el deployment',async()=>{
    route=c=>{
      if(c.path==='/v9/projects')return response(200,{projects:[]});
      if(c.path==='/v10/projects')return response(201,{id:'prj_failed'});
      if(c.path==='/v13/deployments')return response(500,{error:{message:'Simulado'}});
      return response(200,{});
    };
    await send(app,{action:'publish',store}).expect(502);
    expect(calls.at(-1)).to.include({method:'DELETE',path:'/v9/projects/prj_failed'});
  });
});
