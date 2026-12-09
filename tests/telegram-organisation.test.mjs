import test from 'node:test';import assert from 'node:assert/strict';
import {canonicalCaption,indexPages,seasonLinks,recoverEpisode} from '../src/lib/telegram-organisation.ts';
import {savePremiumListPost} from '../src/lib/telegram-list.ts';
import {verifiedOrganisationCaption} from '../src/lib/telegram-organisation-worker.ts';
test('classement : titres, années et numéros confirmés seulement',()=>{
 const t={kind:'serie',id:252,name:'Tout le monde déteste Chris',year:2005};
 assert.equal(canonicalCaption(t,[{...t,season:4,episode:3}]),'Tout le monde déteste Chris (2005) — S04E03');
 assert.equal(canonicalCaption(t,[t]),'Tout le monde déteste Chris (2005)');
 assert.equal(canonicalCaption(t,[{...t,sourceEpisode:{season:3,episode:5,verifiedBy:'owner'}}]),'Tout le monde déteste Chris (2005) — S03E05');
 assert.throws(()=>canonicalCaption(t,[{...t,id:999}]));assert.throws(()=>canonicalCaption(t,[{...t,season:1,episode:1},{...t,season:1,episode:2}]));
});
test('classement : liens existants, ordre, doublons et canaux isolés',()=>{
 const r={kind:'serie',id:252};const entries=[{messageId:9,ref:{...r,season:2,episode:1},hasMedia:true},{messageId:2,ref:{...r,season:1,episode:1}},{messageId:3,ref:{...r,season:1,episode:1},hasMedia:true},{messageId:4,ref:r}];
 const links=seasonLinks('-1004339801492',entries);assert.deepEqual(links.map(e=>e.messageId),[3,9]);assert.ok(links.every(e=>e.url.startsWith('https://t.me/TheBrowser365/')));
 assert.ok(seasonLinks('-100123',entries).every(e=>e.url.startsWith('https://t.me/c/123/')));
});
test('classement : HTML échappé et pages bornées, aucune URL arbitraire',()=>{
 const pages=indexPages('Série <test>',Array.from({length:500},(_,i)=>({label:'<Épisode> & '+i+'x'.repeat(100),url:'https://t.me/TheBrowser365/'+(i+1)})));
 assert.ok(pages.length>10);assert.ok(pages.every(p=>p.length<24000));assert.ok(pages.every(p=>!p.includes('<Épisode>')));
 assert.throws(()=>indexPages('Titre',[{label:'Faux',url:'https://example.com/'}]));
});
test('index Premium : métadonnées et numéros conservés, sans identifiant de fichier Telegram',async()=>{
 let saved;const redis=async args=>{saved=JSON.parse(args[args.length-1]);return 1;};
 const env={VERCEL:'1',VERCEL_ENV:'production',TELEGRAM_LIST_ENABLED:'1',TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
 const p={messageId:1,version:1,updateId:1,text:'Série S01E02',fileName:'serie.mkv',file_id:'never-store',resolutionVersion:10,titles:[{kind:'serie',id:252,season:1,episode:2}],pending:[]};
 await savePremiumListPost(p,redis,env);assert.equal(saved.text,p.text);assert.equal(saved.fileName,p.fileName);assert.equal(saved.titles[0].episode,2);assert.equal(saved.file_id,undefined);
});
test('classement : récupération de numéros perdus seulement avec identité, sources concordantes et détail épisode',async()=>{
 const p={text:'MobLand S01E02',fileName:'MobLand.S01E02.mkv',titles:[{kind:'serie',id:247718,expectedTitle:'MobLand',year:2025}]};let calls=0;
 const request=async path=>{calls++;assert.equal(path,'/tv/247718/season/1/episode/2');return {season_number:1,episode_number:2};};
 assert.equal((await recoverEpisode(p,request)).titles[0].episode,2);assert.equal(calls,1);
 for(const change of [{fileName:'MobLand.S01E03.mkv'},{fileName:'Other.S01E02.mkv'},{fileName:'MobLand.1993.S01E02.mkv'},{text:'',fileName:undefined}])assert.deepEqual(await recoverEpisode({...p,...change},request),{...p,...change});
 assert.equal(calls,1);assert.deepEqual(await recoverEpisode(p,async()=>null),p);
});
test('écho Telegram : identité confirmée conservée uniquement pour la légende et le fichier exacts',async()=>{
 const titles=[{kind:'film',id:1571766,year:2026}],env={TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
 let reads=0;const redis=async()=>{reads++;return JSON.stringify({caption:'Kraken (2026)',fileName:'kraken.mp4',titles});};
 const input={channel:'-100111',messageId:1,text:'Kraken (2026)',fileName:'kraken.mp4'};
 assert.deepEqual((await verifiedOrganisationCaption(input,redis,env)).titles,titles);
 assert.equal(await verifiedOrganisationCaption({...input,text:'Autre'},redis,env),null);
 assert.equal(await verifiedOrganisationCaption({...input,fileName:'other.mp4'},redis,env),null);
 assert.equal(await verifiedOrganisationCaption({...input,channel:'-100999'},redis,env),null);assert.equal(reads,3);
});
