import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFile as callback} from 'node:child_process';
import {once} from 'node:events';
import {promisify} from 'node:util';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createServer} from 'node:net';
import {createHmac,randomUUID} from 'node:crypto';
const execFile=promisify(callback);
const expiry=(value,months)=>{const d=new Date(value),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.toISOString();};
test('HTTP live isolé : consentement, maintien, propriétaires, modes et confirmation sans réseau externe',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'premium-live-')),socket=join(directory,'redis.sock'),paymentState=join(directory,'payments.json');
 await writeFile(paymentState,JSON.stringify({saspayPaid:false}));
 const redis=spawn(process.env.REDIS_TEST_SERVER,['--port','0','--unixsocket',socket,'--save','','--appendonly','no','--dir',directory],{stdio:'ignore'});
 let app,logs='';
 const command=async args=>JSON.parse((await execFile(process.env.REDIS_TEST_CLI,['-s',socket,'--json',...args.map(String)])).stdout);
 try{
  for(let i=0;i<100;i++){try{if(await command(['PING'])==='PONG')break;}catch{}await new Promise(r=>setTimeout(r,20));}
  const reserve=createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));const origin=`http://127.0.0.1:${port}`,site="https://the-browser-fixture.example";
  app=spawn(process.execPath,['--import',resolve('tests/fixtures/premium-runtime.mjs'),resolve('node_modules/next/dist/bin/next'),'dev','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NODE_OPTIONS:'',NODE_USE_ENV_PROXY:'0',NODE_ENV:'development',PREMIUM_TEST_FIXTURES:'1',PREMIUM_TEST_LIVE_FIXTURE:'1',PREMIUM_TEST_CATALOGUE_FIXTURE:'1',TELEGRAM_LIST_ENABLED:'1',PREMIUM_TEST_LIST_FIXTURE:'1',TMDB_READ_TOKEN:'fixture',PREMIUM_TEST_REDIS_SOCKET:socket,PREMIUM_TEST_PAYMENT_STATE:paymentState,VERCEL:'1',VERCEL_ENV:'production',PREMIUM_ENVIRONMENT:'live',PREMIUM_SALES_ENABLED:'1',STRIPE_LIVE_ENABLED:'1',SASPAY_LIVE_ENABLED:'1',PREMIUM_TELEGRAM_AUTH_ENABLED:'1',PREMIUM_TELEGRAM_ACCESS_ENABLED:'1',SITE_URL:site,SELLER_NAME:'Fixture',COMMERCIAL_TERMS_VERSION:'fixture-v1',SUPPORT_EMAIL:'support@example.com',KV_REST_API_URL:'https://premium-redis.invalid',KV_REST_API_TOKEN:'fixture',TELEGRAM_CHANNEL_ID:'-1004339801492',TELEGRAM_WEBHOOK_SECRET:'telegram-fixture',STRIPE_SECRET_KEY:'sk_live_fixture_not_a_real_key',STRIPE_WEBHOOK_SECRET_LIVE:'whsec_live_fixture',SASPAY_API_KEY:'sk_live_fixture_not_a_real_key',SASPAY_WEBHOOK_SECRET:'saspay_live_fixture',SASPAY_LIVE_FEE_MODE:'DEDUCTED',PREMIUM_ACCESS_CRON_SECRET:'fixture_maintenance',TELEGRAM_COPY_ENABLED:'1',TELEGRAM_PREMIUM_CHANNEL_ID:'-1009999999999'},stdio:['ignore','pipe','pipe']});
  for(const stream of [app.stdout,app.stderr])stream.on('data',b=>logs=(logs+b.toString()).slice(-8000));
  let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/api/premium/auth/session')).status===200){ready=true;break;}}catch{}if(app.exitCode!==null)break;await new Promise(r=>setTimeout(r,100));}assert.ok(ready,logs.slice(-2000));
  const post=(path,body,headers={})=>fetch(origin+path,{method:'POST',headers:{origin:site,'content-type':'application/json',...headers},body:JSON.stringify(body)});
  let update=10000;
  const telegram=body=>post('/api/telegram',{update_id:update++,...body},{'x-telegram-bot-api-secret-token':'telegram-fixture'});
  async function login(user){const start=await post('/api/premium/auth/start',{});assert.equal(start.status,200);const cookie=start.headers.get('set-cookie').split(';')[0];const payload=new URL((await start.json()).telegramUrl).searchParams.get('start');const msg=await telegram({message:{chat:{id:user,type:'private'},from:{id:user,is_bot:false},text:`/start ${payload}`}});const prompt=await msg.json();const confirm=await telegram({callback_query:{id:`cb${user}`,from:{id:user,is_bot:false},message:{chat:{id:user,type:'private'}},data:prompt.reply_markup.inline_keyboard[0][0].callback_data}});assert.equal(confirm.status,200);return cookie;}
  const adminHelp=await telegram({message:{chat:{id:23456,type:'private'},from:{id:23456,is_bot:false},text:'/copier'}});assert.equal(adminHelp.status,200);assert.match((await adminHelp.json()).text,/Envoyez/);
  const refusedCopy=await telegram({message:{chat:{id:12345,type:'private'},from:{id:12345,is_bot:false},text:'/copier Avatar'}});assert.equal(refusedCopy.status,200);assert.match((await refusedCopy.json()).text,/réservée/);
  const privatePost={message_id:880001,date:1700000000,chat:{id:-1009999999999,type:'channel'},caption:'https://www.themoviedb.org/movie/890009',video:{file_name:'private-film.mp4',file_id:'private-reference-never-public'}};
  const untrustedList=await post('/api/telegram',{update_id:update++,channel_post:privatePost},{'x-telegram-bot-api-secret-token':'wrong-fixture'});assert.equal(untrustedList.status,401);
  assert.equal(await command(['EXISTS','the-browser:{telegram-list:-1009999999999}:posts']),0);
  const indexed=await telegram({channel_post:privatePost});assert.equal(indexed.status,200);assert.equal((await indexed.json()).changed,true);
  assert.equal(await command(['HGET','the-browser:telegram:-1004339801492','-1009999999999:880001']),null);
  const listRequest=(user,text)=>telegram({message:{chat:{id:user,type:'private'},from:{id:user,is_bot:false},text}});
  const ownerList=await listRequest(23456,'/liste premium films');assert.equal(ownerList.status,200);const ownerListBody=await ownerList.json();assert.match(ownerListBody.text,/Nouveau film fixture/);assert.equal(ownerListBody.method,'sendMessage');
  const deniedList=await listRequest(12345,'/liste premium');assert.equal(deniedList.status,200);assert.match((await deniedList.json()).text,/réservée/);
  const anonymousListReadiness=await fetch(origin+'/api/telegram/list/readiness');assert.equal(anonymousListReadiness.status,401);
  const listReadiness=await fetch(origin+'/api/telegram/list/readiness',{headers:{authorization:'Bearer fixture_maintenance'}});assert.equal(listReadiness.status,200);assert.equal(listReadiness.headers.get('cache-control'),'private, no-store');const listState=await listReadiness.json();assert.equal(listState.ready,true);assert.equal(listState.authorizedOwnerAccounts,1);assert.ok(!JSON.stringify(listState).includes('23456'));
  const listCb=await telegram({callback_query:{id:'list-cb',from:{id:23456,is_bot:false},message:{message_id:77,chat:{id:23456,type:'private'}},data:'list:v:s:0'}});assert.equal(listCb.status,200);const cbBody=await listCb.json();assert.equal(cbBody.method,'editMessageText');assert.match(cbBody.text,/Aucun titre identifié/);
  const strangerPost=await telegram({channel_post:{...privatePost,message_id:880002,chat:{id:-1008888888888,type:'channel'}}});assert.equal((await strangerPost.json()).ignored,true);
  const beforePrivateEdit=await (await fetch(origin+'/')).text();assert.ok(!beforePrivateEdit.includes('film-890009'));assert.ok(!beforePrivateEdit.includes('private-reference-never-public'));
  const privateEdit={...privatePost,edit_date:1700000001,caption:'https://www.themoviedb.org/movie/10674'};
  assert.equal((await telegram({edited_channel_post:privateEdit})).status,200);
  assert.equal((await (await telegram({channel_post:privatePost})).json()).changed,false);
  const editedList=await listRequest(23456,'/liste premium films');assert.match((await editedList.json()).text,/Mulan/);
  const cookie=await login(12345),other=await login(23456),id=randomUUID();
  const payload={provider:'stripe',countryCode:'FR',termsVersion:'fixture-v1|2026-11-23-regional',acceptedTerms:'on'},headers={cookie,'idempotency-key':id};
  assert.equal((await post('/api/premium/payment',payload,{'idempotency-key':id})).status,401);
  assert.equal((await post('/api/premium/payment',{...payload,acceptedTerms:''},headers)).status,400);
  assert.equal((await post('/api/premium/payment',payload,{...headers,origin:'https://attacker.example'})).status,403);
  assert.equal((await post('/api/premium/payment',payload,headers)).status,503,'maintenance non confirmée : pas de commande');
  assert.equal(await command(['GET',`the-browser:{premium:live}:order:${id}`]),null);
  await command(['SET','the-browser:{premium:live}:expiration-sweep:last-success',new Date().toISOString()]);
  const created=await post('/api/premium/payment',payload,headers);assert.equal(created.status,200,await created.clone().text());assert.equal((await created.json()).status,'confirmed');
  const saved=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${id}`]));assert.equal(saved.telegramUserId,'12345');assert.equal(saved.amountMinor,457);assert.equal(saved.environment,'live');
  assert.ok(await command(['GET',`the-browser:{premium:live}:terms:${id}`]));
  assert.equal((await post('/api/premium/payment',payload,headers)).status,200);
  assert.equal((await post('/api/premium/payment',payload,{cookie,'idempotency-key':randomUUID()})).status,409,'abonnement actif');
  assert.equal((await fetch(origin+`/api/premium/payment/status?order=${id}`,{headers:{cookie:other}})).status,404);
  const timestamp=Math.floor(Date.now()/1000);
  const event={id:'evt_live_fixture',type:'checkout.session.completed',created:timestamp,livemode:true,data:{object:{id:saved.providerSessionId}}};
  const stripeEvent=async e=>{const body=JSON.stringify(e),signature=createHmac('sha256','whsec_live_fixture').update(`${timestamp}.${body}`).digest('hex');return fetch(origin+'/api/stripe/webhook',{method:'POST',headers:{'stripe-signature':`t=${timestamp},v1=${signature}`},body});};
  assert.equal((await stripeEvent({...event,livemode:false})).status,400);
  assert.equal((await stripeEvent(event)).status,200);
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${id}`])).expiresAt,saved.expiresAt);
  const sasId=randomUUID(),sasPayload={provider:'saspay',countryCode:'CG',termsVersion:'fixture-v1|2026-11-23-regional',acceptedTerms:'on',name:'Test Client',email:'client@example.com'};
  const sasResponse=await post('/api/premium/payment',sasPayload,{cookie:other,'idempotency-key':sasId});assert.equal(sasResponse.status,200,await sasResponse.clone().text());const sasCreated=await sasResponse.json();assert.equal(sasCreated.status,'pending');assert.equal(new URL(sasCreated.checkoutUrl).hostname,'checkout.saspay.me');
  const repeated=await post('/api/premium/payment',sasPayload,{cookie:other,'idempotency-key':sasId});assert.equal((await repeated.json()).checkoutUrl,sasCreated.checkoutUrl,'même session après double clic');
  assert.equal((await post('/api/premium/payment',sasPayload,{cookie:other,'idempotency-key':randomUUID()})).status,409,'autre paiement en attente');
  const sasOrder=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${sasId}`]));const state=JSON.parse(await readFile(paymentState,'utf8'));await writeFile(paymentState,JSON.stringify({...state,saspayPaid:true}));
  assert.equal(sasOrder.providerFlow,'checkout');
  const body=JSON.stringify({event:'transaction.success',data:{id:state.paymentIds[sasId]}}),signature=createHmac('sha256','saspay_live_fixture').update(`${timestamp}.${body}`).digest('hex');
  const sasHeaders={'x-webhook-event':'transaction.success','x-webhook-timestamp':String(timestamp),'x-webhook-signature':signature};
  assert.equal((await fetch(origin+'/api/saspay/webhook',{method:'POST',headers:{...sasHeaders,'x-webhook-signature':'0'.repeat(64)},body})).status,400);
  assert.equal((await fetch(origin+'/api/saspay/webhook',{method:'POST',headers:sasHeaders,body})).status,200);
  const sasPaid=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${sasId}`]));assert.equal(sasPaid.status,'confirmed');assert.equal(sasPaid.amountMinor,1500);assert.notEqual(sasPaid.confirmedPaymentId,sasOrder.providerSessionId);
  const polled=await fetch(origin+`/api/premium/payment/status?order=${sasId}`,{headers:{cookie:other}});assert.equal((await polled.json()).status,'confirmed');
  assert.equal((await fetch(origin+'/api/saspay/webhook',{method:'POST',headers:sasHeaders,body})).status,200);assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${sasId}`])).expiresAt,sasPaid.expiresAt);
  // Ambiguous creation: recover the hosted session instead of creating a duplicate.
  const third=await login(34567),lostId=randomUUID();
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false,dropCheckoutResponse:true}));
  assert.equal((await post('/api/premium/payment',sasPayload,{cookie:third,'idempotency-key':lostId})).status,503);
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${lostId}`])).providerSessionId,undefined);
  const beforeRetry=JSON.parse(await readFile(paymentState,'utf8')).checkoutCreates;
  const diagnosticPath=`/api/premium/payment/readiness?order=${lostId}`;
  assert.equal((await fetch(origin+diagnosticPath,{method:'POST'})).status,401);
  const diagnostics=await fetch(origin+diagnosticPath,{headers:{authorization:'Bearer fixture_maintenance'}});assert.equal(diagnostics.status,200);assert.deepEqual(await diagnostics.json(),{found:true,bound:false,validation:null,amount:'1500.00',currency:'XAF',status:'PENDING',checkoutHost:'checkout.saspay.me',metadataMatches:true});
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${lostId}`])).providerSessionId,undefined,'GET diagnostic ne modifie rien');
  const repaired=await fetch(origin+diagnosticPath,{method:'POST',headers:{authorization:'Bearer fixture_maintenance'}});assert.equal(repaired.status,200);assert.equal((await repaired.json()).recovered,true);
  const recovered=await post('/api/premium/payment',sasPayload,{cookie:third,'idempotency-key':lostId});assert.equal(recovered.status,200,await recovered.clone().text());
  assert.equal((await recovered.json()).status,'pending');assert.equal(JSON.parse(await readFile(paymentState,'utf8')).checkoutCreates,beforeRetry);
  // Changing provider cancels the real remote session before unblocking a purchase.
  const cancelPath='/api/premium/payment/cancel',cancelBody={orderId:lostId};
  assert.equal((await post(cancelPath,cancelBody)).status,401);
  assert.equal((await post(cancelPath,cancelBody,{cookie:other})).status,404);
  assert.equal((await post(cancelPath,cancelBody,{cookie:third,origin:'https://attacker.example'})).status,403);
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayProcessing:true}));
  assert.equal((await post(cancelPath,cancelBody,{cookie:third})).status,409,'transaction Mobile Money en cours : ne pas libérer le choix');
  // Use a fresh session without any transaction for the successful cancellation.
  const fourth=await login(45678),changeId=randomUUID();
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayProcessing:false,stripePending:true}));
  assert.equal((await post('/api/premium/payment',sasPayload,{cookie:fourth,'idempotency-key':changeId})).status,200);
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),cancelFailure:true}));
  assert.equal((await post(cancelPath,{orderId:changeId},{cookie:fourth})).status,503,'panne prestataire : conserver la commande');
  assert.equal((await post('/api/premium/payment',payload,{cookie:fourth,'idempotency-key':randomUUID()})).status,409,'pas de nouveau paiement après annulation incertaine');
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),cancelFailure:false}));
  const changeResponse=await post(cancelPath,{orderId:changeId},{cookie:fourth});assert.equal(changeResponse.status,200,await changeResponse.clone().text());
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${changeId}`])).status,'cancelled');
  assert.equal((await post(cancelPath,{orderId:changeId},{cookie:fourth})).status,200,'annulation idempotente');
  const replacementId=randomUUID(),replacement=await post('/api/premium/payment',payload,{cookie:fourth,'idempotency-key':replacementId});assert.equal(replacement.status,200,await replacement.clone().text());assert.equal((await replacement.json()).status,'pending');
  assert.equal((await post(cancelPath,{orderId:replacementId},{cookie:fourth})).status,200,'Stripe ouvert expiré chez le prestataire');
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${replacementId}`])).status,'cancelled');
  assert.equal((await post(cancelPath,{orderId:id},{cookie})).status,409,'ne pas annuler une commande payée');
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${id}`])).status,'confirmed');
  const fifth=await login(56789),paidMeanwhile=randomUUID();
  assert.equal((await post('/api/premium/payment',sasPayload,{cookie:fifth,'idempotency-key':paidMeanwhile})).status,200);
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:true}));
  assert.equal((await post(cancelPath,{orderId:paidMeanwhile},{cookie:fifth})).status,409,'confirmation prestataire survenue avant annulation');
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${paidMeanwhile}`])).status,'confirmed');
  // Both providers bind the selected duration and price on the server.
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false,stripePending:false,saspayProcessing:false}));
  for(const [user,plan,amount] of [[67890,'annual',5000],[78901,'quarterly',1300]]){
   const userCookie=await login(user),planId=randomUUID();
   assert.equal((await post('/api/premium/payment',{...payload,plan:'weekly'},{cookie:userCookie,'idempotency-key':planId})).status,400);
   assert.equal((await post('/api/premium/payment',{...payload,termsVersion:'fixture-v1',plan},{cookie:userCookie,'idempotency-key':planId})).status,400,'ancien consentement refusé pour une nouvelle commande');
   const response=await post('/api/premium/payment',{...payload,plan,amountMinor:1,currency:'XAF'},{cookie:userCookie,'idempotency-key':planId});assert.equal(response.status,200,await response.clone().text());
   const paid=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${planId}`]));assert.equal(paid.amountMinor,amount);assert.equal(paid.plan,plan);assert.equal(paid.expiresAt,expiry(paid.startsAt,plan==='annual'?12:3));
   assert.equal((await post('/api/premium/payment',{...payload,plan:'monthly'},{cookie:userCookie,'idempotency-key':planId})).status,409,'une tentative ne change pas de durée');
  }
  for(const [user,plan,amount] of [[89012,'quarterly',4000],[90123,'annual',15000]]){
   const userCookie=await login(user),planId=randomUUID();
   await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false}));
   const response=await post('/api/premium/payment',{...sasPayload,plan},{cookie:userCookie,'idempotency-key':planId});assert.equal(response.status,200,await response.clone().text());
   await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:true}));
   const status=await fetch(origin+`/api/premium/payment/status?order=${planId}`,{headers:{cookie:userCookie}});assert.equal(status.status,200);const result=await status.json();assert.equal(result.plan,plan);assert.equal(result.amountMinor,amount);
   const paid=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${planId}`]));assert.equal(paid.expiresAt,expiry(paid.startsAt,plan==='annual'?12:3));
  }
  // The same region is charged in its own currency on either provider.
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false,stripePending:false}));
  for(const [user,provider,countryCode,currency,amountMinor] of [[92345,'stripe','CG','XAF',1500],[93456,'stripe','CD','CDF',600000],[94567,'saspay','FR','EUR',457],[95678,'saspay','SN','XOF',1500],[96789,'saspay','GN','GNF',25000],[97890,'stripe','MG','MGA',12000]]){
   const regionalCookie=await login(user),regionalId=randomUUID();
   const body={...(provider==='stripe'?payload:sasPayload),provider,countryCode,amountMinor:1,currency:'USD',zone:'fake'};
   const response=await post('/api/premium/payment',body,{cookie:regionalCookie,'idempotency-key':regionalId});assert.equal(response.status,200,await response.clone().text());
   const saved=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${regionalId}`]));assert.equal(saved.countryCode,countryCode);assert.equal(saved.currency,currency);assert.equal(saved.amountMinor,amountMinor);assert.equal(saved.priceVersion,'2026-11-23-regional');
   const terms=JSON.parse(await command(['GET',`the-browser:{premium:live}:terms:${regionalId}`]));assert.equal(terms.countryCode,countryCode);assert.equal(terms.amountMinor,amountMinor);
   assert.equal((await post('/api/premium/payment',{...body,countryCode:countryCode==='CG'?'CM':'CG'},{cookie:regionalCookie,'idempotency-key':regionalId})).status,409,'country cannot change within an existing attempt');
   if(provider==='saspay'){
    await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:true}));
    const status=await fetch(origin+`/api/premium/payment/status?order=${regionalId}`,{headers:{cookie:regionalCookie}});assert.equal(status.status,200,await status.clone().text());const paid=await status.json();assert.equal(paid.status,'confirmed');assert.equal(paid.currency,currency);assert.equal(paid.countryCode,countryCode);
    await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false}));
   }
  }
  const unsupportedCookie=await login(98901),unsupportedId=randomUUID();
  for(const countryCode of [undefined,'XX','US','cg'])assert.equal((await post('/api/premium/payment',{...payload,countryCode},{cookie:unsupportedCookie,'idempotency-key':unsupportedId})).status,400);
  assert.equal((await post('/api/premium/payment',{...payload,countryCode:'TN'},{cookie:unsupportedCookie,'idempotency-key':unsupportedId})).status,422,'no unsupported currency is sent to Stripe');
  assert.equal(await command(['GET',`the-browser:{premium:live}:order:${unsupportedId}`]),null,'rejected country or method never creates an order');
  const options=await fetch(origin+'/api/premium/payment/options');assert.equal(options.status,200);const allowed=await options.json();assert.equal(allowed.countries.CG.monthly.saspay,true);assert.equal(allowed.countries.CG.monthly.stripe,true);assert.equal(allowed.countries.TN.monthly.stripe,false);
  // Legacy orders have no plan/version and remain payable at their original price.
  const legacyId=randomUUID(),legacyUser='91234',legacyCookie=await login(Number(legacyUser));
  const legacy={id:legacyId,provider:'saspay',environment:'live',telegramUserId:legacyUser,status:'pending',amountMinor:3000,currency:'XAF'};
  await command(['SET',`the-browser:{premium:live}:order:${legacyId}`,JSON.stringify(legacy)]);await command(['SADD',`the-browser:{premium:live}:user:${legacyUser}:orders`,legacyId]);
  await command(['SET',`the-browser:{premium:live}:terms:${legacyId}`,JSON.stringify({version:'legacy-terms'})]);
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:false}));
  const legacyResponse=await post('/api/premium/payment',sasPayload,{cookie:legacyCookie,'idempotency-key':legacyId});assert.equal(legacyResponse.status,200,await legacyResponse.clone().text());assert.equal((await legacyResponse.json()).amountMinor,3000);
  await writeFile(paymentState,JSON.stringify({...JSON.parse(await readFile(paymentState,'utf8')),saspayPaid:true}));
  assert.equal((await fetch(origin+`/api/premium/payment/status?order=${legacyId}`,{headers:{cookie:legacyCookie}})).status,200);
  const legacyPaid=JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${legacyId}`]));assert.equal(legacyPaid.amountMinor,3000);assert.equal(legacyPaid.expiresAt,expiry(legacyPaid.startsAt,1));assert.equal(legacyPaid.priceVersion,undefined);
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:terms:${legacyId}`])).version,'legacy-terms');
  // Revalidation refreshes Telegram links but reuses already fetched TMDB metadata.
  const home=await fetch(origin+'/');assert.equal(home.status,200);assert.match(await home.text(),/Le catalogue/);
  const metadataCalls=await command(['GET','fixture:tmdb:requests']);assert.ok(Number(metadataCalls)>0);
  const revalidate=await post('/api/telegram/revalidate',{}, {'x-telegram-bot-api-secret-token':'telegram-fixture'});assert.equal(revalidate.status,200);
  await (await fetch(origin+'/')).text();assert.equal(await command(['GET','fixture:tmdb:requests']),metadataCalls,'unchanged titles do not refetch metadata');
  const newPost={messageId:99001,version:1,updateId:1,resolutionVersion:2,text:'New fixture',titles:[{kind:'film',id:990000001}],pending:[]};
  await command(['HSET','the-browser:telegram:-1004339801492','99001',JSON.stringify(newPost)]);
  assert.equal((await post('/api/telegram/revalidate',{}, {'x-telegram-bot-api-secret-token':'telegram-fixture'})).status,200);
  const updatedHome=await fetch(origin+'/');assert.match(await updatedHome.text(),/Nouveau film fixture/);assert.equal(Number(await command(['GET','fixture:tmdb:requests'])),Number(metadataCalls)+1,'a newly published title fetches only its own metadata');
  // Global headers and bounds apply to errors as well as successful requests.
  const page=await fetch(origin+'/premium');assert.equal(page.headers.get('x-frame-options'),'DENY');assert.equal(page.headers.get('x-content-type-options'),'nosniff');assert.equal(page.headers.get('x-powered-by'),null);
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  for(const body of ['{','null','[]']){
   const invalid=await fetch(origin+'/api/premium/payment',{method:'POST',headers:{origin:site,cookie:unsupportedCookie,'content-type':'application/json','idempotency-key':randomUUID()},body});assert.equal(invalid.status,400);
  }
  const huge=await fetch(origin+'/api/premium/payment',{method:'POST',headers:{origin:site,cookie:unsupportedCookie,'idempotency-key':randomUUID()},body:'x'.repeat(4097)});assert.equal(huge.status,413);
  const notification=await fetch(origin+'/api/saspay/webhook',{method:'POST',body:'x'.repeat(128001)});assert.equal(notification.status,413,'oversize webhook rejected before signature parsing');
  // Reject abuse without altering confirmed orders or provider sessions.
  let limited;for(let i=0;i<14;i++){limited=await fetch(origin+`/api/premium/payment/status?order=${id}`,{headers:{cookie}});}
  for(let i=0;i<31;i++)limited=await fetch(origin+`/api/premium/payment/status?order=${id}`,{headers:{cookie}});
  assert.equal(limited.status,429);assert.ok(Number(limited.headers.get('retry-after'))>0);
  assert.equal(JSON.parse(await command(['GET',`the-browser:{premium:live}:order:${id}`])).expiresAt,saved.expiresAt);
  assert.equal(await command(['SCARD','the-browser:{premium:live}:channel-access:users']),0,'aucune mutation Telegram dans ce test');
 }finally{for(const child of [app,redis])if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}await rm(directory,{recursive:true,force:true});}
});
