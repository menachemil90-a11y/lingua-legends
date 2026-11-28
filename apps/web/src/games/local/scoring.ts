/** Pass-and-play scoring: a correct answer earns 100, plus up to 50 for answering quickly. */
export const LOCAL_TURN_MS = { 'word-battle': 20_000, 'sentence-master': 45_000 } as const;

export function localPoints(correct: boolean, responseMs: number, limitMs: number): number {
  if (!correct) return 0;
  const left = Math.max(0, Math.min(1, 1 - responseMs / limitMs));
  return 100 + Math.round(50 * left);
}

export function localWinner(scores: [number, number]): 0 | 1 | null {
  if (scores[0] === scores[1]) return null;
  return scores[0] > scores[1] ? 0 : 1;
}
