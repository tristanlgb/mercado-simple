import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { createTestServer } from '../tests/helpers/http-app.mjs';
import { key } from '../tests/helpers/fixtures.mjs';
const vars=['VERCEL_TOKEN','VERCEL_TEAM_ID','RECEIPT_SECRET','MAX_STORES_PER_DAY'];
const previous=Object.fromEntries(vars.map(k=>[k,process.env[k]]));
Object.assign(process.env,{VERCEL_TOKEN:'test-placeholder-not-a-real-key',VERCEL_TEAM_ID:'team_test',RECEIPT_SECRET:key,MAX_STORES_PER_DAY:'10'});
const original=globalThis.fetch;
globalThis.fetch=async()=>{throw new Error('Red externa bloqueada en el servidor de carga')};
const server=createTestServer();
mkdirSync('reports',{recursive:true});
try{
  server.listen(4175,'127.0.0.1');
  await once(server,'listening');
  const bin=process.platform==='win32'?'node_modules/.bin/artillery.cmd':'node_modules/.bin/artillery';
  const childEnv={...process.env,ARTILLERY_DISABLE_TELEMETRY:'true',NO_PROXY:'127.0.0.1,localhost',no_proxy:'127.0.0.1,localhost'};
  // Only the loopback load test is intended here: don't send it through an HTTP proxy.
  for(const k of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete childEnv[k];
  const child=spawn(bin,['run','--output','reports/artillery.json','tests/load/artillery.yaml'],{stdio:'inherit',shell:process.platform==='win32',env:childEnv});
  const [code]=await once(child,'exit');
  if(code!==0)throw new Error('Artillery terminó con código '+code);
  const report=JSON.parse(readFileSync('reports/artillery.json','utf8'));
  const {counters,summaries}=report.aggregate;
  const requests=counters['http.requests']??0, ok=counters['http.codes.200']??0, invalid=counters['http.codes.400']??0;
  const failed=counters['vusers.failed']??0, completed=counters['vusers.completed']??0, created=counters['vusers.created']??0;
  const errors=Object.entries(counters).filter(([k])=>k.startsWith('errors.')).reduce((sum,[,v])=>sum+v,0);
  const latency=summaries['http.response_time'];
  const thresholds={expectedUsers:115,expectedRequests:230,maxP95Ms:500,maxFailedUsers:0};
  const passed=created===115&&completed===created&&failed===0&&requests===230&&ok===115&&invalid===115&&errors===0&&typeof latency?.p95==='number'&&latency.p95<=thresholds.maxP95Ms;
  const summary={target:'local http://127.0.0.1:4175',thresholds,passed,requests,ok,invalid,created,completed,failed,errors,latencyMs:latency,rps:report.aggregate.rates?.['http.request_rate']};
  writeFileSync('reports/artillery-summary.json',JSON.stringify(summary,null,2)+'\n');
  console.log('Resumen verificado:',summary);
  if(!passed)process.exitCode=1;
}finally{
  server.close();
  globalThis.fetch=original;
  for(const k of vars)if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];
}
