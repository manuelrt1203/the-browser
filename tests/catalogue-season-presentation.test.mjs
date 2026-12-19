import test from "node:test";
import assert from "node:assert/strict";
import { isSpartacusPrequel, presentSpartacusPrequel } from "../src/lib/catalogue-season-presentation.ts";

const title = {
  id: "serie-46296", title: "Spartacus", kind: "serie", year: 2010,
  genres: ["Drame"], synopsis: "Série principale", poster: "main.jpg",
  watchUrl: "https://www.themoviedb.org/tv/46296/watch?locale=FR",
  telegramPublications: [
    { messageId: 2680, url: "https://t.me/TheBrowser365/2680", hasMedia: false },
    ...Array.from({ length: 6 }, (_, index) => ({
      messageId: 2681 + index, url: `https://t.me/TheBrowser365/${2681 + index}`,
      hasMedia: true, season: 0, episode: index + 1,
    })),
  ],
};
const season = {
  season_number: 0, air_date: "2011-01-21", overview: "Avant l’arrivée de Spartacus, Batiatus…",
  poster_path: "/prequel.jpg", episodes: Array.from({ length: 6 }, (_, index) => ({ episode_number: index + 1 })),
};

test("prequel uses its own title, year and TMDB season poster without changing links", () => {
  const result = presentSpartacusPrequel(title, season);
  assert.equal(result.title, "Spartacus : Les Dieux de l’arène");
  assert.equal(result.year, 2011);
  assert.equal(result.poster, "https://image.tmdb.org/t/p/w342/prequel.jpg");
  assert.equal(result.synopsis, season.overview);
  assert.ok(result.aliases.includes("Spartacus"));
  assert.equal(result.id, title.id);
  assert.equal(result.telegramPublications, title.telegramPublications);
  assert.equal(title.year, 2010);
});

test("main series episodes and unnumbered videos prevent the prequel presentation", () => {
  for (const extra of [{ hasMedia: true, season: 1, episode: 1 }, { hasMedia: true }]) {
    const mixed = { ...title, telegramPublications: [...title.telegramPublications, extra] };
    assert.equal(isSpartacusPrequel(mixed), false);
    assert.equal(presentSpartacusPrequel(mixed, season), mixed);
  }
  assert.equal(isSpartacusPrequel({ ...title, telegramPublications: [] }), false);
  assert.equal(isSpartacusPrequel({ ...title, id: "serie-85021" }), false);
});

test("mismatched season metadata cannot be cached as the confirmed prequel", () => {
  for (const wrong of [
    { ...season, season_number: 1 }, { ...season, air_date: "2010-01-21" },
    { ...season, episodes: Array(6).fill({ episode_number: 1 }) },
  ]) assert.throws(() => presentSpartacusPrequel(title, wrong), /METADATA_INVALID/);
});

test("missing prequel poster never reuses the main series poster", () => {
  assert.equal(presentSpartacusPrequel(title, { ...season, poster_path: null }).poster, undefined);
});
