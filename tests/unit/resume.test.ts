import { describe, expect, it } from 'vitest';
import {
  addBullet,
  addItem,
  emptyResume,
  hasContent,
  keywordGap,
  keywords,
  moveItem,
  removeBullet,
  removeItem,
  resumeText,
  sampleResume,
  setBasic,
  setBullet,
  TEMPLATES,
  uid,
  updateItem,
  wordCount,
} from '@/lib/resume/resume';

describe('keywords', () => {
  it('lowercases, drops stopwords + short tokens', () => {
    const k = keywords('The React and Node.js EXPERIENCE with Kubernetes');
    expect(k).toContain('react');
    expect(k).toContain('node.js');
    expect(k).toContain('kubernetes');
    expect(k).not.toContain('the');
    expect(k).not.toContain('and');
    expect(k).not.toContain('experience'); // stopword
  });
  it('keeps tech tokens with + and #', () => {
    expect(keywords('C++ and Golang plus Kotlin')).toEqual(
      expect.arrayContaining(['c++', 'golang', 'kotlin']),
    );
  });
  it('empty on blank', () => {
    expect(keywords('')).toEqual([]);
  });
});

describe('resumeText', () => {
  it('flattens every user field', () => {
    const t = resumeText(sampleResume());
    expect(t).toMatch(/Rust/);
    expect(t).toMatch(/observability/i);
    expect(t).toMatch(/London/);
  });
});

describe('keywordGap', () => {
  it('scores 0 with empty JD', () => {
    expect(keywordGap(sampleResume(), '')).toEqual({ matched: [], missing: [], score: 0 });
  });
  it('matches known keywords, flags missing', () => {
    const r = sampleResume();
    const g = keywordGap(r, 'We need Rust, Kubernetes, and Elixir experience.');
    expect(g.matched).toContain('rust');
    expect(g.matched).toContain('kubernetes');
    expect(g.missing).toContain('elixir');
    expect(g.score).toBeGreaterThan(0);
    expect(g.score).toBeLessThanOrEqual(100);
  });
  it('100% when all JD keywords present', () => {
    const g = keywordGap(sampleResume(), 'Rust Rust Rust');
    expect(g.score).toBe(100);
    expect(g.missing).toEqual([]);
  });
});

describe('wordCount', () => {
  it('counts words in flattened text', () => {
    expect(wordCount(emptyResume())).toBe(0);
    expect(wordCount(sampleResume())).toBeGreaterThan(30);
  });
});

describe('uid + templates', () => {
  it('uid is unique-ish and 8 chars', () => {
    expect(uid()).toHaveLength(8);
    expect(uid()).not.toBe(uid());
  });
  it('ships 4 templates', () => {
    expect(TEMPLATES).toHaveLength(4);
    expect(TEMPLATES.map((t) => t.id)).toContain('ledger');
  });
});

describe('section helpers', () => {
  it('adds, updates and removes entries without mutating the input', () => {
    const start = emptyResume();
    const added = addItem(start, 'experience');
    expect(start.experience).toHaveLength(0);
    expect(added.experience).toHaveLength(1);
    const id = added.experience[0]?.id ?? '';
    const updated = updateItem(added, 'experience', id, { role: 'Engineer', current: true });
    expect(updated.experience[0]?.role).toBe('Engineer');
    expect(updated.experience[0]?.current).toBe(true);
    expect(added.experience[0]?.role).toBe('');
    expect(removeItem(updated, 'experience', id).experience).toHaveLength(0);
  });
  it('moves entries and ignores out-of-range moves', () => {
    const r = sampleResume();
    const [first, second] = r.experience;
    const moved = moveItem(r, 'experience', second?.id ?? '', -1);
    expect(moved.experience.map((e) => e.id)).toEqual([second?.id, first?.id]);
    expect(moveItem(r, 'experience', first?.id ?? '', -1)).toBe(r);
    expect(moveItem(r, 'experience', 'missing', 1)).toBe(r);
  });
  it('edits bullets in experience and projects', () => {
    const r = sampleResume();
    const pid = r.projects[0]?.id ?? '';
    const withBullet = addBullet(r, 'projects', pid);
    expect(withBullet.projects[0]?.bullets).toHaveLength(3);
    const set = setBullet(withBullet, 'projects', pid, 2, 'New');
    expect(set.projects[0]?.bullets[2]).toBe('New');
    expect(removeBullet(set, 'projects', pid, 0).projects[0]?.bullets).toEqual([
      'Used by 3 fintech startups in production',
      'New',
    ]);
    expect(r.projects[0]?.bullets).toHaveLength(2);
  });
  it('setBasic and hasContent', () => {
    expect(hasContent(emptyResume())).toBe(false);
    expect(hasContent(setBasic(emptyResume(), 'name', 'Grace'))).toBe(true);
  });
});
