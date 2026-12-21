import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
async function workflow(responses){
 const dir=await mkdtemp(join(tmpdir(),'expiration-workflow-'));
 try{
  const yaml=await readFile(new URL('../.github/workflows/premium-expiration.yml',import.meta.url),'utf8');const script=yaml.split('        run: |\n')[1].split('\n').map(l=>l.startsWith('          ')?l.slice(10):l).join('\n');
  await writeFile(join(dir,'steps.sh'),script);await writeFile(join(dir,'responses.json'),JSON.stringify([{status:200,body:{value:'fixture-token'}},...responses]));
  await writeFile(join(dir,'curl'),`#!/usr/bin/env python3
import json,sys,pathlib
root=pathlib.Path(__file__).parent
p=root/'responses.json'; rows=json.loads(p.read_text())
if not rows: raise SystemExit(99)
r=rows.pop(0); p.write_text(json.dumps(rows))
a=sys.argv; out=a[a.index('--output')+1]
pathlib.Path(out).write_text(json.dumps(r['body']))
print(r['status'],end='')
`,{mode:0o700});
  await writeFile(join(dir,'sleep'),'#!/bin/sh\nexit 0\n',{mode:0o700});
  let result;try{const r=await exec('bash',['steps.sh'],{cwd:dir,env:{...process.env,PATH:dir+':'+process.env.PATH,ACTIONS_ID_TOKEN_REQUEST_TOKEN:'fixture',ACTIONS_ID_TOKEN_REQUEST_URL:'https://identity.invalid?request=1'},timeout:10000});result={code:0,...r};}catch(e){result={code:e.code,stdout:e.stdout,stderr:e.stderr};}
  result.remaining=JSON.parse(await readFile(join(dir,'responses.json'),'utf8')).length;return result;
 }finally{await rm(dir,{recursive:true,force:true});}
}
const success={status:200,body:{complete:true,cursor:'0',processed:1,failed:0,protected:1}};
test('GitHub expiration uses successful protected-admin sweep and accepts completion',async()=>{
 const r=await workflow([success]);assert.equal(r.code,0);assert.equal(r.remaining,0);assert.match(r.stdout,/completed successfully/);
});
test('GitHub expiration resumes a saved cursor after lock contention and time budget',async()=>{
 const r=await workflow([{status:409,body:{error:'busy'}},{status:503,body:{complete:false,cursor:'25',processed:25,failed:0}},success]);assert.equal(r.code,0);assert.equal(r.remaining,0);
});
test('GitHub expiration never accepts real failures or malformed success responses',async()=>{
 for(const r of [{status:503,body:{complete:true,cursor:'0',processed:1,failed:1}},{status:200,body:{complete:true,cursor:'0',failed:1}},{status:200,body:{error:'not a sweep'}}]){
  const result=await workflow([r]);assert.notEqual(result.code,0);
 }
});
