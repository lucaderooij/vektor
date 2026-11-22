import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../shared/contrast.ts';

// Reads the real token file, so a palette change that breaks contrast fails the build.
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function token(name: string): string {
  const match = new RegExp(`--color-${name}:[ \\t]*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`Token --color-${name} not found`);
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

describe('design tokens', () => {
  it.each(pairs)('%s on %s meets 4.5:1', (text, background) => {
    expect(contrastRatio(token(text), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('hairlines stay visible against the ground', () => {
    expect(contrastRatio(token('line'), token('ground'))).toBeGreaterThanOrEqual(1.4);
  });

  it('control borders meet 3:1 against the ground (WCAG 1.4.11)', () => {
    expect(contrastRatio(token('control'), token('ground'))).toBeGreaterThanOrEqual(3);
  });
});
