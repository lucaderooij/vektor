import { describe, expect, it } from 'vitest';
import type { BodyEntry } from '../../../shared/body.ts';
import { buildAddBodyEntry } from './entries.ts';

const E1 = '00000000-0000-4000-8000-000000000001';

const weighIn: BodyEntry = {
  id: E1,
  kind: 'weight',
  measuredOn: '2026-11-26',
  value: 80,
  updatedAt: '2026-11-26T08:00:00.000Z',
};

describe('buildAddBodyEntry', () => {
  it('adds a new entry on a free day', () => {
    const op = buildAddBodyEntry([weighIn], {
      kind: 'weight',
      measuredOn: '2026-11-25',
      value: 81,
    });
    expect(op).toMatchObject({ type: 'addBodyEntry', kind: 'weight', measuredOn: '2026-11-25' });
    expect(op.type === 'addBodyEntry' && op.entryId).not.toBe(E1);
  });

  it("replaces the value of the day's entry of that kind", () => {
    expect(
      buildAddBodyEntry([weighIn], { kind: 'weight', measuredOn: '2026-11-26', value: 79.6 }),
    ).toEqual({ type: 'updateBodyEntry', entryId: E1, patch: { value: 79.6 } });
  });

  it('adds one of the other kind on the same day', () => {
    expect(
      buildAddBodyEntry([weighIn], { kind: 'bodyFat', measuredOn: '2026-11-26', value: 18 }).type,
    ).toBe('addBodyEntry');
  });
});
