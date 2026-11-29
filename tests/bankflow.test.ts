// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { bankDeltas, OTHER_EXPENSE_BANK } from '@/lib/bankflow';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('money in adds, an expense takes; edits move the difference; cash and others’ payments leave it', () => {
  expect([...bankDeltas('inc', null, { bank: 1, amt: 500 })]).toEqual([['1', 500]]);
  expect([...bankDeltas('exp', null, { bank: 1, amt: 200 })]).toEqual([['1', -200]]);
  expect([...bankDeltas('exp', { bank: 1, amt: 200 }, { bank: 1, amt: 250 })]).toEqual([['1', -50]]);
  expect([...bankDeltas('exp', { bank: 1, amt: 200 }, { bank: 2, amt: 200 })]).toEqual([['1', 200], ['2', -200]]);
  expect([...bankDeltas('exp', { bank: 1, amt: 200 }, { bank: OTHER_EXPENSE_BANK, bankContact: 'holder', amt: 200 })]).toEqual([['1', 200]]);
  expect([...bankDeltas('exp', { bank: 1, amt: 200 }, null)]).toEqual([['1', 200]]);
  expect([...bankDeltas('exp', null, { bank: 1, amt: 200, pay: 'Cash' })]).toEqual([]);
  expect([...bankDeltas('exp', null, { bank: 1, amt: 200, share: 'Group', payer: 'Someone else paid' })]).toEqual([]);
  expect([...bankDeltas('inc', { bank: 1, amt: 5, notes: 'x' }, { bank: 1, amt: 5, notes: 'y' })]).toEqual([]);
});

it('need or want isn’t asked for work', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o: any) => ({ ...(await o()), useStore: () => store }));
  vi.resetModules();
  const { Crud } = await import('@/components/Crud');
  for (const k of ['exp', 'bud']) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    const root = createRoot(el);
    await act(async () => { root.render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add({ share: 'Work' }); });
    expect((el.querySelector('[data-f="nw"]') as HTMLElement).hidden, k).toBe(true);
    await act(async () => { root.unmount(); });
  }
});
