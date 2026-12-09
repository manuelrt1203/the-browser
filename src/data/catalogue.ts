import type { TelegramPublication } from "../lib/catalogue-links.ts";

export type Kind = "film" | "serie";

export type Title = {
  id: string;
  title: string;
  /** Titre original et variantes publiques vérifiées, pour la recherche. */
  aliases?: string[];
  kind: Kind;
  /** Année de sortie, ou null si inconnue. */
  year: number | null;
  genres: string[];
  synopsis: string;
  /** Épisodes identifiés dans les publications, sans lien de lecture vidéo. */
  episodes?: { season: number; episode: number }[];
  /** Numérotation du canal vérifiée par le propriétaire, distincte de TMDB. */
  sourceEpisodes?: { season: number; episode: number }[];
  /** URL de l'affiche. Sans valeur, une affiche générée est affichée. */
  poster?: string;
  /** Page « Où regarder » (offres légales en France). */
  watchUrl: string;
  /** Publication de référence dans le canal ; absente si aucune association n’existe. */
  telegramUrl?: string;
  /** Dernière publication du canal, indépendante de l’année de sortie et des modifications. */
  latestPublicationId?: number;
  telegramPublications?: TelegramPublication[];
};
