// Short product name derived from the long title: strips spec tails like
// "– Coconut Oil (207ml)" or "for PS5 Slim (Disc & Digital)". Used anywhere a
// compact name is needed — cards, lists, and the PDP heading below the image.
// The full title stays on detail surfaces (info card, sheets, order pages).
export const shortProductName = (title: string) => {
  const idx = title.search(
    /[(]|\s+[–—-]\s+|\s+(?:Extrait|Eau de|de Parfum|de Toilette|Parfum)\b|\s+\d+\s*ml\b/i
  );
  const s = (idx > 0 ? title.slice(0, idx) : title).trim();
  return s.length >= 3 ? s : title;
};
