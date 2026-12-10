// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { emptyResume, sampleResume } from '@/lib/resume/resume';
import {
  clear,
  coerceResume,
  fileName,
  load,
  loadJobDescription,
  parseResume,
  STORAGE_KEY,
  save,
  saveJobDescription,
  serialize,
} from '@/lib/resume/storage';

describe('coerceResume', () => {
  it('returns empty on garbage', () => {
    expect(coerceResume(null)).toEqual(emptyResume());
    expect(coerceResume(42)).toEqual(emptyResume());
    expect(coerceResume('nope')).toEqual(emptyResume());
  });
  it('preserves valid fields + fills missing', () => {
    const r = coerceResume({ basics: { name: 'Grace' }, template: 'compact' });
    expect(r.basics.name).toBe('Grace');
    expect(r.basics.email).toBe('');
    expect(r.template).toBe('compact');
    expect(Array.isArray(r.experience)).toBe(true);
  });
  it('rejects unknown template → default', () => {
    expect(coerceResume({ template: 'wild' }).template).toBe('ledger');
  });
  it('sanitizes non-string bullets', () => {
    const r = coerceResume({ experience: [{ role: 'X', bullets: ['ok', 5, null, 'good'] }] });
    expect(r.experience[0]?.bullets).toEqual(['ok', 'good']);
  });
  it('assigns ids when missing', () => {
    const r = coerceResume({ skills: [{ category: 'Lang' }] });
    expect(r.skills[0]?.id).toBeTruthy();
  });
});

describe('serialize / parseResume round-trip', () => {
  it('round-trips the sample', () => {
    const r = sampleResume();
    const back = parseResume(serialize(r));
    expect(back.basics.name).toBe(r.basics.name);
    expect(back.experience.length).toBe(r.experience.length);
    expect(back.template).toBe(r.template);
  });
  it('parseResume throws on invalid JSON', () => {
    expect(() => parseResume('{ not json')).toThrow();
  });
});

describe('fileName', () => {
  it('slugifies the name', () => {
    const r = sampleResume();
    expect(fileName(r, 'json')).toBe('ada-lovelace.json');
  });
  it('falls back when empty', () => {
    expect(fileName(emptyResume(), 'pdf')).toBe('resume.pdf');
  });
});

describe('localStorage load / save / clear', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  it('returns null when nothing is saved', () => {
    expect(load()).toBeNull();
  });
  it('saves and loads a resume', () => {
    const r = sampleResume();
    expect(save(r)).toBe(true);
    expect(load()).toEqual(r);
  });
  it('returns null for corrupt data', () => {
    localStorage.setItem(STORAGE_KEY, '{ broken');
    expect(load()).toBeNull();
  });
  it('clear removes the draft', () => {
    save(sampleResume());
    clear();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it('keeps the job description in sessionStorage', () => {
    expect(loadJobDescription()).toBe('');
    saveJobDescription('Rust engineer');
    expect(loadJobDescription()).toBe('Rust engineer');
  });
});
