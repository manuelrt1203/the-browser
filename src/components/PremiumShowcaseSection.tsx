import {connection} from "next/server";
import {getPremiumShowcase} from "@/lib/premium-showcase";
import {PremiumShowcase} from "./PremiumShowcase";
import type {PremiumShowcaseCard} from "@/lib/premium-showcase-cards";

export async function PremiumShowcaseSection() {
  await connection();
  let items: PremiumShowcaseCard[];
  try {
    items = await getPremiumShowcase();
  } catch {
    return <div><h2 id="premium-showcase-title">À l’affiche du Premium.</h2><p className="premium-showcase-message" role="status">Les affiches du Premium sont momentanément indisponibles. Réessayez dans quelques instants.</p></div>;
  }
  if (!items.length) return <div><h2 id="premium-showcase-title">À l’affiche du Premium.</h2><p className="premium-showcase-message">Les titres du Premium seront présentés ici prochainement.</p></div>;
  return <PremiumShowcase items={items} />;
}
