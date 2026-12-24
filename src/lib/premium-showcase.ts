import {cacheLife, cacheTag} from "next/cache";
import {premiumShowcaseInventory, telegramInventory} from "./telegram-list";
import {getTitleMetadata} from "./tmdb";
import {premiumShowcaseCard, type PremiumShowcaseCard} from "./premium-showcase-cards";

export async function getPremiumShowcase(): Promise<PremiumShowcaseCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("premium-showcase");

  // Telegram may not echo the bot's own copies as channel_post updates.
  // Include durable, confirmed copy receipts as well as the followed index.
  const [indexed, copied] = await Promise.all([premiumShowcaseInventory(), telegramInventory("premium")]);
  const inventory = [...new Map([...copied.titles, ...indexed].map(item => [`${item.kind}:${item.id}`, item])).values()];
  const cards: PremiumShowcaseCard[] = [];
  // Bounded metadata requests; transient failures are not cached as an incomplete inventory.
  for (let i = 0; i < inventory.length; i += 4) {
    const batch = await Promise.all(inventory.slice(i, i + 4).map(async item => {
      const title = await getTitleMetadata({kind: item.kind, id: item.id, year: item.year, expectedTitle: item.name});
      return title ? premiumShowcaseCard(title) : null;
    }));
    cards.push(...batch.filter((item): item is PremiumShowcaseCard => item !== null));
  }
  return cards.sort((a, b) => a.title.localeCompare(b.title, "fr", {sensitivity: "base", numeric: true}) || a.id.localeCompare(b.id));
}
