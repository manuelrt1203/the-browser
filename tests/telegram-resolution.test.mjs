import test from 'node:test';
import assert from 'node:assert/strict';
import { createResolver, parseCandidate, resolvePublication, matchesCandidate } from '../src/lib/telegram-resolution.ts';

const fixtures = [
  ['House Of Dragon S3E1', 'House of the Dragon', 'serie', 2022,3,1],
  ['House of the Dragon - Saison 3 - Épisode 1 .mp4','House of the Dragon','serie',2022,3,1],
  ['House of dagon S3E2.mp4','House of the Dragon','serie',2022,3,2],
  ['Reacher.S04e04.Karambits.And.Pieces.Amzn.Web.H264-Byor.mp4','Reacher','serie',2022,4,4],
  ['[ @Films_and_series_Fr ] From Saison 4 Ep 05 VF.mp4','From','serie',2022,4,5],
  ['Les carnets de l’apothicaire S01EP01.mp4','Les Carnets de l’apothicaire','serie',2023,1,1],
  ['Miraculous SO7E01.mp4','Miraculous : Les Aventures de Ladybug et Chat Noir','serie',2015,7,1],
  ['Superman And Lois 2021.mp4','Superman et Loïs','serie',2021],
  ['EP 2Squid Game.mp4','Squid Game','serie',2021,undefined,2],
  ['A Different Worldt S01E02.mp4','A Different World','serie',2026,1,2],
  ['Aladdin 2019.mp4','Aladdin','film',2019],
  ['Brothers.2009.FRENCH.mp4','Brothers','film',2009],
  ['Film Flashpoint 2007 @FilmSerieFeuilleton.mp4','Flashpoint','film',2007],
  ['Let It Shine 2012.mp4','Let It Shine','film',2012],
  ['_@ACT_ZONE@_MAÎTRES_DE_L’UNIVERS_VF.mp4','Les Maîtres de l’univers','film'],
  ['_🎥ACTION_ZONE🎥MUTINY_VF_2026.mp4','Mutiny','film',2026],
  ['Moana.2026.Multi.Ca.WEBRIP.mp4','Moana','film',2026],
  ['Moana (Live Action)','Moana','film',2026],
  ['HOPE_Film_Complet_en_Français_SALMAN_DILMAHOMED_360p,_h264.mp4','Hope','film'],
  ['Resident Evil 2026 Multi Ca.mp4','Resident Evil','film',2026],
  ['@yahxe~Kill Zone 2005.mp4','Kill Zone','film',2005],
  ['shreeek 3.mpg','Shrek le troisième','film',2007],
  ['shreek 2.mpg','Shrek 2','film',2004],
  ['Oxtorrent.Com.The.Fault.In.Our.Stars.2014.mp4','Nos étoiles contraires','film',2014],
  ['Mulan I','Mulan','film',1998],
  ['Mulan 1.avi','Mulan','film',1998],
  ['Mulan II','Mulan II','film',2004],
  ['Mulan 2.avi','Mulan II','film',2004],
  ['@SerieFilmBox Violetta 1x01.mp4','Violetta','serie',2012,1,1],
  ['Violetta_2X80.mp4','Violetta','serie',2012,2,80],
  ['Violetta 3×05.mkv','Violetta','serie',2012,3,5],
  ['Pocahontas 1995 French.avi','Pocahontas, une légende indienne','film',1995],
  ['A La Recherche Du Bonheur French-Stream.At.mp4','À la recherche du bonheur','film',2006],
  ['_Torrent911_org_The_Batman_2022_TRUEFRENCH_BDRip_x264_EXTREME.mkv','The Batman',undefined,2022],
  ['Waiting to exhale 1.mp4','Waiting to Exhale',undefined],
  ['Waiting to Exhale part 2.mp4','Waiting to Exhale',undefined],
  ['H2O_Saison_2_Episode_19_L’héritage_des_sirènes_Partie_1.mp4','H2O','serie',2006,2,19],
  ['H2O - Saison 3 Episode 26 Remise des diplômes.mp4','H2O','serie',2006,3,26],
  ['Stranger_Things_S05e07_Truefrench_Chapitre_Sept_Le_Pont_WEBRIP.mp4','Stranger Things','serie',undefined,5,7],
  ['Dragon_Ball_Super_Beerus_S01E09_1080p_AMZN_WEB_DL_JPN.mkv','Dragon Ball Super : Beerus','serie',2026,1,9],
  ['Erai_raws_Dragon_Ball_Super_Beerus_09_REPACK_1080p_CR_WEB_DL_AVC.mkv','Dragon Ball Super : Beerus','serie',2026,undefined,9],
  ['DBS Beerus Episode 09','Dragon Ball Super : Beerus','serie',2026,undefined,9],
  ['L-Homme-a-la-Hotte-HD-2026.mp4','L-Homme-a-la-Hotte',undefined,2026],
  ['Serie_Blacklist_saison_2_épisode_3_Streaming_en_VF_et_VOSTFR.mp4','Blacklist','serie',2013,2,3],
  ['📺 SÉRIE : THE BLACKLIST','Blacklist','serie',2013],
  ['Ninja_Condor_13_Action_Film_complet_en_français_Fighting_Spirit.mp4','Ninja Condor 13',undefined],
  ['Les sept grand maître de Shaolin','Les Sept grands maîtres de Shaolin','film',1977],
  ['The_7_Grandmasters_1977_Seven_challenges_One_final_fight_The_path.mp4','Les Sept grands maîtres de Shaolin','film',1977],
  ['La 36 ème Chambre de Shaolin','La 36ème Chambre de Shaolin','film',1978],
  ['36_eme_chambre_de_shaolin_film_complet_en_français_action_movie.mp4','La 36ème Chambre de Shaolin','film',1978],
  ['Cinema Time 🍿🎬 Beast (2022).mkv','Beast',undefined,2022],
  ['Tyler Rake : Extraction','Tyler Rake','film',2020],
  ['[ @FILMS_SERI01 ] EXTRACTION 01 2020 VF.mkv','Tyler Rake','film',2020],
  ['[ @FILMS_SERI01 ] EXTRACTION 02 VF 2023.mkv','Tyler Rake 2','film',2023],
];
for (const [input,query,kind,year,season,episode] of fixtures) test(`corpus : ${input}`, () => {
  const actual=parseCandidate(input);
  assert.ok(actual);
  assert.equal(actual.query,query);
  assert.equal(actual.kind,kind);
  assert.equal(actual.year,year);
  assert.equal(actual.season,season);
  assert.equal(actual.episode,episode);
});

test('les fichiers auxiliaires et appels promotionnels ne sont pas des titres', () => {
  for (const input of ['index-v1-a1','sticker webp','AJOUTE NOTRE DOSSIER COMPLET','1.mp4','https://t.me/addlist/test']) assert.equal(parseCandidate(input),null,input);
});
test('une légende explicite fournit le titre et son épisode sur plusieurs lignes, sans voisinage',async()=>{
 const seen=[];const resolve=async c=>{seen.push(c);return {title:{kind:'serie',id:46952,year:2013,expectedTitle:c.query,...(c.season!==undefined?{season:c.season}:{}),...(c.episode!==undefined?{episode:c.episode}:{})}};};
 const text='📺 SÉRIE : THE BLACKLIST\n📂 - SAISON 3 -\n\n📼 S03 E07';
 const r=await resolvePublication({text,fileName:'v.mp4'},resolve);assert.ok(r.titles.some(t=>t.season===3&&t.episode===7));assert.ok(seen.some(c=>c.query==='Blacklist'&&c.episode===7));
 const other=[];await resolvePublication({text:text+'\n📼 S03 E08'},async c=>{other.push(c);return {reason:'ambigu'};});assert.ok(!other.some(c=>c.episode!==undefined));
});
test('une année explicite différente ne transforme pas Extraction en Tyler Rake',()=>{
 assert.deepEqual(parseCandidate('Extraction.2015.FRENCH.mkv'),{query:'Extraction',kind:'film',year:2015});
 assert.deepEqual(parseCandidate('Extraction.2020.FRENCH.mkv'),{query:'Tyler Rake',kind:'film',year:2020});
});
test('une légende S05E01 seule contredit aussi un fichier S04E01, sans saison inventée',async()=>{
 const r=await resolvePublication({text:'S05 E01',fileName:'MES PREMIÈRES FOIS S04 E01.mp4'},async c=>({title:{kind:'serie',id:100883,expectedTitle:c.query,year:2020,season:c.season,episode:c.episode}}));
 assert.equal(r.titles[0].id,100883);assert.equal(r.titles[0].season,undefined);assert.equal(r.titles[0].episode,undefined);assert.ok(r.review.some(e=>e.reason==='episodes-contradictoires'));
});
test('Beast confirmé : choix borné aux sources exactes, sans préférence pour les autres publications',()=>mockTmdb(async()=>{
 const {verifiedTitleSources}=await import('../src/data/telegram-corrections.ts');const source=verifiedTitleSources.find(s=>s.messageId===2142);
 const r=await resolvePublication(source);assert.equal(r.titles[0].id,760741);assert.deepEqual(r.review,[]);
 for(const change of [{messageId:99999},{channelId:'-100999'},{fileName:'Beast.2022.mkv'},{text:'Beast autre copie'}]){
  const other=await resolvePublication({...source,...change},async()=>({reason:'ambigu'}));assert.equal(other.titles.length,0);
 }
},url=>{assert.equal(url.pathname,'/3/movie/760741');return Response.json({id:760741,title:'Beast',original_title:'Beast',release_date:'2022-08-11'});}));
test('une fiche incohérente ne peut pas profiter de la confirmation Beast',()=>mockTmdb(async()=>{
 const r=await resolvePublication({channelId:'-1004339801492',messageId:2141,text:'Beast'});assert.equal(r.titles.length,0);assert.equal(r.review[0].reason,'fiche-incoherente');
},()=>Response.json({id:760741,title:'Beast',release_date:'2024-01-01'})));

test('le titre, le type et l’année protègent des remakes et faux IDs', () => {
  assert.equal(matchesCandidate({id:651,name:'60 Minutes',first_air_date:'1968-01-01'},'serie',{query:'A Different World',kind:'serie'}),false);
  assert.equal(matchesCandidate({id:103269,title:'Superman contre l’Élite',release_date:'2012-01-01'},'film',{query:'Let It Shine',kind:'film',year:2012}),false);
  assert.equal(matchesCandidate({id:277834,title:'Moana',release_date:'2016-01-01'},'film',{query:'Moana',kind:'film',year:2026}),false);
  assert.equal(matchesCandidate({id:1,name:'Carrie',first_air_date:'2026-01-01'},'serie',{query:'Carrie',kind:'film'}),false);
});

async function mockTmdb(run, handler) {
  const old=globalThis.fetch, token=process.env.TMDB_READ_TOKEN;
  process.env.TMDB_READ_TOKEN='test-token';
  globalThis.fetch=async (input) => {
    const url=new URL(input);
    assert.equal(url.hostname,'api.themoviedb.org');
    return handler(url);
  };
  try { await run(); } finally { globalThis.fetch=old; if(token===undefined)delete process.env.TMDB_READ_TOKEN;else process.env.TMDB_READ_TOKEN=token; }
}
const show={id:94997,name:'House of the Dragon',original_name:'House of the Dragon',first_air_date:'2022-08-21'};
test('l’exemple utilisateur lit nom de fichier et texte, conserve saison/épisode et mutualise les recherches', () => {
  let searches=0;
  return mockTmdb(async () => {
    const result=await resolvePublication({text:'House Of Dragon S3E1',fileName:'House of the Dragon - Saison 3 - Épisode 1 .mp4'});
    assert.deepEqual(result.review,[]);
    assert.equal(result.titles.length,1);
    assert.equal(result.titles[0].id,94997);
    assert.equal(result.titles[0].season,3);
    assert.equal(result.titles[0].episode,1);
    assert.equal(searches,0);
  },url => {
    if(url.pathname.endsWith('/search/tv')){searches++;return Response.json({results:[show],total_pages:1});}
    if(url.pathname.includes('/season/'))return Response.json({season_number:3,episode_number:1});
    return Response.json(show);
  });
});

test('une homonymie reste en attente ; aucune sélection du premier résultat', () => mockTmdb(async () => {
  const decision=await createResolver()({query:'Brothers',kind:'film'});
  assert.equal(decision.title,undefined);assert.equal(decision.reason,'ambigu');assert.equal(decision.candidates.length,2);
},()=>Response.json({results:[{id:1,title:'Brothers',release_date:'2004-01-01'},{id:2,title:'Brothers',release_date:'2009-01-01'}],total_pages:1})));

test('le bon remake est choisi par année et vérifié sur sa fiche', () => mockTmdb(async () => {
  const decision=await createResolver()({query:'Brothers',kind:'film',year:2009});
  assert.equal(decision.title.id,2);assert.equal(decision.title.year,2009);
},url=>Response.json(url.pathname.includes('/search/')?{results:[{id:1,title:'Brothers',release_date:'2004-01-01'},{id:2,title:'Brothers',release_date:'2009-01-01'}],total_pages:1}:{id:2,title:'Brothers',release_date:'2009-01-01'})));

test('une fiche incohérente ne valide pas les résultats de recherche', () => mockTmdb(async () => {
  const decision=await createResolver()({query:'Let It Shine',kind:'film',year:2012});
  assert.equal(decision.title,undefined);assert.equal(decision.reason,'fiche-incoherente');
},url=>Response.json(url.pathname.includes('/search/')?{results:[{id:103269,title:'Let It Shine',release_date:'2012-01-01'}],total_pages:1}:{id:103269,title:'Superman contre l’Élite',release_date:'2012-01-01'})));

test('la pagination ne masque pas un deuxième homonyme', () => mockTmdb(async () => {
  const decision=await createResolver()({query:'Brothers',kind:'film'});
  assert.equal(decision.reason,'ambigu');
},url=>Response.json({results:[{id:Number(url.searchParams.get('page')),title:'Brothers',release_date:'2009-01-01'}],total_pages:2})));

test('une panne TMDB n’est pas convertie en succès ni en titre introuvable', () => mockTmdb(async () => {
  await assert.rejects(resolvePublication({fileName:'Brothers 2009.mp4'}),/TMDB HTTP 429/);
},()=>new Response('',{status:429})));

test('les contradictions de titre ou d’épisode vont en révision', async () => {
  const resolve=async (c)=>({title:{kind:'serie',id:c.query==='House of the Dragon'?94997:108978,expectedTitle:c.query,season:c.season,episode:c.episode}});
  for(const input of [
    {text:'House Of Dragon S3E1',fileName:'Reacher S01E01.mp4'},
    {text:'House Of Dragon S3E1',fileName:'House of the Dragon Saison 3 Épisode 2.mp4'},
  ]){
    const result=await resolvePublication(input,resolve);
    if (input.fileName.startsWith('Reacher')) { assert.equal(result.titles.length,0);assert.ok(result.review.some(x=>x.reason==='sources-contradictoires')); }
    else { assert.equal(result.titles.length,1);assert.equal(result.titles[0].episode,undefined);assert.ok(result.review.some(x=>x.reason==='episodes-contradictoires')); }
  }
});

test('un fichier numéroté sans titre reste à identifier', async()=>{
  const result=await resolvePublication({fileName:'12.mp4'});
  assert.equal(result.titles.length,0);assert.equal(result.review[0].reason,'fichier-sans-titre-identifiable');
});

test('le nom de fichier complète l’année manquante de la légende', async()=>{
  const seen=[];
  const result=await resolvePublication({text:'Brothers',fileName:'Brothers.2009.mp4'},async c=>{
    seen.push(c);return {title:{kind:'film',id:2,expectedTitle:'Brothers',year:c.year}};
  });
  assert.ok(seen.every(c=>c.year===2009));assert.equal(result.titles.length,1);
});

test('l’épisode absent de TMDB n’est pas annoncé comme identifié', () => mockTmdb(async()=>{
  const result=await resolvePublication({text:'House Of Dragon S3E99'});
  assert.equal(result.titles[0].id,94997);
  assert.equal(result.titles[0].episode,undefined);
  assert.equal(result.review[0].reason,'episode-non-verifie');
},url=>url.pathname.includes('/season/')?new Response('',{status:404}):Response.json(url.pathname.includes('/search/')?{results:[show],total_pages:1}:show)));

test('les six anciennes associations erronées ou de mauvaise version ne sont plus dans la sélection', async()=>{
  const {requestedTitles,revokedLegacyReferences}=await import('../src/data/selection.ts');
  for(const item of requestedTitles)if(item.id)assert.equal(revokedLegacyReferences.has(`${item.kind}:${item.id}`),false);
  assert.equal(requestedTitles.find(t=>t.title==='Moana').year,2026);
  assert.equal(requestedTitles.find(t=>t.title==='Dragon Ball Super').kind,'serie');
});

test('les lignes techniques et promotionnelles du rapport sont ignorées sans ignorer leurs titres',()=>{
 for(const line of ['🌍 Langue : VF','💾 Taille : 555 Mo','✅ Bon visionnage ! 🍿','📲 Disponible sur : @NXs_films','Qualité : 320P','▶️TOUT NOS CANAUX ⬅️','✉️ TOUT NOS CHAÎNES ✉️','code promo : NICEMANN','#Film | #Aventure #Fantastique | 2h33','2023 ‧ Cinéma de fantasy/Musical ‧ 2h 15m','sticker.webp','index-v1-a1.mkv'])assert.equal(parseCandidate(line),null,line);
 assert.equal(parseCandidate('Harry.Potter.1.Film.VF.mp4').query,'Harry Potter à l’école des sorciers');
 assert.equal(parseCandidate('The Punisher (Saison 1) Episode - 01').query,'Marvel’s The Punisher');
 assert.equal(parseCandidate('The Punisher (Saison 1) Episode - 01').episode,1);
 assert.equal(parseCandidate('Superman et Lois s1e1').query,'Superman et Loïs');
 assert.equal(parseCandidate('Sonic 3').query,'Sonic 3, le film');
 assert.equal(parseCandidate('Brothers 2009 (Tobey McGuire)👍').query,'Brothers');
 assert.equal(parseCandidate('Le_Crime_du_3ème_Etage_2026_FRENCH.mkv').query,'Le Crime du 3e étage');
});

test('un identifiant connu vérifié contourne les pages sans relâcher la vérification',()=>mockTmdb(async()=>{
 const result=await createResolver()({query:'Superman et Loïs',kind:'serie',year:2021});
 assert.equal(result.title.id,95057);
},url=>{
 assert.equal(url.pathname,'/3/tv/95057');
 return Response.json({id:95057,name:'Superman & Loïs',original_name:'Superman & Lois',first_air_date:'2021-01-01'});
}));

test('le filtre de recherche transmet explicitement l’année du remake',()=>mockTmdb(async()=>{
 const result=await createResolver()({query:'Aladdin',kind:'film',year:2019});
 assert.equal(result.title.id,420817);
},url=>{
 if(url.pathname.includes('/search/')){
  assert.equal(url.searchParams.get('primary_release_year'),'2019');
  return Response.json({results:[{id:420817,title:'Aladdin',release_date:'2019-01-01'}],total_pages:1});
 }
 return Response.json({id:420817,title:'Aladdin',release_date:'2019-01-01'});
}));

test('les deux versions confirmées par le propriétaire restent distinctes des homonymes',()=>{
 assert.equal(parseCandidate('A_Different_Worldt_S01E01_MULTi.mkv').year,2026);
 assert.equal(parseCandidate('Lanterns.S01e08.Final.Web.H264.mp4').year,2026);
});

test('les mentions techniques ne consomment pas le budget des titres et le fichier reste traité',async()=>{
 let count=0;
 const result=await resolvePublication({fileName:'Brothers 2009.mp4',text:Array(15).fill('Qualité : 320P').join('\n')},async()=>{count++;return {title:{kind:'film',id:2,expectedTitle:'Brothers',year:2009}};});
 assert.equal(count,1);assert.equal(result.titles.length,1);assert.deepEqual(result.review,[]);
 assert.equal(parseCandidate('Reacher ep 3 et4').query,'Reacher');
 assert.equal(parseCandidate('Reacher ep 3 et4').episode,undefined);
 assert.equal(parseCandidate('Episodes 3 4 et 5'),null);
 assert.equal(parseCandidate('Synopsis 📽️📌'),null);
});

test('un titre anglais dont le titre original est japonais peut être vérifié sans rapprochement approximatif',()=>mockTmdb(async()=>{
 const result=await createResolver()({query:'Demon City',kind:'film',year:2025});
 assert.equal(result.title.id,123);
 assert.equal(result.title.expectedTitle,'鬼ゴロシ');
},url=>{
 if(url.pathname.includes('/search/') && url.searchParams.get('language')==='fr-FR')return Response.json({results:[],total_pages:0});
 return Response.json(url.pathname.includes('/search/')?{results:[{id:123,title:'Demon City',original_title:'鬼ゴロシ',release_date:'2025-02-27'}],total_pages:1}:{id:123,title:'Demon City',original_title:'鬼ゴロシ',release_date:'2025-02-27'});
}));

test('Harry Potter et Abonne Toi ne produisent pas deux œuvres',()=>mockTmdb(async()=>{
 const result=await resolvePublication({text:'Harry.Potter.1.Film.VF.mp4\n👇 Abonne Toi 👇\n[https://t.me/addlist/test]',fileName:'@kinemavf Harry.Potter.1.Film.VF.mp4'});
 assert.equal(result.titles.length,1);assert.equal(result.titles[0].id,671);assert.deepEqual(result.review,[]);
},url=>{
 assert.equal(url.pathname,'/3/movie/671');return Response.json({id:671,title:'Harry Potter à l’école des sorciers',release_date:'2001-11-16'});
}));

test('Brothers 2009 vérifie Tobey Maguire avant de retenir son ID',()=>mockTmdb(async()=>{
 const result=await resolvePublication({text:'Brothers 2009 (Tobey McGuire)👍',fileName:'Brothers.2009.FRENCH.mp4'});
 assert.equal(result.titles.length,1);assert.equal(result.titles[0].id,7445);assert.deepEqual(result.review,[]);
},url=>Response.json(url.pathname.endsWith('/credits')?{cast:[{name:'Tobey Maguire'}]}:{id:7445,title:'Brothers',release_date:'2009-12-04'})));

test('Aventures croisées permet de distinguer Swapped du titre Swapped!',()=>mockTmdb(async()=>{
 const result=await resolvePublication({text:'Swapped (Aventures croisées)',fileName:'Swapped.2026.Multi.WEBRIP.mp4'});
 assert.equal(result.titles.length,1);assert.equal(result.titles[0].id,1007757);assert.deepEqual(result.review,[]);
},url=>{
 assert.equal(url.pathname,'/3/movie/1007757');return Response.json({id:1007757,title:'Aventures croisées',original_title:'Swapped',release_date:'2026-05-01'});
}));

test('une saison annoncée sans titre est ignorée et la variante française Harry Potter conserve sa fiche',()=>{
 assert.equal(parseCandidate('La saison 4 arrive bientôt👍'),null);
 assert.equal(parseCandidate('La saison 1 complète de Superman et Lois👍😊').query,'Superman et Loïs');
 assert.equal(parseCandidate('🍿 Harry Potter et les Reliques de la mort - 2ème partie (2011)').query,'Harry Potter et les Reliques de la Mort — Partie 2');
});

for(const [query,actor,id] of [['Mutiny','Jason Statham',1288445],['The Runner','Gal Gadot',1386315],['Hope','Michael Fassbender',123456]])test(`casting confirmé : ${query}`,()=>mockTmdb(async()=>{
 const result=await createResolver()({query,kind:'film',year:2026});
 assert.equal(result.title.id,id);
},url=>{
 if(url.pathname==='/3/search/person'){assert.equal(url.searchParams.get('query'),actor);return Response.json({results:[{id:99,name:actor}],total_pages:1});}
 if(url.pathname.endsWith('/movie_credits'))return Response.json({cast:[{id,title:query,original_title:query,release_date:'2026-01-01'},{id:id+1,title:'Autre film',release_date:'2026-01-01'}]});
 if(url.pathname.endsWith('/credits'))return Response.json({cast:[{name:actor}]});
 return Response.json({id,title:query,original_title:query,release_date:'2026-01-01'});
}));

test('la correction Teen Wolf est limitée aux sources effectivement vérifiées',async()=>{
 const {verifiedEpisodeSources}=await import('../src/data/telegram-corrections.ts');
 const resolve=async(c)=>({title:{kind:'serie',id:34524,expectedTitle:'Teen Wolf',year:2011,season:c.season,episode:c.episode}});
 for(const source of verifiedEpisodeSources){
  const result=await resolvePublication(source,resolve);
  assert.equal(result.titles.length,1);
  assert.equal(result.titles[0].episode,parseCandidate(source.text).episode);
  assert.equal(result.titles[0].season,parseCandidate(source.text).season);
  assert.deepEqual(result.review,[]);
  const other=await resolvePublication({...source,messageId:9999},resolve);
  assert.equal(other.titles[0].episode,undefined);
  assert.ok(other.review.some(i=>i.reason==='episodes-contradictoires'));
 }
});

test('la légende bilingue et l’année documentaire identifient La Petite Sirène 2023',()=>mockTmdb(async()=>{
 const result=await resolvePublication({text:'The Little Mermaid / La Petite Sirène\n2023 ‧ Cinéma de fantasy/Musical ‧ 2h 15m\nSynopsis 📽️📌'});
 assert.equal(result.titles.length,1);assert.equal(result.titles[0].id,447277);assert.equal(result.titles[0].year,2023);assert.deepEqual(result.review,[]);
},url=>{
 const item={id:447277,title:'La Petite Sirène',original_title:'The Little Mermaid',release_date:'2023-05-24',media_type:'movie'};
 return Response.json(url.pathname.includes('/search/')?{results:[item],total_pages:1}:item);
}));

test('une traduction ambiguë peut être corroborée par le titre original vérifié, sans créer un nouveau titre',async()=>{
 const result=await resolvePublication({text:'Un homme en colère\nWrath of Man'},async c=>c.query==='Wrath of Man'
  ? {title:{kind:'film',id:637649,year:2021,expectedTitle:'Wrath of Man',verifiedNames:['Wrath of Man','Un homme en colère']}}
  : {reason:'ambigu',candidates:[{kind:'film',id:637649,title:'Un homme en colère',year:2021},{kind:'serie',id:207707,title:'Un homme en colère',year:1997}]});
 assert.equal(result.titles.length,1);assert.deepEqual(result.review,[]);
});

test('une annonce de plusieurs épisodes n’en certifie pas un seul par erreur',()=>{
 assert.equal(parseCandidate("Avatar le dernier maître de l'air S2E1 S2E2 S2E3").episode,undefined);
});

test('la vérification humaine des Carnets conserve les numéros source sans inventer des numéros TMDB',async()=>{
 const {ownerVerifiedEpisodes}=await import('../src/data/telegram-corrections.ts');
 const resolve=async()=>({title:{kind:'serie',id:220542,expectedTitle:'Les Carnets de l’apothicaire',year:2023},reason:'episode-non-verifie'});
 assert.equal(ownerVerifiedEpisodes.length,28);
 for(const source of ownerVerifiedEpisodes){
  const result=await resolvePublication(source,resolve);
  assert.equal(result.titles.length,1);assert.equal(result.titles[0].episode,undefined);assert.equal(result.titles[0].season,undefined);
  assert.equal(result.titles[0].sourceEpisode.verifiedBy,'owner');
  assert.equal(result.titles[0].sourceEpisode.episode,parseCandidate(source.fileName).episode);
  assert.deepEqual(result.review,[]);
  const changed=await resolvePublication({...source,messageId:99999},resolve);
  assert.equal(changed.titles[0].sourceEpisode,undefined);assert.ok(changed.review.some(i=>i.reason==='episode-non-verifie'));
 }
});

test('une autre œuvre ne peut pas bénéficier du registre de vérification humaine',async()=>{
 const {ownerVerifiedEpisodes}=await import('../src/data/telegram-corrections.ts');
 const result=await resolvePublication(ownerVerifiedEpisodes[0],async()=>({title:{kind:'serie',id:999,expectedTitle:'Autre série'},reason:'episode-non-verifie'}));
 assert.equal(result.titles[0].sourceEpisode,undefined);assert.ok(result.review.length);
});

test('un casting incohérent ne peut pas être contourné par une recherche de titre',()=>mockTmdb(async()=>{
 const result=await createResolver()({query:'Brothers',kind:'film',year:2009});
 assert.equal(result.title,undefined);assert.equal(result.reason,'casting-incoherent');
},url=>Response.json(url.pathname.endsWith('/credits')?{cast:[{name:'Autre acteur'}]}:{id:7445,title:'Brothers',release_date:'2009-12-04'})));

test('la confirmation Avatar 2005 reste limitée à l’annonce vérifiée',async()=>{
 const {verifiedTitleSources}=await import('../src/data/telegram-corrections.ts');
 const source=verifiedTitleSources[0];const seen=[];
 await resolvePublication({...source,fileName:undefined},async c=>{seen.push(c);return {title:{kind:'serie',id:c.year===2005?246:82452,expectedTitle:c.query,year:c.year}};});
 assert.equal(seen[0].year,2005);assert.equal(seen[0].kind,'serie');
 const other=[];
 await resolvePublication({...source,messageId:99,fileName:undefined},async c=>{other.push(c);return {reason:'ambigu'};});
 assert.equal(other[0].year,undefined);
 assert.equal(parseCandidate('Avatar The Last Airbender 2024 S02E01.mkv').year,2024);
});

test('les publications Mulan gardent des films distincts et leur fichier devient le lien principal',()=>mockTmdb(async()=>{
 const {publicationsForTitle}=await import('../src/lib/catalogue-links.ts');
 const posts={};
 for(const [messageId,text,fileName] of [[1263,'Mulan I'],[1264,'Mulan 1.avi','Mulan 1.avi'],[1265,'Mulan II'],[1266,'Mulan 2.avi','Mulan 2.avi']]){
  const result=await resolvePublication({text,fileName});
  assert.deepEqual(result.review,[]);
  assert.deepEqual(result.pending,[]);
  assert.equal(result.titles.length,1);
  assert.equal(result.titles[0].id,messageId<1265?10674:12242);
  posts[`-1004339801492:${messageId}`]={messageId,version:1,updateId:1,text,fileName,...result};
 }
 assert.equal(publicationsForTitle('film-10674',posts)[0].url,'https://t.me/TheBrowser365/1264');
 assert.equal(publicationsForTitle('film-12242',posts)[0].url,'https://t.me/TheBrowser365/1266');
},url=>{
 if(url.pathname==='/3/movie/10674')return Response.json({id:10674,title:'Mulan',original_title:'Mulan',release_date:'1998-06-18'});
 assert.equal(url.pathname,'/3/movie/12242');
 return Response.json({id:12242,title:"Mulan 2 (la mission de l'Empereur)",original_title:'Mulan II',release_date:'2004-11-03'});
}));

test('une année explicite pour Mulan garde le remake séparé du film original',()=>mockTmdb(async()=>{
 const candidate=parseCandidate('Mulan.2020.FRENCH.mp4');
 assert.deepEqual(candidate,{query:'Mulan',kind:'film',year:2020});
 const result=await createResolver()(candidate);
 assert.equal(result.title.id,337401);
 assert.equal(result.title.year,2020);
},url=>{
 const remake={id:337401,title:'Mulan',original_title:'Mulan',release_date:'2020-09-04'};
 if(url.pathname==='/3/search/movie'){
  assert.equal(url.searchParams.get('primary_release_year'),'2020');
  return Response.json({results:[{id:10674,title:'Mulan',release_date:'1998-06-18'},remake],total_pages:1});
 }
 assert.equal(url.pathname,'/3/movie/337401');
 return Response.json(remake);
}));

test('la notation 1x01 distingue résolutions, ratios et fichiers contenant plusieurs épisodes',()=>{
 for(const name of ['Un film 1920x1080.mp4','Un film 16x9.mp4','Un film 4x3.mp4']){const c=parseCandidate(name);assert.equal(c.season,undefined);assert.equal(c.episode,undefined);}
 for(const name of ['Violetta 1x01 1x02.mp4','Violetta 1x01-02.mp4','Violetta S01E01 1x02.mp4']){const c=parseCandidate(name);assert.equal(c.query,'Violetta');assert.equal(c.episode,undefined);}
 assert.equal(parseCandidate('Violetta 1x00.mp4').episode,undefined);
 assert.equal(parseCandidate('Violetta 2011 S01E01.mp4').year,2011);
 assert.equal(parseCandidate('À la recherche du bonheur 2023.mp4').year,2023);
});

test('les séparateurs ne transforment pas les lots en un seul épisode et les versions explicites restent respectées',()=>{
 assert.equal(parseCandidate('Stranger_Things_S05E05_S05E06.mp4').episode,undefined);
 assert.equal(parseCandidate('H2O_2004_S01E01.mp4').year,2004);
 assert.equal(parseCandidate('Dragon_Ball_Super_2015_S01E09.mkv').query,'Dragon Ball Super');
 assert.equal(parseCandidate('Dragon_Ball_Super_2015_S01E09.mkv').year,2015);
 assert.equal(parseCandidate('Dragon_Ball_Super_Beerus_2027_S02E01.mkv').year,2027);
});

test('Beerus reste une série distincte et un épisode inconnu ne reçoit pas de numéro certifié',()=>mockTmdb(async()=>{
 const r=await resolvePublication({fileName:'Dragon_Ball_Super_Beerus_S01E09_1080p.mkv'});
 assert.equal(r.titles[0].id,312359);assert.equal(r.titles[0].year,2026);
 assert.equal(r.titles[0].episode,undefined);assert.equal(r.review[0].reason,'episode-non-verifie');
},url=>{
 if(url.pathname==='/3/tv/312359')return Response.json({id:312359,name:'Dragon Ball Super : Beerus',original_name:'ドラゴンボール超 ビルス',first_air_date:'2026-10-11'});
 assert.equal(url.pathname,'/3/tv/312359/season/1/episode/9');return new Response(null,{status:404});
}));

test('Violetta 3x80 est validé par le détail Disney et son épisode, sans choisir le premier homonyme',()=>mockTmdb(async()=>{
 const r=await resolvePublication({text:'',fileName:'@SerieFilmBox Violetta 3x80.mp4'});
 assert.equal(r.titles.length,1);assert.equal(r.titles[0].id,61720);assert.equal(r.titles[0].season,3);assert.equal(r.titles[0].episode,80);assert.deepEqual(r.review,[]);
},url=>{
 if(url.pathname==='/3/tv/61720')return Response.json({id:61720,name:'Violetta',original_name:'Violetta',first_air_date:'2012-05-14'});
 assert.equal(url.pathname,'/3/tv/61720/season/3/episode/80');return Response.json({season_number:3,episode_number:80});
}));

test('titre avec année et type inconnu : recherches film et série filtrées avant sélection',()=>{
 const seen=[];
 return mockTmdb(async()=>{const r=await createResolver()({query:'Dune',year:2021});assert.equal(r.title.id,438631);assert.equal(r.title.kind,'film');assert.deepEqual(seen,['film','serie']);},url=>{
  if(url.pathname==='/3/search/movie'){seen.push('film');assert.equal(url.searchParams.get('primary_release_year'),'2021');return Response.json({results:[{id:438631,title:'Dune',release_date:'2021-09-15'}],total_pages:1});}
  if(url.pathname==='/3/search/tv'){seen.push('serie');assert.equal(url.searchParams.get('first_air_date_year'),'2021');return Response.json({results:[],total_pages:0});}
  assert.equal(url.pathname,'/3/movie/438631');return Response.json({id:438631,title:'Dune',original_title:'Dune',release_date:'2021-09-15'});
 });
});
test('un film et une série homonymes de même année restent ambigus',()=>mockTmdb(async()=>{
 const r=await createResolver()({query:'Deux œuvres',year:2021});assert.equal(r.title,undefined);assert.equal(r.reason,'ambigu');assert.equal(r.candidates.length,2);
},url=>{
 if(url.pathname==='/3/search/movie')return Response.json({results:[{id:800001,title:'Deux œuvres',release_date:'2021-01-01'}],total_pages:1});
 assert.equal(url.pathname,'/3/search/tv');return Response.json({results:[{id:800002,name:'Deux œuvres',first_air_date:'2021-01-01'}],total_pages:1});
}));
test('une recherche datée couvre quatre pages puis refuse toujours les recherches trop vastes',async()=>{
 let pages=4,calls=0;
 await mockTmdb(async()=>{
  assert.equal((await createResolver()({query:'Titre daté',year:2021})).title.id,800003);assert.equal(calls,4);
  pages=6;assert.equal((await createResolver()({query:'Titre daté',year:2021})).reason,'recherche-incomplete');
 },url=>{
  if(url.pathname==='/3/search/movie'){calls++;return Response.json({results:url.searchParams.get('page')==='4'?[{id:800003,title:'Titre daté',release_date:'2021-01-01'}]:[],total_pages:pages});}
  if(url.pathname==='/3/search/tv')return Response.json({results:[],total_pages:0});
  assert.equal(url.pathname,'/3/movie/800003');return Response.json({id:800003,title:'Titre daté',release_date:'2021-01-01'});
 });
});
test('les deux parties de Waiting to Exhale désignent le même film vérifié',()=>mockTmdb(async()=>{
 const resolve=createResolver();for(const [text,fileName] of [['Waiting to Exhale part 1','Waiting to exhale 1.mp4'],['Waiting to Exhale part 2','Waiting to exhale part 2.mp4']]){
  const r=await resolvePublication({text,fileName},resolve);assert.equal(r.titles.length,1);assert.equal(r.titles[0].id,31357);assert.deepEqual(r.review,[]);
 }
},url=>{
 const movie={id:31357,media_type:'movie',title:'Où sont les hommes ?',original_title:'Waiting to Exhale',release_date:'1995-12-22'};
 if(url.pathname==='/3/search/multi')return Response.json({results:[movie],total_pages:1});
 assert.equal(url.pathname,'/3/movie/31357');return Response.json(movie);
}));
