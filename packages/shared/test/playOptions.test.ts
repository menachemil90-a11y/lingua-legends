import { describe, expect, it } from 'vitest';
import { MODES } from '../src/modes';
import { QUEUE_MODE_IDS } from '../src/content/schema';
import { offlineOptions, PLAY_OPTIONS } from '../src/playOptions';

describe('play options matrix', () => {
  it('covers all 8 modes and every mode can be played offline without a partner', () => {
    expect(Object.keys(PLAY_OPTIONS).sort()).toEqual(MODES.map((m) => m.id).sort());
    for (const m of MODES) {
      const offline = offlineOptions(m.id);
      expect(offline.length, m.id).toBeGreaterThan(0);
      expect(offline.some((o) => !o.needsPartner), `${m.id} needs a solo/bot option`).toBe(true);
      expect(offline.every((o) => !o.online)).toBe(true);
    }
  });
  it('offers matchmaking (casual/ranked) only for modes the server queues, and never online free-text debates', () => {
    for (const m of MODES) {
      const queued = PLAY_OPTIONS[m.id].some((o) => o.style === 'online-casual' || o.style === 'online-ranked');
      expect(queued, m.id).toBe((QUEUE_MODE_IDS as readonly string[]).includes(m.id));
    }
    expect(PLAY_OPTIONS['debate-arena'].some((o) => o.online)).toBe(false);
  });
  it('marks every option that needs another person, and online options always need the server', () => {
    for (const m of MODES) {
      for (const o of PLAY_OPTIONS[m.id]) {
        if (o.online) expect(o.needsPartner).toBe(true);
        if (o.style === 'local') expect(o.needsPartner && o.players[0] >= 2).toBe(true);
        expect(o.players[0]).toBeLessThanOrEqual(o.players[1]);
      }
    }
  });
});
