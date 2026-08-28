import { DocumentItem, RetrievalHit } from '../types';

/* ---------- retrieval primitives ---------- */
export const STOP_WORDS = new Set((
  "a an and are as at be by for from how i in is it its of on or that the to was what when where which who " +
  "will with you your not but this these those there here do does did has have had can could would should " +
  "one two three four five six seven eight nine ten eleven twelve many much more most less least several " +
  "very quite rather almost nearly about over under above below within without into onto than then thus " +
  "such same other another each every any all both few own so no nor only just also even still yet ever " +
  "must may might shall should been being were am they them their we us our he she him her his hers " +
  "make makes made take takes taken give gives given use uses used get gets got go goes went come comes " +
  "new old good bad big small long short high low first last next per via etc"
).split(/\s+/));

/**
 * Tokenize string into meaningful lowercase words (filters stop words and length <= 2).
 */
export function tok(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]{1,}/g) || [])
    .filter(w => !STOP_WORDS.has(w) && w.length > 2);
}

/**
 * Calculate term-frequency vector from a list of tokens.
 */
export function tf(tokens: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of tokens) {
    m.set(w, (m.get(w) || 0) + 1);
  }
  return m;
}

/**
 * Compute cosine similarity between two term-frequency vectors.
 */
export function cos(a: Map<string, number>, b: Map<string, number>): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (const [k, v] of a) {
    normA += v * v;
    if (b.has(k)) {
      dotProduct += v * (b.get(k) || 0);
    }
  }

  for (const [, v] of b) {
    normB += v * v;
  }

  return (normA && normB) ? dotProduct / Math.sqrt(normA * normB) : 0;
}

/**
 * Retrieve the most relevant passage from the active document or the entire library.
 */
export function retrieve(
  query: string,
  scope: 'active' | 'all',
  library: DocumentItem[],
  activeDocId: number
): RetrievalHit {
  const queryVec = tf(tok(query));

  if (scope === 'all' && library.length > 1) {
    const allMatches: Array<{ docId: number; i: number; score: number }> = [];
    library.forEach(doc => {
      doc.vecs.forEach((vec, idx) => {
        allMatches.push({ docId: doc.id, i: idx, score: cos(queryVec, vec) });
      });
    });

    allMatches.sort((a, b) => b.score - a.score);
    const best = allMatches[0] || { docId: activeDocId, i: -1, score: 0 };
    const next = allMatches[1] || { score: 0 };
    const margin = next.score > 0 ? best.score / next.score : Infinity;

    return { ...best, margin, total: allMatches.length, crossDoc: true };
  }

  const activeDoc = library[activeDocId];
  if (!activeDoc || !activeDoc.vecs.length) {
    return { docId: activeDocId, i: -1, score: 0, margin: 0, total: 0, crossDoc: false };
  }

  const ranked = activeDoc.vecs
    .map((vec, i) => ({ i, score: cos(queryVec, vec) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  const next = ranked[1] || { score: 0 };
  const margin = next.score > 0 ? best.score / next.score : Infinity;

  return {
    docId: activeDocId,
    i: best ? best.i : -1,
    score: best ? best.score : 0,
    margin,
    total: activeDoc.vecs.length,
    crossDoc: false
  };
}

/**
 * Generates user-friendly description of retrieval confidence.
 */
export function confidence(hit: RetrievalHit): string {
  if (!isFinite(hit.margin)) return 'Only passage that matched';
  if (hit.margin >= 1.6) return `Clear best of ${hit.total} passages\n(${hit.margin.toFixed(1)}× the next closest)`;
  if (hit.margin >= 1.15) return `Best of ${hit.total} passages,\nbut a second one came close`;
  return 'Close call — another passage\nmatched almost as well';
}

/**
 * Maps retrieval margin to styling tone class ('strong' | 'mid' | 'weak').
 */
export function citeTone(hit: RetrievalHit): 'strong' | 'mid' | 'weak' {
  if (!isFinite(hit.margin) || hit.margin >= 1.6) return 'strong';
  if (hit.margin >= 1.15) return 'mid';
  return 'weak';
}
