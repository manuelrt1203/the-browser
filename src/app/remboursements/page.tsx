import { CommercialPage } from "@/components/CommercialPage";
export const metadata = { title: "Remboursements — The Browser" };
export default function RefundPage() {
  return <CommercialPage title="Remboursements">
    <section><h2 className="text-xl font-semibold text-white">Vos droits</h2><p className="mt-2">Aucune garantie commerciale supplémentaire de remboursement n’est prévue. Cela ne supprime ni ne limite les droits légaux applicables, notamment en matière de rétractation et de conformité. Aucun renoncement à ces droits n’est présumé du seul fait d’un paiement.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Paiement en double ou problème d’accès</h2><p className="mt-2">Pour signaler un double paiement, un paiement contesté ou un accès non fourni, contactez le support avec votre référence de commande, la date et le montant. La demande sera examinée selon la situation et les droits applicables.</p></section>
    <section><h2 className="text-xl font-semibold text-white">Préparer une demande</h2><p className="mt-2">Conservez la référence de commande affichée dans « Mon abonnement », la date et le montant du paiement, ainsi qu’une description du problème. Ne communiquez jamais de mot de passe, de code de connexion ou de numéro complet de carte bancaire.</p></section>
    <p>Les coordonnées de contact figurent sur la page Support. Les modalités complètes restent à préciser. Les paiements de démonstration n’impliquent aucun débit réel.</p>
  </CommercialPage>;
}
