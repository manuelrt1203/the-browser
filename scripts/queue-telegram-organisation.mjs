// Queue only the reviewed in-place organisation. No sending, deletion or copy.
import assert from 'node:assert/strict';import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {premiumRedisCommand as redis} from '../src/lib/premium-redis.ts';
import {ORGANISATION_PREFIX as prefix,organisationTaskValid} from '../src/lib/telegram-organisation-worker.ts';
import {seasonLinks,titleLabel} from '../src/lib/telegram-organisation.ts';import {telegramMessageUrl} from '../src/lib/catalogue-links.ts';
const args=process.argv.slice(2),file=args.find(a=>!a.startsWith('--'));assert.ok(file);const plan=JSON.parse(await readFile(file,'utf8'));assert.equal(plan.run,'organisation-2026-12-09');
assert.deepEqual(plan.channels.map(c=>c.channel),[process.env.TELEGRAM_CHANNEL_ID,process.env.TELEGRAM_PREMIUM_CHANNEL_ID]);
const tasks=[],captions=[];let local={captions:[],skipped:[]};try{local=JSON.parse(await readFile(file+'.applied.json','utf8'));}catch{}
const knownDone=new Set(local.captions.map(r=>`${r.kind}:${r.messageId}`)),unavailable=new Set(local.skipped.filter(r=>r.reason==='message-unavailable').map(r=>`${r.kind}:${r.messageId}`));
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,20);
function chunks(entries){const parts=[];let part=[],size=0;for(const e of entries){if(part.length&&(size+e.label.length+1>2800||part.length>=100)){parts.push(part);part=[];size=0;}part.push(e);size+=e.label.length+1;}if(part.length)parts.push(part);return parts;}
for(const c of [...plan.channels].reverse()){
 const {channel,kind}=c,root=[];
 const add=(t)=>{t.channel=channel;t.id=`${kind}-${t.id}`;assert.equal(organisationTaskValid(t),true,`Invalid ${t.id}`);tasks.push(t);};
 for(const g of c.groups){
  if(g.kind==='film'){
   const entries=[...g.entries].filter(e=>!unavailable.has(`${kind}:${e.messageId}`)).sort((a,b)=>Number(b.hasMedia)-Number(a.hasMedia)||a.messageId-b.messageId);
   if(entries.length)root.push({label:`🎬 ${titleLabel(g)}`,url:telegramMessageUrl(channel,entries[0].messageId)});continue;
  }
  const links=seasonLinks(channel,g.entries.filter(e=>!unavailable.has(`${kind}:${e.messageId}`))),seasons=[...new Set(links.map(e=>e.season))],buttons=[];
  for(const season of seasons){const rows=links.filter(e=>e.season===season);for(const [page,entries] of chunks(rows).entries()){
   const slot=`serie-${g.id}-s${season}-p${page}`;add({id:slot,slot,type:'index',heading:`${titleLabel(g)} · Saison ${String(season).padStart(2,'0')}`,links:entries.map(e=>({label:e.label,url:e.url}))});buttons.push({label:`Saison ${season}${page?' · suite':''}`,slot});
  }}
  const numberedIds=new Set(links.map(e=>e.messageId));
  const other=[...new Set(g.entries.filter(e=>!numberedIds.has(e.messageId)&&!episodeNumberSafe(e.ref)&&!unavailable.has(`${kind}:${e.messageId}`)).map(e=>e.messageId))];
  for(const [page,entries] of chunks(other.map(id=>({label:`Publication ${id}`,url:telegramMessageUrl(channel,id)}))).entries()){
   const slot=`serie-${g.id}-other-${page}`;add({id:slot,slot,type:'index',heading:`${titleLabel(g)} · Autres publications`,links:entries});buttons.push({label:`Autres publications${page?' · suite':''}`,slot});
  }
  if(!buttons.length)continue;
  const slot=`serie-${g.id}-poster`;add({id:slot,slot,type:'poster',title:{kind:g.kind,id:g.id,name:g.name,year:g.year},photo:g.poster??undefined,buttons});root.push({label:`📺 ${titleLabel(g)}`,slot});
 }
 const rootSlots=[];for(const [page,entries] of chunks(root).entries()){
  const slot=`root-${page}`;add({id:slot,slot,type:'index',heading:`The Browser · ${kind==='public'?'Catalogue gratuit':'Catalogue Premium'}${page?' · suite':''}`,links:entries});rootSlots.push(slot);
 }
 let first=rootSlots[0];if(rootSlots.length>1){first='root-navigation';add({id:first,slot:first,type:'index',heading:`The Browser · ${kind==='public'?'Catalogue gratuit':'Catalogue Premium'}`,links:rootSlots.map((slot,i)=>({label:`Catalogue · page ${i+1}/${rootSlots.length}`,slot}))});}
 if(first)add({id:'pin',slot:first,type:'pin'});
 for(const e of c.edits){if(knownDone.has(`${kind}:${e.messageId}`)||unavailable.has(`${kind}:${e.messageId}`))continue;
  const before={...e.before};delete before.metadataKnown;delete before.sourceMessageId;if(!Array.isArray(before.pending))before.pending=[];
  const t={id:`${kind}-caption-${e.messageId}`,type:'caption',channel,messageId:e.messageId,caption:e.caption,before};assert.equal(organisationTaskValid(t),true);captions.push(t);
 }
}
function episodeNumberSafe(ref){const n=ref.sourceEpisode??ref;return Number.isInteger(n.season)&&Number.isInteger(n.episode)&&n.episode>0;}
// Indexes first: navigation becomes available while the long rename queue drains.
tasks.push(...captions);
await writeFile(file+'.queue.json',JSON.stringify({tasks,blocked:plan.channels.map(c=>({kind:c.kind,entries:c.blocked})),captionsAlreadyDone:local.captions.length}),{mode:0o600});
if(args.includes('--apply')){
 for(let start=0;start<tasks.length;start+=20){const chunk=tasks.slice(start,start+20);await redis(['EVAL',"local n=0; for i=1,#ARGV,2 do if redis.call('SADD',KEYS[1],ARGV[i])==1 then redis.call('RPUSH',KEYS[2],ARGV[i+1]); n=n+1 end end; return n",2,prefix+':queued',prefix+':queue',...chunk.flatMap(t=>[t.id,JSON.stringify(t)])]);}
 for(const r of local.captions.filter(r=>r.mediaKind==='photo')){const channel=plan.channels.find(c=>c.kind===r.kind).channel;await redis(['SET',`${prefix}:poster-candidate:${channel}:${r.titleKind}-${r.titleId}`,String(r.messageId),'NX']);}
 await redis(['HSET',prefix+':stats','captionsBeforeQueue',local.captions.length,'unavailableBeforeQueue',local.skipped.length,'plannedTasks',tasks.length,'lastState','queued']);
}
console.log(JSON.stringify({mode:args.includes('--apply')?'queued':'dry-run',tasks:tasks.length,indexes:tasks.length-captions.length,captions:captions.length,alreadyDone:local.captions.length,unavailable:local.skipped.length,planHash:digest(JSON.stringify(tasks))}));
