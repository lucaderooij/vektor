import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Tree = { [key: string]: string | Tree };

const load = (file: string) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as Tree;
const en = load('./en.json');
const nl = load('./nl.json');

function leaves(tree: Tree, prefix = ''): [key: string, value: string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value]] : leaves(value, `${prefix}${key}.`),
  );
}

const variables = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

describe('Dutch', () => {
  const english = new Map(leaves(en));
  const dutch = new Map(leaves(nl));

  it('has exactly the English keys, plural forms included', () => {
    expect([...dutch.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('has no empty strings', () => {
    expect([...dutch].filter(([, value]) => value.trim() === '')).toEqual([]);
  });

  it('uses the same {{variables}} as English', () => {
    const different = [...english].filter(
      ([key, value]) => variables(value).join() !== variables(dutch.get(key) ?? '').join(),
    );
    expect(different.map(([key]) => key)).toEqual([]);
  });
});
