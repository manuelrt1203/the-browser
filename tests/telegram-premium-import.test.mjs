import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {premiumExportPosts,planPremiumImport,applyPremiumImport} from '../src/lib/telegram-premium-import.ts';
import {inventoryTitles} from '../src/lib/telegram-list.ts';
const env={TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
const message=(id,text)=>({type:'message',id,date_unixtime:'100',text,file_name:'video.mp4',file:'do-not-download.mp4',file_id:'never-store-file-id'});
const archive=messages=>({type:'private_channel',id:222,messages});

test('import Premium : sélection stricte du canal, export global ou individuel, entités et aucun média',()=>{
 const input={chats:{list:[{type:'public_channel',id:111,messages:[message(9,'PUBLIC')]},archive([{type:'service',id:8},message(1,['Mulan ',{type:'bold',text:'1998'}])]) ]}};
 const parsed=premiumExportPosts(input,env);assert.equal(parsed.posts.length,1);assert.equal(parsed.posts[0].text,'Mulan 1998');
 assert.ok(!JSON.stringify(parsed).includes('never-store-file-id'));assert.ok(!JSON.stringify(parsed).includes('do-not-download'));
 assert.equal(premiumExportPosts({...archive([message(1,'Mulan')]),id:'-100222'},env).posts.length,1);
 const pathOnly=premiumExportPosts(archive([{...message(2,''),file_name:undefined,file:'video_files/Mulan 1998.avi'}]),env);assert.equal(pathOnly.posts[0].fileName,'Mulan 1998.avi');assert.equal(pathOnly.posts[0].text,'Mulan 1998.avi');
 for(const data of[{type:'private_channel',id:333,messages:[]},{type:'public_channel',id:111,messages:[]},{chats:{list:[archive([]),archive([])]}}])assert.throws(()=>premiumExportPosts(data,env),/EXPORT_PREMIUM_CHANNEL_MISMATCH/);
 assert.throws(()=>premiumExportPosts(archive([message(1,'Mulan'),message(1,'Autre')]),env),/EXPORT_MESSAGE_INVALID/);
 assert.throws(()=>premiumExportPosts(archive([{...message(1,'Mulan'),date_unixtime:'NaN'}]),env),/EXPORT_DATE_INVALID/);
});
test('import Premium : plan complet avant écriture, noms dédupliqués et ambiguïtés conservées',async()=>{
 const data=archive([message(3,'Chris 2'),message(2,'Mulan'),message(1,'Chris 1'),message(4,'Ambigu')]);
 const result=await planPremiumImport(data,env,async input=>{
  if(input.text==='Ambigu')return {titles:[],pending:['Ambigu'],review:[{input:'Ambigu',reason:'ambigu'}],ignored:[]};
  return {titles:[input.text==='Mulan'?{kind:'film',id:10674,expectedTitle:'Mulan',year:1998}:{kind:'serie',id:252,expectedTitle:'Chris',year:2005}],pending:[],review:[],ignored:[]};
 });
 assert.equal(result.total,4);assert.deepEqual(result.entries.map(p=>p.messageId),[1,2,3]);assert.equal(result.ignored,1);assert.equal(result.review[0].issues[0].reason,'ambigu');assert.equal(inventoryTitles(result.entries).length,2);
 const writes=[];assert.deepEqual(await applyPremiumImport(result,env,async(post,redis,settings)=>{writes.push(post);assert.equal(redis,undefined);assert.equal(settings.TELEGRAM_PREMIUM_CHANNEL_ID,'-100222');assert.equal(settings.TELEGRAM_LIST_ENABLED,'1');return true;}),{imported:3,unchanged:0});
 assert.ok(writes.every(p=>p.updateId===-1));
 await assert.rejects(applyPremiumImport({...result,channelId:'-100111'},env),/PREMIUM_CHANNEL_INVALID/);
 await assert.rejects(planPremiumImport(data,env,async()=>{throw Error('TMDB unavailable');}),/TMDB unavailable/);
});
test('import Premium CLI : simulation seule, mauvais canal refusé et panne sans écriture',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'premium-history-'));
 try{
  const file=join(dir,'export.json'),preload=join(dir,'mock.mjs'),report=join(dir,'report.json'),trace=join(dir,'trace.txt');
  await writeFile(file,JSON.stringify(archive([message(1,'https://www.themoviedb.org/movie/10674')])));
  await writeFile(preload,`import{appendFile}from'node:fs/promises';globalThis.fetch=async input=>{const url=new URL(input);await appendFile(process.env.TRACE,url.hostname+'\\n');if(url.hostname!=='api.themoviedb.org')throw Error('unexpected write or download');if(process.env.FAIL_TMDB)return new Response('',{status:429});return Response.json({id:10674,title:'Mulan',original_title:'Mulan',release_date:'1998-06-18'});};`);
  const settings={...process.env,...env,TMDB_READ_TOKEN:'fixture',TRACE:trace};
  const run=(...flags)=>spawnSync(process.execPath,['--import',preload,'--experimental-strip-types',resolve('scripts/import-telegram-premium.mjs'),file,'--report',report,...flags],{env:settings,encoding:'utf8'});
  let child=run();assert.equal(child.status,0,child.stderr);let result=JSON.parse(await readFile(report,'utf8'));assert.equal(result.mode,'dry-run');assert.equal(result.titles.length,1);assert.equal(result.identified,1);assert.equal((await stat(report)).mode&0o777,0o600);
  assert.ok((await readFile(trace,'utf8')).trim().split('\n').every(host=>host==='api.themoviedb.org'));
  await writeFile(file,JSON.stringify({type:'public_channel',id:111,messages:[message(1,'Mulan')]}));child=run('--apply');assert.equal(child.status,1);assert.equal(JSON.parse(await readFile(report,'utf8')).mode,'dry-run');
  await writeFile(file,JSON.stringify(archive([message(1,'https://www.themoviedb.org/movie/10674')])));settings.FAIL_TMDB='1';child=run('--apply');assert.equal(child.status,1);assert.ok((await readFile(trace,'utf8')).trim().split('\n').every(host=>host==='api.themoviedb.org'));
  child=run('--unknown');assert.notEqual(child.status,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
