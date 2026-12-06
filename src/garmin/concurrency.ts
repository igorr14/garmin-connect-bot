/** Maps a batch with bounded fan-out, preserving input order. */
export async function mapConcurrent<T, R>(values: readonly T[], limit: number, map: (value: T) => Promise<R>): Promise<R[]> {
  const iterator = values.entries();
  const result: R[] = [];
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, async () => {
    for (const [index, value] of iterator) result[index] = await map(value);
  }));
  return result;
}
