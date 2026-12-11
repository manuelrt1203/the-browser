/** Contact details are public only after the owner explicitly enables publication. */
export function commercialInformation() {
  const contactsVisible = process.env.COMMERCIAL_CONTACTS_VISIBLE === "1";
  return {
    name: contactsVisible ? process.env.SELLER_NAME?.trim() || null : null,
    legalStatus: process.env.SELLER_LEGAL_STATUS?.trim() || "Entrepreneur individuel (statut déclaré)",
    country: process.env.SELLER_COUNTRY?.trim() || "France",
    address: process.env.SELLER_ADDRESS?.trim() || null,
    registration: process.env.SELLER_REGISTRATION?.trim() || null,
    supportEmail: contactsVisible ? process.env.SUPPORT_EMAIL?.trim() || null : null,
  };
}
