import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFile as callback} from 'node:child_process';
import {promisify} from 'node:util';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {telegramListService,telegramInventory,savePremiumListPost} from '../src/lib/telegram-list.ts';
import {planPremiumImport,applyPremiumImport} from '../src/lib/telegram-premium-import.ts';
const execFile=promisify(callback);
const env={VERCEL:'1',VERCEL_ENV:'production',TELEGRAM_LIST_ENABLED:'1',TELEGRAM_CHANNEL_ID:'-1001111111111',TELEGRAM_PREMIUM_CHANNEL_ID:'-1002222222222',TELEGRAM_COPY_ADMIN_IDS:'4'};
const source=env.TELEGRAM_CHANNEL_ID,target=env.TELEGRAM_PREMIUM_CHANNEL_ID;
const entry=(messageId,id=252,kind='serie',name='Tout le monde déteste Chris')=>({messageId,version:100,updateId:10,resolutionVersion:8,text:name,fileName:name+'.mp4',pending:[],titles:[{kind,id,expectedTitle:name,year:2005}]});
test('listes Telegram : Redis réel isolé, confidentialité, inventaires et pagination',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'telegram-list-')),socket=join(directory,'redis.sock');
 const server=spawn(process.env.REDIS_TEST_SERVER,['--port','0','--unixsocket',socket,'--save','','--appendonly','no','--dir',directory],{stdio:'ignore'});
 const redis=async args=>JSON.parse((await execFile(process.env.REDIS_TEST_CLI,['-s',socket,'-2','--json',...args.map(String)])).stdout);
 try{
  for(let i=0;i<100;i++){try{if(await redis(['PING'])==='PONG')break;}catch{}await new Promise(r=>setTimeout(r,20));}
  let owners=new Set([1,2]),reads=0,posts={},calls=[],updateId=1;
  const catalogue=async()=>{reads++;return {posts};};
  const bot=async(method,body)=>{calls.push({method,body});if(method==='getChatMember')return {status:owners.has(body.user_id)?'creator':'administrator'};assert.equal(method,'answerCallbackQuery');return {};};
  const service=telegramListService({redis,bot,catalogue},env);
  const update=(user=1,text='/liste public')=>({update_id:updateId++,message:{chat:{id:user,type:'private'},from:{id:user,is_bot:false},text}});
  const cb=(user=1,data='list:v:a:0')=>({update_id:updateId++,callback_query:{id:'test-callback',from:{id:user,is_bot:false},message:{message_id:20,chat:{id:user,type:'private'}},data}});
  const reset=async()=>{await redis(['FLUSHDB']);posts={};calls=[];reads=0;owners=new Set([1,2]);};
  const receipt=async(sourceId,targetId,extra={})=>redis(['SET',`the-browser:telegram-copy:${source}:${target}:${sourceId}`,JSON.stringify({source,target,sourceMessageId:sourceId,targetMessageId:targetId,seriesId:252,status:'copied',...extra})]);
  await t.test('désactivé, Preview et identités étrangères : aucun accès aux données',async()=>{
   for(const change of[{TELEGRAM_LIST_ENABLED:'0'},{VERCEL_ENV:'preview'}])assert.equal(await telegramListService({redis,bot,catalogue},{...env,...change}).command(update()),null);
   const group=update();group.message.chat.type='group';assert.equal(await service.command(group),null);
   const forged=update();forged.message.chat.id=2;assert.equal(await service.command(forged),null);
   const robot=update();robot.message.from.is_bot=true;assert.equal(await service.command(robot),null);
   const malformed=cb();malformed.callback_query.message.message_id=-1;assert.equal(await service.command(malformed),null);
   assert.equal(await service.command(cb(1,'list:other:a:0')),null);assert.equal(await service.command(cb(1,'list:v:a:-1')),null);
   assert.equal(reads,0);assert.equal(calls.length,0);
  });
  await t.test('propriétaire/opérateur seulement, y compris callbacks et perte de rôle',async()=>{
   await reset();posts[`${source}:10`]=entry(10);
   assert.match((await service.command(update(3))).reply.text,/réservée/);assert.equal(reads,0);
   assert.match((await service.command(update(4))).reply.text,/Chris/);
   assert.match((await service.command(update(1))).reply.text,/Chris/);
   owners.delete(1);const reply=(await service.command(cb())).reply;
   assert.equal(reply.method,'editMessageText');assert.match(reply.text,/réservée/);assert.ok(!reply.text.includes('Chris'));
   assert.equal(calls.filter(c=>c.method==='answerCallbackQuery').length,1);
  });
  await t.test('l’aide présente les deux canaux sans lire le catalogue',async()=>{
   await reset();const r=(await service.command(update(1,'/liste'))).reply;
   assert.equal(r.method,'sendMessage');assert.match(r.text,/\/liste premium films/);assert.equal(reads,0);assert.equal(r.reply_markup.inline_keyboard[0].length,2);
  });
  await t.test('un opérateur de liste est autorisé sans rôle creator, les autres restent refusés',async()=>{
   await reset();const local=telegramListService({redis,bot,catalogue},{...env,TELEGRAM_LIST_ADMIN_IDS:'3'});
   assert.match((await local.command(update(3,'/liste'))).reply.text,/Choisissez/);
   assert.match((await local.command(cb(3))).reply.text,/Canal Premium/);
   owners.clear();const denied=(await local.command(update(1))).reply.text;assert.match(denied,/identifiant Telegram : 1/);assert.match(denied,/réservée/);
  });
  await t.test('le public contient ses publications seules et pas la sélection manuelle absente',async()=>{
   await reset();posts[`${source}:10`]=entry(10);posts[`${source}:11`]=entry(11);posts[`${target}:20`]=entry(20,89999,'film','Secret Premium');
   const inv=await telegramInventory('public',redis,catalogue,env);assert.equal(inv.posts,2);assert.equal(inv.titles.length,1);assert.match(inv.titles[0].name,/Chris/);
   const r=(await service.command(update())).reply;assert.ok(!r.text.includes('Secret Premium'));assert.ok(!r.text.includes('Mulan'));
  });
  await t.test('Premium : anciens reçus et nouveaux reçus confirmés, sans affiches ni envois incertains',async()=>{
   await reset();posts[`${source}:10`]=entry(10);posts[`${source}:11`]=entry(11);posts[`${source}:12`]=entry(12,10674,'film','Mulan');
   await receipt(10,100);await receipt(11,101,{seriesId:undefined,kind:'serie',titleId:252});await receipt(12,102,{seriesId:undefined,kind:'film',titleId:10674});
   await receipt(13,103,{status:'sending'});await receipt(14,-1);await receipt(15,104,{target:'-1003333333333'});
   await redis(['SET',`the-browser:telegram-copy:${source}:${target}:poster:tv:252`,JSON.stringify({source,target,seriesId:252,status:'copied',targetMessageId:99})]);
   const inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.posts,3);assert.equal(inv.titles.length,2);assert.ok(inv.titles.some(t=>t.id===252));assert.ok(inv.titles.some(t=>t.id===10674));
   const r=(await service.command(cb())).reply;assert.equal(r.method,'editMessageText');assert.match(r.text,/Canal Premium/);assert.match(r.text,/Chris/);assert.equal(r.chat_id,1);
   assert.ok(calls.every(c=>['getChatMember','answerCallbackQuery'].includes(c.method)));
  });
  await t.test('l’identité du reçu est conservée si le message source change ou disparaît',async()=>{
   await reset();posts[`${source}:10`]=entry(10,10674,'film','Mulan');await receipt(10,100);
   let inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.titles.length,1);assert.equal(inv.titles[0].id,252);
   posts={};inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.titles[0].id,252);
  });
  await t.test('nouveaux messages Premium : index privé, retries, éditions et événement ancien',async()=>{
   await reset();const p=entry(200,89999,'film','Film privé');p.file_id='private-file-not-stored';
   assert.equal(await savePremiumListPost(p,redis,env),true);assert.equal(await savePremiumListPost(p,redis,env),false);
   assert.equal(await savePremiumListPost({...p,version:99,updateId:999},redis,env),false);
   assert.equal(await savePremiumListPost({...p,updateId:9},redis,env),false);
   assert.equal(await savePremiumListPost({...p,version:101,updateId:11,titles:[{kind:'film',id:89998,expectedTitle:'Film corrigé'}]},redis,env),true);
   const raw=await redis(['HGET',`the-browser:{telegram-list:${target}}:posts`,'200']);assert.ok(!raw.includes('file_id'));assert.ok(!raw.includes('private-file'));
   const inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.titles[0].name,'Film corrigé');
   assert.equal((await telegramInventory('public',redis,catalogue,env)).titles.length,0);
   assert.equal(await redis(['EXISTS',`the-browser:telegram:${source}`]),0);
  });
  await t.test('édition Premium observée : le reçu de copie ne réintroduit pas l’ancien titre',async()=>{
   await reset();await receipt(10,100);await savePremiumListPost(entry(100,89999,'film','Nouveau titre'),redis,env);
   const inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.posts,1);assert.equal(inv.titles.length,1);assert.equal(inv.titles[0].name,'Nouveau titre');
  });
  await t.test('une publication non reconnue reste signalée, sans inventer un titre',async()=>{
   await reset();const p={...entry(10),titles:[],pending:['indéterminé']};await savePremiumListPost(p,redis,env);
   const inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.titles.length,0);assert.equal(inv.pending,1);
   assert.match((await service.command(update(1,'/liste premium'))).reply.text,/Aucun titre identifié/);
  });
  await t.test('import historique : privé seulement, idempotent et aucune édition récente écrasée',async()=>{
   await reset();await receipt(10,100);
   const data={id:Number(target.slice(4)),type:'private_channel',messages:[
    {id:200,type:'message',date_unixtime:'90',text:'Mulan'},
    {id:201,type:'message',date_unixtime:'90',text:'Mulan'},
    {id:100,type:'message',date_unixtime:'90',text:'Inconnu'},
   ]};
   const plan=await planPremiumImport(data,env,async input=>input.text==='Mulan'?{titles:[{kind:'film',id:10674,expectedTitle:'Mulan',year:1998}],pending:[],review:[],ignored:[]}:{titles:[],pending:['Inconnu'],review:[{input:'Inconnu',reason:'ambigu'}],ignored:[]});
   await savePremiumListPost(entry(201,89999,'film','Édition récente'),redis,env);
   const save=(post,_redis,settings)=>savePremiumListPost(post,redis,settings);
   assert.deepEqual(await applyPremiumImport(plan,env,save),{imported:1,unchanged:1});
   assert.deepEqual(await applyPremiumImport(plan,env,save),{imported:0,unchanged:2});
   const inv=await telegramInventory('premium',redis,catalogue,env);assert.equal(inv.posts,3);assert.ok(inv.titles.some(t=>t.id===252));assert.ok(inv.titles.some(t=>t.id===10674));assert.ok(inv.titles.some(t=>t.name==='Édition récente'));
   assert.equal((await telegramInventory('public',redis,catalogue,env)).titles.length,0);
   assert.ok(calls.every(c=>['getChatMember','answerCallbackQuery'].includes(c.method)));
  });
  await t.test('12 demandes/minute, puis réessai et échec fermé en panne Redis',async()=>{
   await reset();for(let i=0;i<12;i++)assert.match((await service.command(update(1,'/liste'))).reply.text,/Choisissez/);
   assert.match((await service.command(update())).reply.text,/Trop de demandes/);assert.equal(reads,0);
   assert.ok(Number(await redis(['TTL',`the-browser:{telegram-list:${target}}:rate:1`]))>0);
   await assert.rejects(telegramListService({redis:async()=>{throw Error('Redis down');},bot,catalogue},env).command(update()));
  });
 }finally{if(server.exitCode===null){server.kill('SIGTERM');await once(server,'exit');}await rm(directory,{recursive:true,force:true});}
});
