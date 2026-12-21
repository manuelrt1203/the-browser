import { PremiumStorageError } from "./premium-redis.ts";

const storageCodes = new Set(["CONFIG", "NETWORK", "RESPONSE", "COMMAND", "CORRUPT", "ENVIRONMENT", "ORDER_ID", "IDENTITY", "IDENTIFIER"]);
const messages: Record<string, string> = {
  "Accès incohérent": "ACCESS_CHANNEL_MISMATCH",
  "Accès corrompu": "ACCESS_CORRUPT",
  "Accès occupé, réessayer": "ACCESS_BUSY",
  "Verrou expiré": "ACCESS_LEASE_LOST",
  "Verrou perdu": "SWEEP_LEASE_LOST",
  "Checkpoint invalide": "CHECKPOINT_INVALID",
  "Index invalide": "ACCESS_INDEX_INVALID",
  "Lot invalide": "BATCH_INVALID",
  "Action Telegram différée": "TELEGRAM_ACTION_FAILED",
  "Statut Telegram invalide": "TELEGRAM_STATUS_INVALID",
  "Canal privé non configuré": "CHANNEL_CONFIG",
};

/** Fixed operational codes only: never log raw exceptions, tokens or member IDs. */
export function expirationFailureCode(error: unknown): string {
  if (error instanceof PremiumStorageError) return storageCodes.has(error.code) ? `REDIS_${error.code}` : "REDIS_FAILURE";
  return error instanceof Error ? messages[error.message] ?? "UNEXPECTED" : "UNEXPECTED";
}
