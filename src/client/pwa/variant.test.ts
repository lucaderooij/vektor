import { describe, expect, it } from 'vitest';
import { appVariant } from './variant.ts';

describe('appVariant', () => {
  it('is Vektor unless asked otherwise', () => {
    const normal = { name: 'Vektor', publicDir: 'public' };
    expect(appVariant(undefined)).toEqual(normal);
    expect(appVariant('')).toEqual(normal);
  });

  it('gives the test version its own name and icons', () => {
    expect(appVariant('test')).toEqual({ name: 'Vektor test', publicDir: 'public-test' });
  });

  it('refuses anything else, so a typo never builds the real app by accident', () => {
    expect(() => appVariant('tset')).toThrow('VEKTOR_VARIANT');
  });
});
