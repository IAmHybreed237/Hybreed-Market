/**
 * Detects attempts to share off-platform contact details in user-generated
 * text (Q&A answers, questions, reviews). The marketplace loses every sale
 * that moves to WhatsApp, so this has to catch the usual evasion tricks:
 *
 *   699777888  |  6.9.9.7.7.7.8.8.8  |  699-777-888  |  +237 699 77 78 88
 *   s1x n1ne...  |  six neuf sept...  |  name at gmail dot com  |  @handle
 *   wa.me/...  |  "call me" + digits  |  spelled-out EN/FR digit words
 *
 * Two verdicts: "block" = definitely contact info, "flag" = contact intent
 * without the details themselves (keyword alone). Both currently reject the
 * submission — "flag" exists so the reject reason and future softening are
 * distinguishable in the logs.
 */

export type ContactVerdict = "clean" | "flag" | "block"
export type ContactCheck = { verdict: ContactVerdict; reason?: string }

export const CONTACT_BLOCK_MESSAGE =
  "This can't be posted — please remove contact details, links, or social handles. Buyers and sellers communicate through Hybreed."

// leet / homoglyph substitutions commonly used to disguise digits
const LEET_TO_DIGIT: Record<string, string> = {
  o: "0",
  l: "1",
  i: "1",
  "!": "1",
  "|": "1",
  z: "2",
  e: "3",
  s: "5",
  t: "7",
  b: "8",
  g: "9",
  q: "9",
  a: "4",
}

const SEPARATORS = new Set([
  ".",
  "-",
  "_",
  "(",
  ")",
  " ",
  "/",
  "'",
  "—",
  "–",
  " ",
  ",",
])

// digit words in English AND French — Cameroon sellers write both
const WORD_DIGITS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  "zéro": "0",
  un: "1",
  une: "1",
  deux: "2",
  trois: "3",
  quatre: "4",
  cinq: "5",
  sept: "7",
  huit: "8",
  neuf: "9",
}

const WORD_DIGIT_RE = new RegExp(
  `\\b(${Object.keys(WORD_DIGITS).join("|")})\\b`,
  "gi"
)

// contact-intent words — each is a "flag" on its own, a "block" when
// combined with any digit run (someone spelling how to reach them).
// "appelez-moi" counts; "je m'appelle" (my name is) must not.
const CONTACT_KEYWORD_RE =
  /(whats\s*app|snap(chat)?|insta(gram)?|tik\s*tok|telegram|facebook|\bfb\b|\bimo\b|\bviber\b|\bdm\b|inbox|call\s+me|text\s+me|appell?e[zr]?\s*[- ]?\s*(moi|nous)|m['’]appeler|contacte?[zrs]?\s*[- ]?\s*(moi|nous)|join(dre|ds)\s*[- ]?\s*(moi|nous)|(mon|ton|votre|my|your)\s+num[eé]ro|my\s+(phone\s+)?number|your\s+(phone\s+)?number)/i

const normalize = (text: string): string =>
  text.normalize("NFKC").toLowerCase()

/**
 * Extracts candidate digit runs: maximal chains where digits, leet-chars and
 * separators interleave. A run only counts if real digits dominate — "she"
 * would map to 553 but has 0 real digits, so words made of leet chars can't
 * form a fake number on their own.
 */
function digitRuns(text: string): { digits: string; real: number }[] {
  const runs: { digits: string; real: number }[] = []
  let cur = ""
  let real = 0
  let inRun = false

  const flush = () => {
    if (inRun && cur.length) runs.push({ digits: cur, real })
    cur = ""
    real = 0
    inRun = false
  }

  for (const ch of text) {
    if (ch >= "0" && ch <= "9") {
      cur += ch
      real++
      inRun = true
      continue
    }
    const leet = LEET_TO_DIGIT[ch]
    if (leet !== undefined) {
      // leet counts inside an active run, or starts one only if a real
      // digit follows — checked after the fact via the real-digit ratio
      cur += leet
      inRun = true
      continue
    }
    // a separator only extends a run that already holds a real digit —
    // otherwise leet-only word fragments ("is" → "15") glue onto real
    // numbers and fake a long run
    if (inRun && real > 0 && SEPARATORS.has(ch)) {
      continue
    }
    flush()
  }
  flush()

  return runs
    .filter((r) => r.real >= Math.ceil(r.digits.length * 0.6))
    .filter((r) => r.digits.length >= 4)
}

/** count of digit words in a token stream */
function spelledDigits(text: string): number {
  const matches = text.match(WORD_DIGIT_RE)
  return matches?.length ?? 0
}

/**
 * spaced single characters ("6 9 9", "s i x") — squashes runs of ≥4
 * single-char tokens and re-checks them as both raw digits and digit words.
 */
function spacedSinglesCount(text: string): { digits: number; words: number } {
  const tokens = text.split(/\s+/)
  let digits = 0
  let words = 0
  let run = ""
  const flush = () => {
    if (run.length >= 4) {
      digits += (run.match(/\d/g) ?? []).length
      // only count the squash if it parses almost entirely as digit words —
      // otherwise "un deux" inside normal French text is a false positive
      const leftover = run.replace(WORD_DIGIT_RE, "").trim()
      if (leftover.length <= 1) {
        words += (run.match(WORD_DIGIT_RE) ?? []).length
      }
    }
    run = ""
  }
  for (const t of tokens) {
    if (t.length === 1 && /[a-z0-9]/.test(t)) run += t
    else flush()
  }
  flush()
  return { digits, words }
}

export function checkContactInfo(raw: string): ContactCheck {
  if (!raw) return { verdict: "clean" }
  let text = normalize(raw)

  // mask dates & times first — "12.05.2026" and "14:30" are not phone numbers
  const masked = text
    .replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, " ")
    .replace(/\d{1,2}:\d{2}/g, " ")

  const reasons: { verdict: ContactVerdict; reason: string }[] = []
  const add = (verdict: ContactVerdict, reason: string) =>
    reasons.push({ verdict, reason })

  // --- urls / handles ---
  if (
    /(https?:\/\/|www\.|wa\.me|t\.me|fb\.me|linktr\.ee|bit\.ly|tinyurl\.com|instagram\.com|facebook\.com|tiktok\.com)/i.test(
      text
    )
  ) {
    add("block", "link")
  }
  if (/@[\w.]{2,}/.test(masked.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ""))) {
    add("block", "handle")
  }
  if (/\+\s*237|\b00237\b/.test(masked)) {
    add("block", "country_code")
  }

  // --- emails: real + obfuscated ("name at gmail dot com") ---
  const unobf = masked
    .replace(
      /([\w.+-]+)\s*[\(\[]?\s*(at|arobase)\s*[\)\]]?\s*([\w-]+)/g,
      "$1@$3"
    )
    .replace(
      /([\w-]+)\s*[\(\[]?\s*(dot|point)\s*[\)\]]?\s*([a-z]{2,})/g,
      "$1.$3"
    )
  if (/[\w.+-]+@[\w-]+(\.[\w-]+)+/.test(unobf)) {
    add("block", "email")
  }
  if (
    /\b(gmail|yahoo|hotmail|outlook|icloud|live)\b/.test(masked) &&
    /@|\b(at|arobase|dot|point)\b/.test(masked)
  ) {
    add("block", "email_obfuscated")
  }

  // --- digit runs ---
  const runs = digitRuns(masked)
  let hasShortRun = false
  for (const r of runs) {
    const d = r.digits
    if (/^(237)?6\d{8}$/.test(d)) {
      add("block", "phone_cm")
    } else if (d.length >= 9 || /^2376\d{8,}$/.test(d)) {
      add("block", "phone")
    } else if (d.length >= 8) {
      add("block", "phone_long")
    } else {
      hasShortRun = true
    }
  }
  const spaced = spacedSinglesCount(masked)
  if (spaced.digits >= 8) add("block", "phone_spaced")

  // --- spelled-out digit words ---
  const wordCount = spelledDigits(masked) + spaced.words
  if (wordCount >= 7) {
    add("block", "phone_spelled")
  } else if (wordCount >= 5) {
    add("flag", "digits_spelled")
  }

  // --- intent keywords ---
  const keyword = CONTACT_KEYWORD_RE.test(masked)
  if (keyword) {
    // keyword next to digits = someone spelling out how to reach them
    add(hasShortRun || runs.length ? "block" : "flag", "keyword")
  }

  if (!reasons.length) return { verdict: "clean" }
  const block = reasons.find((r) => r.verdict === "block")
  if (block) return { verdict: "block", reason: block.reason }
  return { verdict: "flag", reason: reasons[0].reason }
}

/**
 * Audit trail — bumps a contact_violations counter on the actor's metadata
 * and logs the reason. Never throws: moderation must not break the request.
 */
export async function recordContactViolation(
  scope: any,
  actor: { sellerId?: string | null; customerId?: string | null },
  reason: string
): Promise<void> {
  try {
    const logger = scope.resolve("logger")
    logger.warn(
      `[contact-guard] blocked (${reason}) seller=${actor.sellerId ?? "-"} customer=${actor.customerId ?? "-"}`
    )
    const bump = (meta: any) => ({
      ...(meta ?? {}),
      contact_violations: Number(meta?.contact_violations ?? 0) + 1,
      contact_last_violation: new Date().toISOString(),
    })
    if (actor.sellerId) {
      const sellerModule = scope.resolve("seller")
      const [s] = await sellerModule.listSellers({ id: actor.sellerId })
      await sellerModule.updateSellers({
        id: actor.sellerId,
        metadata: bump(s?.metadata),
      })
    } else if (actor.customerId) {
      const customerModule = scope.resolve("customer")
      const [c] = await customerModule.listCustomers({ id: actor.customerId })
      await customerModule.updateCustomers({
        id: actor.customerId,
        metadata: bump(c?.metadata),
      })
    }
  } catch {
    // best effort only
  }
}
