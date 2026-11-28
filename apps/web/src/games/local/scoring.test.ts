import { describe, expect, it } from 'vitest';
import { localPoints, localWinner } from './scoring';

describe('pass-and-play scoring', () => {
  it('rewards correct answers and speed, never wrong ones', () => {
    expect(localPoints(false, 100, 20_000)).toBe(0);
    expect(localPoints(true, 0, 20_000)).toBe(150);
    expect(localPoints(true, 10_000, 20_000)).toBe(125);
    expect(localPoints(true, 25_000, 20_000)).toBe(100);
  });
  it('declares a winner or a draw', () => {
    expect(localWinner([300, 250])).toBe(0);
    expect(localWinner([100, 250])).toBe(1);
    expect(localWinner([200, 200])).toBeNull();
  });
});
