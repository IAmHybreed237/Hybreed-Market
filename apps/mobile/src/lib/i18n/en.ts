/**
 * English UI strings — the fallback dictionary.
 *
 * Conventions:
 * - Keys are flat, dot-free snake_case; group by screen/prefix, not by type.
 * - `{{name}}` placeholders are interpolated at runtime — never concatenate
 *   translated fragments, word order differs across languages.
 * - Missing keys in other languages fall back to the English string, so a
 *   partial translation never breaks the UI.
 */
export const en = {
  // ---- shared chrome ----
  "shared.back": "Back",
  "shared.close": "Close",
  "shared.cancel": "Cancel",
  "shared.continue": "Continue",
  "shared.done": "Done",
  "shared.save": "Save",
  "shared.search": "Search",

  // ---- language ----
  "language.title": "Language",
  "language.english": "English",
  "language.french": "Français",
  "language.pidgin": "Pidgin",

  // ---- home ----
  "home.search_placeholder": "Search Hybreed",

  // ---- cart ----
  "cart.select_items_first": "Select items first",
  "cart.signin_favorites": "Sign in to save favorites",
  "cart.saved_favorites": "Saved to favorites",
  "cart.removed_favorites": "Removed from favorites",
  "cart.favorites_error": "Could not update favorites",
  "cart.share_intro": "My Hybreed cart:",
  "cart.share_total": "Total:",
  "cart.suggest_title": "You may like these items",
  "cart.select_address": "Select address",
  "cart.all": "All",
  "cart.select_all": "Select all items",
  "cart.select_item": "Select {{title}}",
  "cart.item_fallback": "Item",
  "cart.empty_title": "Cart is empty",
  "cart.empty_sub": "Add items to buy now or keep them here for later",
  "cart.demo_note": "Preview only — sample cart; checkout disabled.",
  "cart.to_checkout": "To checkout · {{count}}",
  "cart.delivery_tomorrow": "Delivery: tomorrow",

  // ---- returns ----
  "returns.title": "Return requests",
  "returns.banner": "Sell your pre-loved items",
  "returns.faq": "FAQ",
  "returns.faq_sub": "What can be returned and how",
  "returns.empty_title": "Your requests will appear here",
  "returns.empty_sub": "Select an item you want to return",
  "returns.cta": "Request return",
  "returns.picker_title": "Item you want to return",
  "returns.picker_search": "Type name, item no, or HB sticker,…",
  "returns.picker_empty": "No purchased items yet",
  "returns.picker_no_match": "No items match your search",
  "returns.reason_title": "Select reason",
  "returns.reason_heading": "Reason for return",
  "returns.not_expected": "Not as expected",
  "returns.not_expected_body":
    "If the item arrived as described but simply isn't what you hoped for, you can't send it back — but you can list it on resale and earn your money back that way.",
  "returns.sell_secondhand": "Or sell it now as second hand",
  "returns.reason_defective": "Defective",
  "returns.reason_wrong": "Wrong or incomplete",
  "returns.reason_damaged": "Used or damaged",
  "returns.gate_reason":
    "Return requests are tied to your orders, so we need your WhatsApp number first.",
  "returns.faq_q1": "What can be returned?",
  "returns.faq_a1":
    "Items that arrive damaged, defective, or not as described can be returned. Unused items in their original condition may also be eligible within the return window shown on your order.",
  "returns.faq_q2": "How do I request a return?",
  "returns.faq_a2":
    "Open this page, tap “Request return”, pick the order and item, then tell us what went wrong. Our team reviews every request and coordinates pickup with you.",
  "returns.faq_q3": "When do I get my money back?",
  "returns.faq_a3":
    "Once we receive and inspect the item, approved refunds are sent back to your Hybreed wallet or original payment method. Processing times vary by seller and payment route.",
} as const;

export type TranslationKey = keyof typeof en;
