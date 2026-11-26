import { and, asc, eq } from 'drizzle-orm';
import {
  isValueInRange,
  type BodyEntry,
  type BodyKind,
  type CreateBodyEntry,
  type UpdateBodyEntry,
} from '../../../shared/body.ts';
import { bodyEntries } from '../../db/schema.ts';
import type { Db } from '../../db/types.ts';
import { ApiProblem, idConflict, notFound, pgErrorCode, UNIQUE_VIOLATION } from '../../problem.ts';

type EntryRow = typeof bodyEntries.$inferSelect;

const toColumn = (kind: BodyKind) => (kind === 'bodyFat' ? 'body_fat' : 'weight');

const toEntry = (row: EntryRow): BodyEntry => ({
  id: row.id,
  kind: row.kind === 'body_fat' ? 'bodyFat' : 'weight',
  measuredOn: row.measuredOn,
  value: Number(row.value),
  updatedAt: row.updatedAt.toISOString(),
});

const dayTaken = () =>
  new ApiProblem(409, 'body_entry_exists', 'There is already an entry of this kind on this day.');

const outOfRange = () => new ApiProblem(400, 'invalid_input', 'The value is out of range.');

/** A taken day is refused as such; anything else goes on. */
async function refusingTakenDay<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (pgErrorCode(error) === UNIQUE_VIOLATION) throw dayTaken();
    throw error;
  }
}

/** Every entry of the user, oldest first. */
export async function listBodyEntries(db: Db, userId: string): Promise<BodyEntry[]> {
  const rows = await db
    .select()
    .from(bodyEntries)
    .where(eq(bodyEntries.userId, userId))
    .orderBy(asc(bodyEntries.measuredOn), asc(bodyEntries.kind));
  return rows.map(toEntry);
}

/** Idempotent: the same id again answers the entry as it is. */
export async function createBodyEntry(
  db: Db,
  userId: string,
  input: CreateBodyEntry,
): Promise<{ entry: BodyEntry; created: boolean }> {
  const [row] = await refusingTakenDay(() =>
    db
      .insert(bodyEntries)
      .values({
        id: input.id,
        userId,
        kind: toColumn(input.kind),
        measuredOn: input.measuredOn,
        value: String(input.value),
      })
      .onConflictDoNothing({ target: bodyEntries.id })
      .returning(),
  );
  if (row) return { entry: toEntry(row), created: true };

  const [existing] = await db.select().from(bodyEntries).where(eq(bodyEntries.id, input.id));
  if (!existing) throw notFound('Body entry');
  if (existing.userId !== userId) throw idConflict();
  return { entry: toEntry(existing), created: false };
}

export async function updateBodyEntry(
  db: Db,
  userId: string,
  id: string,
  patch: UpdateBodyEntry,
): Promise<BodyEntry> {
  const mine = and(eq(bodyEntries.id, id), eq(bodyEntries.userId, userId));
  const [existing] = await db.select().from(bodyEntries).where(mine);
  if (!existing) throw notFound('Body entry');
  if (patch.value !== undefined && !isValueInRange(toEntry(existing).kind, patch.value)) {
    throw outOfRange();
  }
  const [row] = await refusingTakenDay(() =>
    db
      .update(bodyEntries)
      .set({
        ...(patch.measuredOn === undefined ? {} : { measuredOn: patch.measuredOn }),
        ...(patch.value === undefined ? {} : { value: String(patch.value) }),
      })
      .where(mine)
      .returning(),
  );
  if (!row) throw notFound('Body entry');
  return toEntry(row);
}

export async function deleteBodyEntry(db: Db, userId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(bodyEntries)
    .where(and(eq(bodyEntries.id, id), eq(bodyEntries.userId, userId)))
    .returning({ id: bodyEntries.id });
  if (deleted.length === 0) throw notFound('Body entry');
}
