import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CITATIONS, isOverdue, type Citation } from './citations.ts';

type Tree = { [key: string]: string | Tree };

const load = (language: 'en' | 'nl') =>
  JSON.parse(
    readFileSync(new URL(`../client/i18n/${language}.json`, import.meta.url), 'utf8'),
  ) as Tree;

function leaves(tree: Tree, prefix = ''): [key: string, value: string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value]] : leaves(value, `${prefix}${key}.`),
  );
}

/** The strings that show a source: keys ending in `Source`, or `source`. */
const sourceStrings = (language: 'en' | 'nl') =>
  leaves(load(language)).filter(([key]) => /(^|\.)source$|Source$/.test(key));

const parts = (text: string) => text.split(/;\s*/).filter((part) => part.trim() !== '');

const withCheck = (on: string): Citation => ({
  id: 'x',
  cite: { en: 'X (2000)', nl: 'X (2000)' },
  reference: 'X.',
  doi: '10.1/x',
  supports: 'x',
  usedIn: ['x'],
  checks: [{ on, verdict: 'valid', note: '' }],
});

describe('isOverdue', () => {
  it('is not overdue 13 months after the check', () => {
    expect(isOverdue(withCheck('2025-10-26'), '2026-11-26')).toBe(false);
  });

  it('is overdue a day later', () => {
    expect(isOverdue(withCheck('2025-10-25'), '2026-11-26')).toBe(true);
  });

  it('uses the newest check', () => {
    const citation = withCheck('2020-01-01');
    citation.checks.push({ on: '2026-11-01', verdict: 'valid', note: '' });
    expect(isOverdue(citation, '2026-11-26')).toBe(false);
  });
});

describe('the citation register', () => {
  for (const language of ['en', 'nl'] as const) {
    it(`has every source the app shows in ${language}`, () => {
      const unknown = sourceStrings(language).flatMap(([key, text]) =>
        parts(text)
          .filter((part) => !CITATIONS.some((c) => part.startsWith(c.cite[language])))
          .map((part) => `${key}: ${part}`),
      );
      expect(unknown).toEqual([]);
    });

    it(`has no source the app doesn't show in ${language}`, () => {
      const shown = sourceStrings(language).flatMap(([, text]) => parts(text));
      const unused = CITATIONS.filter(
        (c) => !shown.some((part) => part.startsWith(c.cite[language])),
      );
      expect(unused.map((c) => c.id)).toEqual([]);
    });
  }

  it('has every source checked within 13 months', () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(CITATIONS.filter((c) => isOverdue(c, today)).map((c) => c.id)).toEqual([]);
  });

  it('has well-formed entries', () => {
    expect(new Set(CITATIONS.map((c) => c.id)).size).toBe(CITATIONS.length);
    for (const c of CITATIONS) {
      expect(c.checks.length, c.id).toBeGreaterThan(0);
      if (c.doi === null) expect(c.doiNote, c.id).toBeTruthy();
      else expect(c.doi, c.id).toMatch(/^10\.\d{4,}\/\S+$/);
    }
  });
});
