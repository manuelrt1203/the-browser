// Caption edits only. Channel layout/navigation was cancelled by the owner.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {premiumRedisCommand as redis} from '../src/lib/premium-redis.ts';
import {ORGANISATION_PREFIX as prefix,organisationTaskValid} from '../src/lib/telegram-organisation-worker.ts';
const args=process.argv.slice(2),file=args.find(a=>!a.startsWith('--'));assert.ok(file);
const plan=JSON.parse(await readFile(file,'utf8'));assert.equal(plan.run,'organisation-2026-12-09');
assert.deepEqual(plan.channels.map(c=>c.channel),[process.env.TELEGRAM_CHANNEL_ID,process.env.TELEGRAM_PREMIUM_CHANNEL_ID]);
let local={captions:[],skipped:[]};try{local=JSON.parse(await readFile(file+'.applied.json','utf8'));}catch{}
const done=new Set(local.captions.map(r=>`${r.kind}:${r.messageId}`));
const tasks=[];
for(const c of plan.channels)for(const e of c.edits){
 if(done.has(`${c.kind}:${e.messageId}`))continue;
 const before={...e.before};delete before.metadataKnown;delete before.sourceMessageId;if(!Array.isArray(before.pending))before.pending=[];
 const t={id:`${c.kind}-caption-${e.messageId}`,type:'caption',channel:c.channel,messageId:e.messageId,caption:e.caption,before};
 assert.equal(organisationTaskValid(t),true);tasks.push(t);
}
await writeFile(file+'.captions-only.json',JSON.stringify({tasks}),{mode:0o600});
if(args.includes('--apply'))for(let i=0;i<tasks.length;i+=20){await redis(['EVAL',"local n=0; for i=1,#ARGV,2 do if redis.call('SADD',KEYS[1],ARGV[i])==1 then redis.call('RPUSH',KEYS[2],ARGV[i+1]); n=n+1 end end; return n",2,prefix+':queued',prefix+':queue',...tasks.slice(i,i+20).flatMap(t=>[t.id,JSON.stringify(t)])]);}
console.log(JSON.stringify({mode:args.includes('--apply')?'queued':'dry-run',captionEdits:tasks.length,newMessages:0}));
