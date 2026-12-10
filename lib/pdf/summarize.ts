// Deterministic extractive PDF summary (TextRank) and passage retrieval for Q&A,
// plus optional client-side AI summary and Q&A via @/lib/ai (@chirag127/oz-ai).
import type { ExtractedPageText } from './extract';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'have',
  'has',
  'had',
  'were',
  'was',
  'are',
  'been',
  'will',
  'would',
  'could',
  'should',
  'into',
  'onto',
  'over',
  'under',
  'about',
  'after',
  'before',
  'between',
  'through',
  'during',
  'above',
  'below',
  'their',
  'there',
  'these',
  'those',
  'they',
  'them',
  'then',
  'than',
  'when',
  'where',
  'which',
  'while',
  'what',
  'whose',
  'also',
  'more',
  'most',
  'some',
  'such',
  'only',
  'very',
  'just',
  'each',
  'other',
  'both',
  'here',
  'your',
  'ours',
  'does',
  'doing',
  'done',
  'being',
  'make',
  'made',
  'page',
  'section',
]);

function tokenize(sentence: string): string[] {
  return (sentence.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !STOP_WORDS.has(w));
}

/** Splits extracted PDF text into clean sentences suitable for extractive ranking. */
export function splitSentences(text: string): string[] {
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && /[a-zA-Z]/.test(s));
}

function similarity(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [term, count] of a) {
    normA += count * count;
    const other = b.get(term);
    if (other) dot += count * other;
  }
  for (const count of b.values()) normB += count * count;
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export interface ExtractiveSummaryResult {
  readonly sentences: readonly string[];
  readonly keywords: readonly string[];
  readonly wordCount: number;
}

/**
 * Deterministic TextRank extractive summary (no AI, runs instantly offline).
 * Ranks sentences by word-overlap PageRank and returns the top N in document order.
 */
export function extractiveSummary(text: string, maxSentences = 5): ExtractiveSummaryResult {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const allTokens = tokenize(text);
  const freq = new Map<string, number>();
  for (const token of allTokens) freq.set(token, (freq.get(token) ?? 0) + 1);
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);

  const sentences = splitSentences(text);
  if (sentences.length === 0) {
    return { sentences: [], keywords, wordCount: words.length };
  }
  const limit = Math.max(1, Math.min(maxSentences, sentences.length));
  if (sentences.length <= limit) {
    return { sentences, keywords, wordCount: words.length };
  }

  // Cap graph size to keep O(n^2) instantaneous even on 300-page PDFs.
  const pool = sentences.slice(0, 180);
  const vectors = pool.map((s) => {
    const m = new Map<string, number>();
    for (const t of tokenize(s)) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  });

  const n = pool.length;
  const weights: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const rowSums = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const vi = vectors[i];
      const vj = vectors[j];
      if (!vi || !vj) continue;
      const w = similarity(vi, vj);
      if (w > 0) {
        const rowI = weights[i];
        const rowJ = weights[j];
        if (rowI && rowJ) {
          rowI[j] = w;
          rowJ[i] = w;
          rowSums[i] = (rowSums[i] ?? 0) + w;
          rowSums[j] = (rowSums[j] ?? 0) + w;
        }
      }
    }
  }

  let scores = new Array<number>(n).fill(1 / n);
  const damping = 0.85;
  for (let iter = 0; iter < 20; iter += 1) {
    const next = new Array<number>(n).fill((1 - damping) / n);
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      for (let j = 0; j < n; j += 1) {
        const w = weights[j]?.[i] ?? 0;
        const denom = rowSums[j] ?? 0;
        if (w > 0 && denom > 0) {
          sum += (w / denom) * (scores[j] ?? 0);
        }
      }
      next[i] = (1 - damping) / n + damping * sum;
    }
    scores = next;
  }

  const pickedIndices = scores
    .map((score, index) => ({ score, index }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.index)
    .sort((a, b) => a - b);

  const picked = pickedIndices.map((idx) => pool[idx]).filter((s): s is string => Boolean(s));
  return { sentences: picked, keywords, wordCount: words.length };
}

export interface RankedPassage {
  readonly pageNumber: number;
  readonly text: string;
  readonly score: number;
}

/** Ranks PDF pages/paragraphs against a question for offline search and grounded AI Q&A. */
export function findRelevantPassages(
  pages: readonly ExtractedPageText[],
  question: string,
  maxChars = 6000,
): RankedPassage[] {
  const qTerms = Array.from(new Set(tokenize(question)));
  const candidates: RankedPassage[] = [];

  for (const page of pages) {
    const chunks = page.text
      .split(/\n{2,}/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    const list = chunks.length > 0 ? chunks : page.text.trim() ? [page.text.trim()] : [];
    for (const chunk of list) {
      const tokens = new Set(tokenize(chunk));
      let matches = 0;
      for (const term of qTerms) {
        if (tokens.has(term)) matches += 1;
      }
      candidates.push({
        pageNumber: page.pageNumber,
        text: chunk,
        score: qTerms.length > 0 ? matches / qTerms.length : 0,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);
  const selected: RankedPassage[] = [];
  let used = 0;
  for (const item of candidates) {
    if (selected.length > 0 && used + item.text.length > maxChars) break;
    selected.push(item);
    used += item.text.length;
    if (selected.length >= 12) break;
  }
  return selected;
}

/** Builds a compact document excerpt for AI summarization. */
export function buildSummaryPrompt(text: string): string {
  const excerpt = text.slice(0, 12_000);
  return (
    'Summarize this PDF document clearly in plain English:\n' +
    '1. One short paragraph overview.\n' +
    '2. 4 to 6 key takeaways as concise bullet points.\n' +
    'Only state facts present in the document.\n\n' +
    `Document text:\n${excerpt}`
  );
}

/** Builds a grounded Q&A prompt using the top retrieved PDF passages. */
export function buildQaPrompt(pages: readonly ExtractedPageText[], question: string): string {
  const passages = findRelevantPassages(pages, question, 8000);
  const context = passages.map((p) => `[Page ${p.pageNumber}] ${p.text}`).join('\n\n');
  return (
    'Answer the question using only the PDF excerpts below. Cite page numbers like (Page 2). ' +
    'If the document does not contain the answer, say so clearly.\n\n' +
    `Excerpts:\n${context}\n\nQuestion: ${question}`
  );
}
