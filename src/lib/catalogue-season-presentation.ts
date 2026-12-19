import type { Title } from "../data/catalogue.ts";

export type CatalogueSeason = {
  season_number: number;
  air_date?: string | null;
  overview?: string;
  poster_path?: string | null;
  episodes?: { episode_number: number }[];
};

/** TMDB stores Gods of the Arena as season 0 of Spartacus. Keep its identity
 * when those are the only episodes actually published in the public channel. */
export function isSpartacusPrequel(title: Title): boolean {
  if (title.id !== "serie-46296") return false;
  const media = title.telegramPublications?.filter((post) => post.hasMedia) ?? [];
  return media.length > 0 && media.every((post) => post.season === 0 &&
    Number.isInteger(post.episode) && post.episode! >= 1 && post.episode! <= 6);
}

export function presentSpartacusPrequel(title: Title, season: CatalogueSeason): Title {
  if (!isSpartacusPrequel(title)) return title;
  if (season.season_number !== 0 || !season.air_date?.startsWith("2011-") ||
      !season.episodes || season.episodes.length !== 6 ||
      new Set(season.episodes.map((episode) => episode.episode_number)).size !== 6 ||
      season.episodes.some((episode) => !Number.isInteger(episode.episode_number) ||
        episode.episode_number < 1 || episode.episode_number > 6)) {
    throw new Error("SPARTACUS_PREQUEL_METADATA_INVALID");
  }
  return {
    ...title,
    title: "Spartacus : Les Dieux de l’arène",
    aliases: [...new Set([title.title, ...(title.aliases ?? []), "Spartacus: Gods of the Arena"])],
    year: 2011,
    synopsis: season.overview?.trim() || "À Capoue, avant l’arrivée de Spartacus, Batiatus cherche à imposer ses gladiateurs dans l’arène.",
    poster: season.poster_path ? `https://image.tmdb.org/t/p/w342${season.poster_path}` : undefined,
  };
}
