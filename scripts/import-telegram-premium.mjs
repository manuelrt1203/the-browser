// Metadata only, dry-run by default. Never downloads, copies or publishes media.
import {readFile, writeFile, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {planPremiumImport,applyPremiumImport} from '../src/lib/telegram-premium-import.ts';
import {inventoryTitles} from '../src/lib/telegram-list.ts';

const [file,...flags]=process.argv.slice(2),apply=flags.includes('--apply'),reportAt=flags.indexOf('--report');
if(!file||flags.some((f,i)=>f!=='--apply'&&f!=='--report'&&!(reportAt>=0&&i===reportAt+1))||reportAt>=0&&(!flags[reportAt+1]||flags[reportAt+1].startsWith('--'))||flags.filter(f=>f==='--report').length>1)throw Error('Usage: node --experimental-strip-types scripts/import-telegram-premium.mjs EXPORT.json [--apply] [--report RAPPORT.json]');
const reportFile=reportAt>=0?resolve(flags[reportAt+1]):join(tmpdir(),`telegram-premium-import-${randomUUID()}.json`);
if(resolve(file)===reportFile)throw Error('Le rapport ne peut pas remplacer l’export.');
try{
 const info=await stat(file);if(!info.isFile()||info.size>32*1024*1024)throw Error('EXPORT_SIZE_INVALID');
 const plan=await planPremiumImport(JSON.parse(await readFile(file,'utf8')));
 const report={mode:apply?'apply':'dry-run',total:plan.total,identified:plan.entries.length,ignored:plan.ignored,titles:inventoryTitles(plan.entries),review:plan.review};
 await writeFile(reportFile,JSON.stringify(report,null,2)+'\n',{mode:0o600});
 let result={imported:0,unchanged:0};
 if(apply){
  async function bot(method,body){
   let r,j;try{r=await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});j=await r.json();}catch{throw Error('BOT_VERIFICATION_UNAVAILABLE');}
   if(!r.ok||!j.ok)throw Error('BOT_VERIFICATION_FAILED');return j.result;
  }
  const me=await bot('getMe',{}),chat=await bot('getChat',{chat_id:plan.channelId});
  const member=await bot('getChatMember',{chat_id:plan.channelId,user_id:me.id});
  if(me.username!=='Thebrowser365_bot'||String(chat.id)!==plan.channelId||chat.type!=='channel'||!['administrator','creator'].includes(member.status))throw Error('PREMIUM_BOT_MISMATCH');
  result=await applyPremiumImport(plan);
  Object.assign(report,result);await writeFile(reportFile,JSON.stringify(report,null,2)+'\n',{mode:0o600});
 }
 console.log(JSON.stringify({mode:report.mode,posts:plan.total,identified:plan.entries.length,unidentified:plan.ignored,uniqueTitles:report.titles.length,reviewPosts:plan.review.length,...result,report:reportFile}));
}catch{
 console.error('Import Premium interrompu. Vérifier le format JSON, le canal configuré et les accès TMDB/Redis/Telegram. Une reprise conserve les entrées plus récentes ; aucun média n’est envoyé.');
 process.exitCode=1;
}
