import type {Reference} from "./telegram-resolution.ts";
import {parseCandidate,normalizeTitle,tmdbRequest} from "./telegram-resolution.ts";
import {telegramMessageUrl} from "./catalogue-links.ts";

export type OrganisedTitle = {kind: "film" | "serie"; id: number; name: string; year?: number};
export const html = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export function titleLabel(t: OrganisedTitle) {
  const name=t.name.replace(/[\p{C}\s]+/gu," ").trim().slice(0,160);
  if(!name||!Number.isSafeInteger(t.id)||t.id<1||!["film","serie"].includes(t.kind))throw Error("TITLE_INVALID");
  return `${name}${t.year ? ` (${t.year})` : ""}`;
}
export function episodeNumber(ref: Reference) {
  const ep=ref.sourceEpisode?.verifiedBy==="owner" ? ref.sourceEpisode : ref;
  return Number.isInteger(ep.season)&&ep.season!>=0&&Number.isInteger(ep.episode)&&ep.episode!>0 ? {season:ep.season!,episode:ep.episode!} : null;
}
/** Recover omitted index numbers only from matching, non-conflicting metadata
 * and a real episode record. Never infer numbers from neighbouring messages. */
export async function recoverEpisode<T extends {text?:string;fileName?:string;titles:Reference[]}>(post:T,request:typeof tmdbRequest=tmdbRequest):Promise<T> {
  if(post.titles.length!==1||post.titles[0].kind!=="serie"||episodeNumber(post.titles[0]))return post;
  const ref=post.titles[0],names=[ref.expectedTitle,...(ref.verifiedNames??[])].filter((s):s is string=>Boolean(s)).map(normalizeTitle);
  const candidates=[post.text,post.fileName].filter((s):s is string=>Boolean(s)).map(parseCandidate).filter(c=>c?.season!==undefined&&c.episode!==undefined);
  if(!candidates.length||candidates.some(c=>!names.includes(normalizeTitle(c!.query))||c!.year!==undefined&&ref.year!==undefined&&c!.year!==ref.year))return post;
  const numbers=new Set(candidates.map(c=>`${c!.season}:${c!.episode}`));if(numbers.size!==1)return post;
  const candidate=candidates[0]!;
  const e=await request<{season_number:number;episode_number:number}>(`/tv/${ref.id}/season/${candidate.season}/episode/${candidate.episode}`);
  return e&&e.season_number===candidate.season&&e.episode_number===candidate.episode ? {...post,titles:[{...ref,season:candidate.season,episode:candidate.episode}]} : post;
}
export function canonicalCaption(title: OrganisedTitle, refs: Reference[]) {
  if(!refs.length||refs.some(r=>r.kind!==title.kind||r.id!==title.id))throw Error("TITLE_MISMATCH");
  const numbers=new Map(refs.flatMap(r=>{const e=episodeNumber(r);return e?[[`${e.season}:${e.episode}`,e] as const]:[];}));
  if(numbers.size>1)throw Error("MULTIPLE_EPISODES");
  const ep=[...numbers.values()][0];
  return titleLabel(title)+(title.kind==="serie"&&ep ? ` — S${String(ep.season).padStart(2,"0")}E${String(ep.episode).padStart(2,"0")}` : "");
}
export function indexPages(heading: string, links: {label: string; url: string}[]) {
  const pages:string[]=[];let text=`<b>${html(heading)}</b>\n\n`,visible=heading.length+2;
  for(const entry of links){
    if(!/^https:\/\/t\.me\/(?:TheBrowser365|c\/\d+)\/[1-9]\d*$/.test(entry.url))throw Error("LINK_INVALID");
    const line=`<a href="${entry.url}">${html(entry.label)}</a>\n`;
    if(entry.label.length>200)throw Error("LABEL_TOO_LONG");
    if(visible+entry.label.length+1>3400||text.length+line.length>23000){pages.push(text);text=`<b>${html(heading)} · suite</b>\n\n`;visible=heading.length+10;}
    text+=line;visible+=entry.label.length+1;
  }
  if(links.length)pages.push(text);
  return pages;
}
export function seasonLinks(channel: string, entries: {messageId:number; ref:Reference; hasMedia?:boolean}[]) {
  const unique=new Map<string,{season:number;episode:number;messageId:number;hasMedia:boolean}>();
  for(const entry of entries){
    const ep=episodeNumber(entry.ref);if(!ep)continue;
    const key=`${ep.season}:${ep.episode}`,old=unique.get(key);
    if(!old||entry.hasMedia&&!old.hasMedia||Boolean(entry.hasMedia)===old.hasMedia&&entry.messageId<old.messageId)
      unique.set(key,{...ep,messageId:entry.messageId,hasMedia:Boolean(entry.hasMedia)});
  }
  return [...unique.values()].sort((a,b)=>a.season-b.season||a.episode-b.episode).map(e=>{
    const url=telegramMessageUrl(channel,e.messageId);if(!url)throw Error("CHANNEL_INVALID");
    return {...e,url,label:`S${String(e.season).padStart(2,"0")}E${String(e.episode).padStart(2,"0")}`};
  });
}
