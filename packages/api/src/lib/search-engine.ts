import { SYNONYM_GROUPS } from "./search-synonyms"

/**
 * Hybreed search engine — FR/EN tolerant product matching.
 *
 * Pipeline: normalize (lowercase + strip accents) → expand query tokens via
 * synonym groups → score every product across weighted fields (title,
 * categories, attributes, seller, description…) → fuzzy-correct tokens that
 * match nothing (typo tolerance) → rank.
 */

export const normalize = (s: string): string =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokenize = (s: string): string[] => normalize(s).split(" ").filter(Boolean);

// term -> full synonym group (every member maps to every member)
const buildSynonymMap = (
  extra: { term?: string; aliases?: unknown }[] = [],
): Map<string, string[]> => {
  const groups: string[][] = SYNONYM_GROUPS.map(g =>
    g.map(normalize).filter(Boolean),
  ).filter(g => g.length > 1);

  for (const row of extra) {
    const term = normalize(String(row.term ?? ""));
    const aliases = (Array.isArray(row.aliases) ? row.aliases : [])
      .map(a => normalize(String(a)))
      .filter(Boolean);
    const group = [term, ...aliases].filter(Boolean);
    if (group.length > 1) groups.push([...new Set(group)]);
  }

  const map = new Map<string, string[]>();
  for (const g of groups) {
    const uniq = [...new Set(g)];
    for (const t of uniq) map.set(t, uniq);
  }
  return map;
};

const levenshtein = (a: string, b: string): number => {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (!al) return bl;
  if (!bl) return al;
  let prev = new Array<number>(bl + 1);
  let curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > 2) return 3; // early exit — we never need distances > 2
    [prev, curr] = [curr, prev];
  }
  return prev[bl];
};

const maxDist = (len: number) => (len <= 4 ? 1 : 2);

export type SearchableProduct = {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  description?: string | null;
  handle?: string | null;
  metadata?: Record<string, any> | null;
  thumbnail?: string | null;
  categories?: { id?: string; name?: string; handle?: string }[] | null;
  attribute_values?: {
    value?: unknown;
    attribute?: { handle?: string; title?: string } | null;
  }[] | null;
  seller?: { id?: string; name?: string } | null;
};

type FieldSpec = { text: string; weight: number; aux?: boolean };

const productFields = (p: SearchableProduct): FieldSpec[] => {
  const fields: FieldSpec[] = [
    { text: String(p.title ?? ""), weight: 10 },
    { text: String(p.subtitle ?? ""), weight: 6 },
    { text: String(p.handle ?? "").replace(/[-_]+/g, " "), weight: 4 },
    // description is aux: marketing copy can boost a product that already
    // matched on strong fields, but can never be the sole evidence ("step
    // into the shoes of Logan" must not win a "shoes" search).
    { text: String(p.description ?? "").slice(0, 2000), weight: 3, aux: true },
  ];
  for (const c of p.categories ?? []) {
    fields.push({
      text: `${c.name ?? ""} ${String(c.handle ?? "").replace(/[-_]+/g, " ")}`,
      weight: 8,
    });
  }
  for (const av of p.attribute_values ?? []) {
    fields.push({
      text: `${av.value ?? ""} ${av.attribute?.handle ?? ""} ${av.attribute?.title ?? ""}`,
      weight: 6,
    });
  }
  if (p.seller?.name) fields.push({ text: String(p.seller.name), weight: 7 });
  const brand = p.metadata?.brand;
  if (brand) fields.push({ text: String(brand), weight: 5 });
  return fields.filter(f => f.text.trim());
};

export type SearchEngineResult<T> = {
  products: T[];
  count: number;
  /** "Did you mean" style correction when the raw query matched poorly. */
  suggestion?: string;
};

export const runSearch = <T extends SearchableProduct>(
  products: T[],
  rawQuery: string,
  synonymRows: { term?: string; aliases?: unknown }[] = [],
): SearchEngineResult<T> => {
  const queryNorm = normalize(rawQuery);
  if (!queryNorm) return { products: [], count: 0 };

  const queryTokens = tokenize(rawQuery).filter(t => t.length >= 2);
  if (!queryTokens.length) return { products: [], count: 0 };

  const synMap = buildSynonymMap(synonymRows);

  // expand each token to its synonym group (itself + equivalents)
  const expansions = queryTokens.map(t => {
    const group = synMap.get(t);
    return group ? [...new Set(group)] : [t];
  });

  // vocabulary for typo correction: every normalized token seen in product
  // fields + all synonym terms
  const vocab = new Set<string>();
  const fieldCache = new Map<string, { fields: FieldSpec[]; tokens: Set<string>[] }>();
  for (const p of products) {
    const fields = productFields(p);
    fieldCache.set(p.id, {
      fields,
      tokens: fields.map(f => new Set(tokenize(f.text))),
    });
    for (const ts of fieldCache.get(p.id)!.tokens)
      for (const t of ts) vocab.add(t);
  }
  for (const g of synMap.values()) for (const t of g) vocab.add(t);

  // correct tokens that appear nowhere — levenshtein against vocabulary
  const corrected: string[] = [];
  const effectiveTokens = queryTokens.map((t, i) => {
    const groupHit = expansions[i].some(e => vocab.has(e));
    if (groupHit) {
      corrected.push(t);
      return expansions[i];
    }
    // fuzzy: closest vocabulary term within distance
    let best: string | null = null;
    let bestD = maxDist(t.length) + 1;
    for (const v of vocab) {
      if (Math.abs(v.length - t.length) > bestD) continue;
      const d = levenshtein(t, v);
      if (d < bestD) {
        bestD = d;
        best = v;
        if (d === 1) break;
      }
    }
    if (best && bestD <= maxDist(t.length)) {
      corrected.push(`${t}→${best}`);
      return [...expansions[i], best];
    }
    return expansions[i];
  });

  const scored: { p: T; score: number }[] = [];
  for (const p of products) {
    const cached = fieldCache.get(p.id)!;
    let score = 0;
    let matchedAll = true;
    for (const variants of effectiveTokens) {
      let best = 0;
      for (let fi = 0; fi < cached.fields.length; fi++) {
        if (cached.fields[fi].aux) continue;
        const fieldTokens = cached.tokens[fi];
        const normText = normalize(cached.fields[fi].text);
        for (const term of variants) {
          if (!term) continue;
          if (fieldTokens.has(term)) {
            best = Math.max(best, cached.fields[fi].weight);
          } else if (term.length >= 3 && normText.includes(term)) {
            best = Math.max(best, cached.fields[fi].weight * 0.5);
          } else if (term.length >= 4) {
            // prefix match on field tokens (e.g. "parfu" -> "parfum") —
            // field token must be ≥3 chars or stray letters ("s" from
            // "Marvel's") prefix-match every term starting with them.
            for (const ft of fieldTokens) {
              if (ft.length < 3) continue;
              if (ft.startsWith(term) || term.startsWith(ft)) {
                best = Math.max(best, cached.fields[fi].weight * 0.6);
                break;
              }
            }
          }
          if (best >= 10) break;
        }
        if (best >= 10) break;
      }
      if (best <= 0) {
        matchedAll = false;
        break;
      }
      score += best;
    }
    if (!matchedAll) continue;

    // phrase bonus: full normalized query appears in title/description
    const titleDesc = normalize(
      `${p.title ?? ""} ${p.subtitle ?? ""} ${p.description ?? ""}`,
    );
    if (queryNorm.length >= 4 && titleDesc.includes(queryNorm)) score += 15;

    scored.push({ p, score });
  }

  scored.sort((a, b) => b.score - a.score);

  // if AND-matching starved results, fall back to OR (any token matched)
  let results = scored;
  if (results.length < 3 && queryTokens.length > 1) {
    const orScored: { p: T; score: number }[] = [];
    for (const p of products) {
      const cached = fieldCache.get(p.id)!;
      let hits = 0;
      let score = 0;
      for (const variants of effectiveTokens) {
        for (const term of variants) {
          if (!term) continue;
          for (let fi = 0; fi < cached.fields.length; fi++) {
            if (cached.fields[fi].aux) continue;
            if (cached.tokens[fi].has(term) || normalize(cached.fields[fi].text).includes(term)) {
              hits++;
              score += cached.fields[fi].weight;
              break;
            }
          }
        }
      }
      if (hits >= Math.ceil(queryTokens.length / 2)) orScored.push({ p, score });
    }
    orScored.sort((a, b) => b.score - a.score);
    if (orScored.length > results.length) {
      results = orScored;
    }
  }

  // last resort: products whose description alone carries every token —
  // only when nothing matched on strong fields, so copy phrases never
  // sit next to the actual thing the shopper typed.
  if (results.length === 0) {
    const seen = new Set(results.map(r => r.p.id));
    const descHits: { p: T; score: number }[] = [];
    for (const p of products) {
      if (seen.has(p.id)) continue;
      const desc = normalize(String(p.description ?? "").slice(0, 2000));
      if (!desc) continue;
      const allHit = effectiveTokens.every(variants =>
        variants.some(t => t && desc.includes(t)),
      );
      if (allHit) descHits.push({ p, score: 1 });
    }
    results = [...results, ...descHits];
  }

  const out = results.map(r => r.p);
  const suggestion =
    out.length === 0 && corrected.length
      ? corrected
          .map(c => c.split("→").pop())
          .join(" ")
      : undefined;

  return { products: out, count: out.length, suggestion };
};
