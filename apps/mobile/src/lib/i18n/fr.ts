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

  // ---- cart ----
  "cart.select_items_first": "Sélectionnez d'abord des articles",
  "cart.signin_favorites": "Connectez-vous pour enregistrer des favoris",
  "cart.saved_favorites": "Ajouté aux favoris",
  "cart.removed_favorites": "Retiré des favoris",
  "cart.favorites_error": "Impossible de mettre à jour les favoris",
  "cart.share_intro": "Mon panier Hybreed :",
  "cart.share_total": "Total :",
  "cart.suggest_title": "Ces articles pourraient vous plaire",
  "cart.select_address": "Choisir une adresse",
  "cart.all": "Tout",
  "cart.select_all": "Tout sélectionner",
  "cart.select_item": "Sélectionner {{title}}",
  "cart.item_fallback": "Article",
  "cart.empty_title": "Le panier est vide",
  "cart.empty_sub":
    "Ajoutez des articles pour acheter maintenant ou gardez-les ici pour plus tard",
  "cart.demo_note":
    "Aperçu uniquement — panier d'exemple ; commande désactivée.",
  "cart.to_checkout": "Commander · {{count}}",
  "cart.delivery_tomorrow": "Livraison : demain",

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
  "returns.gate_reason":
    "Les demandes de retour sont liées à vos commandes — nous avons d'abord besoin de votre numéro WhatsApp.",
  "returns.faq_q1": "Qu'est-ce qui peut être retourné ?",
  "returns.faq_a1":
    "Les articles qui arrivent endommagés, défectueux ou non conformes à la description peuvent être retournés. Les articles non utilisés dans leur état d'origine peuvent aussi être éligibles pendant le délai de retour indiqué sur votre commande.",
  "returns.faq_q2": "Comment demander un retour ?",
  "returns.faq_a2":
    "Ouvrez cette page, touchez « Demander un retour », choisissez la commande et l'article, puis dites-nous ce qui n'a pas marché. Notre équipe examine chaque demande et organise la collecte avec vous.",
  "returns.faq_q3": "Quand est-ce que je récupère mon argent ?",
  "returns.faq_a3":
    "Une fois l'article reçu et inspecté, les remboursements approuvés sont renvoyés vers votre portefeuille Hybreed ou votre moyen de paiement initial. Les délais varient selon le vendeur et le mode de paiement.",
};
