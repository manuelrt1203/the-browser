import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCandidate,createResolver} from '../src/lib/telegram-resolution.ts';
import {presentHasFallenSeasons} from '../src/lib/catalogue-season-presentation.ts';
import {catalogueState,browseCatalogue,decodeWatchlist,validTitleId,findCatalogueTitle} from '../src/lib/catalogue-browsing.ts';
import {publicationsForTitle} from '../src/lib/catalogue-links.ts';
const episodes=Array.from({length:8},(_,i)=>({episode_number:i+1}));
const seasons=[{season_number:1,name:'Paris Has Fallen',air_date:'2024-09-23',poster_path:'/paris.jpg',overview:'Paris',episodes},{season_number:2,name:'Apollo Has Fallen',air_date:'2026-09-14',poster_path:'/apollo.jpg',overview:'Apollo',episodes}];
const publication=(season,episode,id)=>({season,...(episode?{episode}:{}),messageId:id,url:`https://t.me/TheBrowser365/${id}`,hasMedia:!!episode,numbering:'tmdb'});
const title={id:'serie-232018',title:'Has Fallen',kind:'serie',year:2024,genres:['Action'],synopsis:'Series',poster:'base.jpg',watchUrl:'https://www.themoviedb.org/tv/232018/watch?locale=FR',telegramPublications:[publication(1,undefined,10),publication(1,1,11),publication(1,2,12),publication(2,undefined,20),publication(2,6,26)],episodes:[{season:1,episode:1},{season:1,episode:2},{season:2,episode:6}]};

test('Paris and Apollo have separate posters, years, URLs and actual episodes',()=>{
 const cards=presentHasFallenSeasons(title,seasons);assert.equal(cards.length,2);
 const [paris,apollo]=cards;assert.equal(paris.id,'serie-232018-s1');assert.equal(apollo.id,'serie-232018-s2');
 assert.equal(paris.title,'Paris Has Fallen');assert.equal(paris.year,2024);assert.ok(paris.poster.endsWith('/paris.jpg'));assert.equal(paris.telegramUrl,'https://t.me/TheBrowser365/11');assert.deepEqual(paris.telegramPublications.map(p=>p.messageId),[10,11,12]);assert.deepEqual(paris.episodes,[{season:1,episode:1},{season:1,episode:2}]);
 assert.equal(apollo.title,'Apollo Has Fallen');assert.equal(apollo.year,2026);assert.ok(apollo.poster.endsWith('/apollo.jpg'));assert.equal(apollo.telegramUrl,'https://t.me/TheBrowser365/26');assert.equal(apollo.latestPublicationId,26);assert.deepEqual(apollo.telegramPublications.map(p=>p.messageId),[20,26]);assert.equal(title.title,'Has Fallen');
 for(const [query,id] of [['Paris','serie-232018-s1'],['Apollo','serie-232018-s2'],['Apolo','serie-232018-s2']])assert.deepEqual(browseCatalogue(cards,catalogueState(new URLSearchParams({q:query})),new Set()).map(t=>t.id),[id]);
});
test('Only published seasons appear; unknown media are never silently discarded',()=>{
 const onlyApollo={...title,telegramPublications:title.telegramPublications.filter(p=>p.season===2)};
 assert.deepEqual(presentHasFallenSeasons(onlyApollo,seasons).map(t=>t.title),['Apollo Has Fallen']);
 const unknown={...title,telegramPublications:[...title.telegramPublications,{messageId:30,hasMedia:true,url:'x'}]};assert.deepEqual(presentHasFallenSeasons(unknown,seasons),[unknown]);
 assert.deepEqual(presentHasFallenSeasons({...title,id:'serie-1'},seasons),[{...title,id:'serie-1'}]);
});
test('Season metadata cannot substitute an unrelated title, year or cover',()=>{
 for(const wrong of [{...seasons[0],name:'Other'},{...seasons[0],air_date:'2026-01-01'},{...seasons[0],episodes:Array(8).fill({episode_number:1})}])assert.throws(()=>presentHasFallenSeasons(title,[wrong]),/METADATA_INVALID/);
 assert.equal(presentHasFallenSeasons(title,[{...seasons[0],poster_path:null}])[0].poster,undefined);
});
test('Share links and saved Has Fallen entries survive the season split',()=>{
 const cards=presentHasFallenSeasons(title,seasons);
 assert.equal(catalogueState(new URLSearchParams({fiche:cards[1].id})).title,cards[1].id);
 assert.equal(findCatalogueTitle(cards,'serie-232018').id,cards[0].id);assert.equal(findCatalogueTitle(cards,cards[1].id).id,cards[1].id);
 assert.deepEqual(decodeWatchlist('["serie-232018","film-1","serie-232018-s2"]'),['serie-232018-s1','serie-232018-s2','film-1']);
 for(const invalid of ['film-1-s2','serie-232018-s01','serie-232018-s9999','serie-232018-s2/../'])assert.equal(validTitleId(invalid),false);
});
test('Season posters retain season ownership without inventing an episode',()=>{
 const p={messageId:1,version:1,updateId:1,text:'Paris',pending:[],mediaType:'photo',titles:[{kind:'serie',id:232018,season:1}]};
 assert.deepEqual(publicationsForTitle('serie-232018',{'-1004339801492:1':p}),[{messageId:1,url:'https://t.me/TheBrowser365/1',hasMedia:false,season:1}]);
});
test('Named-season filenames map Apollo season 1 to canonical season 2',()=>{
 for(const [input,season,episode] of [['Paris Has Fallen [S01E08] [VF] @kinemavf.mp4',1,8],['Paris Has Fallen',1,undefined],['Apolo Has Fallen Saison 1 Épisode 02.mp4',2,2],['Apollo Has Fallen (2026) — S02E05',2,5],['Has.Fallen.S02E06.MULTi.1080p.WEB.x264-SUPPLY.mkv.mp4',2,6]]){
  const c=parseCandidate(input);assert.equal(c.query,'Has Fallen',input);assert.equal(c.kind,'serie');assert.equal(c.year,2024);assert.equal(c.season,season);assert.equal(c.episode,episode);
 }
 assert.notEqual(parseCandidate('Paris Has Fallen (2026)').query,'Has Fallen');assert.notEqual(parseCandidate('Apollo Has Fallen S03E01').query,'Has Fallen');
 assert.equal(parseCandidate('Countdown.S01E13.Final').query,'Countdown');assert.equal(parseCandidate('Countdown.S01E13.Final').year,2025);
});
test('Named seasons still verify the canonical TMDB identity and each actual episode',async()=>{
 const prior=globalThis.fetch;const seen=[];globalThis.fetch=async input=>{const u=new URL(String(input));seen.push(u.pathname);
  if(u.pathname==='/3/tv/232018')return Response.json({id:232018,name:'Has Fallen',original_name:'Has Fallen',first_air_date:'2024-09-23'});
  if(u.pathname==='/3/tv/232018/season/2/episode/2')return Response.json({season_number:2,episode_number:2});
  if(u.pathname==='/3/tv/232018/season/2/episode/99')return new Response(null,{status:404});throw Error('Unexpected request '+u.pathname);
 };
 try{const resolve=createResolver();const r=await resolve(parseCandidate('Apolo Has Fallen Saison 1 Épisode 02.mp4'));assert.equal(r.title.id,232018);assert.equal(r.title.season,2);assert.equal(r.title.episode,2);const missing=await resolve(parseCandidate('Apollo Has Fallen S01E99.mp4'));assert.equal(missing.reason,'episode-non-verifie');assert.equal(missing.title.episode,undefined);assert.ok(seen.includes('/3/tv/232018/season/2/episode/2'));}finally{globalThis.fetch=prior;}
});
