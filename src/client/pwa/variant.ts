export interface AppVariant {
  /** Shown under the home-screen icon. */
  name: string;
  /** Where the icons come from. */
  publicDir: string;
}

/**
 * Which app is built (VEKTOR_VARIANT): Vektor, or the test version (compose.preview.yaml), which
 * the owner must be able to tell apart on the home screen.
 */
export function appVariant(variant: string | undefined): AppVariant {
  if (variant === undefined || variant === '') return { name: 'Vektor', publicDir: 'public' };
  if (variant === 'test') return { name: 'Vektor test', publicDir: 'public-test' };
  throw new Error('VEKTOR_VARIANT must be empty or "test".');
}
