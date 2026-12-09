import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,execFile as callback} from 'node:child_process';import {promisify} from 'node:util';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {organisationWorker,OrganisationApiError,ORGANISATION_PREFIX as prefix,organisationTaskValid} from '../src/lib/telegram-organisation-worker.ts';
const execFile=promisify(callback),source='-1004339801492',target='-1003958043288',env={TELEGRAM_CHANNEL_ID:source,TELEGRAM_PREMIUM_CHANNEL_ID:target};
test('organisation durable : Redis isolé, reprise et absence de republication des vidéos',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'organisation-')),socket=join(dir,'r.sock');const server=spawn(process.env.REDIS_TEST_SERVER,['--port','0','--unixsocket',socket,'--save','','--appendonly','no','--dir',dir],{stdio:'ignore'});
 const redis=async args=>JSON.parse((await execFile(process.env.REDIS_TEST_CLI,['-s',socket,'--json',...args.map(String)])).stdout);
 try{
  for(let i=0;i<100;i++){try{if(await redis(['PING'])==='PONG')break;}catch{}await new Promise(r=>setTimeout(r,20));}
  let clock=100000,calls=[],saves=[],behaviour=async()=>({message_id:123,edit_date:200});
  const service=()=>organisationWorker({redis,api:async(method,body)=>{calls.push({method,body});return behaviour(method,body);},savePublic:async(c,p)=>{saves.push(p);return true;},savePremium:async p=>{saves.push(p);return true;},now:()=>clock,pause:async ms=>{clock+=ms;}},env);
  const p={messageId:1,version:10,updateId:20,text:'Old',fileName:'old.mkv',titles:[{kind:'serie',id:252,season:1,episode:2}],pending:[]};
  const caption={id:'caption-1',channel:source,type:'caption',messageId:1,caption:'Chris (2005) — S01E02',before:p};
  const queue=async task=>redis(['RPUSH',prefix+':queue',JSON.stringify(task)]);
  const reset=async()=>{await redis(['FLUSHDB']);calls=[];saves=[];};
  await t.test('file vide : aucun appel Telegram',async()=>{await reset();assert.deepEqual(await service().run(),{pending:0});assert.equal(calls.length,0);});
  await t.test('seuls les deux canaux configurés et les liens de leur canal sont autorisés',async()=>{
   assert.equal(organisationTaskValid({...caption,channel:'-100999'},env),false);
   assert.equal(organisationTaskValid({id:'i',channel:source,type:'index',slot:'i',heading:'Public',links:[{label:'Secret',url:'https://t.me/c/3958043288/1'}]},env),false);
  });
  await t.test('légende idempotente et références/filename conservés',async()=>{
   await reset();behaviour=async(m,b)=>({message_id:1,edit_date:200,caption:b.caption,document:{file_name:'old.mkv'}});await queue(caption);await service().run();assert.equal(calls.length,1);assert.equal(saves.length,1);assert.deepEqual(saves[0].titles,p.titles);assert.equal(saves[0].fileName,p.fileName);assert.equal(saves[0].text,caption.caption);
   await queue(caption);await service().run();assert.equal(calls.length,1);assert.equal(await redis(['LLEN',prefix+':queue']),0);
  });
  await t.test('une édition utilisateur plus récente est préservée',async()=>{
   await reset();await redis(['HSET',`the-browser:telegram:${source}`,`${source}:1`,JSON.stringify({...p,text:'New',version:11})]);await queue(caption);await service().run();assert.equal(calls.length,0);assert.equal(saves.length,0);
   await reset();await redis(['HSET',`the-browser:telegram:${source}`,`${source}:1`,JSON.stringify({...p,text:caption.caption,fileName:'replacement.mkv',version:11})]);await queue(caption);await service().run();assert.equal(calls.length,0);assert.equal(saves.length,0);
  });
  await t.test('429 : délai durable, tâche conservée et reprise',async()=>{
   await reset();behaviour=async()=>{throw new OrganisationApiError('RATE_LIMIT',30);};await queue(caption);await service().run();assert.equal(await redis(['LLEN',prefix+':queue']),1);const n=calls.length;await service().run();assert.equal(calls.length,n);
   clock+=31000;behaviour=async(m,b)=>({caption:b.caption,edit_date:200});await service().run();assert.equal(await redis(['LLEN',prefix+':queue']),0);
  });
  await t.test('une petite attente persistée est respectée sans perdre tout le passage cron',async()=>{
   await reset();const resume=clock+5000;await redis(['SET',prefix+':not-before',resume]);await queue(caption);
   behaviour=async(m,b)=>{assert.ok(clock>=resume);return {caption:b.caption,edit_date:200};};await service().run();assert.equal(calls.length,1);assert.equal(await redis(['LLEN',prefix+':queue']),0);
  });
  await t.test('nouvelle publication incertaine : arrêt et aucun retry aveugle',async()=>{
   await reset();const task={id:'index',channel:target,type:'index',slot:'index',heading:'Premium',links:[{label:'Chris',url:'https://t.me/c/3958043288/5'}]};behaviour=async()=>{throw new OrganisationApiError('UNCERTAIN');};await queue(task);await assert.rejects(service().run());const n=calls.length;await assert.rejects(service().run());assert.equal(calls.length,n);assert.equal(JSON.parse(await redis(['GET',prefix+`:index:${target}:index`])).status,'sending');
  });
  await t.test('publication confirmée, protection conservée, dépendance et épinglage sans notification',async()=>{
   await reset();behaviour=async()=>({message_id:77});await queue({id:'index',channel:target,type:'index',slot:'index',heading:'Premium',links:[{label:'Chris',url:'https://t.me/c/3958043288/5'}]});await queue({id:'pin',channel:target,type:'pin',slot:'index'});await service().run();assert.deepEqual(calls.map(c=>c.method),['sendMessage','pinChatMessage']);assert.equal(calls[0].body.protect_content,true);assert.equal(calls[0].body.disable_notification,true);assert.equal(calls[1].body.message_id,77);assert.equal(calls[1].body.disable_notification,true);
  });
  await t.test('rafraîchir un sommaire réutilise le message confirmé',async()=>{
   await reset();await redis(['SET',prefix+`:index:${source}:index`,JSON.stringify({status:'sent',messageId:77})]);behaviour=async()=>({message_id:77});
   await queue({id:'refresh',channel:source,type:'index',slot:'index',refresh:true,heading:'Mis à jour',links:[{label:'Épisode',url:'https://t.me/TheBrowser365/1'}]});await service().run();assert.equal(calls.length,1);assert.equal(calls[0].method,'editMessageText');assert.equal(calls[0].body.message_id,77);
   await redis(['SET',prefix+`:index:${source}:poster`,JSON.stringify({status:'sent',messageId:88})]);
   await queue({id:'refresh-poster',channel:source,type:'poster',slot:'poster',refresh:true,title:{kind:'serie',id:252,name:'Chris',year:2005},photo:'https://image.tmdb.org/t/p/w780/image.jpg',buttons:[{label:'Saison 1',slot:'index'}]});await service().run();assert.equal(calls.at(-1).method,'editMessageCaption');assert.equal(calls.at(-1).body.message_id,88);assert.equal(calls.at(-1).body.photo,undefined);
  });
  await t.test('un message indisponible ne bloque pas la suite et aucune suppression/copie',async()=>{
   await reset();behaviour=async()=>{throw new OrganisationApiError('MESSAGE_UNAVAILABLE');};await queue(caption);await service().run();assert.equal(await redis(['LLEN',prefix+':queue']),0);assert.equal(calls.length,1);assert.ok(calls.every(c=>!['copyMessage','deleteMessage','forwardMessage','setChatPermissions'].includes(c.method)));
  });
 }finally{server.kill('SIGTERM');await rm(dir,{recursive:true,force:true});}
});
