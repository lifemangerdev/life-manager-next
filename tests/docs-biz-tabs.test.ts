// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 1, name: 'Acme' }],
  wk: [{ id: 5, company: 'Globex', role: 'Developer' }],
  cdoc: [
    { id: 2, title: 'GST Certificate', dtype: 'GST Certificate', share: 'Work', biz: ['1'] },
    { id: 3, title: 'Offer letter', share: 'Work', biz: ['wk:5'] },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📄 Docs: All → Personal → Work → a tab for each business and job, each with just its documents', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { C } = await import('@/lib/config');
  const bizF = C.cdoc.f.find((x) => x.n === 'biz')!;
  expect((bizF.refExtra as any)((k: string) => data[k] || []).map(([v]: any) => v)).toContain('wk:5');
  const { Docs } = await import('@/components/pages/docs');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Docs)); });
  const tabs = () => [...el.querySelectorAll('.sub button')] as HTMLButtonElement[];
  expect(tabs().map((b) => b.textContent)).toEqual(['🗂️ All', '👤 Personal', '💼 Work', '🏢 Acme', '🏢 Globex']);
  const card = (t: string) => el.querySelector(`[aria-label="Open ${t}"]`) as HTMLElement;
  await act(async () => { tabs()[3].click(); });
  expect(card('GST Certificate').textContent).toContain('1 saved');
  expect(card('My Documents').textContent).toContain('Not added yet');
  expect(card('Aadhaar Card')).toBeNull();
  await act(async () => { tabs()[4].click(); });
  expect(card('GST Certificate').textContent).toContain('Not added yet');
  expect(card('My Documents').textContent).toContain('1 saved');
});

it('creates one Work Business Plan document per owner and opens the existing business plan', async () => {
  const { DocsSide } = await import('@/components/pages/docs');
  const original = data.cdoc;
  const originalPlan = data.biz[0].plan;
  data.biz[0].plan = { summary: 'Existing executive summary' };
  data.cdoc = [...original, { id: 11, title: 'Existing Acme plan', dtype: 'Business Plan', share: 'Work', biz: ['1'] }];
  const setKey = vi.spyOn(store, 'setKey').mockImplementation((key, update) => { data[key as string] = (update as (rows: any[]) => any[])(data[key as string]); });
  const patch = vi.spyOn(store, 'patch');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(DocsSide, { side: 'life' })));
    expect(el.querySelector('[aria-label="Open Business Plan"]')).toBeNull();
    expect(setKey).not.toHaveBeenCalled();
    await act(async () => root.render(h(DocsSide, { side: 'work' })));
    expect(data.cdoc.filter((row) => row.dtype === 'Business Plan').map((row) => row.biz)).toEqual([['1'], ['wk:5']]);
    await act(async () => root.render(h(DocsSide, { side: 'work', key: 'reopen' })));
    expect(setKey).toHaveBeenCalledTimes(1);
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Open Business Plan"]')!.click());
    expect(el.querySelector<HTMLInputElement>('textarea[aria-label="Executive summary"]')?.value).toBe('Existing executive summary');
    const job = el.querySelector<HTMLTextAreaElement>('textarea[aria-label="Role and priorities"]')!;
    job.value = 'Improve release reliability';
    await act(async () => job.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(patch).toHaveBeenCalledWith('wk', 5, expect.objectContaining({ plan: { summary: 'Improve release reliability' } }));
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.biz[0].plan = originalPlan;
    data.cdoc = original;
    patch.mockRestore();
    setKey.mockRestore();
  }
});
