/** Reciprocal Rank Fusion — merge ranked lists without score calibration. */

export function reciprocalRankFusion(
  lists: Array<Array<{ id: string }>>,
  k = 60
): Array<{ id: string; score: number }> {
  const scores = new Map<string, number>();
  for (const list of lists) {
    list.forEach((item, idx) => {
      const add = 1 / (k + idx + 1);
      scores.set(item.id, (scores.get(item.id) || 0) + add);
    });
  }
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}
