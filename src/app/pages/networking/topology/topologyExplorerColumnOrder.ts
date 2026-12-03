/** Session-persisted left-to-right order of network columns on the 5.2 ladder. */

export function mergeNetworkColumnOrder(stored: string[], networkIds: string[]): string[] {
  const seen = new Set<string>();
  const order: string[] = [];
  for (const id of stored) {
    if (networkIds.includes(id) && !seen.has(id)) {
      order.push(id);
      seen.add(id);
    }
  }
  for (const id of networkIds) {
    if (!seen.has(id)) {
      order.push(id);
      seen.add(id);
    }
  }
  return order;
}

export function reorderNetworkColumns(order: string[], draggedId: string, targetId: string): string[] {
  if (draggedId === targetId) return order;
  const next = order.filter((id) => id !== draggedId);
  const targetIndex = next.indexOf(targetId);
  if (targetIndex < 0) return order;
  next.splice(targetIndex, 0, draggedId);
  return next;
}

export function sortNetworksByColumnOrder<T extends { id: string }>(networks: T[], order: string[]): T[] {
  const index = new Map(order.map((id, position) => [id, position]));
  return [...networks].sort((left, right) => {
    const leftIndex = index.get(left.id) ?? Number.MAX_SAFE_INTEGER;
    const rightIndex = index.get(right.id) ?? Number.MAX_SAFE_INTEGER;
    if (leftIndex !== rightIndex) return leftIndex - rightIndex;
    return left.id.localeCompare(right.id);
  });
}