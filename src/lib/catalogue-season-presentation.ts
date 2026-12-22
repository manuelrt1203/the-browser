import type { Title } from "../data/catalogue.ts";

export type CatalogueSeason = {
  name?: string;
  season_number: number;
  air_date?: string | null;
  overview?: string;
  poster_path?: string | null;
  episodes?: { episode_number: number }[];
};

/** These named seasons share a TMDB series, but each has its own channel cover. */
export function presentHasFallenSeasons(title: Title, seasons: CatalogueSeason[]): Title[] {
  if (title.id !== "serie-232018") return [title];
  if (title.telegramPublications?.some(p => p.hasMedia && p.season !== 1 && p.season !== 2)) return [title];
  const cards: Title[] = [];
  for (const season of seasons) {
    const number = season.season_number;
    const name = number === 1 ? "Paris Has Fallen" : number === 2 ? "Apollo Has Fallen" : null;
    const year = number === 1 ? 2024 : 2026;
    if (!name || season.name !== name || !season.air_date?.startsWith(`${year}-`) ||
        !season.episodes || season.episodes.length !== 8 ||
        new Set(season.episodes.map(e => e.episode_number)).size !== 8 ||
        season.episodes.some(e => !Number.isInteger(e.episode_number) || e.episode_number < 1 || e.episode_number > 8)) {
      throw new Error("HAS_FALLEN_SEASON_METADATA_INVALID");
    }
    const publications = title.telegramPublications?.filter(p => p.season === number) ?? [];
    if (!publications.some(p => p.hasMedia && p.episode !== undefined)) continue;
    const episodes = title.episodes?.filter(e => e.season === number);
    cards.push({
      ...title, id: `${title.id}-s${number}`, title: name,
      aliases: ["Has Fallen", ...(number === 2 ? ["Apolo Has Fallen"] : [])], year,
      synopsis: season.overview?.trim() || title.synopsis,
      poster: season.poster_path ? `https://image.tmdb.org/t/p/w342${season.poster_path}` : undefined,
      telegramPublications: publications, telegramUrl: publications.find(p => p.hasMedia)?.url,
      latestPublicationId: Math.max(...publications.map(p => p.messageId)), episodes,
      sourceEpisodes: title.sourceEpisodes?.filter(e => e.season === number),
    });
  }
  return cards.length ? cards : [title];
}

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
