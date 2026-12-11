import { describe, expect, it } from 'vitest';
import { getSharedAiStore, resolvePrivacy } from '@/lib/ai';
import { AI_FEATURES, aiFeatureFloor } from '@/lib/ai-features';

describe('AI feature privacy floors', () => {
  it('gives every feature a no-log or stricter floor (files, personal and money details)', () => {
    expect(AI_FEATURES.length).toBeGreaterThan(0);
    for (const f of AI_FEATURES) expect(['no-log', 'local']).toContain(f.floor);
    expect(new Set(AI_FEATURES.map((f) => f.id)).size).toBe(AI_FEATURES.length);
  });

  it('never resolves looser than the floor, and follows a stricter user choice', () => {
    const store = getSharedAiStore();
    expect(resolvePrivacy('pdf-summary')).toBe(aiFeatureFloor('pdf-summary'));
    expect(resolvePrivacy(undefined)).toBe('no-log');
    expect(resolvePrivacy('cover-letter', 'any')).toBe('no-log');
    store.update({ featurePrivacy: { 'cover-letter': 'any', 'pdf-qa': 'local' } });
    expect(resolvePrivacy('cover-letter')).toBe('no-log');
    expect(resolvePrivacy('pdf-qa')).toBe('local');
    expect(resolvePrivacy('invoice-lines', 'local')).toBe('local');
    store.reset();
  });
});
