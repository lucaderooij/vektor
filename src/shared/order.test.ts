import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { applyOrder, moveItem } from './order.ts';
import { orderExercisesSchema } from './workouts.ts';

const items = (letters: string) => Array.from(letters).map((id) => ({ id }));
const letters = (list: { id: string }[]) => list.map((item) => item.id).join('');

describe('applyOrder', () => {
  it.each([
    ['a full order', 'abc', 'cab', 'cab'],
    ['items not named keep their place', 'xab', 'ba', 'xba'],
    ['an item between the named ones keeps its place', 'axb', 'ba', 'bxa'],
    ['unknown ids are ignored', 'ab', 'zba', 'ba'],
    ['nothing named changes nothing', 'ab', '', 'ab'],
    ['no items', '', 'ab', ''],
  ])('%s: %s by %s is %s', (_label, start, ids, expected) => {
    expect(letters(applyOrder(items(start), Array.from(ids)))).toBe(expected);
  });

  it('applied twice is the same as once', () => {
    const once = applyOrder(items('xabc'), ['c', 'a']);
    expect(letters(applyOrder(once, ['c', 'a']))).toBe(letters(once));
  });

  it('leaves its input as it was', () => {
    const start = items('abc');
    applyOrder(start, ['c', 'b', 'a']);
    expect(letters(start)).toBe('abc');
  });
});

describe('moveItem', () => {
  it.each([
    ['up', 'abc', 2, 1, 'acb'],
    ['down', 'abc', 0, 1, 'bac'],
    ['to the end', 'abc', 0, 2, 'bca'],
    ['before the start: unchanged', 'abc', 0, -1, 'abc'],
    ['past the end: unchanged', 'abc', 2, 3, 'abc'],
  ])('%s', (_label, start, from, to, expected) => {
    expect(moveItem(Array.from(start), from, to).join('')).toBe(expected);
  });
});

describe('orderExercisesSchema', () => {
  const a = randomUUID();
  const b = randomUUID();

  it('takes unique ids', () => {
    expect(orderExercisesSchema.parse({ ids: [a, b] })).toEqual({ ids: [a, b] });
  });

  it.each([
    ['an empty list', []],
    ['a repeated id', [a, b, a]],
    ['something that is not a UUID', [a, 'b']],
    ['more than 200 ids', Array.from({ length: 201 }, () => randomUUID())],
  ])('refuses %s', (_label, ids) => {
    expect(orderExercisesSchema.safeParse({ ids }).success).toBe(false);
  });
});
