import test from 'node:test';
import assert from 'node:assert/strict';
import {premiumShowcaseInventory} from '../src/lib/telegram-list.ts';
import {premiumShowcaseCard,filterPremiumShowcase} from '../src/lib/premium-showcase-cards.ts';

const env={TELEGRAM_CHANNEL_ID:'-100111',TELEGRAM_PREMIUM_CHANNEL_ID:'-100222'};
const post=(id,titles,extra={})=>({messageId:id,version:1,updateId:2,resolutionVersion:13,titles,pending:0,...extra});
const ref={kind:'film',id:900001,expectedTitle:'Été privé',year:2026};

test('vitrine : seule la base Premium est lue, dédoublonnée et projetée sans données Telegram',async()=>{
 const calls=[];
 const inventory=await premiumShowcaseInventory(async command=>{calls.push(command);return ['1',JSON.stringify(post(1,[ref],{text:'PRIVATE CAPTION https://t.me/c/222/1',fileName:'secret-file.mkv'})),'2',JSON.stringify(post(2,[ref])),'3',JSON.stringify(post(3,[]))];},env);
 assert.deepEqual(calls,[['HGETALL','the-browser:{telegram-list:-100222}:posts']]);
 assert.deepEqual(inventory,[{kind:'film',id:900001,name:'Été privé',year:2026}]);
 assert.doesNotMatch(JSON.stringify(inventory),/PRIVATE|t\.me|fileName|messageId|222/);
});
test('vitrine : canal public ou stockage corrompu refusés avant tout affichage',async()=>{
 for(const target of ['-100111','@somewhere',''])await assert.rejects(premiumShowcaseInventory(async()=>{throw Error('must not read');},{...env,TELEGRAM_PREMIUM_CHANNEL_ID:target}),/CHANNEL_INVALID/);
 for(const raw of [null,['1'],['8',JSON.stringify(post(7,[ref]))],['1','not json']])await assert.rejects(premiumShowcaseInventory(async()=>raw,env));
});
test('vitrine : identification humaine de l’affiche exacte, jamais de la vidéo générique voisine',async()=>{
 const live={...env,TELEGRAM_PREMIUM_CHANNEL_ID:'-1003958043288'};
 const read=async p=>premiumShowcaseInventory(async()=>p.flatMap(p=>[String(p.messageId),JSON.stringify(p)]),live);
 assert.equal((await read([post(520,[],{text:'In the grey'}),post(521,[],{text:'index-v1-a1.mp4',fileName:'index-v1-a1.mp4'})]))[0].id,1122573);
 for(const p of [post(521,[],{text:'In the grey'}),post(520,[],{text:'Different title'}),post(520,[],{text:'In the grey',fileName:'index-v1-a1.mp4'})])assert.deepEqual(await read([p]),[]);
 assert.deepEqual(await premiumShowcaseInventory(async()=>['520',JSON.stringify(post(520,[],{text:'In the grey'}))],env),[]);
});
test('vitrine : le payload des affiches exclut tous les liens, épisodes et champs privés',()=>{
 const card=premiumShowcaseCard({id:'film-900001',kind:'film',title:'Été privé',aliases:['Private Summer'],year:2026,poster:'https://image.tmdb.org/t/p/w342/poster.jpg',synopsis:'ignored',genres:['Drame'],watchUrl:'https://watch.invalid',telegramUrl:'https://t.me/c/222/1',telegramPublications:[{url:'https://t.me/c/222/1'}],episodes:[{season:1,episode:1}],fileName:'secret.mkv',channelId:'-100222'});
 assert.deepEqual(Object.keys(card).sort(),['id','title','aliases','kind','year','poster'].sort());
 assert.doesNotMatch(JSON.stringify(card),/telegram|t\.me|watch|episode|secret|channelId|synopsis/);
 assert.equal(premiumShowcaseCard({...card,poster:'https://t.me/private.jpg'}).poster,undefined);
});
test('vitrine : recherche française, titre original, année et filtres combinés sans mélange public',()=>{
 const items=[{id:'film-1',title:'L’Été',aliases:['Summer'],kind:'film',year:2026},{id:'serie-2',title:'Le Retour',aliases:[],kind:'serie',year:2025}];
 assert.equal(filterPremiumShowcase(items,'ete','all').length,1);
 assert.equal(filterPremiumShowcase(items,'summer 2026','film').length,1);
 assert.equal(filterPremiumShowcase(items,'summer','serie').length,0);
 assert.equal(filterPremiumShowcase(items,'','all').length,2);
 assert.equal(filterPremiumShowcase(items,'unknown','all').length,0);
});
