/**
 * Items in a new order, shared by the server and the device's overlay. The named items take
 * their new order within the places they hold together; items not named keep their place, and
 * unknown ids are ignored. So an order still applies after another device added or removed an
 * item, and applying it again changes nothing.
 */
export function applyOrder<T extends { id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = ids.flatMap((id) => byId.get(id) ?? []);
  const named = new Set(ordered.map((item) => item.id));
  let next = 0;
  return items.map((item) => (named.has(item.id) ? (ordered[next++] ?? item) : item));
}

/** A copy with one item moved; unchanged when the target is outside the list. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  if (to < 0 || to >= items.length) return result;
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
