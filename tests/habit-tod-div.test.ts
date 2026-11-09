// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const hab = (id: number, name: string, x: any = {}) => ({ id, name, cat: 'Work', rec: 'Daily', log: {}, ...x });
const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Work' }], hab: [
  hab(1, 'Evening review', { from: '18:00' }),
  hab(2, 'Floor cleaning', { todSet: ['🌅 Morning', '🌇 Evening'] }),
  hab(3, 'Sweep', { parent: 2, from: '13:00' }),
  hab(4, 'Plan the day'),
  hab(5, 'No phone at desk', { from: '09:00' }),
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

const show = async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  return el;
};
const heads = (el: Element) => [...el.querySelectorAll('.hdiv')].map((d) => d.textContent);

for (const v of ['Day', 'Week', 'Month', 'Quarter', 'Year']) {
  it(`Work groups the ${v} view by time of day`, async () => {
    scope = 'work';
    const el = await show();
    await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => b.textContent === v) as HTMLElement).click(); });
    expect(heads(el)).toEqual(['🕒 Anytime (1)', '🌅 Morning (2)', '🌇 Evening (3)', '🚫 “No” habits (1)']);
  });
}

it('Personal is grouped by time of day too, before the "No" divider', async () => {
  scope = 'life';
  rows.hab.forEach((x) => { x.cat = 'Home'; });
  expect(heads(await show())).toEqual(['🕒 Anytime (1)', '🌅 Morning (2)', '🌇 Evening (3)', '🚫 “No” habits (1)']);
  rows.hab.forEach((x) => { x.cat = 'Work'; });
});
