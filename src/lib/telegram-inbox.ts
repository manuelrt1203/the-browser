import { premiumRedisCommand } from "./premium-redis.ts";

/** Private metadata only. Never contributes to the public catalogue automatically. */
export const TELEGRAM_INBOX_PREFIX = "the-browser:{telegram-inbox}:";
export const TELEGRAM_INBOX_TTL = 7 * 24 * 60 * 60;
export type InboxMedia = {
  userId: number; messageId: number; updateId: number; version: number;
  type: "photo" | "video" | "document";
  fileId: string; uniqueId: string; fileName: string | null;
  caption: string; mediaGroupId: string | null; protected: boolean;
};
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const positive = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max;

export function privateInboxMedia(update: unknown, env = process.env): InboxMedia | null {
  if (env.VERCEL !== "1" || env.VERCEL_ENV !== "production" || env.TELEGRAM_INBOX_ENABLED !== "1" ||
      !object(update) || !positive(update.update_id)) return null;
  const message = update.edited_message ?? update.message;
  if (!object(message) || !object(message.chat) || !object(message.from) || message.chat.type !== "private" ||
      !positive(message.from.id) || message.from.is_bot !== false || message.chat.id !== message.from.id ||
      !positive(message.message_id) || !positive(message.date)) return null;
  const operators = (env.TELEGRAM_INBOX_ADMIN_IDS ?? "").split(",").map(id => id.trim()).filter(id => /^[1-9]\d*$/.test(id));
  if (!operators.includes(String(message.from.id))) return null;
  const version = message.edit_date ?? message.date;
  if (!positive(version) || message.caption !== undefined && (typeof message.caption !== "string" || message.caption.length > 16384) ||
      message.media_group_id !== undefined && !text(message.media_group_id, 200)) return null;
  let type: InboxMedia["type"], media: unknown;
  if (message.video) { type = "video"; media = message.video; }
  else if (message.document) { type = "document"; media = message.document; }
  else if (Array.isArray(message.photo) && message.photo.length) { type = "photo"; media = message.photo.at(-1); }
  else return null;
  if (!object(media) || !text(media.file_id, 4096) || !text(media.file_unique_id, 512) ||
      media.file_name !== undefined && !text(media.file_name, 4096)) return null;
  return { userId: message.from.id, messageId: message.message_id, updateId: update.update_id, version,
    type, fileId: media.file_id, uniqueId: media.file_unique_id, fileName: typeof media.file_name === "string" ? media.file_name : null,
    caption: typeof message.caption === "string" ? message.caption : "",
    mediaGroupId: typeof message.media_group_id === "string" ? message.media_group_id : null,
    protected: message.has_protected_content === true };
}

/** Late deliveries cannot replace edited metadata; duplicate deliveries are idempotent. */
export const SAVE_INBOX_MEDIA = `
local old = redis.call('HGET', KEYS[1], ARGV[1])
if old then
  local current = cjson.decode(old)
  if current.version > tonumber(ARGV[3]) or
    (current.version == tonumber(ARGV[3]) and current.updateId >= tonumber(ARGV[4])) then return 0 end
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[5])
return 1`;

export async function receivePrivateMedia(update: unknown, env = process.env, redis = premiumRedisCommand) {
  const media = privateInboxMedia(update, env);
  if (!media) return null;
  const changed = await redis(["EVAL", SAVE_INBOX_MEDIA, 1, `${TELEGRAM_INBOX_PREFIX}${media.userId}`,
    String(media.messageId), JSON.stringify(media), media.version, media.updateId, TELEGRAM_INBOX_TTL]);
  if (changed !== 0 && changed !== 1) throw new Error("INBOX_WRITE_FAILED");
  return { ok: true, received: true, changed: changed === 1 };
}
