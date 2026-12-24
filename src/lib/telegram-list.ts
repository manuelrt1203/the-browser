import {premiumRedisCommand} from "./premium-redis.ts";
import {readChannelState, type ChannelPost} from "./telegram-store.ts";
import {telegramCopyService} from "./telegram-copy.ts";
import {requestedTitles} from "../data/selection.ts";
import type {Reference} from "./telegram-resolution.ts";
import {confirmedPremiumShowcaseTitles} from "../data/confirmed-premium-showcase.ts";

type Redis = typeof premiumRedisCommand;
type Bot = (method: string, body: Record<string, unknown>) => Promise<Record<string, unknown>>;
type IndexedPost = {messageId: number; version: number; updateId: number; resolutionVersion: number; titles: Reference[]; pending: number; text?: string; fileName?: string};
type ListQuery = {channel: "public" | "premium"; kind: "all" | "film" | "serie"; page: number};
type Actor = {id?: number; is_bot?: boolean};
type Message = {text?: string; message_id?: number; chat?: {id?: number; type?: string}; from?: Actor};
type Update = {update_id?: number; message?: Message; callback_query?: {id?: string; from?: Actor; message?: Message; data?: string}};
const positive = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const channelId = (v: unknown): v is string => typeof v === "string" && /^-100[1-9]\d*$/.test(v);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const indexKey = (target: string) => {if (!channelId(target)) throw new Error("CHANNEL_INVALID"); return `the-browser:{telegram-list:${target}}:posts`;};
function cleanName(value: string) {
  let name = "";
  for (const char of value.replace(/[\p{C}\s]+/gu, " ").trim()) {
    if (name.length + char.length > 120) break;
    name += char;
  }
  return name;
}
const collator = new Intl.Collator("fr", {sensitivity: "base", numeric: true});
const referenceValid = (v: unknown): v is Reference => record(v) && ["film", "serie"].includes(String(v.kind)) && positive(v.id) &&
  (v.expectedTitle === undefined || typeof v.expectedTitle === "string") &&
  (v.verifiedNames === undefined || Array.isArray(v.verifiedNames) && v.verifiedNames.every(n => typeof n === "string")) &&
  (v.year === undefined || typeof v.year === "number" && Number.isInteger(v.year) && v.year >= 1800 && v.year <= 2200);
function decodePost(raw: unknown): IndexedPost {
  const p: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!record(p) || !positive(p.messageId) || !Number.isSafeInteger(p.version) || !Number.isSafeInteger(p.updateId) ||
    !Number.isSafeInteger(p.resolutionVersion) || !Number.isSafeInteger(p.pending) || Number(p.pending) < 0 ||
    !Array.isArray(p.titles) || !p.titles.every(referenceValid) ||
    (p.text !== undefined && typeof p.text !== "string") || (p.fileName !== undefined && typeof p.fileName !== "string")) throw new Error("PREMIUM_INDEX_INVALID");
  return p as IndexedPost;
}
export function telegramListEnabled(env = process.env) {
  return env.VERCEL === "1" && env.VERCEL_ENV === "production" && env.TELEGRAM_LIST_ENABLED === "1" &&
    channelId(env.TELEGRAM_CHANNEL_ID) && channelId(env.TELEGRAM_PREMIUM_CHANNEL_ID) && env.TELEGRAM_CHANNEL_ID !== env.TELEGRAM_PREMIUM_CHANNEL_ID;
}
/** Dedicated private index, separate from the public Telegram catalogue. */
export async function savePremiumListPost(post: ChannelPost, redis: Redis = premiumRedisCommand, env = process.env) {
  if (!telegramListEnabled(env)) return false;
  const value = decodePost({messageId: post.messageId, version: post.version, updateId: post.updateId,
    resolutionVersion: post.resolutionVersion ?? 0, text: post.text, ...(post.fileName ? {fileName: post.fileName} : {}),
    titles: post.titles.map(t => ({kind: t.kind, id: t.id,
      ...(t.expectedTitle ? {expectedTitle: t.expectedTitle} : {}), ...(t.verifiedNames ? {verifiedNames: t.verifiedNames} : {}), ...(t.year ? {year: t.year} : {}),
      ...(t.season !== undefined ? {season: t.season} : {}), ...(t.episode !== undefined ? {episode: t.episode} : {}),
      ...(t.sourceEpisode ? {sourceEpisode: t.sourceEpisode} : {})})), pending: post.pending.length});
  const result = await redis(["EVAL", `local old=redis.call('HGET',KEYS[1],ARGV[1])
if old then
 local p=cjson.decode(old); local n=cjson.decode(ARGV[2])
 if p.version>n.version or (p.version==n.version and (p.updateId>n.updateId or (p.updateId==n.updateId and p.resolutionVersion>=n.resolutionVersion))) then return 0 end
end
redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]); return 1`, 1, indexKey(env.TELEGRAM_PREMIUM_CHANNEL_ID!), String(value.messageId), JSON.stringify(value)]);
  if (result !== 0 && result !== 1) throw new Error("INDEX_WRITE_FAILED");
  return result === 1;
}
export type InventoryTitle = {kind: "film" | "serie"; id: number; name: string; year?: number};
export function inventoryTitles(posts: {titles: Reference[]}[]): InventoryTitle[] {
  const titles = new Map<string, InventoryTitle>();
  for (const post of posts) for (const ref of post.titles) {
    if (!referenceValid(ref)) throw new Error("TITLE_INVALID");
    const known = requestedTitles.find(t => t.kind === ref.kind && t.id === ref.id);
    const name = cleanName(known?.title ?? ref.verifiedNames?.[0] ?? ref.expectedTitle ?? "");
    if (name) titles.set(`${ref.kind}:${ref.id}`, {kind: ref.kind, id: ref.id, name, ...(ref.year ?? known?.year ? {year: ref.year ?? known?.year} : {})});
  }
  return [...titles.values()].sort((a, b) => a.kind.localeCompare(b.kind) || collator.compare(a.name, b.name) || (a.year ?? 0) - (b.year ?? 0) || a.id - b.id);
}
/** Public display projection only: no message IDs, captions, files or Telegram links. */
export async function premiumShowcaseInventory(redis: Redis = premiumRedisCommand, env = process.env): Promise<InventoryTitle[]> {
  const target = env.TELEGRAM_PREMIUM_CHANNEL_ID;
  if (!channelId(target) || target === env.TELEGRAM_CHANNEL_ID) throw new Error("CHANNEL_INVALID");
  const raw = await redis(["HGETALL", indexKey(target)]);
  if (!Array.isArray(raw) || raw.length % 2) throw new Error("PREMIUM_INDEX_INVALID");
  const posts: {titles: Reference[]}[] = [];
  for (let i = 0; i < raw.length; i += 2) {
    const p = decodePost(raw[i + 1]);
    if (String(p.messageId) !== raw[i]) throw new Error("PREMIUM_INDEX_INVALID");
    posts.push(p);
    // A poster already identified by the owner for the promotional visual.
    // This does not assign its neighbouring, unidentified video or change the index.
    for (const known of confirmedPremiumShowcaseTitles) {
      if (known.channel === target && known.messageId === p.messageId && known.text === p.text && !p.fileName && !p.titles.length) {
        posts.push({titles: [known.title]});
      }
    }
  }
  return inventoryTitles(posts);
}
/** Reads only confirmed copy receipts and the configured Premium index. No Telegram mutation or history scraping. */
export async function telegramInventory(channel: ListQuery["channel"], redis: Redis = premiumRedisCommand, catalogue = readChannelState, env = process.env) {
  const state = await catalogue();
  const source = env.TELEGRAM_CHANNEL_ID!, target = env.TELEGRAM_PREMIUM_CHANNEL_ID!;
  if (!channelId(source) || !channelId(target) || source === target || !["public", "premium"].includes(channel)) throw new Error("CHANNEL_INVALID");
  const publicPosts = Object.entries(state.posts).filter(([key, p]) => key === `${source}:${p.messageId}`).map(([, p]) => p);
  if (channel === "public") return {titles: inventoryTitles(publicPosts), posts: publicPosts.length, pending: publicPosts.filter(p => p.pending.length > 0 || !p.titles.length).length};
  const raw = await redis(["HGETALL", indexKey(target)]);
  if (!Array.isArray(raw) || raw.length % 2) throw new Error("PREMIUM_INDEX_INVALID");
  const posts = new Map<number, IndexedPost>();
  for (let i = 0; i < raw.length; i += 2) {
    const p = decodePost(raw[i + 1]);
    if (String(p.messageId) !== raw[i]) throw new Error("PREMIUM_INDEX_INVALID");
    posts.set(p.messageId, p);
  }
  const base = `the-browser:telegram-copy:${source}:${target}:`, keys = new Set<string>();
  let cursor = "0", pages = 0;
  do {
    const scan = await redis(["SCAN", cursor, "MATCH", base + "*", "COUNT", 500]);
    if (!Array.isArray(scan) || scan.length !== 2 || typeof scan[0] !== "string" || !/^\d+$/.test(scan[0]) || !Array.isArray(scan[1]) || !scan[1].every(k => typeof k === "string")) throw new Error("COPY_INDEX_INVALID");
    cursor = scan[0];
    for (const key of scan[1]) if (key.startsWith(base) && /^[1-9]\d*$/.test(key.slice(base.length))) keys.add(key);
    if (++pages > 100 || keys.size > 10_000) throw new Error("COPY_INDEX_TOO_LARGE");
  } while (cursor !== "0");
  const ordered = [...keys];
  for (let start = 0; start < ordered.length; start += 16) {
    const copied = await Promise.all(ordered.slice(start, start + 16).map(async key => ({key, raw: await redis(["GET", key])})));
    for (const item of copied) {
      if (item.raw === null) continue;
      const p: unknown = JSON.parse(String(item.raw));
      if (!record(p) || p.status !== "copied" || p.source !== source || p.target !== target || !positive(p.targetMessageId) ||
        !positive(p.sourceMessageId) || String(p.sourceMessageId) !== item.key.slice(base.length) || posts.has(p.targetMessageId)) continue;
      const kind = p.kind === "film" || p.kind === "serie" ? p.kind : positive(p.seriesId) ? "serie" : null;
      const id = p.titleId ?? p.seriesId;
      const sourcePost = state.posts[`${source}:${p.sourceMessageId}`];
      const titles = sourcePost?.titles.filter(ref => kind && positive(id) && ref.kind === kind && ref.id === id) ?? [];
      if (!titles.length && kind && positive(id)) titles.push({kind, id});
      posts.set(p.targetMessageId, {messageId: p.targetMessageId, version: 0, updateId: 0, resolutionVersion: 0, titles, pending: titles.length ? 0 : 1});
    }
  }
  const values = [...posts.values()];
  return {titles: inventoryTitles(values), posts: values.length, pending: values.filter(p => p.pending > 0 || !inventoryTitles([p]).length).length};
}

export function listCommand(text: string): ListQuery | "help" | null {
  const match = text.trim().match(/^\/liste(?:@Thebrowser365_bot)?(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  const args = (match[1] ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!args.length) return "help";
  if (args[0] === "canal") args.shift();
  const channel = ["public", "normal", "gratuit"].includes(args[0]) ? "public" : args[0] === "premium" ? "premium" : null;
  if (!channel) return "help";
  args.shift();
  const kind = /^films?$/.test(args[0] ?? "") ? "film" : /^series?$/.test(args[0] ?? "") ? "serie" : "all";
  if (kind !== "all" || ["tout", "tous"].includes(args[0])) args.shift();
  const page = args.length && /^[1-9]\d{0,3}$/.test(args[0]) ? Number(args.shift()) - 1 : 0;
  return args.length ? "help" : {channel, kind, page};
}
const callbackData = (q: ListQuery) => `list:${q.channel === "public" ? "p" : "v"}:${({all: "a", film: "f", serie: "s"})[q.kind]}:${q.page}`;
export function listPage(inventory: Awaited<ReturnType<typeof telegramInventory>>, query: ListQuery) {
  const titles = inventory.titles.filter(t => query.kind === "all" || t.kind === query.kind), size = 20, pages = Math.max(1, Math.ceil(titles.length / size)), page = Math.min(query.page, pages - 1);
  const heading = `${query.channel === "public" ? "Canal public" : "Canal Premium"} · ${({all: "Films et séries", film: "Films", serie: "Séries"})[query.kind]}`;
  const lines = titles.slice(page * size, (page + 1) * size).map((t, i) => `${page * size + i + 1}. ${query.kind === "all" ? t.kind === "film" ? "🎬 " : "📺 " : ""}${t.name}${t.year ? ` (${t.year})` : ""}`);
  const rows = [];
  const filters = ["all", "film", "serie"] as const;
  rows.push(filters.map(kind => ({text: ({all: "Tout", film: "Films", serie: "Séries"})[kind], callback_data: callbackData({...query, kind, page: 0})})));
  const navigation = [];
  if (page > 0) navigation.push({text: "← Précédent", callback_data: callbackData({...query, page: page - 1})});
  if (page + 1 < pages) navigation.push({text: "Suivant →", callback_data: callbackData({...query, page: page + 1})});
  if (navigation.length) rows.push(navigation);
  rows.push([{text: query.channel === "public" ? "Voir le Premium" : "Voir le public", callback_data: callbackData({...query, channel: query.channel === "public" ? "premium" : "public", page: 0})}]);
  const text = `${heading}\n${titles.length} titre(s) · page ${page + 1}/${pages}\n\n${lines.join("\n") || "Aucun titre identifié dans les publications connues."}\n\nInventaire connu du bot (${inventory.posts} publications).${inventory.pending ? ` ${inventory.pending} publication(s) non identifiée(s) ou à vérifier.` : ""}\n${query.channel === "premium" ? "Copies confirmées et publications suivies. Les anciens envois manuels peuvent manquer. " : ""}Les suppressions ne sont pas signalées par Telegram.`;
  return {text, reply_markup: {inline_keyboard: rows}};
}
async function telegramResult(method: string, body: Record<string, unknown>): Promise<unknown> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(10_000)});
    const value = await response.json();
    if (!response.ok || !value?.ok || value.result === undefined) throw new Error();
    return value.result;
  } catch {throw new Error("TELEGRAM_LIST_UNAVAILABLE");}
}
async function bot(method: string, body: Record<string, unknown>) {
  const result = await telegramResult(method, body);
  if (!record(result) && result !== true) throw new Error("TELEGRAM_LIST_INVALID_RESULT");
  return result as Record<string, unknown>;
}
export async function telegramListAuthorized(user: number, env = process.env, request: Bot = bot) {
  if (!positive(user)) return false;
  const ids = (env.TELEGRAM_LIST_ADMIN_IDS ?? "").split(",").map(id => id.trim()).filter(id => /^[1-9]\d*$/.test(id));
  if (ids.includes(String(user))) return true;
  return telegramCopyService({bot: request}, env).authorized(user);
}
/** Private maintenance check using the deployed configuration. No messages or user IDs returned. */
export async function telegramListAuthorizationReadiness(env = process.env) {
  if (!telegramListEnabled(env)) return {enabled: false, ready: false};
  const me = await telegramResult("getMe", {});
  if (!record(me) || me.username !== "Thebrowser365_bot") return {enabled: true, ready: false, botVerified: false};
  const owners = new Set<number>();
  for (const chat_id of [env.TELEGRAM_CHANNEL_ID!, env.TELEGRAM_PREMIUM_CHANNEL_ID!]) {
    const admins = await telegramResult("getChatAdministrators", {chat_id});
    if (!Array.isArray(admins)) throw new Error("OWNER_CHECK_UNAVAILABLE");
    const creator = admins.filter(member => record(member) && member.status === "creator" && record(member.user) && positive(member.user.id) && member.user.is_bot !== true);
    if (creator.length !== 1) throw new Error("OWNER_CHECK_UNAVAILABLE");
    owners.add(creator[0].user.id);
  }
  let allowed = 0;
  for (const owner of owners) if (await telegramListAuthorized(owner, env)) allowed++;
  return {enabled: true, ready: owners.size > 0 && allowed === owners.size, botVerified: true, ownerAccounts: owners.size, authorizedOwnerAccounts: allowed};
}
export function telegramListService(overrides: Partial<{redis: Redis; bot: Bot; catalogue: typeof readChannelState}> = {}, env = process.env) {
  const d = {redis: premiumRedisCommand, bot, catalogue: readChannelState, ...overrides};
  async function command(update: Update) {
    if (!telegramListEnabled(env)) return null;
    const cb = update.callback_query, message = cb?.message ?? update.message, actor = cb?.from ?? message?.from;
    const parsed = cb?.data?.match(/^list:([pv]):([afs]):(0|[1-9]\d{0,3})$/);
    const query = cb ? parsed ? {channel: parsed[1] === "p" ? "public" : "premium", kind: ({a: "all", f: "film", s: "serie"} as const)[parsed[2] as "a" | "f" | "s"], page: Number(parsed[3])} as ListQuery : null : typeof message?.text === "string" && message.text.length <= 150 ? listCommand(message.text) : null;
    if (!query || !positive(actor?.id) || actor.is_bot || !Number.isSafeInteger(update.update_id) || message?.chat?.type !== "private" || message.chat.id !== actor.id || cb && (!positive(message.message_id) || typeof cb.id !== "string")) return null;
    const user = actor.id;
    if (cb) await d.bot("answerCallbackQuery", {callback_query_id: cb.id});
    const reply = (value: {text: string; reply_markup?: unknown}) => ({reply: cb ? {method: "editMessageText", chat_id: user, message_id: message.message_id, ...value} : {method: "sendMessage", chat_id: user, ...value}});
    const count = await d.redis(["EVAL", "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n", 1, `the-browser:{telegram-list:${env.TELEGRAM_PREMIUM_CHANNEL_ID}}:rate:${user}`]);
    if (!positive(count)) throw new Error("RATE_UNAVAILABLE");
    if (count > 12) return reply({text: "Trop de demandes. Réessayez dans une minute."});
    if (!await telegramListAuthorized(user, env, d.bot)) return reply({text: `Cette commande est réservée au propriétaire du canal et aux comptes autorisés.\nVotre identifiant Telegram : ${user}\nCommuniquez cet identifiant au responsable du bot pour vérifier votre accès.`});
    if (query === "help") return reply({text: "Liste des films et séries identifiés dans chaque canal.\n/liste public\n/liste premium\n/liste premium films\n/liste public séries\n\nChoisissez un canal :", reply_markup: {inline_keyboard: [[{text: "Canal public", callback_data: "list:p:a:0"}, {text: "Canal Premium", callback_data: "list:v:a:0"}]]}});
    return reply(listPage(await telegramInventory(query.channel, d.redis, d.catalogue, env), query));
  }
  return {command};
}
