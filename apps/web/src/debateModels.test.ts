import { describe, expect, it } from 'vitest';
import { DEBATE_TOPICS } from '@lingua/content';
import { checkWriting } from '@lingua/learning';

/**
 * Model openings are shown as "one possible strong answer". They must themselves show every habit
 * the transparent checklist looks for in an opening, and stay inside the topic's word target.
 */
describe('Debate Arena model openings', () => {
  for (const topic of DEBATE_TOPICS) {
    for (const side of ['for', 'against'] as const) {
      it(`${topic.id} (${side}) shows position, reason and example within the word target`, () => {
        const report = checkWriting(topic.modelOpening[side], { minWords: topic.openingWords[0], maxWords: topic.openingWords[1] });
        const ids = report.findings.map((f) => f.id);
        expect(ids, ids.join(',')).toEqual(expect.arrayContaining(['stance', 'reason', 'example', 'length-ok']));
        expect(report.findings.filter((f) => f.kind === 'error')).toEqual([]);
        expect(report.connectorsUsed.length).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
