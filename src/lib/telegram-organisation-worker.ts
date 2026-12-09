import {randomUUID,createHash} from "node:crypto";
import {premiumRedisCommand} from "./premium-redis.ts";
import {saveChannelPost,type ChannelPost} from "./telegram-store.ts";
import {savePremiumListPost} from "./telegram-list.ts";
import {indexPages,titleLabel, type OrganisedTitle} from "./telegram-organisation.ts";
import {telegramMessageUrl} from "./catalogue-links.ts";

export const ORGANISATION_PREFIX="the-browser:{telegram-organisation}:organisation-2026-12-09";
export type OrganisationTask={id:string;channel:string;type:"caption"|"index"|"poster"|"pin";messageId?:number;caption?:string;before?:ChannelPost;
  heading?:string;links?:{label:string;url?:string;slot?:string}[];slot?:string;title?:OrganisedTitle;photo?:string;buttons?:{label:string;slot:string}[];refresh?:boolean};
type ApiResult={message_id?:number;edit_date?:number;caption?:string;text?:string;photo?:unknown;document?:{file_name?:string};video?:{file_name?:string}};
export class OrganisationApiError extends Error {readonly code:string;readonly retryAfter:number;constructor(code:string,retryAfter=0){super(code);this.code=code;this.retryAfter=retryAfter;}}
export function organisationTaskValid(t:OrganisationTask,env=process.env){
 if(!t||!/^[-a-zA-Z0-9_:]{1,160}$/.test(t.id)||typeof t.channel!=="string"||!/^-[1-9]\d+$/.test(t.channel))return false;
 if(![env.TELEGRAM_CHANNEL_ID,env.TELEGRAM_PREMIUM_CHANNEL_ID].includes(t.channel))return false;
 if(t.type==="caption")return Number.isSafeInteger(t.messageId)&&t.messageId!>0&&typeof t.caption==="string"&&t.caption.length<=1024&&!!t.before&&t.before.messageId===t.messageId&&Number.isSafeInteger(t.before.version)&&Number.isSafeInteger(t.before.updateId)&&typeof t.before.text==="string"&&Boolean(t.before.titles.length);
 if(!t.slot||!/^[-a-zA-Z0-9_:]{1,160}$/.test(t.slot))return false;
 if(t.type==="index")return typeof t.heading==="string"&&Array.isArray(t.links)&&t.links.length>0&&t.links.every(l=>typeof l.label==="string"&&l.label.length<=200&&(Boolean(l.slot)!==Boolean(l.url))&&(!l.url||l.url.startsWith(telegramMessageUrl(t.channel,1)!.slice(0,-1))));
 if(t.type==="poster")return Boolean(t.title&&t.buttons?.length)&&(!t.photo||/^https:\/\/image\.tmdb\.org\/t\/p\/w780\/[A-Za-z0-9_.-]+$/.test(t.photo));
 return t.type==="pin";
}
const receipt=(channel:string,slot:string)=>`${ORGANISATION_PREFIX}:index:${channel}:${slot}`;
const captionReceipt=(t:OrganisationTask)=>`${ORGANISATION_PREFIX}:caption:${t.channel}:${t.messageId}:${createHash('sha256').update(t.caption!).digest('hex').slice(0,20)}`;
/** Preserve the verified identity/numbering when Telegram echoes our own edit.
 * Exact caption + original filename guard against reusing it for another file. */
export async function verifiedOrganisationCaption(input:{channel:string;messageId:number;text:string;fileName?:string},redis= premiumRedisCommand,env=process.env){
 if(![env.TELEGRAM_CHANNEL_ID,env.TELEGRAM_PREMIUM_CHANNEL_ID].includes(input.channel))return null;
 const raw=await redis(["GET",`${ORGANISATION_PREFIX}:verified-caption:${input.channel}:${input.messageId}`]);if(typeof raw!=="string")return null;
 const p=JSON.parse(raw);
 if(p.caption!==input.text||(p.fileName??null)!==(input.fileName??null)||!Array.isArray(p.titles)||!p.titles.length)return null;
 const refs:ChannelPost["titles"]=p.titles;
 if(refs.some(r=>!["film","serie"].includes(r.kind)||!Number.isSafeInteger(r.id)||r.id<1))return null;
 return {titles:refs,pending:[],review:[],ignored:[]};
}
export async function organisationApi(method:string,body:Record<string,unknown>,env=process.env):Promise<ApiResult>{
 if(![env.TELEGRAM_CHANNEL_ID,env.TELEGRAM_PREMIUM_CHANNEL_ID].includes(String(body.chat_id)))throw new OrganisationApiError("CHANNEL_INVALID");
 let response,data;
 try{response=await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(8000)});data=await response.json();}catch{throw new OrganisationApiError("UNCERTAIN");}
 if(data.ok)return data.result===true?{}:data.result;
 if(response.status===429&&Number.isInteger(data.parameters?.retry_after))throw new OrganisationApiError("RATE_LIMIT",Math.max(1,Math.min(3600,data.parameters.retry_after)));
 const description=String(data.description??"").toLowerCase();
 if(description.includes("message is not modified"))return {};
 if(description.includes("there is no caption")||description.includes("no caption in"))throw new OrganisationApiError("NO_CAPTION");
 if(description.includes("message to edit not found")||description.includes("message can't be edited"))throw new OrganisationApiError("MESSAGE_UNAVAILABLE");
 throw new OrganisationApiError("REJECTED");
}
export function organisationWorker(overrides:Partial<{redis:typeof premiumRedisCommand;api:typeof organisationApi;savePublic:typeof saveChannelPost;savePremium:typeof savePremiumListPost;now:()=>number;pause:(ms:number)=>Promise<void>}>= {},env=process.env){
 const d={redis:premiumRedisCommand,api:organisationApi,savePublic:saveChannelPost,savePremium:savePremiumListPost,now:Date.now,pause:(ms:number)=>new Promise<void>(r=>setTimeout(r,ms)),...overrides};
 const queue=ORGANISATION_PREFIX+":queue",stats=ORGANISATION_PREFIX+":stats";
 async function status(){const fields=await d.redis(["HGETALL",stats]);const result:Record<string,string>={};if(Array.isArray(fields))for(let i=0;i<fields.length;i+=2)result[String(fields[i])]=String(fields[i+1]);return {pending:Number(await d.redis(["LLEN",queue])),...result};}
 async function run(budget=35000){
  if(!Number(await d.redis(["LLEN",queue])))return {pending:0};
  const lock=ORGANISATION_PREFIX+":lock",owner=randomUUID();
  if(await d.redis(["SET",lock,owner,"NX","EX",180])!=="OK")return {busy:true};
  const deadline=d.now()+budget;let done=0;
  async function slotUrl(channel:string,slot:string){const raw=await d.redis(["GET",receipt(channel,slot)]);const r=raw?JSON.parse(String(raw)):null;if(r?.status!=="sent"||!Number.isSafeInteger(r.messageId))throw new OrganisationApiError("DEPENDENCY_MISSING");return telegramMessageUrl(channel,r.messageId)!;}
  try{
   const delay=Number(await d.redis(["GET",ORGANISATION_PREFIX+":not-before"]))-d.now();
   if(delay>0){if(delay>Math.min(15000,budget-10000))return {waiting:true};await d.pause(delay+500);}
   while(d.now()<deadline){
    const raw=await d.redis(["LINDEX",queue,0]);if(typeof raw!=="string")break;
    const t:OrganisationTask=JSON.parse(raw);if(!organisationTaskValid(t,env))throw new OrganisationApiError("TASK_INVALID");
    let skipped=false;
    try{
     if(t.type==="caption"){
      const key=captionReceipt(t);
      if(!await d.redis(["GET",key])){
       const publicPost=t.channel===env.TELEGRAM_CHANNEL_ID;
       const old=await d.redis(["HGET",publicPost?`the-browser:telegram:${t.channel}`:`the-browser:{telegram-list:${t.channel}}:posts`,publicPost?`${t.channel}:${t.messageId}`:t.messageId!]);
       const current=old?JSON.parse(String(old)):null;
       if(current&&(current.version>t.before!.version||typeof current.text==="string"&&current.text!==t.before!.text))skipped=true;
       else{
        const proofKey=`${ORGANISATION_PREFIX}:verified-caption:${t.channel}:${t.messageId}`;
        await d.redis(["SET",proofKey,JSON.stringify({caption:t.caption,fileName:t.before!.fileName??null,titles:t.before!.titles})]);
        let r:ApiResult,method="editMessageCaption";
        try{r=await d.api(method,{chat_id:t.channel,message_id:t.messageId,caption:t.caption},env);}
        catch(error){if(!(error instanceof OrganisationApiError)||error.code!=="NO_CAPTION")throw error;method="editMessageText";r=await d.api(method,{chat_id:t.channel,message_id:t.messageId,text:t.caption,link_preview_options:{is_disabled:true}},env);}
        if(r.caption!==undefined&&r.caption!==t.caption||r.text!==undefined&&r.text!==t.caption)throw new OrganisationApiError("RESULT_MISMATCH");
        const fileName=r.document?.file_name??r.video?.file_name??t.before!.fileName??(/\.(mp4|mkv|avi|mov|webm|m4v|mpeg|mpg|ts)$/i.test(t.before!.text)?t.before!.text:undefined);
        const p:ChannelPost={...t.before!,text:t.caption!,...(fileName?{fileName}:{}),version:r.edit_date??Math.max(current?.version??0,t.before!.version)+1,updateId:current?.updateId??t.before!.updateId};
        await d.redis(["SET",proofKey,JSON.stringify({caption:t.caption,fileName:fileName??null,titles:p.titles})]);
        if(publicPost)await d.savePublic(t.channel,p,undefined,{reanalyse:true});else await d.savePremium(p,undefined,{...env,VERCEL:"1",VERCEL_ENV:"production",TELEGRAM_LIST_ENABLED:"1"});
        await d.redis(["SET",key,JSON.stringify({status:"done",messageId:t.messageId,method})]);
        if(r.photo)await d.redis(["SET",`${ORGANISATION_PREFIX}:poster-candidate:${t.channel}:${p.titles[0].kind}-${p.titles[0].id}`,String(t.messageId),"NX"]);
        await d.redis(["HINCRBY",stats,t.channel===env.TELEGRAM_CHANNEL_ID?"publicCaptions":"premiumCaptions",1]);
       }
      }
     }else if(t.type==="pin"){
      const url=await slotUrl(t.channel,t.slot!);await d.api("pinChatMessage",{chat_id:t.channel,message_id:Number(url.split('/').at(-1)),disable_notification:true},env);
      await d.redis(["HSET",stats,t.channel===env.TELEGRAM_CHANNEL_ID?"publicRoot":"premiumRoot",url]);
     }else{
      const key=receipt(t.channel,t.slot!),existing=await d.redis(["GET",key]);
      if(existing&&JSON.parse(String(existing)).status!=="sent")throw new OrganisationApiError("SEND_UNCERTAIN");
      const refreshId=existing&&t.refresh?JSON.parse(String(existing)).messageId:undefined;
      if(!existing||refreshId){
       let method="sendMessage",body:Record<string,unknown>={};
       if(t.type==="index"){
        const links=[];for(const l of t.links!)links.push({label:l.label,url:l.url??await slotUrl(t.channel,l.slot!)});
        const pages=indexPages(t.heading!,links);if(pages.length!==1)throw new OrganisationApiError("PAGE_TOO_LARGE");
        body={text:pages[0],parse_mode:"HTML",link_preview_options:{is_disabled:true}};
       }else{
        const rows=[];for(const b of t.buttons!)rows.push([{text:b.label,url:await slotUrl(t.channel,b.slot)}]);
        const caption=`📺 ${titleLabel(t.title!)}\n\nChoisissez une saison ou une rubrique ci-dessous.${t.photo?'\nAffiche : TMDB':''}`;
        const candidate=await d.redis(["GET",`${ORGANISATION_PREFIX}:poster-candidate:${t.channel}:${t.title!.kind}-${t.title!.id}`]);
        if(candidate){method="editMessageCaption";body={message_id:Number(candidate),caption,reply_markup:{inline_keyboard:rows}};}
        else{method=t.photo?"sendPhoto":"sendMessage";body={...(t.photo?{photo:t.photo,caption}:{text:caption}),reply_markup:{inline_keyboard:rows}};}
       }
       if(refreshId){method=t.type==="index"||!t.photo?"editMessageText":"editMessageCaption";body.message_id=refreshId;delete body.photo;}
       else if(await d.redis(["SET",key,JSON.stringify({status:"sending"}),"NX"])!=="OK")throw new OrganisationApiError("SEND_UNCERTAIN");
       let r:ApiResult;
       try{r=await d.api(method,{chat_id:t.channel,...(method.startsWith('send')?{disable_notification:true,protect_content:true}:{}),...body},env);}
       catch(error){if(error instanceof OrganisationApiError&&error.code==="RATE_LIMIT"&&!refreshId)await d.redis(["DEL",key]);throw error;}
       const id=r.message_id??body.message_id;if(!Number.isSafeInteger(id)||Number(id)<1)throw new OrganisationApiError("SEND_UNCERTAIN");
       await d.redis(["SET",key,JSON.stringify({status:"sent",messageId:id})]);await d.redis(["HINCRBY",stats,"indexMessages",1]);
      }
     }
    }catch(error){
     if(error instanceof OrganisationApiError&&error.code==="MESSAGE_UNAVAILABLE"&&t.type==="caption"){skipped=true;await d.redis(["HSET",ORGANISATION_PREFIX+":unavailable",`${t.channel}:${t.messageId}`,error.code]);}
     else if(error instanceof OrganisationApiError&&(error.code==="RATE_LIMIT"||error.code==="UNCERTAIN"&&t.type==="caption")){
      await d.redis(["SET",ORGANISATION_PREFIX+":not-before",d.now()+((error as OrganisationApiError).retryAfter||15)*1000]);await d.redis(["HSET",stats,"lastState","waiting"]);break;
     }else{await d.redis(["HSET",stats,"lastState","blocked","blockedTask",t.id]);throw error;}
    }
    if(skipped)await d.redis(["HINCRBY",stats,"skipped",1]);
    await d.redis(["EVAL","if redis.call('LINDEX',KEYS[1],0)==ARGV[1] then redis.call('LPOP',KEYS[1]); return 1 end return 0",1,queue,raw]);
    done++;await d.redis(["HSET",stats,"lastProcessedAt",new Date(d.now()).toISOString(),"lastState","running"]);await d.pause(1000);
   }
   if(!Number(await d.redis(["LLEN",queue])))await d.redis(["HSET",stats,"lastState","complete"]);
   return {processed:done,...await status()};
  }finally{await d.redis(["EVAL","if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,lock,owner]);}
 }
 return {run,status};
}
