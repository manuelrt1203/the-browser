import {resolvePublication, createResolver, RESOLUTION_VERSION} from "./telegram-resolution.ts";
import {savePremiumListPost} from "./telegram-list.ts";
import type {ChannelPost} from "./telegram-store.ts";

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const positive = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
function channelId(id: unknown) {
  if (typeof id === "string" && /^-100[1-9]\d*$/.test(id)) return id;
  if (positive(id)) return `-100${id}`;
  if (typeof id === "string" && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) return `-100${id}`;
  return null;
}
function text(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(part => typeof part === "string" ? part : object(part) && typeof part.text === "string" ? part.text : "").join("");
  throw new Error("EXPORT_TEXT_INVALID");
}
/** Select exactly the configured Premium chat. Export instructions/paths are never executed. */
export function premiumExportPosts(data: unknown, env = process.env) {
  const target = env.TELEGRAM_PREMIUM_CHANNEL_ID;
  if (!target || !/^-100[1-9]\d*$/.test(target) || target === env.TELEGRAM_CHANNEL_ID) throw new Error("PREMIUM_CHANNEL_INVALID");
  const chats = object(data) && object(data.chats) && Array.isArray(data.chats.list) ? data.chats.list : [data];
  const matches = chats.filter(chat => object(chat) && channelId(chat.id) === target && ["private_channel", "public_channel"].includes(String(chat.type)));
  if (matches.length !== 1 || !object(matches[0]) || !Array.isArray(matches[0].messages)) throw new Error("EXPORT_PREMIUM_CHANNEL_MISMATCH");
  const seen = new Set<number>();
  const posts = matches[0].messages.filter(message => object(message) && message.type === "message").map(message => {
    if (!object(message) || !positive(message.id) || seen.has(message.id)) throw new Error("EXPORT_MESSAGE_INVALID");
    seen.add(message.id);
    const version = Number(message.edited_unixtime ?? message.date_unixtime);
    if (!positive(version)) throw new Error("EXPORT_DATE_INVALID");
    if (message.file_name !== undefined && typeof message.file_name !== "string") throw new Error("EXPORT_FILENAME_INVALID");
    const pathName = typeof message.file === "string" && /\.(mp4|mkv|avi|mov|webm|m4v|mpeg|mpg|ts)$/i.test(message.file) ? message.file.split(/[\\/]/).at(-1) : undefined;
    const caption = text(message.text).trim(), fileName = typeof message.file_name === "string" ? message.file_name : pathName;
    const links = Array.isArray(message.text_entities) ? message.text_entities.flatMap(entity => object(entity) && entity.type === "text_link" && typeof entity.href === "string" ? [entity.href] : []) : [];
    return {messageId: message.id, version, text: caption || fileName || "", fileName, links};
  });
  return {channelId: target, posts};
}
export async function planPremiumImport(data: unknown, env = process.env, resolve = resolvePublication) {
  const archive = premiumExportPosts(data, env), resolver = createResolver();
  const entries: ChannelPost[] = [], review: {messageId: number; issues: Awaited<ReturnType<typeof resolvePublication>>["review"]}[] = [];
  let next = 0, ignored = 0, failure: unknown;
  await Promise.all(Array.from({length: Math.min(3, archive.posts.length)}, async () => {
    while (next < archive.posts.length && !failure) {
      const post = archive.posts[next++];
      try {
        const result = await resolve({channelId: archive.channelId, messageId: post.messageId, text: post.text, fileName: post.fileName, links: post.links}, resolver);
        if (result.titles.length) entries.push({messageId: post.messageId, version: post.version, updateId: -1, resolutionVersion: RESOLUTION_VERSION, text: post.text,
          ...(post.fileName ? {fileName: post.fileName} : {}), titles: result.titles, pending: result.pending, review: result.review});
        else ignored++;
        if (result.review.length) review.push({messageId: post.messageId, issues: result.review});
      } catch (error) {failure = error;}
    }
  }));
  if (failure) throw failure; // Resolve the complete plan before any write.
  return {channelId: archive.channelId, total: archive.posts.length, entries: entries.sort((a, b) => a.messageId - b.messageId), ignored, review: review.sort((a, b) => a.messageId - b.messageId)};
}
export async function applyPremiumImport(plan: Awaited<ReturnType<typeof planPremiumImport>>, env = process.env, save = savePremiumListPost) {
  if (plan.channelId !== env.TELEGRAM_PREMIUM_CHANNEL_ID || plan.channelId === env.TELEGRAM_CHANNEL_ID) throw new Error("PREMIUM_CHANNEL_INVALID");
  let imported = 0, unchanged = 0;
  // An explicit maintenance action. Imported update -1 never wins over a newer webhook.
  const maintenance = {...env, VERCEL: "1", VERCEL_ENV: "production", TELEGRAM_LIST_ENABLED: "1"};
  for (const post of plan.entries) {
    if (!post.titles.length) continue; // Do not hide confirmed receipts behind unresolved imports.
    if (await save(post, undefined, maintenance)) imported++; else unchanged++;
  }
  return {imported, unchanged};
}
