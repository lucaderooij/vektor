import { describe, expect, it } from 'vitest';
import type { BodyEntry } from '../../shared/body.ts';
import { DEFAULT_SETTINGS } from '../../shared/settings.ts';
import { toRequest } from './engine.ts';
import { newOp, type Op, type OpBody } from './ops.ts';
import { overlayBodyEntries, overlaySettings } from './overlay.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [E1, E2, E3] = [id(1), id(2), id(3)] as const;

const ops = (...bodies: OpBody[]): Op[] => bodies.map((b, i) => newOp(b, 1_000 + i));

const entry = (entryId: string, measuredOn: string, value = 80): BodyEntry => ({
  id: entryId,
  kind: 'weight',
  measuredOn,
  value,
  updatedAt: '2026-11-20T10:00:00.000Z',
});

const add = (entryId: string, measuredOn: string, value = 81): OpBody => ({
  type: 'addBodyEntry',
  entryId,
  kind: 'weight',
  measuredOn,
  value,
});

describe('overlayBodyEntries', () => {
  it('adds, changes and deletes, oldest first', () => {
    const base = [entry(E1, '2026-11-12'), entry(E2, '2026-11-19')];
    const result = overlayBodyEntries(
      base,
      ops(
        add(E3, '2026-11-05'),
        { type: 'updateBodyEntry', entryId: E2, patch: { value: 79.5 } },
        { type: 'deleteBodyEntry', entryId: E1 },
      ),
    );
    expect(result?.map((e) => [e.id, e.measuredOn, e.value])).toEqual([
      [E3, '2026-11-05', 81],
      [E2, '2026-11-19', 79.5],
    ]);
  });

  it('moves an entry to its new day', () => {
    const result = overlayBodyEntries(
      [entry(E1, '2026-11-12'), entry(E2, '2026-11-19')],
      ops({ type: 'updateBodyEntry', entryId: E1, patch: { measuredOn: '2026-11-26' } }),
    );
    expect(result?.map((e) => e.id)).toEqual([E2, E1]);
  });

  it('adds an entry once, also when the server already has it', () => {
    const result = overlayBodyEntries([entry(E1, '2026-11-12')], ops(add(E1, '2026-11-12')));
    expect(result).toHaveLength(1);
  });

  it('ignores a change or delete of an entry it does not know', () => {
    const base = [entry(E1, '2026-11-12')];
    expect(
      overlayBodyEntries(
        base,
        ops(
          { type: 'updateBodyEntry', entryId: E2, patch: { value: 70 } },
          { type: 'deleteBodyEntry', entryId: E3 },
        ),
      ),
    ).toEqual(base);
  });

  it('is undefined without the server list, unless an entry was added here', () => {
    expect(overlayBodyEntries(undefined, [])).toBeUndefined();
    expect(overlayBodyEntries(undefined, ops(add(E1, '2026-11-26')))?.map((e) => e.id)).toEqual([
      E1,
    ]);
  });

  it('leaves out a refused op', () => {
    const [refused] = ops(add(E1, '2026-11-26'));
    if (!refused) throw new Error('no op');
    expect(overlayBodyEntries([], [{ ...refused, status: 'rejected' }])).toEqual([]);
  });
});

describe('overlaySettings', () => {
  it('reads settings cached before the body profile existed as empty', () => {
    const old = {
      weightUnit: 'lb',
      effortUnit: 'rir',
      theme: 'dark',
      language: 'nl',
      timezone: 'Asia/Tokyo',
      totalsPeriod: 'month',
    } as const;
    expect(overlaySettings(old, [])).toEqual({ ...DEFAULT_SETTINGS, ...old });
    expect(overlaySettings(old, ops({ type: 'updateSettings', patch: { heightCm: 182 } }))).toEqual(
      { ...DEFAULT_SETTINGS, ...old, heightCm: 182 },
    );
  });
});

describe('toRequest of body entries', () => {
  it('creates, changes and deletes through /body-entries', () => {
    expect(toRequest(newOp(add(E1, '2026-11-26', 80.4)))).toEqual({
      method: 'POST',
      path: '/body-entries',
      body: { id: E1, kind: 'weight', measuredOn: '2026-11-26', value: 80.4 },
    });
    expect(
      toRequest(newOp({ type: 'updateBodyEntry', entryId: E1, patch: { value: 80 } })),
    ).toEqual({ method: 'PATCH', path: `/body-entries/${E1}`, body: { value: 80 } });
    expect(toRequest(newOp({ type: 'deleteBodyEntry', entryId: E1 }))).toEqual({
      method: 'DELETE',
      path: `/body-entries/${E1}`,
    });
  });
});
