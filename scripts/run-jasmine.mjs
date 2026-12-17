import Jasmine from 'jasmine';
import { mkdirSync, writeFileSync } from 'node:fs';
const runner=new Jasmine();
runner.loadConfig({spec_dir:'tests/jasmine',spec_files:['**/*.spec.mjs'],random:false});
const cases=[];
runner.addReporter({
  specDone(r){cases.push({name:r.fullName,status:r.status,failedExpectations:r.failedExpectations.map(e=>e.message)});},
  jasmineDone(r){
    mkdirSync('reports',{recursive:true});
    writeFileSync('reports/jasmine.json',JSON.stringify({status:r.overallStatus,total:cases.length,passed:cases.filter(c=>c.status==='passed').length,failed:cases.filter(c=>c.status==='failed').length,cases},null,2)+'\n');
  }
});
await runner.execute();
