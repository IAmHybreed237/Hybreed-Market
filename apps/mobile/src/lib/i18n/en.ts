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
} as const;

export type TranslationKey = keyof typeof en;
