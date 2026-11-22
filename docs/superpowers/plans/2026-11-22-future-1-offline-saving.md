# Future 1 — Offline Saving Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Log and edit workouts while the phone has no connection or the PC can't be reached;
the changes are kept on the device and sync, in order, when the server is reachable again.

**Architecture:** Every workout and exercise change becomes an *op* in a persisted outbox
(IndexedDB, one record per op). Screens show server data from the TanStack Query cache, which
is also persisted to IndexedDB, with the outbox's ops overlaid on top by pure functions. A sync
engine sends the ops one at a time, in order, to the existing idempotent API; when the outbox
drains it refetches and drops the synced ops.

**Tech Stack:** React 19, TanStack Query 5 (`dehydrate`/`hydrate`), IndexedDB (hand-written
wrapper, no new dependencies), Vitest, Playwright.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(section 6 data model, section 10 PWA, Future 1). The owner said "just dive in", so the design
calls below are the builder's.

## Design decisions (builder's calls)

- **Target:** a whole gym session without a connection, including a reload or the app being
  closed in between. "PC unreachable" (online, health check fails) is handled exactly like
  "no signal".
- **Own outbox, not TanStack's paused-mutation persistence.** In query-core 5.108,
  `defaultShouldDehydrateMutation` keeps only `isPaused` mutations, and resume only continues
  paused ones. A mutation in a retry delay when iOS kills the app would be lost. A persisted
  outbox with one record per op loses nothing, and its replay is testable.
- **Overlay, not optimistic cache writes.** The query cache holds only server data. What
  screens show is `overlay(serverData, ops)`. A refetch can therefore never wipe an unsynced
  change. Overlay rules are idempotent (a create already in the server data is skipped, an
  update is an assignment, a delete is a filter), so a synced op can stay overlaid until the
  next refetch without doubling anything.
- **Conflicts: last write wins.** There is one user and in practice one phone. Ops replay in
  creation order, and the server already accepts repeated creates.
- **Replay outcomes:**
  - 2xx: done.
  - Network error or 5xx: stop and retry later.
  - 404 on a delete: done (already gone).
  - `name_taken` on an exercise create: look up the existing exercise by name, case-insensitive,
    and use its id in the later ops.
  - Any other 4xx: *rejected*. The op is kept in the outbox, marked rejected, and shown in a
    notice ("N changes couldn't be saved") until dismissed.
- **What works offline:**
  - Start, resume, finish and discard a workout.
  - Add and remove exercises, including creating a new one.
  - Log, edit and delete sets.
  - Edit or delete any workout whose detail is cached. The first history page's details are
    prefetched whenever history loads.
  - Add an exercise from the Exercises tab.
  - **Online only:** renaming and deleting an exercise. Delete must ask the server whether the
    exercise is used. Both are also disabled while unsynced changes exist, so they can't race
    the queue.
- **Cache persistence:**
  - Queries with status `success` are saved (except `health`), throttled to one write per
    second.
  - The cache is restored before the first render, waiting at most 1 s for IndexedDB.
  - Entries older than 30 days are discarded, and so is any entry from a different
    `CACHE_VERSION`.
  - Default `gcTime` is 30 days, so inactive queries survive until they are saved.
- **Sync triggers:**
  - app start;
  - each enqueue;
  - the `online` event;
  - `visibilitychange` to visible;
  - the connection becoming `ok`;
  - every 15 s while ops are pending and `navigator.onLine`.

  Runs never overlap. With Web Locks available, only one tab runs at a time, and each run
  reloads the outbox from IndexedDB first, so ops from other tabs are included.
- **Storage:**
  - Ask `navigator.storage.persist()` once at start-up.
  - If IndexedDB can't be opened, fall back to memory. The app still works, but unsynced
    changes die with the tab.
- **Not in scope:**
  - background sync (iOS doesn't support it);
  - multi-user cache separation (the accounts step must clear the cache and outbox on
    sign-out; noted in PLAN.md);
  - conflict prompts.

## Global Constraints

- Every user-facing string goes through i18n (`src/client/i18n/en.json`). English only, metric only.
- Pin exact dependency versions. This plan adds none.
- Touch targets ≥ 44 px, inputs ≥ 16 px, WCAG 2.2 AA. Follow DESIGN.md for the notices (reuse
  `Notice` in `src/client/pwa/Notices.tsx`).
- Client-generated UUIDs. Every op carries the ids it needs, and its times are fixed when it
  is created (never `new Date()` inside the sender).
- No third-party services. Data stays on the device and the owner's server.
- Code by feature: sync code in `src/client/sync/`. Workout and exercise wiring stays in
  `src/client/features/*/api.ts`.

## Review Focus

1. **Reload or close mid-workout while offline.** All sets logged before the reload are still
   shown afterwards and still sync. *(Task 2 outbox persistence test; Task 7 e2e reload.)*
2. **An exercise created offline whose name now exists on the server.** The workout's sets
   land on the existing exercise, not in the rejected pile. *(Task 3 `name_taken` test.)*
3. **A refetch that completes while ops are pending.** It must not make logged sets vanish or
   appear twice. *(Task 1 idempotency tests; Task 3 purge-after-refetch test.)*
4. **Finishing offline.** The workout leaves the Workout tab, appears at the top of History,
   and has the right exercise and set counts before any sync. *(Task 1 history overlay test;
   Task 7 e2e.)*
5. **The server refusing one op mid-queue.** The ops after it still sync, and the user sees
   that something wasn't saved. *(Task 3 rejection test; Task 6 notice.)*

---

### Task 1: Ops and the pure overlay

**Files:**
- Create: `src/client/sync/ops.ts`, `src/client/sync/overlay.ts`
- Test: `src/client/sync/overlay.test.ts`

**Interfaces:**
- Produces, `ops.ts`:
  - `type OpBody` is a discriminated union on `type`. Every workout op has a `workoutId`:
    - `{ type: 'startWorkout'; workoutId; startedAt; timezone }`
    - `{ type: 'finishWorkout'; workoutId; endedAt }`
    - `{ type: 'deleteWorkout'; workoutId }`
    - `{ type: 'createExercise'; exerciseId; name }`
    - `{ type: 'addWorkoutExercise'; workoutId; workoutExerciseId; exerciseId; name }`
    - `{ type: 'removeWorkoutExercise'; workoutId; workoutExerciseId }`
    - `{ type: 'addSet'; workoutId; workoutExerciseId; setId; weightKg; reps; rir }`
    - `{ type: 'updateSet'; workoutId; setId; patch: SetPatch }`
    - `{ type: 'deleteSet'; workoutId; setId }`
  - `type Op = OpBody & { opId: string; seq: number; status: 'pending' | 'synced' | 'rejected';
    syncedAt?: number; rejectedCode?: string }`
  - `opSchema` is the Zod schema for `Op`, used to validate records loaded from storage.
    Invalid records are dropped.
  - `newOp(body: OpBody, now = Date.now()): Op` gives `seq = now * 1000 + counter` (strictly
    increasing within a tab), `opId = crypto.randomUUID()` and `status: 'pending'`.
- Produces, `overlay.ts` (all pure). `ops` is the list to overlay: pending plus synced, never
  rejected. The functions filter that themselves.
  - `overlayWorkout(id: string, base: WorkoutDetail | null | undefined, ops: Op[]):
    WorkoutDetail | null | undefined`. `undefined` means unknown and `null` means gone.
  - `overlayActive(base: WorkoutDetail | null | undefined, ops: Op[]): WorkoutDetail | null | undefined`
  - `overlayHistory(pages: WorkoutHistoryPage[], ops: Op[], workoutFor: (id: string) =>
    WorkoutDetail | null | undefined): WorkoutHistoryPage[]`
  - `overlayExercises(list: Exercise[] | undefined, ops: Op[]): Exercise[] | undefined`
  - `summarize(w: WorkoutDetail): WorkoutSummary`. It requires `endedAt`.

- [ ] **Step 1: Write the failing tests** in `overlay.test.ts`. Fixtures are built with
  `newOp`. Tests:
  - `overlayWorkout`:
    - `builds a workout from startWorkout when the base is unknown`: `undefined` base plus
      start, add exercise (name "Bench") and two `addSet`s gives
      `exercises[0].sets.map(s => s.position)` equal to `[0, 1]` and `endedAt: null`.
    - `skips creates already present in the base`: the base already contains the set id, so
      the length stays 1.
    - `applies updateSet as an assignment and deleteSet as a filter`.
    - `finishWorkout sets endedAt`.
    - `deleteWorkout returns null`.
    - `removeWorkoutExercise drops the exercise and its sets`.
    - `ignores ops for other workouts and rejected ops`.
    - `positions continue after the base's highest position`: base set positions `[0, 3]`,
      then add gives position 4.
  - `overlayActive`:
    - `shows a workout started offline when the server says none`.
    - `returns null after an offline finish or discard`.
    - `keeps an undefined base undefined when there are no start ops`.
  - `overlayHistory`:
    - `inserts a workout finished offline in startedAt order with its counts`: exerciseCount
      2, setCount 3.
    - `removes a deleted workout`.
    - `recomputes counts for an edited history workout`.
    - `leaves a workout alone when workoutFor returns undefined`.
  - `overlayExercises`:
    - `adds an exercise created offline in the server's order (lower(name), then name)`.
    - `skips one already present by id`.
- [ ] **Step 2:** `npx vitest run src/client/sync/overlay.test.ts`. Expect FAIL (module not found).
- [ ] **Step 3:** Implement `ops.ts` and `overlay.ts` immutably. Never mutate the inputs:
  TanStack's cached objects are shared. `createdAt`/`updatedAt` of an offline exercise are the
  op's `seq`-derived time as ISO.
- [ ] **Step 4:** Re-run. Expect PASS.
- [ ] **Step 5:** Commit: `Offline: op model and overlay`.

### Task 2: The persisted outbox

**Files:**
- Create: `src/client/sync/outbox.ts`, `src/client/sync/storage.ts` (the `KeyValue` and
  `OpStore` interfaces plus memory implementations), `src/client/sync/idb.ts` (IndexedDB
  implementations)
- Test: `src/client/sync/outbox.test.ts`

**Interfaces:**
- Consumes: `Op`, `OpBody`, `newOp`, `opSchema` (Task 1).
- Produces:
  - `interface OpStore { all(): Promise<unknown[]>; put(op: Op): Promise<void>;
    delete(opId: string): Promise<void> }`
  - `interface KeyValue { get(key: string): Promise<unknown>; set(key: string, value: unknown):
    Promise<void> }`
  - `memoryOpStore(): OpStore` and `memoryKeyValue(): KeyValue`.
  - `openIdb(): Promise<{ ops: OpStore; kv: KeyValue } | null>` uses database `vektor`,
    version 1, with stores `ops` (keyPath `opId`) and `kv`. It returns `null` when IndexedDB is
    missing or fails to open.
  - `class Outbox`:
    - `constructor(store: OpStore)`
    - `load(): Promise<void>` merges the store's records by `opId`, keeps only valid ones, and
      sorts by `seq`.
    - `enqueue(...bodies: OpBody[]): Promise<Op[]>` persists first, then notifies.
    - `markSynced(opId, at: number)`, `markRejected(opId, code: string)`,
      `replaceExerciseId(fromId, toId)` (rewrites `exerciseId` in pending
      `addWorkoutExercise` ops), `purgeSynced(before: number)`, `dismissRejected()`.
    - `snapshot(): OutboxSnapshot`, where `OutboxSnapshot = { ops: Op[]; pending: number;
      rejected: number }`. The snapshot is stable by identity until the next change.
    - `subscribe(listener: () => void): () => void`

- [ ] **Step 1: Write the failing tests:**
  - `enqueue persists before notifying, and a new Outbox on the same store loads the ops in seq order`
    (Review Focus 1).
  - `load merges ops written by another tab without duplicating`.
  - `load drops records that fail opSchema`.
  - `markSynced/markRejected update status and the snapshot counts`.
  - `purgeSynced removes only synced ops older than the cut-off`.
  - `dismissRejected deletes rejected ops from the store`.
  - `replaceExerciseId rewrites only pending addWorkoutExercise ops`.
  - `snapshot keeps its identity when nothing changed`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement. `idb.ts` uses plain `indexedDB` with small promise helpers and
  one readwrite transaction per call. Node has no IndexedDB, so the e2e tests in Task 7 cover
  it.
- [ ] **Step 4:** Run. Expect PASS. Then `npm run typecheck`.
- [ ] **Step 5:** Commit: `Offline: persisted outbox`.

### Task 3: The sync engine

**Files:**
- Create: `src/client/sync/engine.ts`
- Test: `src/client/sync/engine.test.ts`

**Interfaces:**
- Consumes: `Outbox` (Task 2) and `apiRequest`/`ApiRequestError`
  (`src/client/api/request.ts`).
- Produces:
  - `type Request = { method: 'POST' | 'PATCH' | 'DELETE'; path: string; body?: unknown }`
  - `toRequest(op: Op): Request` maps each op to the existing endpoints:
    - start: `POST /workouts`
    - finish: `PATCH /workouts/:id { endedAt }`
    - delete: `DELETE /workouts/:id`
    - createExercise: `POST /exercises`
    - addWorkoutExercise: `POST /workouts/:id/exercises { id, exerciseId }`
    - removeWorkoutExercise: `DELETE /workouts/:wid/exercises/:id`
    - addSet: `POST /workout-exercises/:id/sets { id, weightKg, reps, rir }`
    - updateSet: `PATCH /sets/:id`
    - deleteSet: `DELETE /sets/:id`
  - `type SendResult = { kind: 'ok' } | { kind: 'retry' } | { kind: 'refused'; status: number;
    code: string }`
  - `interface EngineDeps { outbox: Outbox; send(req: Request): Promise<SendResult>;
    findExerciseIdByName(name: string): Promise<string | null>; refetch(): Promise<boolean>;
    now(): number }`. `refetch` resolves `true` when every workout and exercise query refreshed.
  - `syncOnce(deps: EngineDeps): Promise<'idle' | 'drained' | 'blocked'>`
  - `httpSend(req): Promise<SendResult>` wraps `apiRequest`. Status 0 or ≥ 500 gives `retry`.
  - `createSyncRunner(deps): { kick(): void; running(): boolean }` guarantees no overlap: a
    kick during a run schedules exactly one more run. It uses `navigator.locks.request('vektor-sync')`
    when available and calls `outbox.load()` at the start of each run.

- [ ] **Step 1: Write the failing tests** with a memory outbox and a scripted `send`:
  - `sends pending ops one at a time in seq order and marks them synced`.
  - `stops at the first retry and leaves that op and the rest pending` (the result is `'blocked'`).
  - `treats 404 on deleteWorkout, removeWorkoutExercise and deleteSet as done`.
  - `rejects other 4xx and carries on with the next op` (Review Focus 5).
  - `on name_taken remaps later addWorkoutExercise ops to the existing exercise and marks the create synced`
    (Review Focus 2).
  - `on name_taken with no match rejects the create`.
  - `after draining, refetches and purges synced ops only when refetch succeeded` (Review
    Focus 3): a `false` result keeps them.
  - `returns 'idle' and does not refetch when nothing was pending`.
  - `toRequest maps every op type to its endpoint and body` (one table-driven test).
  - `createSyncRunner never runs two syncs at once`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expect PASS.
- [ ] **Step 5:** Commit: `Offline: sync engine`.

### Task 4: Query client, cache persistence and the sync context

**Files:**
- Create: `src/client/queryClient.ts`, `src/client/sync/persist.ts`,
  `src/client/sync/index.ts`, `src/client/sync/useOutbox.ts`
- Modify: `src/client/main.tsx` (await restore before render; use the shared client)
- Test: `src/client/sync/persist.test.ts`

**Interfaces:**
- Produces:
  - `queryClient: QueryClient` (singleton). It keeps the current `retry` rule and sets
    `gcTime: 30 days`.
  - `saveQueryCache(client, kv: KeyValue, now: number): Promise<void>`
  - `restoreQueryCache(client, kv, now): Promise<void>`
  - `startPersisting(client, kv): () => void` (throttled, 1 s)
  - `CACHE_VERSION = 1` and `CACHE_MAX_AGE_MS = 30 days`.
  - `index.ts`: `initSync(): Promise<void>` opens IndexedDB or falls back to memory, restores
    the cache, loads the outbox, starts persisting, calls `navigator.storage?.persist?.()`,
    and creates the runner with `httpSend`. It also exports `outbox: Outbox` and
    `kickSync(): void`.
  - `useOutbox(): OutboxSnapshot` via `useSyncExternalStore`.

- [ ] **Step 1: Write the failing tests:**
  - `saves only successful queries, excluding health`.
  - `restores a saved cache into a fresh client`.
  - `discards a cache older than 30 days or from another CACHE_VERSION`.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement. In `main.tsx`, `await Promise.race([initSync(), timeout(1000)])`
  before `createRoot().render`.
- [ ] **Step 4:** Run the tests, `npm run typecheck` and `npm run build`. Expect PASS.
- [ ] **Step 5:** Commit: `Offline: persisted query cache and sync start-up`.

### Task 5: Route workout and exercise changes through the outbox

**Files:**
- Modify:
  - `src/client/features/workouts/api.ts` and `src/client/features/exercises/api.ts`
  - `src/client/features/workouts/{WorkoutsScreen,ActiveWorkoutScreen,OpenExercise,AddExerciseDialog,EditSetDialog,WorkoutDetailScreen,HistoryList}.tsx`
  - `src/client/features/exercises/{ExercisesScreen,EditExerciseDialog}.tsx`
- Create: `src/client/sync/useQueuedAction.ts`

**Interfaces:**
- Consumes: `outbox`, `kickSync`, `useOutbox` (Task 4) and the overlay functions (Task 1).
- Produces:
  - `useQueuedAction<V, R>(build: (vars: V) => { ops: OpBody[]; result: R }): { mutate(vars: V,
    cb?: { onSuccess?: (r: R) => void; onSettled?: () => void }): void; isPending: boolean;
    error: unknown; isError: boolean; reset(): void }`. It enqueues, then calls `kickSync()`.
  - The existing hook names keep their call shapes and become queued actions:
    `useStartWorkout`, `useFinishWorkout`, `useDiscardWorkout`, `useAddWorkoutExercise`
    (returns the new workout-exercise id), `useRemoveWorkoutExercise`, `useLogSet`,
    `useUpdateSet` and `useDeleteSet`. Ids and timestamps are created in `build`, never in a
    sender. `useCreateExercise` is queued too. `useRenameExercise` and `useDeleteExercise`
    stay direct.
  - The update, delete and remove hooks now take `workoutId`.
  - Read hooks return `{ data; isPending; error }`, where `error` is set only when there is no
    data:
    - `useActiveWorkout()`
    - `useWorkout(id)`: base is the detail cache, else the active cache if its id matches.
    - `useWorkoutHistory()`: it keeps `fetchNextPage`, `hasNextPage` and `isFetchingNextPage`.
    - `useExercises()`
  - `workoutHistoryQuery`'s queryFn prefetches the details of the first page
    (`staleTime: 60_000`).

- [ ] **Step 1:** Switch the screens to the read hooks. A screen shows its data whenever data
  exists and the error state only when it doesn't.
- [ ] **Step 2:** Remove the `canSave` gating from every queued action. Rename and delete an
  exercise stay disabled when `connection !== 'ok' || pending > 0`.
- [ ] **Step 3:** Add-exercise name checks run against `useExercises()` locally, so creating a
  duplicate shows `errors.name_taken` offline. The Exercises tab does the same.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run lint`, then `npm run build` and
  the existing `npm run test:e2e`. Expect all PASS. The existing e2e tests run online and must
  be unchanged.
- [ ] **Step 5:** Commit: `Offline: workouts and exercises save through the outbox`.

### Task 6: Sync runner wiring, notices and copy

**Files:**
- Modify: `src/client/pwa/Notices.tsx`, `src/client/pwa/useConnection.ts` (kick sync when it
  becomes `ok`), `src/client/i18n/en.json`
- Create: `src/client/sync/SyncTriggers.tsx`, mounted in `Notices`

**Interfaces:**
- Consumes: `kickSync`, `useOutbox`, `outbox.dismissRejected` and `useConnection`.

- [ ] **Step 1:** Mount `SyncTriggers`. It handles every trigger listed in the design
  decisions: `online`, `visibilitychange`, the 15 s interval while pending and
  `navigator.onLine`, and the connection becoming `ok`.
- [ ] **Step 2:** Update the copy (exact strings):
  - `pwa.offlineBody`: "Changes are saved on this device and sync when you're back online."
  - `pwa.unreachableBody`: "The PC that runs it may be off or asleep. Changes are saved on this
    device and sync when it's back."
  - New `pwa.pending`: "{{count}} change waiting to sync" / "{{count}} changes waiting to sync"
    (i18next plurals, shown inside the offline/unreachable notice).
  - New `pwa.syncing`: "Syncing…" (its own notice while online with pending ops).
  - New `pwa.rejected`: "{{count}} change couldn't be saved" / "{{count}} changes couldn't be
    saved".
  - New `pwa.rejectedBody`: "The server refused it, for example because it was deleted on another
    device."
  - New `pwa.dismiss` is reused for the rejected notice's button.
  - Remove the `savingOff` strings, which are no longer used.
- [ ] **Step 3:** Run `npm run lint` and `npm run typecheck`.
- [ ] **Step 4:** Commit: `Offline: sync triggers and notices`.

### Task 7: End-to-end tests

**Files:**
- Create: `e2e/offline.spec.ts`
- Modify: `e2e/pwa.spec.ts` (expect the new offline body)

- [ ] **Step 1: Write the tests:**
  - `logs a whole workout while the server can't be reached, then syncs` runs on all projects:
    1. Create an exercise through the API, open `/workouts`, and wait for the exercises list
       to load once.
    2. `page.route('**/api/**', r => r.abort('connectionrefused'))`.
    3. Start a workout. Add the existing exercise and a new inline one.
    4. Log three sets and edit one.
    5. `page.reload()` and expect the three sets still shown (Review Focus 1).
    6. Finish. Expect the workout at the top of History with "2 exercises · 3 sets" (Review
       Focus 4).
    7. `page.unroute`, then `expect.poll` on `GET /api/workouts?status=completed` until the
       workout has `setCount: 3`. Check that the "waiting to sync" text disappears.
  - `syncs changes made with the device offline` runs on Chromium only (service worker):
    1. Cache the shell, then `context.setOffline(true)` and `reload`.
    2. Start a workout and log a set on a cached exercise.
    3. `setOffline(false)` and poll the API.
- [ ] **Step 2:** `npm run build`, then `npm run test:e2e`. Expect all PASS on iphone, android
  and desktop.
- [ ] **Step 3:** Commit: `Offline: end-to-end tests`.

### Task 8: Docs, validation, PR

- [ ] Update the design spec, section 10: the offline state now saves.
- [ ] PLAN.md:
  - Add "Done when" under Future 1 and tick it.
  - Note under Accounts that sign-out must clear the cache and outbox.
  - Fix the mangled `D:\vektor-backup` paths in PLAN.md and CHANGELOG.md.
- [ ] Add the `CHANGELOG.md` entry.
- [ ] Run `bash ci/validate.sh` locally. Then push and run
  `gh workflow run validate.yml --ref future-1-offline-saving`.
- [ ] Open the PR, self-review the diff, and squash-merge when Validate is green.
