// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { adh: [{ id: 1, no: '1234' }], psp: [{ id: 2, no: 'P1' }], msh: [{ id: 3, qual: '10th' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🪪 Docs is one page divided into Government docs and Other docs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DocsSide, { side: 'life' })); });
  const boxes = [...el.querySelectorAll('.dgrp-box')];
  expect(boxes.map((b) => b.querySelector('h2')?.textContent)).toEqual(['🏛️ Government docs (2)', '📁 Other docs (1)']);
  expect(boxes[0].textContent).toContain('Passport'); expect(boxes[1].textContent).toContain('Marksheets');
  expect([...el.querySelectorAll('.dgrp-jump a')].length).toBe(2);
  // each document type is a card: saved or not yet; one opens as its page
  const aadhaar = el.querySelector('[aria-label="Open Aadhaar Card"]') as HTMLButtonElement;
  expect(aadhaar.textContent).toContain('1 saved');
  expect((el.querySelector('[aria-label="Open Voter ID"]') as HTMLElement).textContent).toContain('Not added yet');
  await act(async () => { aadhaar.click(); });
  expect(document.querySelectorAll('table, .card, .lrow').length).toBeGreaterThan(0);
});

it('🏛️ government docs are separate for Personal and Work', async () => {
  data.cdoc = [{ id: 7, title: 'GST certificate', share: 'Work', gov: true }, { id: 8, title: 'Office rent agreement', share: 'Work' }, { id: 9, title: 'Home insurance', share: 'Personal' }];
  const { DocsSide } = await import('@/components/pages/docs');
  const render = async (side: string) => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(DocsSide, { side } as any)); }); return [...el.querySelectorAll('.dgrp-box')]; };
  const work = await render('work');
  // 💼 work mode has no 🏛️ Government docs: the one ticked Government is in My Documents
  expect(work.map((b) => b.querySelector('h2')?.textContent)).toEqual(['💼 Business docs (0)', '📁 Other docs (2)']);
  expect(work.map((b) => b.textContent).join(' ')).not.toContain('Aadhaar');
  expect(work[1].textContent).toContain('My Documents✅ 2 saved');
  const life = await render('life');
  expect(life[0].textContent).toContain('Aadhaar'); expect(life[0].textContent).not.toContain('Business Government Docs');
  expect(life[1].textContent).toContain('My Documents✅ 1 saved');
});
