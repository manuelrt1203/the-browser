import type {Title, Kind} from "../data/catalogue.ts";

/** The entire browser-facing shape. Intentionally excludes all destination links. */
export type PremiumShowcaseCard = {
  id: string;
  title: string;
  aliases: string[];
  kind: Kind;
  year: number | null;
  poster?: string;
};

export function premiumShowcaseCard(title: Title): PremiumShowcaseCard {
  return {
    id: title.id,
    title: title.title,
    aliases: [...(title.aliases ?? [])],
    kind: title.kind,
    year: title.year,
    ...(title.poster && /^https:\/\/image\.tmdb\.org\/t\/p\/w342\/[a-zA-Z0-9._-]+$/.test(title.poster) ? {poster: title.poster} : {}),
  };
}

const searchable = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function filterPremiumShowcase(items: PremiumShowcaseCard[], query: string, kind: "all" | Kind) {
  const words = searchable(query).split(" ").filter(Boolean);
  return items.filter(item => (kind === "all" || item.kind === kind) &&
    words.every(word => searchable([item.title, ...item.aliases, item.year ?? ""].join(" ")).includes(word)));
}
