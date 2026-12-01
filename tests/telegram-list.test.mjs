import test from 'node:test';
import assert from 'node:assert/strict';
import {listCommand,listPage,inventoryTitles,telegramListEnabled,telegramListAuthorized} from '../src/lib/telegram-list.ts';

test('liste : commandes françaises, destination bornée et pages explicites',()=>{
 assert.equal(listCommand('/liste'),'help');
 assert.deepEqual(listCommand('/liste public'),{channel:'public',kind:'all',page:0});
 assert.deepEqual(listCommand('/liste canal normal films 2'),{channel:'public',kind:'film',page:1});
 assert.deepEqual(listCommand('/liste@Thebrowser365_bot PREMIUM séries'),{channel:'premium',kind:'serie',page:0});
 assert.equal(listCommand('/liste@OtherBot premium'),null);
 assert.equal(listCommand('/copier Chris'),null);
 for(const text of ['/liste https://t.me/other','/liste premium films -1','/liste public tous 0','/liste public séries 10001','/liste premium erreur'])assert.equal(listCommand(text),'help',text);
});
test('liste : activation Production uniquement et canaux distincts',()=>{
 const env={VERCEL:'1',VERCEL_ENV:'production',TELEGRAM_LIST_ENABLED:'1',TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
 assert.equal(telegramListEnabled(env),true);
 for(const change of [{VERCEL_ENV:'preview'},{VERCEL:'0'},{TELEGRAM_LIST_ENABLED:'0'},{TELEGRAM_PREMIUM_CHANNEL_ID:'-100111'},{TELEGRAM_CHANNEL_ID:'@foreign'}])assert.equal(telegramListEnabled({...env,...change}),false);
});
test('liste : autorisation explicite strictement limitée aux comptes de liste, sans élargir la copie',async()=>{
 const env={TELEGRAM_LIST_ADMIN_IDS:' 12345, 123456 , invalide ',TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
 let calls=0;const api=async()=>{calls++;return {status:'administrator'};};
 assert.equal(await telegramListAuthorized(12345,env,api),true);assert.equal(calls,0);
 assert.equal(await telegramListAuthorized(1234,env,api),false);assert.equal(calls,2);
 assert.equal(await telegramListAuthorized(-1,env,api),false);
 const {telegramCopyService}=await import('../src/lib/telegram-copy.ts');
 assert.equal(await telegramCopyService({bot:api},env).authorized(12345),false);
});
test('liste : un titre par œuvre, homonymes et types distincts, aucun nom inventé',()=>{
 const a={kind:'film',id:890001,expectedTitle:'Même nom',year:1998};
 const titles=inventoryTitles([{titles:[a,a]},{titles:[{...a,id:890002,year:2020},{...a,kind:'serie',id:890003}, {kind:'film',id:890004}]}]);
 assert.equal(titles.length,3);assert.equal(titles.filter(t=>t.kind==='film').length,2);assert.deepEqual(titles.filter(t=>t.kind==='film').map(t=>t.year),[1998,2020]);
 assert.throws(()=>inventoryTitles([{titles:[{kind:'film',id:-1,expectedTitle:'Faux'}]}]));
});
test('liste : pages complètes, tri, limites Telegram et navigation par boutons sans URL privée',()=>{
 const posts=Array.from({length:45},(_,i)=>({titles:[{kind:i%2?'serie':'film',id:900000+i,expectedTitle:'🎬'.repeat(200)+' '+i,year:2000+i%20}]}));
 const inventory={titles:inventoryTitles(posts),posts:88,pending:2};
 for(const page of [0,1,2,9999]){
  const result=listPage(inventory,{channel:'premium',kind:'all',page});
  assert.ok(result.text.length<4096);assert.match(result.text,/anciens envois manuels/);assert.ok(!JSON.stringify(result).includes('https://'));
  assert.ok(result.reply_markup.inline_keyboard.flat().every(b=>b.callback_data.length<=64));
  assert.match(result.text,page<2?new RegExp(`page ${page+1}/3`):/page 3\/3/);
 }
 const films=listPage(inventory,{channel:'public',kind:'film',page:0});assert.match(films.text,/23 titre/);assert.ok(!films.text.includes('📺 '));
 const empty=listPage({titles:[],posts:1,pending:1},{channel:'premium',kind:'serie',page:0});assert.match(empty.text,/Aucun titre identifié/);assert.match(empty.text,/1 publication\(s\) non identifiée/);
});
