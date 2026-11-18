import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🎯 to-dos and goals: Start and Deadline grouped, why required, Delegate to, no Done when', () => {
  const by = (k: string, n: string): any => C[k].f.find((f) => f.n === n);
  for (const [k, due, dueT] of [['goal', 'by', 'byT'], ['todo', 'due', 'dueT']] as const) {
    const time = C[k].sections!.find(([t]) => t.includes('Time'))![1];
    expect(time.slice(time.indexOf('§ ▶️ Start'), time.indexOf('§ ▶️ Start') + 3)).toEqual(['§ ▶️ Start', 'start', 'from']);
    expect(time.slice(time.indexOf('§ 🎯 Deadline'), time.indexOf('§ 🎯 Deadline') + 3)).toEqual(['§ 🎯 Deadline', due, dueT]);
    expect(time).not.toContain('to'); // ⏰ the deadline time is the end time
    expect(by(k, due)).toMatchObject({ l: 'Target date / deadline' }); expect(by(k, due).opt).toBeFalsy();
    expect(by(k, dueT)).toMatchObject({ l: 'Deadline time', opt: true });
    expect(by(k, 'to')).toMatchObject({ l: 'End time', hide: true });
    expect(by(k, 'start')).toMatchObject({ l: 'Start date', opt: true });
    expect(by(k, 'why')).toMatchObject({ l: 'Vision / purpose — why it matters' }); expect(by(k, 'why').opt).toBeFalsy();
    expect(by(k, 'deleg')).toMatchObject({ l: 'Delegate to' });
  }
  expect(by('goal', 'measure')).toMatchObject({ hide: true });
});
