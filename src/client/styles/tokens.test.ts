import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../shared/contrast.ts';

// Reads the real token file, so a palette change that breaks contrast fails the build.
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** The declarations of one palette: Night is the @theme block, Day the light override. */
function block(start: string): string {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`No ${start} block in tokens.css`);
  return css.slice(from, css.indexOf('}', from));
}

const palettes = {
  night: block('@theme {'),
  day: block(":root[data-theme='light'] {"),
};

type Palette = keyof typeof palettes;

function token(name: string, palette: Palette): string {
  const match = new RegExp(`--color-${name}:[ \\t]*(#[0-9a-fA-F]{6})`).exec(palettes[palette]);
  if (!match?.[1]) throw new Error(`Token --color-${name} not found in ${palette}`);
  return match[1];
}

// Every text colour and the backgrounds it is actually used on (WCAG 2.2 AA, normal text).
const pairs: [text: string, background: string][] = [
  ['ink', 'ground'],
  ['ink', 'raised'],
  ['mute', 'ground'],
  ['mute', 'raised'],
  ['faint', 'ground'],
  ['faint', 'raised'],
  ['violet', 'ground'],
  ['violet', 'raised'],
  ['violet', 'violet-soft'],
  ['orange', 'ground'],
  ['orange', 'raised'],
  ['on-orange', 'orange'],
  ['danger', 'ground'],
  ['danger', 'raised'],
  ['orange', 'orange-soft'],
  ['ink', 'orange-soft'],
  ['mute', 'orange-soft'],
  ['ink', 'violet-soft'],
  ['mute', 'violet-soft'],
];

describe.each(Object.keys(palettes) as Palette[])('%s tokens', (palette) => {
  const ratio = (a: string, b: string) => contrastRatio(token(a, palette), token(b, palette));

  it.each(pairs)('%s on %s meets 4.5:1', (text, background) => {
    expect(ratio(text, background)).toBeGreaterThanOrEqual(4.5);
  });

  it('hairlines stay visible against the ground', () => {
    expect(ratio('line', 'ground')).toBeGreaterThanOrEqual(1.4);
  });

  it('control borders meet 3:1 against the ground (WCAG 1.4.11)', () => {
    expect(ratio('control', 'ground')).toBeGreaterThanOrEqual(3);
  });
});

describe('Day', () => {
  it('overrides every Night colour', () => {
    const names = [...palettes.night.matchAll(/--color-([a-z-]+):/g)].map((m) => m[1] ?? '');
    for (const name of names) expect(() => token(name, 'day')).not.toThrow();
  });

  it('the browser chrome and first-frame script use the real grounds', async () => {
    const { THEME_GROUND } = await import('../features/settings/theme.ts');
    const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
    expect(THEME_GROUND).toEqual({ dark: token('ground', 'night'), light: token('ground', 'day') });
    expect(html).toContain(`light ? '${THEME_GROUND.light}' : '${THEME_GROUND.dark}'`);
    expect(html).toContain(`content="${THEME_GROUND.dark}"`);
  });
});
