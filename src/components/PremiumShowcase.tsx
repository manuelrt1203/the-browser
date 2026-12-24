"use client";
/* TMDB serves these small, fixed-width posters directly; avoid billed image transformations. */
/* eslint-disable @next/next/no-img-element */

import {useId, useState} from "react";
import {filterPremiumShowcase, type PremiumShowcaseCard} from "@/lib/premium-showcase-cards";

export function PremiumShowcase({items}: {items: PremiumShowcaseCard[]}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "film" | "serie">("all");
  const searchId = useId();
  const visible = filterPremiumShowcase(items, query, kind);
  const films = items.filter(item => item.kind === "film").length;
  const series = items.length - films;
  return <>
    <div className="premium-showcase-heading">
      <div><p className="eyebrow">Dans le canal privé</p><h2 id="premium-showcase-title">À l’affiche du <em>Premium.</em></h2><p className="premium-showcase-description">Découvrez les films et séries à retrouver dans le canal Premium.</p></div>
      <div className="premium-showcase-total"><span aria-hidden="true">✦</span><strong>{items.length}</strong><span>titres à découvrir</span></div>
    </div>
    <div className="premium-showcase-controls">
      <div className="search-control">
        <label htmlFor={searchId} className="sr-only">Rechercher dans le Premium</label>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
        <input id={searchId} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Un titre dans le Premium…" maxLength={150} autoComplete="off" />
        {query && <button className="search-clear" type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche Premium">×</button>}
      </div>
      <div className="kind-filters" role="group" aria-label="Type de titre Premium">
        {([['all', 'Tout', items.length], ['film', 'Films', films], ['serie', 'Séries', series]] as const).map(([value, label, count]) => <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>{label}<span>{count}</span></button>)}
      </div>
    </div>
    <p className="premium-showcase-count" role="status">{visible.length} {visible.length > 1 ? "titres" : "titre"}{query.trim() || kind !== "all" ? " correspondent à votre recherche" : " dans le Premium"}</p>
    {visible.length ? <ul className="premium-showcase-grid">
      {visible.map(item => <li key={item.id} className="premium-showcase-card" data-title-id={item.id}>
        <div className="premium-showcase-poster">
          {item.poster ? <img src={item.poster} alt={`Affiche de ${item.title}`} width={342} height={513} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <div className="premium-showcase-placeholder" aria-hidden="true"><span>✦</span><span>{item.title}</span></div>}
          <span className="premium-showcase-kind">{item.kind === "film" ? "Film" : "Série"}</span>
        </div>
        <h3>{item.title}</h3><p className="premium-showcase-year">{item.year ?? "Année non précisée"}</p>
      </li>)}
    </ul> : <div className="empty-catalogue"><h3>Aucun titre trouvé</h3><p>Essayez un autre nom ou affichez tous les titres.</p><button type="button" onClick={() => {setQuery(""); setKind("all");}}>Afficher tout le Premium</button></div>}
    <p className="premium-showcase-footnote">La présence d’une série ne garantit pas que toutes ses saisons ou tous ses épisodes sont disponibles.</p>
  </>;
}
