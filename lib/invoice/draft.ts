// Parses AI-drafted invoice lines. The model output is untrusted: only plain numbers and short strings pass.

export interface DraftLine {
  readonly description: string;
  readonly qty: number;
  readonly rate: number;
  readonly hsn: string;
}

function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Extracts the first JSON array from a (possibly streamed or fenced) answer and returns valid lines. */
export function parseDraftLines(raw: string): DraftLine[] {
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: DraftLine[] = [];
  for (const item of data.slice(0, 50)) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as Record<string, unknown>;
    const description = typeof rec.description === 'string' ? rec.description.trim().slice(0, 200) : '';
    if (!description) continue;
    const hsn = typeof rec.hsn === 'string' && /^\d{4,8}$/.test(rec.hsn.trim()) ? rec.hsn.trim() : '';
    out.push({ description, qty: toNumber(rec.qty) || 1, rate: toNumber(rec.rate), hsn });
  }
  return out;
}
