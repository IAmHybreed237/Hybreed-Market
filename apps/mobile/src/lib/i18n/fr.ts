import type { TranslationKey } from "./en";

/**
 * French UI strings. Every key in `en` should exist here — the type forces it.
 * Natural, plain French as used in Cameroon; avoid Euro-formal phrasing.
 */
export const fr: Record<TranslationKey, string> = {
  // ---- shared chrome ----
  "shared.back": "Retour",
  "shared.close": "Fermer",
  "shared.cancel": "Annuler",
  "shared.continue": "Continuer",
  "shared.done": "Terminé",
  "shared.save": "Enregistrer",
  "shared.search": "Rechercher",

  // ---- language ----
  "language.title": "Langue",
  "language.english": "English",
  "language.french": "Français",
  "language.pidgin": "Pidgin",

  // ---- home ----
  "home.search_placeholder": "Rechercher sur Hybreed",

  // ---- returns ----
  "returns.title": "Demandes de retour",
  "returns.banner": "Vendez vos articles d'occasion",
  "returns.faq": "FAQ",
  "returns.faq_sub": "Ce qui peut être retourné et comment",
  "returns.empty_title": "Vos demandes apparaîtront ici",
  "returns.empty_sub": "Sélectionnez l'article que vous voulez retourner",
  "returns.cta": "Demander un retour",
  "returns.picker_title": "Article à retourner",
  "returns.picker_search": "Nom, n° d'article ou sticker HB,…",
  "returns.picker_empty": "Aucun article acheté pour le moment",
  "returns.picker_no_match": "Aucun article ne correspond à votre recherche",
  "returns.reason_title": "Choisir une raison",
  "returns.reason_heading": "Motif du retour",
  "returns.not_expected": "Pas comme prévu",
  "returns.not_expected_body":
    "Si l'article est conforme à la description mais ne vous convient pas, vous ne pouvez pas le retourner — mais vous pouvez le remettre en vente et récupérer votre argent ainsi.",
  "returns.sell_secondhand": "Ou vendez-le maintenant en occasion",
  "returns.reason_defective": "Défectueux",
  "returns.reason_wrong": "Erroné ou incomplet",
  "returns.reason_damaged": "Utilisé ou endommagé",
};
