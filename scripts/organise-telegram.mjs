// Explicit channel maintenance. Dry-run by default; no media is copied or deleted.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {readChannelState,saveChannelPost} from '../src/lib/telegram-store.ts';
import {premiumRedisCommand as redis} from '../src/lib/premium-redis.ts';
import {savePremiumListPost,inventoryTitles} from '../src/lib/telegram-list.ts';
import {premiumExportPosts} from '../src/lib/telegram-premium-import.ts';
import {tmdbRequest,parseCandidate} from '../src/lib/telegram-resolution.ts';
import {canonicalCaption,episodeNumber,titleLabel,indexPages,seasonLinks,recoverEpisode} from '../src/lib/telegram-organisation.ts';
import {telegramMessageUrl} from '../src/lib/catalogue-links.ts';

const args=process.argv.slice(2),apply=args.includes('--apply');
const option=(flag,fallback)=>args.includes(flag)?args[args.indexOf(flag)+1]:fallback;
const file=option('--plan','/tmp/telegram-organisation-plan.json'),phase=option('--phase','all');
assert.ok(['all','captions','indexes'].includes(phase));
const source=process.env.TELEGRAM_CHANNEL_ID,target=process.env.TELEGRAM_PREMIUM_CHANNEL_ID;
assert.equal(source,'-1004339801492');assert.equal(target,'-1003958043288');
const maintenance={...process.env,VERCEL:'1',VERCEL_ENV:'production',TELEGRAM_LIST_ENABLED:'1'};
const token=process.env.TELEGRAM_BOT_TOKEN,run='organisation-2026-12-09',pause=ms=>new Promise(r=>setTimeout(r,ms));
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,20);
const channels=[source,target],prefix=`the-browser:{telegram-organisation}:${run}`;
const video=p=>/\.(mp4|mkv|avi|mov|webm|m4v|mpeg|mpg|ts)$/i.test(p.fileName??p.text??'');
let lastCall=0;
async function telegram(method,body){
 assert.ok(['getMe','getChat','getChatMember','editMessageCaption','editMessageText','sendMessage','sendPhoto','pinChatMessage'].includes(method));
 if(body.chat_id!==undefined)assert.ok(channels.includes(String(body.chat_id)));
 for(let attempt=0;attempt<6;attempt++){
  await pause(Math.max(0,lastCall+250-Date.now()));lastCall=Date.now();
  let response,data;
  try{response=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});data=await response.json();}
  catch{throw Error('TELEGRAM_UNCERTAIN');}
  if(data.ok)return data.result;
  const retry=data.parameters?.retry_after;
  if(response.status===429&&Number.isInteger(retry)&&retry>=1&&retry<=300){console.log(JSON.stringify({rateLimited:true,retryAfter:retry}));await pause((retry+1)*1000);continue;}
  const message=String(data.description??'').toLowerCase();
  if(message.includes('message is not modified'))return {notModified:true};
  if(message.includes('there is no caption')||message.includes('no caption in'))throw Error('NO_CAPTION');
  if(message.includes('message to edit not found')||message.includes("message can't be edited"))throw Error('MESSAGE_UNAVAILABLE');
  throw Error(`TELEGRAM_REJECTED_${response.status}`);
 }
 throw Error('TELEGRAM_RATE_LIMIT');
}
async function checkBot(){
 const me=await telegram('getMe',{});assert.equal(me.username?.toLowerCase(),'thebrowser365_bot');
 for(const chat_id of channels){const [chat,member]=await Promise.all([telegram('getChat',{chat_id}),telegram('getChatMember',{chat_id,user_id:me.id})]);assert.equal(String(chat.id),chat_id);assert.equal(chat.type,'channel');assert.equal(member.status,'administrator');assert.equal(member.can_edit_messages,true);assert.equal(member.can_post_messages,true);}
}
async function premiumPosts(state){
 const raw=await redis(['HGETALL',`the-browser:{telegram-list:${target}}:posts`]),posts=new Map();
 for(let i=0;i<raw.length;i+=2){const p=JSON.parse(raw[i+1]);assert.equal(String(p.messageId),raw[i]);posts.set(p.messageId,{...p,metadataKnown:typeof p.text==='string'});}
 const archiveFile=option('--premium-export',null);
 if(archiveFile){const archive=premiumExportPosts(JSON.parse(await readFile(archiveFile,'utf8')));for(const original of archive.posts){const p=posts.get(original.messageId);if(p&&p.version===original.version&&!p.metadataKnown)Object.assign(p,{text:original.text,fileName:original.fileName,metadataKnown:true});}}
 const base=`the-browser:telegram-copy:${source}:${target}:`;let cursor='0';const keys=new Set();
 do{const scan=await redis(['SCAN',cursor,'MATCH',base+'*','COUNT',500]);cursor=scan[0];for(const k of scan[1])if(/^[1-9]\d*$/.test(k.slice(base.length)))keys.add(k);assert.ok(keys.size<=10000);}while(cursor!=='0');
 for(const key of keys){const r=JSON.parse(await redis(['GET',key])??'null');if(r?.status!=='copied'||r.source!==source||r.target!==target||!Number.isSafeInteger(r.targetMessageId)||r.targetMessageId<1)continue;
  const old=state.posts[`${source}:${r.sourceMessageId}`],kind=r.kind??(r.seriesId?'serie':null),id=r.titleId??r.seriesId;
  if(!old||!old.titles.length||!old.titles.every(t=>t.kind===kind&&t.id===id))continue;
  const p=posts.get(r.targetMessageId);if(p?.version>0)continue;
  posts.set(r.targetMessageId,{...old,messageId:r.targetMessageId,version:0,updateId:0,metadataKnown:true,sourceMessageId:r.sourceMessageId});
 }
 return [...posts.values()].sort((a,b)=>a.messageId-b.messageId);
}

if(!apply){
 await checkBot();const state=await readChannelState(),plan={run,createdAt:new Date().toISOString(),channels:[]};
 const inputs=[Object.entries(state.posts).filter(([k,p])=>k===`${source}:${p.messageId}`).map(([,p])=>({...p,metadataKnown:true})),await premiumPosts(state)];
 for(let c=0;c<channels.length;c++){
  const channel=channels[c],posts=inputs[c],groups=[];let next=0;
  await Promise.all(Array.from({length:3},async()=>{while(next<posts.length){const i=next++;if(posts[i].metadataKnown)posts[i]=await recoverEpisode(posts[i]);}}));
  const titles=inventoryTitles(posts);next=0;
  await Promise.all(Array.from({length:3},async()=>{while(next<titles.length){const title=titles[next++];const d=await tmdbRequest(`/${title.kind==='film'?'movie':'tv'}/${title.id}`);assert.equal(d?.id,title.id);assert.equal((d.release_date??d.first_air_date)?.slice(0,4),String(title.year));
   const name=d.title??d.name;assert.ok(typeof name==='string'&&name.length);groups.push({...title,name,poster:/^\/[A-Za-z0-9_.-]+$/.test(d.poster_path??'')?`https://image.tmdb.org/t/p/w780${d.poster_path}`:null,entries:[]});
  }}));groups.sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name,'fr'));
  const edits=[],blocked=[];
  for(const p of posts){
   const unique=new Set(p.titles.map(t=>`${t.kind}:${t.id}`));
   for(const g of groups){const refs=p.titles.filter(t=>t.kind===g.kind&&t.id===g.id);for(const ref of refs)g.entries.push({messageId:p.messageId,ref,hasMedia:video(p)});}
   if(unique.size!==1){blocked.push({messageId:p.messageId,reason:unique.size?'multiple-titles':'unidentified'});continue;}
   if(!p.metadataKnown){blocked.push({messageId:p.messageId,reason:'metadata-missing'});continue;}
   const first=p.titles[0],g=groups.find(g=>g.kind===first.kind&&g.id===first.id);
   const parsed=parseCandidate(p.fileName??p.text??'');
   if(first.kind==='serie'&&!p.titles.some(episodeNumber)&&(video(p)||parsed?.episode!==undefined)){blocked.push({messageId:p.messageId,reason:'episode-unverified'});continue;}
   let caption;try{caption=canonicalCaption(g,p.titles);}catch{blocked.push({messageId:p.messageId,reason:'episode-batch'});continue;}
   edits.push({messageId:p.messageId,caption,before:p});
  }
  plan.channels.push({channel,kind:c?'premium':'public',posts:posts.length,groups,edits,blocked});
 }
 await writeFile(file,JSON.stringify(plan,null,2),{mode:0o600});console.log(JSON.stringify({mode:'dry-run',plan:file,channels:plan.channels.map(c=>({kind:c.kind,titles:c.groups.length,posts:c.posts,edits:c.edits.length,blocked:c.blocked.length}))}));
}else{
 const plan=JSON.parse(await readFile(file,'utf8'));assert.equal(plan.run,run);assert.deepEqual(plan.channels.map(c=>c.channel),channels);await checkBot();
 const lock=prefix+':lock',owner=randomUUID();assert.equal(await redis(['SET',lock,owner,'NX','EX',1800]),'OK','Organisation déjà en cours');
 const heartbeat=setInterval(()=>redis(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('EXPIRE',KEYS[1],1800) end return 0",1,lock,owner]).catch(()=>{}),30000);heartbeat.unref();
 const reportFile=file+'.applied.json';let report;try{report=JSON.parse(await readFile(reportFile,'utf8'));}catch{report={captions:[],skipped:[],indexes:[],roots:[]};}
 const checkpoint=()=>writeFile(reportFile,JSON.stringify(report,null,2),{mode:0o600});
 try{
  for(const channelPlan of plan.channels){
   const {channel,kind}=channelPlan;
   if(phase!=='indexes')for(const e of channelPlan.edits){
    assert.ok(Number.isSafeInteger(e.messageId)&&e.messageId>0&&typeof e.caption==='string'&&e.caption.length<=1024);
    const key=`${prefix}:caption:${channel}:${e.messageId}:${hash(e.caption)}`;
    if(await redis(['GET',key]))continue;
    let current;
    if(channel===source){const raw=await redis(['HGET',`the-browser:telegram:${source}`,`${source}:${e.messageId}`]);current=raw?JSON.parse(raw):null;}
    else{const raw=await redis(['HGET',`the-browser:{telegram-list:${target}}:posts`,e.messageId]);current=raw?JSON.parse(raw):null;}
    if(current&&((current.version??0)>e.before.version||typeof current.text==='string'&&current.text!==e.before.text)){
      report.skipped.push({kind,messageId:e.messageId,reason:'changed-since-plan'});continue;
    }
    let result,method='editMessageCaption';
    try{
      try{result=await telegram(method,{chat_id:channel,message_id:e.messageId,caption:e.caption});}
      catch(error){if(error.message!=='NO_CAPTION')throw error;method='editMessageText';result=await telegram(method,{chat_id:channel,message_id:e.messageId,text:e.caption,link_preview_options:{is_disabled:true}});}
    }catch(error){if(error.message==='MESSAGE_UNAVAILABLE'){report.skipped.push({kind,messageId:e.messageId,reason:'message-unavailable'});await checkpoint();continue;}throw error;}
    if(!result.notModified)assert.equal(result.caption??result.text,e.caption);
    const original={...e.before};delete original.metadataKnown;delete original.sourceMessageId;
    const fileName=result.document?.file_name??result.video?.file_name??e.before.fileName??(video(e.before)?e.before.text:undefined);
    const post={...original,text:e.caption,...(fileName?{fileName}:{}),version:result.edit_date??Math.max((current?.version??0)+1,e.before.version+1),updateId:current?.updateId??e.before.updateId??0,pending:Array.isArray(e.before.pending)?e.before.pending:[],review:e.before.review??[]};
    if(channel===source)await saveChannelPost(channel,post);
    else await savePremiumListPost(post,undefined,maintenance);
    const receipt={kind,messageId:e.messageId,method,mediaKind:result.photo?'photo':fileName?'file':'text',titleKind:e.before.titles[0].kind,titleId:e.before.titles[0].id};
    await redis(['SET',key,JSON.stringify({status:'done',...receipt})]);
    report.captions.push(receipt);await checkpoint();
    if(report.captions.length%25===0)console.log(JSON.stringify({captionsDone:report.captions.length,skipped:report.skipped.length,channel:kind}));
   }
   if(phase==='captions')continue;
   async function publish(slot,method,body){
    const key=`${prefix}:index:${channel}:${slot}`,old=await redis(['GET',key]);if(old){const r=JSON.parse(old);if(r.status!=='sent')throw Error('INDEX_UNCERTAIN_RECONCILE_FIRST');return r.messageId;}
    assert.equal(await redis(['SET',key,JSON.stringify({status:'sending',slot}),'NX']),'OK');
    const result=await telegram(method,{chat_id:channel,disable_notification:true,protect_content:true,...body});assert.ok(Number.isSafeInteger(result.message_id)&&result.message_id>0);
    await redis(['SET',key,JSON.stringify({status:'sent',messageId:result.message_id})]);report.indexes.push({kind,slot,messageId:result.message_id});await checkpoint();await pause(1100);return result.message_id;
   }
   const roots=[];
   for(const g of channelPlan.groups){
    if(g.kind==='film'){
      const entries=[...g.entries].sort((a,b)=>Number(b.hasMedia)-Number(a.hasMedia)||a.messageId-b.messageId);if(entries.length)roots.push({label:`🎬 ${titleLabel(g)}`,url:telegramMessageUrl(channel,entries[0].messageId)});continue;
    }
    const links=seasonLinks(channel,g.entries),seasons=[...new Set(links.map(e=>e.season))],buttons=[];
    for(const season of seasons){const rows=links.filter(e=>e.season===season),pages=indexPages(`${titleLabel(g)} · Saison ${String(season).padStart(2,'0')}`,rows);
      for(let i=0;i<pages.length;i++){const id=await publish(`${g.kind}-${g.id}-s${season}-p${i}`,'sendMessage',{text:pages[i],parse_mode:'HTML',link_preview_options:{is_disabled:true}});buttons.push([{text:`Saison ${season}${pages.length>1?' · '+(i+1):''} · ${rows.length} épisodes`,url:telegramMessageUrl(channel,id)}]);}
    }
    const numbered=new Set(links.map(e=>e.messageId));const other=[...new Set(g.entries.filter(e=>!numbered.has(e.messageId)&&!episodeNumber(e.ref)).map(e=>e.messageId))];
    if(other.length){const pages=indexPages(`${titleLabel(g)} · Autres publications`,other.map(id=>({label:`Publication ${id}`,url:telegramMessageUrl(channel,id)})));for(let i=0;i<pages.length;i++){const id=await publish(`${g.kind}-${g.id}-other-${i}`,'sendMessage',{text:pages[i],parse_mode:'HTML',link_preview_options:{is_disabled:true}});buttons.push([{text:`Autres publications${pages.length>1?' · '+(i+1):''}`,url:telegramMessageUrl(channel,id)}]);}}
    const caption=`📺 ${titleLabel(g)}\n${seasons.length} saison(s) · ${links.length} épisode(s) identifiés\n\nChoisissez une saison ci-dessous.${g.poster?'\nAffiche : TMDB':''}`;
    const existingPoster=report.captions.find(r=>r.kind===kind&&r.titleKind===g.kind&&r.titleId===g.id&&r.mediaKind==='photo');
    let messageId;
    if(existingPoster){messageId=existingPoster.messageId;await telegram('editMessageCaption',{chat_id:channel,message_id:messageId,caption,reply_markup:{inline_keyboard:buttons}});}
    else messageId=await publish(`${g.kind}-${g.id}-poster`,g.poster?'sendPhoto':'sendMessage',{...(g.poster?{photo:g.poster,caption}:{text:caption}),reply_markup:{inline_keyboard:buttons}});
    roots.push({label:`📺 ${titleLabel(g)}`,url:telegramMessageUrl(channel,messageId)});
   }
   const pages=indexPages(`The Browser · ${kind==='public'?'Catalogue gratuit':'Catalogue Premium'}`,roots);
   const rootIds=[];for(let i=0;i<pages.length;i++)rootIds.push(await publish(`root-${i}`,'sendMessage',{text:pages[i],parse_mode:'HTML',link_preview_options:{is_disabled:true}}));
   if(rootIds.length>1){const first=roots.map((_,i)=>i);assert.ok(first.length);const nav=rootIds.map((id,i)=>[{text:`Catalogue · page ${i+1}/${rootIds.length}`,url:telegramMessageUrl(channel,id)}]);const id=await publish('root-navigation','sendMessage',{text:`The Browser · ${kind==='public'?'Catalogue gratuit':'Catalogue Premium'}\n\nFilms et séries, classés par titre.`,reply_markup:{inline_keyboard:nav}});rootIds.unshift(id);}
   await telegram('pinChatMessage',{chat_id:channel,message_id:rootIds[0],disable_notification:true});report.roots.push({kind,url:telegramMessageUrl(channel,rootIds[0])});await checkpoint();
  }
  console.log(JSON.stringify({complete:true,captions:report.captions.length,skipped:report.skipped.length,indexMessages:report.indexes.length,roots:report.roots}));
 }finally{clearInterval(heartbeat);await redis(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,lock,owner]);}
}
