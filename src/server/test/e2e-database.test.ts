import { describe, expect, it } from 'vitest';
import { e2eDatabase } from './e2e-database.ts';

describe('e2eDatabase', () => {
  it('names the database to make new, and the one to do it from', () => {
    expect(e2eDatabase('postgres://vektor:vektor@127.0.0.1:5433/vektor_e2e_iphone')).toEqual({
      name: 'vektor_e2e_iphone',
      adminUrl: 'postgres://vektor:vektor@127.0.0.1:5433/postgres',
    });
  });

  it.each([
    ['the production database', 'postgres://vektor:x@127.0.0.1:5432/vektor'],
    ['the development database', 'postgres://vektor:x@127.0.0.1:5433/vektor_dev'],
    ['the test version', 'postgres://vektor:x@127.0.0.1:5433/vektor_preview'],
    ['a name that only contains it', 'postgres://vektor:x@127.0.0.1:5433/my_vektor_e2e'],
    ['a name that would need quoting', 'postgres://vektor:x@127.0.0.1:5433/vektor_e2e%22x'],
    ['another machine', 'postgres://vektor:x@db:5432/vektor_e2e'],
    ['no database', 'postgres://vektor:x@127.0.0.1:5433/'],
  ])('refuses %s', (_label, url) => {
    expect(() => e2eDatabase(url)).toThrow('Not a local end-to-end test database');
  });

  it('never repeats the URL, which holds a password', () => {
    expect(() => e2eDatabase('postgres://vektor:secret@db/vektor')).toThrow(/^(?!.*secret)/);
  });
});
