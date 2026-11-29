/**
 * Product-to-product similarity — the content side of "Others are buying".
 *
 * Pure functions, no Medusa imports: the aggregation job feeds it catalog
 * docs + whatever signals exist (image embeddings, co-view pairs, quality
 * scores) and it returns ranked neighbor lists. Everything here is cheap
 * set arithmetic — no model inference — so it can run over the whole
 * catalog inside the hourly job even on a small server.
 *
 * Signals, roughly in order of reliability for this catalog:
 *   1. category proximity      (leaf > parent > grandparent)
 *   2. attribute overlap       (compatibility/platform, product_type,
 *                              brand, texture... normalized metadata)
 *   3. title token overlap     (IDF-weighted, so "ps5" beats "the")
 *   4. image embedding cosine  (CLIP vectors, when both exist)
 *   5. session co-views        (users who looked at both)
 *   6. product quality         (tiny tiebreak from engagement stats)
 */

export type SimProductDoc = {
  id: string
  title?: string | null
  handle?: string | null
  metadata?: Record<string, unknown> | null
  category_ids?: string[]
};

export type SimilarityInput = {
  products: SimProductDoc[];
  /** catId -> parent catId, for ancestor proximity */
  categoryParents?: Record<string, string | null>;
  /** product_id -> CLIP image embedding (sparse — only some products) */
  embeddings?: Map<string, number[]>;
  /** "idA|idB" (sorted) -> number of shared viewing sessions */
  coViews?: Map<string, number>;
  /** product_id -> 0..1 engagement quality (tiebreak only) */
  quality?: Map<string, number>;
};

const TOP_K = 20;
const MIN_SCORE = 2.2;

// ---------- normalization ----------

export const normText = (v: unknown): string =>
  String(v ?? "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

// platform names collapse to one token so "PS5 Slim", "PlayStation 5" and
// "ps5" all match — the single most important cross-category signal
// (a PS5 backpack and a PS5 game ARE related).
const PLATFORM_ALIASES: [RegExp, string][] = [
  [/playstation\s*5|\bps\s*5\b|\bps5\b/, "ps5"],
  [/playstation\s*4|\bps\s*4\b|\bps4\b/, "ps4"],
  [/playstation\s*3|\bps\s*3\b|\bps3\b/, "ps3"],
  [/playstation\s*2|\bps\s*2\b|\bps2\b/, "ps2"],
  [/xbox\s*series\s*[sx]|\bxsx\b|\bxbox\s+series/, "xbox-series"],
  [/nintendo\s*switch|\bswitch\s*(console|lite|oled)?\b/, "nintendo-switch"],
  [/pc\s+(gaming|game)|gaming\s+pc|\bpc\b/, "pc"],
];

export const platformToken = (v: unknown): string | null => {
  const s = normText(v);
  if (!s) return null;
  for (const [re, tok] of PLATFORM_ALIASES) if (re.test(s)) return tok;
  return null;
};

// metadata keys worth comparing, with weights. Anything not listed is
// ignored — style codes, SKUs and URLs are unique per product and would
// only add noise. condition is handled separately (mismatch penalizes).
const ATTR_WEIGHT: Record<string, number> = {
  compatibility: 4,
  platform: 4,
  model_group: 3,
  product_type: 3,
  brand: 3,
  texture: 1.5,
  scent_family: 1.5,
  lace_type: 1.5,
  hair_type: 1.5,
  material: 1,
  exterior_material: 1,
  interior_material: 1,
  composition: 1,
  color: 0.75,
  color_options: 0.75,
  shades_available: 0.75,
  gender: 0.75,
  condition: 1,
  length: 0.75,
  size: 0.75,
  cap: 0.75,
  cap_size: 0.75,
  fit: 0.75,
  width: 0.75,
  edition: 0.5,
  format: 0.5,
  style: 0.5,
  series: 0.5,
  product_line: 0.5,
  density: 0.5,
  finish: 0.5,
  coverage: 0.5,
  hold_level: 0.5,
  hold_strength: 0.5,
  suitable_for: 0.5,
  application: 0.5,
  front: 0.5,
  parting: 0.5,
};

const STOPWORDS = new Set(
  (
    "the a an and or of for with in on at to from by de la le les du des un une " +
    "et en au aux pour sur dans new edition set kit pack pcs pc ml g l"
  ).split(" "),
);

export const tokenize = (s: string): string[] =>
  normText(s)
    .split(" ")
    .filter(t => t.length >= 2 && !STOPWORDS.has(t));

// canonicalize platform mentions inside free text ("PlayStation 5" -> ps5)
export const canonTokens = (tokens: string[]): string[] => {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "playstation" && tokens[i + 1] === "5") {
      out.push("ps5");
      i++;
      continue;
    }
    if (t === "playstation" && /^[2-4]$/.test(tokens[i + 1] ?? "")) {
      out.push(`ps${tokens[i + 1]}`);
      i++;
      continue;
    }
    if (t === "ps" && /^[2-5]$/.test(tokens[i + 1] ?? "")) {
      out.push(`ps${tokens[i + 1]}`);
      i++;
      continue;
    }
    out.push(t);
  }
  return out;
};

// ---------- per-product feature extraction ----------

type Features = {
  id: string;
  catIds: Set<string>;
  /** catId -> depth of closest shared ancestor with another product's cats */
  attrs: Map<string, Set<string>>; // attrKey -> normalized token set
  titleToks: Set<string>;
  titleIdf: number; // sum of idf over title tokens (for cosine norm)
  platform: string | null;
  condition: string | null;
};

const ancestorsOf = (
  catId: string,
  parents: Record<string, string | null>,
): string[] => {
  const chain: string[] = [];
  let cur: string | null | undefined = catId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    chain.push(cur);
    cur = parents[cur] ?? null;
  }
  return chain; // [self, parent, grandparent, ...]
};

// category proximity between two products' category sets:
// deepest common node in any ancestor chain wins
const catProximity = (
  aCats: string[],
  bCats: string[],
  parents: Record<string, string | null>,
  chainCache: Map<string, string[]>,
): number => {
  const chainsA = aCats.map(c => {
    let ch = chainCache.get(c);
    if (!ch) {
      ch = ancestorsOf(c, parents);
      chainCache.set(c, ch);
    }
    return ch;
  });
  const chainsB = bCats.map(c => {
    let ch = chainCache.get(c);
    if (!ch) {
      ch = ancestorsOf(c, parents);
      chainCache.set(c, ch);
    }
    return ch;
  });
  let best = 0;
  for (const ca of chainsA) {
    for (const cb of chainsB) {
      // walk both chains; index in chain = depth from leaf
      for (let i = 0; i < ca.length; i++) {
        const j = cb.indexOf(ca[i]);
        if (j < 0) continue;
        // same node at depth i in A and j in B — shallower shared node
        // (larger i+j) is a weaker match
        const depthScore = i === 0 && j === 0 ? 4 : i + j <= 2 ? 2.5 : 1.2;
        if (depthScore > best) best = depthScore;
      }
    }
  }
  return best;
};

const attrValueTokens = (v: unknown): Set<string> => {
  // arrays (color_options etc.) flatten; scalars tokenize
  const parts = Array.isArray(v) ? v : [v];
  const toks = new Set<string>();
  for (const p of parts) {
    // platform-bearing attributes get their canonical token instead
    const pt = platformToken(p);
    if (pt) {
      toks.add(`platform:${pt}`);
      continue;
    }
    for (const t of tokenize(String(p ?? ""))) toks.add(t);
  }
  return toks;
};

const jaccard = (a: Set<string>, b: Set<string>): number => {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
};

const cosine = (a: number[], b: number[]): number => {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
};

// ---------- main ----------

/**
 * Score every plausible pair and return product_id -> ranked neighbor ids.
 * Candidate pruning keeps this near-linear in catalog size: a pair is only
 * scored when the products share a category ancestor, a strong attribute
 * (platform/product_type/brand), or co-viewed each other.
 */
export const computeSimilarLists = (
  input: SimilarityInput,
): Map<string, string[]> => {
  const parents = input.categoryParents ?? {};
  const products = input.products.filter(p => p.id);
  if (products.length < 2) return new Map();

  // ---- document frequency for IDF-weighted title tokens ----
  const titleTokens = new Map<string, Set<string>>();
  const df = new Map<string, number>();
  const rawDocs = products.map(p => {
    const toks = new Set(canonTokens(tokenize(p.title ?? p.handle ?? "")));
    titleTokens.set(p.id, toks);
    return toks;
  });
  for (const toks of rawDocs) {
    for (const t of toks) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const N = products.length;
  const idf = (t: string) => Math.log(1 + N / (1 + (df.get(t) ?? 0)));

  // ---- per-product features ----
  const feats = new Map<string, Features>();
  const chainCache = new Map<string, string[]>();
  for (const p of products) {
    const attrs = new Map<string, Set<string>>();
    const md = (p.metadata ?? {}) as Record<string, unknown>;
    let platform: string | null = null;
    let condition: string | null = null;
    for (const [k, w] of Object.entries(ATTR_WEIGHT)) {
      const v = md[k];
      if (v == null || v === "") continue;
      if (k === "condition") {
        condition = normText(v) || null;
        continue; // handled as match/mismatch, not token overlap
      }
      const pt = platformToken(v);
      if (pt && !platform) platform = pt;
      const toks = attrValueTokens(v);
      if (toks.size) attrs.set(k, toks);
    }
    const toks = titleTokens.get(p.id) ?? new Set<string>();
    let titleIdf = 0;
    for (const t of toks) titleIdf += idf(t);
    feats.set(p.id, {
      id: p.id,
      catIds: new Set(p.category_ids ?? []),
      attrs,
      titleToks: toks,
      titleIdf,
      platform,
      condition,
    });
  }

  // ---- candidate generation: inverted indexes over shared signals ----
  // indexKey -> set of product ids sharing that key
  const byCat = new Map<string, Set<string>>();
  const byAttr = new Map<string, Set<string>>();
  const candidatesOf = new Map<string, Set<string>>();

  const addCand = (pid: string, other: string) => {
    if (pid === other) return;
    let s = candidatesOf.get(pid);
    if (!s) {
      s = new Set();
      candidatesOf.set(pid, s);
    }
    s.add(other);
  };

  for (const p of products) {
    const f = feats.get(p.id)!;
    // every ancestor id indexes the product — leaf and parent proximity
    // both come out of the same bucket
    const seenCats = new Set<string>();
    for (const c of f.catIds) {
      for (const anc of ancestorsOf(c, parents)) {
        if (seenCats.has(anc)) continue;
        seenCats.add(anc);
        let s = byCat.get(anc);
        if (!s) {
          s = new Set();
          byCat.set(anc, s);
        }
        for (const other of s) {
          addCand(p.id, other);
          addCand(other, p.id);
        }
        s.add(p.id);
      }
    }
    // strong attributes as candidate keys (platform/product_type/brand)
    for (const [k, toks] of f.attrs) {
      if (k !== "platform" && k !== "product_type" && k !== "brand") continue;
      for (const t of toks) {
        const key = `${k}:${t}`;
        let s = byAttr.get(key);
        if (!s) {
          s = new Set();
          byAttr.set(key, s);
        }
        for (const other of s) {
          addCand(p.id, other);
          addCand(other, p.id);
        }
        s.add(p.id);
      }
    }
  }
  // co-view pairs are candidates even across categories ("people who
  // looked at this also looked at that")
  for (const key of input.coViews?.keys() ?? []) {
    const [a, b] = key.split("|");
    if (a && b && feats.has(a) && feats.has(b)) {
      addCand(a, b);
      addCand(b, a);
    }
  }

  // ---- score candidates ----
  const result = new Map<string, string[]>();
  const quality = input.quality ?? new Map<string, number>();
  const embeddings = input.embeddings;

  for (const [pid, candSet] of candidatesOf) {
    const fa = feats.get(pid)!;
    const scored: { id: string; score: number }[] = [];
    const aCats = [...fa.catIds];

    for (const cid of candSet) {
      const fb = feats.get(cid);
      if (!fb) continue;

      let score = 0;

      // 1. category proximity
      score += catProximity(aCats, [...fb.catIds], parents, chainCache);

      // 2. attribute overlap (weighted Jaccard per key)
      let attrScore = 0;
      for (const [k, w] of Object.entries(ATTR_WEIGHT)) {
        const ta = fa.attrs.get(k);
        const tb = fb.attrs.get(k);
        if (!ta || !tb) continue;
        attrScore += w * jaccard(ta, tb);
      }
      score += attrScore;

      // condition mismatch penalty — a used item shouldn't masquerade as
      // similar to new stock (and vice versa)
      if (fa.condition && fb.condition && fa.condition !== fb.condition) {
        score -= 1.5;
      }

      // 3. title token overlap — IDF cosine so rare tokens ("ps5",
      //    "fortnite") dominate common ones ("the", "black")
      const shared = [...fa.titleToks].filter(t => fb.titleToks.has(t));
      if (shared.length && fa.titleIdf > 0 && fb.titleIdf > 0) {
        let sharedIdf = 0;
        for (const t of shared) sharedIdf += idf(t);
        const cos = sharedIdf / Math.sqrt(fa.titleIdf * fb.titleIdf);
        score += 3 * cos;
      }

      // 4. image embedding cosine — only when both products have vectors
      const ea = embeddings?.get(pid);
      const eb = embeddings?.get(cid);
      if (ea && eb) {
        const c = cosine(ea, eb);
        if (c > 0) score += 3 * c;
      }

      // 5. co-views — capped so one heavy session can't dominate
      const cv = input.coViews?.get(
        [pid, cid].sort().join("|"),
      );
      if (cv) score += 0.5 * Math.min(cv, 8);

      // 6. quality tiebreak
      score += 0.5 * (quality.get(cid) ?? 0);

      if (score >= MIN_SCORE) scored.push({ id: cid, score });
    }

    scored.sort((x, y) => y.score - x.score);
    result.set(
      pid,
      scored.slice(0, TOP_K).map(s => s.id),
    );
  }

  // candidatesOf is symmetric by construction (indexes add both
  // directions), so every indexed product gets its own list. Products
  // with zero qualifying pairs simply get no row.
  return result;
};
