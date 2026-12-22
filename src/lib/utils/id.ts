/**
 * Generates a stable unique identifier using crypto.randomUUID when available,
 * with a deterministic timestamp+random fallback for older environments.
 */
export function generateId(prefix = ''): string {
  let raw: string;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    raw = crypto.randomUUID().slice(0, 12);
  } else {
    raw = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return prefix ? `${prefix}_${raw}` : raw;
}

/**
 * Produces a canonical sorted key for a doubles pair so [p1, p2] and [p2, p1]
 * always resolve to the same pair identifier without ever combining different pairings.
 */
export function getCanonicalPairKey(playerAId: string, playerBId: string): string {
  return [playerAId, playerBId].sort().join('__');
}

export function getCanonicalPairIds(playerAId: string, playerBId: string): [string, string] {
  const sorted = [playerAId, playerBId].sort();
  return [sorted[0], sorted[1]];
}
