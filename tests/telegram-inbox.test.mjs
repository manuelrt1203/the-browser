import test from 'node:test';
import assert from 'node:assert/strict';
import {privateInboxMedia,receivePrivateMedia,TELEGRAM_INBOX_PREFIX,TELEGRAM_INBOX_TTL} from '../src/lib/telegram-inbox.ts';
import {premiumTelegramUpdates} from '../scripts/telegram-updates.mjs';
const env={VERCEL:'1',VERCEL_ENV:'production',TELEGRAM_INBOX_ENABLED:'1',TELEGRAM_INBOX_ADMIN_IDS:' 42, 43 '};
const message={message_id:12,date:100,from:{id:42,is_bot:false,first_name:'Private'},chat:{id:42,type:'private'},caption:'Original caption',caption_entities:[{type:'url'}],video:{file_id:'video-id',file_unique_id:'unique',file_name:'Series S01E02.mp4'},media_group_id:'album'};
const update=(changes={})=>({update_id:99,message:{...message,...changes}});
test('réception privée : abonnement aux nouveaux médias et éditions sans retirer les événements existants',()=>{
 const allowed=premiumTelegramUpdates(['message','callback_query','chat_join_request'],true,true,true);
 assert.deepEqual(new Set(allowed),new Set(['message','edited_message','channel_post','edited_channel_post','callback_query','chat_join_request']));
 assert.deepEqual(premiumTelegramUpdates(undefined,true,true,true),[]);
 assert.deepEqual(premiumTelegramUpdates([],true,true,true),[]);
});
test('réception privée : seulement médias et opérateurs explicitement désignés en Production',()=>{
 assert.equal(privateInboxMedia(update(),env).messageId,12);
 for(const changes of [{VERCEL_ENV:'preview'},{TELEGRAM_INBOX_ENABLED:'0'},{TELEGRAM_INBOX_ADMIN_IDS:''},{TELEGRAM_INBOX_ADMIN_IDS:'420'}])assert.equal(privateInboxMedia(update(),{...env,...changes}),null);
 for(const changes of [{chat:{id:-10042,type:'channel'}},{chat:{id:43,type:'private'}},{from:{id:42,is_bot:true}},{from:{id:44,is_bot:false}},{video:undefined,text:'/start secret-code'}])assert.equal(privateInboxMedia(update(changes),env),null);
});
test('réception privée : fichiers, albums et légendes originaux conservés, sans données de connexion',()=>{
 const media=privateInboxMedia(update(),env);
 assert.equal(media.fileName,'Series S01E02.mp4');assert.equal(media.caption,'Original caption');assert.equal(media.mediaGroupId,'album');
 assert.equal(media.uniqueId,'unique');assert.equal('from' in media,false);assert.equal('caption_entities' in media,false);
 assert.equal(privateInboxMedia(update({video:undefined,document:{file_id:'doc',file_unique_id:'u',file_name:'episode.mkv'}}),env).type,'document');
 const photo=privateInboxMedia(update({video:undefined,photo:[{file_id:'small',file_unique_id:'s'},{file_id:'large',file_unique_id:'l'}]}),env);
 assert.equal(photo.type,'photo');assert.equal(photo.fileId,'large');assert.equal(photo.fileName,null);
 assert.equal(privateInboxMedia(update({has_protected_content:true}),env).protected,true);
});
test('réception privée : modification et métadonnées invalides',()=>{
 const edit=privateInboxMedia({update_id:100,edited_message:{...message,edit_date:200,caption:'Edited'}},env);
 assert.equal(edit.version,200);assert.equal(edit.caption,'Edited');
 for(const changes of [{message_id:-1},{date:0},{caption:123},{caption:'x'.repeat(16385)},{media_group_id:{}},{video:{file_id:'x'}},{video:{file_id:'x',file_unique_id:'y',file_name:123}}])assert.equal(privateInboxMedia(update(changes),env),null);
 assert.equal(privateInboxMedia({update_id:'99',message},env),null);
 assert.equal(privateInboxMedia(null,env),null);
});
test('réception privée : stockage isolé à expiration, reprises et erreurs sans publication',async()=>{
 const calls=[];const redis=async command=>{calls.push(command);return 1;};
 assert.deepEqual(await receivePrivateMedia(update(),env,redis),{ok:true,received:true,changed:true});
 assert.equal(calls[0][3],`${TELEGRAM_INBOX_PREFIX}42`);assert.equal(calls[0].at(-1),TELEGRAM_INBOX_TTL);
 assert.equal(JSON.parse(calls[0][5]).fileId,'video-id');
 assert.deepEqual(await receivePrivateMedia(update(),env,async()=>0),{ok:true,received:true,changed:false});
 assert.equal(await receivePrivateMedia(update({from:{id:44,is_bot:false}}),env,async()=>assert.fail('unauthorized write')),null);
 await assert.rejects(receivePrivateMedia(update(),env,async()=>{throw Error('offline');}));
 await assert.rejects(receivePrivateMedia(update(),env,async()=>null),/INBOX_WRITE_FAILED/);
});
