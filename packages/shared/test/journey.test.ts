import { describe, expect, it } from 'vitest';
import { COSMETICS } from '../src/catalog';
import { JOURNEY_MILESTONES, journeyProgress, reachedMilestones } from '../src/progression';

describe('learning journey', () => {
  it('reaches milestones only from real progress, and never loses them', () => {
    expect(reachedMilestones({ words: 0, grammar: 0, modes: 0, days: 0 })).toEqual([]);
    expect(reachedMilestones({ words: 60, grammar: 5, modes: 5, days: 7 }).sort()).toEqual(['days-7', 'explorer-5', 'grammar-5', 'words-25', 'words-50'].sort());
    const p = journeyProgress({ words: 30, grammar: 0, modes: 2, days: 1 });
    expect(p.find((x) => x.milestone.id === 'words-50')).toMatchObject({ value: 30, done: false });
    expect(p.find((x) => x.milestone.id === 'words-25')).toMatchObject({ value: 25, done: true });
  });

  it('every milestone except words-25 unlocks at least one cosmetic, and ids are unique', () => {
    const ids = JOURNEY_MILESTONES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      const rewards = COSMETICS.filter((c) => c.unlock.kind === 'achievement' && c.unlock.achievementId === id);
      if (id !== 'words-25') expect(rewards.length, id).toBeGreaterThan(0);
    }
  });
});

describe('story-mode stars', () => {
  it('always gives at least one star for finishing, more for a cleaner run', async () => {
    const { storyStars } = await import('../src/progression');
    expect(storyStars(0)).toBe(1);
    expect(storyStars(0.59)).toBe(1);
    expect(storyStars(0.6)).toBe(2);
    expect(storyStars(0.9)).toBe(3);
    expect(storyStars(1.7)).toBe(3);
    expect(storyStars(Number.NaN)).toBe(1);
  });
  it('never lowers a stored best and keeps the fastest time', async () => {
    const { mergeStoryBest } = await import('../src/progression');
    const a = mergeStoryBest(undefined, { quality: 0.95, ms: 300_000 }, 1);
    expect(a).toMatchObject({ stars: 3, plays: 1, bestMs: 300_000 });
    const b = mergeStoryBest(a, { quality: 0.2, ms: 200_000 }, 2);
    expect(b).toMatchObject({ stars: 3, quality: 0.95, plays: 2, bestMs: 200_000, at: 2 });
    const c = mergeStoryBest(b, { quality: 0.5 }, 3);
    expect(c.bestMs).toBe(200_000);
  });
});
