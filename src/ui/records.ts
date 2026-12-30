/** True for something created in the last few minutes, while the typo grace still applies. */
export function justAdded(record: object) {
  const { createdAt } = record as { createdAt?: { toMillis(): number } | null }
  // null means the server time hasn't come back yet.
  if (createdAt === null) return true
  return createdAt !== undefined && Date.now() - createdAt.toMillis() < 9 * 60_000
}
