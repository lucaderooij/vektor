import { onlineManager, QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiRequestError } from '../api/request.ts';
import { newOp, type OpBody } from './ops.ts';
import { createRefetch } from './refetch.ts';

const W = '00000000-0000-4000-8000-000000000001';
const R = '00000000-0000-4000-8000-0000000000c1';

const startWorkout: OpBody = {
  type: 'startWorkout',
  workoutId: W,
  startedAt: '2026-11-24T08:00:00.000Z',
  timezone: 'Europe/Amsterdam',
};
const createRoutine: OpBody = { type: 'createRoutine', routineId: R, name: 'Push' };
const updateSettings: OpBody = { type: 'updateSettings', patch: { theme: 'light' } };

const ACTIVE = ['workouts', 'active'];
const HISTORY = ['workouts', 'history'];

const down = () => Promise.reject(new ApiRequestError('network', 0, 'down'));

/** The server's answers, per first use; counts how often each was asked for. */
function setup(
  answers: { active?: () => Promise<unknown>; routines?: () => Promise<unknown> } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const asked = { active: 0, routines: 0, bodyEntries: 0 };
  const refetch = createRefetch(client, {
    workouts: {
      queryKey: ACTIVE,
      queryFn: () => {
        asked.active++;
        return (answers.active ?? (() => Promise.resolve({ id: W })))();
      },
    },
    routines: {
      queryKey: ['routines'],
      queryFn: () => {
        asked.routines++;
        return (answers.routines ?? (() => Promise.resolve([{ id: R }])))();
      },
    },
    bodyEntries: {
      queryKey: ['body-entries'],
      queryFn: () => {
        asked.bodyEntries++;
        return Promise.resolve([]);
      },
    },
  });
  return { client, asked, refetch: (...bodies: OpBody[]) => refetch(bodies.map((b) => newOp(b))) };
}

/** A screen showing a query. */
function show(client: QueryClient, queryKey: string[], queryFn: () => Promise<unknown>) {
  return new QueryObserver(client, { queryKey, queryFn }).subscribe(() => undefined);
}

function held() {
  const answers: ((value: unknown) => void)[] = [];
  const queryFn = () => new Promise<unknown>((resolve) => answers.push(resolve));
  return { answers, queryFn };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('createRefetch', () => {
  it('loads the body entries for a change of one', async () => {
    const { asked, refetch } = setup();
    expect(
      await refetch({ type: 'deleteBodyEntry', entryId: '00000000-0000-4000-8000-0000000000e1' }),
    ).toBe(true);
    expect(asked).toEqual({ active: 0, routines: 0, bodyEntries: 1 });
  });

  it("loads the server's copy of what the changes are in, when the device has none", async () => {
    const { client, asked, refetch } = setup();

    expect(await refetch(startWorkout)).toBe(true);
    expect(client.getQueryData(ACTIVE)).toEqual({ id: W });
    expect(asked).toEqual({ active: 1, routines: 0, bodyEntries: 0 });

    expect(await refetch(createRoutine)).toBe(true);
    expect(client.getQueryData(['routines'])).toEqual([{ id: R }]);
  });

  it('loads nothing it has no change for', async () => {
    const { asked, refetch } = setup();
    expect(await refetch(updateSettings)).toBe(true);
    expect(asked).toEqual({ active: 0, routines: 0, bodyEntries: 0 });
  });

  it("isn't done while that copy can't be loaded", async () => {
    const { refetch } = setup({ active: down, routines: down });
    expect(await refetch(startWorkout)).toBe(false);
    expect(await refetch(createRoutine)).toBe(false);
  });

  it('asks once for a copy that a screen loads too', async () => {
    const { client, asked, refetch } = setup();
    const gone = show(client, ACTIVE, () => {
      asked.active++;
      return Promise.resolve(null);
    });
    await settle();
    asked.active = 0;

    expect(await refetch(startWorkout)).toBe(true);
    expect(asked.active).toBe(1);
    gone();
  });

  it("doesn't count an answer that was already on its way", async () => {
    const { client, refetch } = setup();
    const active = held();
    const gone = show(client, ACTIVE, active.queryFn);
    expect(active.answers).toHaveLength(1);

    const done = refetch(startWorkout);
    await settle();
    active.answers[0]?.(null);
    await settle();
    expect(client.getQueryData(ACTIVE)).toBeUndefined();

    active.answers[1]?.({ id: W });
    expect(await done).toBe(true);
    expect(client.getQueryData(ACTIVE)).toEqual({ id: W });
    gone();
  });

  it('waits for a screen that opened while it was refetching', async () => {
    const answer = held();
    const { client, refetch } = setup({ active: answer.queryFn });
    const history = held();

    let done = false;
    const result = refetch(startWorkout).then((fresh) => {
      done = true;
      return fresh;
    });
    await settle();
    const gone = show(client, HISTORY, history.queryFn);
    answer.answers[0]?.({ id: W });
    await settle();
    expect(done).toBe(false);

    history.answers[0]?.([]);
    expect(await result).toBe(true);
    gone();
  });

  it("isn't done while a screen has nothing to show without the changes", async () => {
    const { client, refetch } = setup();
    const gone = show(client, HISTORY, down);
    await settle();
    expect(await refetch(startWorkout)).toBe(false);
    gone();
  });

  it("is done when what a screen asks for doesn't exist", async () => {
    const { client, refetch } = setup();
    const gone = show(client, ['workouts', 'detail', 'x'], () =>
      Promise.reject(new ApiRequestError('not_found', 404, 'Workout not found.')),
    );
    await settle();
    expect(await refetch(startWorkout)).toBe(true);
    gone();
  });

  it("isn't done when data it has can't be refreshed, and forgets what was deleted", async () => {
    const { client, refetch } = setup();
    let answer: () => Promise<unknown> = () => Promise.resolve([]);
    await client.query({ queryKey: HISTORY, queryFn: () => answer() });
    answer = down;
    await settle();
    expect(await refetch(startWorkout)).toBe(false);

    answer = () => Promise.reject(new ApiRequestError('not_found', 404, 'gone'));
    expect(await refetch(startWorkout)).toBe(true);
    expect(client.getQueryState(HISTORY)).toBeUndefined();
  });

  it("leaves other data alone, such as the health check's", async () => {
    const { client, refetch } = setup();
    const gone = show(client, ['health'], down);
    await settle();
    expect(await refetch(startWorkout)).toBe(true);
    gone();
  });

  it("isn't done, and doesn't wait, without a connection", async () => {
    const { refetch, asked } = setup();
    onlineManager.setOnline(false);
    expect(await refetch(startWorkout)).toBe(false);
    expect(asked.active).toBe(0);
  });
});
