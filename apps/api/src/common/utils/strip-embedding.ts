/** The semantic-match vector is server-only: over a thousand numbers per row that no client reads. */
export function withoutEmbedding<T extends object>(row: T): Omit<T, 'embedding'> {
  const { embedding: _embedding, ...rest } = row as T & { embedding?: unknown };
  return rest;
}
