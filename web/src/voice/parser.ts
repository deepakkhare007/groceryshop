/**
 * Rules-first grammar parser for kirana voice input.
 *
 * Handles quantity + unit + SKU utterances in English/Hindi/Marathi/Hinglish.
 * Anything the rules can't handle returns { unrecognised } segments for the UI
 * to surface as "did you mean" or an LLM fallback.
 *
 * This is an MVP scaffold. Real accuracy comes from the golden test corpus in
 * `parser.golden.test.ts` (to be added in Track D).
 */

export interface ParsedItem {
  qty: number;
  unit: string;
  skuHint: string;
  raw: string;
}

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, che: 6, chhe: 6,
  saat: 7, aath: 8, nau: 9, das: 10,
  aadha: 0.5, adha: 0.5, aadhi: 0.5, "आधा": 0.5, "अर्धा": 0.5,
  paav: 0.25, pav: 0.25, "पाव": 0.25,
  dhai: 2.5, "ढाई": 2.5, sawa: 1.25, "सवा": 1.25,
  "पाउने": 0.75, paune: 0.75, "साडे": 0.5, saade: 0.5,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5,
  "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
};

const UNIT_CANON: Record<string, string> = {
  kg: "kg", kilo: "kg", kilogram: "kg", "किलो": "kg", "किलोग्राम": "kg",
  gm: "g", gram: "g", grams: "g", "ग्राम": "g",
  l: "l", ltr: "l", litre: "l", liter: "l", "लिटर": "l",
  ml: "ml", "एमएल": "ml",
  packet: "packet", pkt: "packet", "पैकेट": "packet", "पॅकेट": "packet",
  piece: "piece", pcs: "piece", pc: "piece", "नग": "piece", "पीस": "piece",
};

const CONJUNCTIONS = /(?:,|\band\b|\baur\b|\bआणि\b|\bऔर\b|\bव\b)/gi;

function parseNumberToken(token: string): number | null {
  const n = Number(token);
  if (Number.isFinite(n)) return n;
  const key = token.toLowerCase();
  if (key in NUMBER_WORDS) return NUMBER_WORDS[key];
  return null;
}

function parseCompoundQty(tokens: string[]): { qty: number; consumed: number } | null {
  if (tokens.length === 0) return null;
  const first = parseNumberToken(tokens[0]);
  if (first === null) return null;

  if (tokens.length >= 3) {
    const joiner = tokens[1].toLowerCase();
    const second = parseNumberToken(tokens[2]);
    if (second !== null && (joiner === "aur" || joiner === "and" || joiner === "व")) {
      return { qty: first + second, consumed: 3 };
    }
  }
  if (tokens.length >= 2) {
    const second = parseNumberToken(tokens[1]);
    if (second !== null && second < 1 && first >= 1) {
      return { qty: first + second, consumed: 2 };
    }
  }
  return { qty: first, consumed: 1 };
}

export function parseUtterance(text: string): ParsedItem[] {
  const clauses = text
    .split(CONJUNCTIONS)
    .map((s) => s.trim())
    .filter(Boolean);

  const out: ParsedItem[] = [];
  for (const clause of clauses) {
    const tokens = clause.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;

    const qtyRes = parseCompoundQty(tokens);
    if (!qtyRes) continue;

    const rest = tokens.slice(qtyRes.consumed);
    let unit = "piece";
    let skuStart = 0;
    if (rest.length > 0) {
      const maybeUnit = rest[0].toLowerCase();
      if (maybeUnit in UNIT_CANON) {
        unit = UNIT_CANON[maybeUnit];
        skuStart = 1;
      }
    }
    const skuHint = rest.slice(skuStart).join(" ").trim();
    if (!skuHint) continue;

    out.push({ qty: qtyRes.qty, unit, skuHint, raw: clause });
  }
  return out;
}
