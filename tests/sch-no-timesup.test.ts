import { expect, it } from 'vitest';
import { isSchRun } from '@/lib/timerCore';

it("🗓️ a schedule activity's timer rings no time's up from its duration; other timers still do", () => {
  for (const id of ['sch:1', 'schi:2', 'scho:3', 'scha:4', 'schs:5', 'schos:6', 'schsn:7', 'scht:8', 'schisub:9', 'schtsub:10']) expect(isSchRun({ todoId: id, plan: 30 }), id).toBe(true);
  for (const id of ['', 'todo:1', 'hab:2', 'crs:3']) expect(isSchRun({ todoId: id, plan: 30 }), id).toBe(false);
  expect(isSchRun(null)).toBe(false);
});
