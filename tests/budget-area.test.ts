// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 1, name: "Owala's Kitchen" }],
  wcat: [{ id: 1, name: 'Kitchen', icon: '🍳' }, { id: 2, name: 'Marketing', icon: '📣' }],
  bud: [
    { id: 10, name: 'Gas cylinder', share: 'Work', biz: '1', wcat: 'Kitchen', lim: 1100, rec: 'Monthly' },
    { id: 11, name: 'Instagram ads', share: 'Work', biz: '1', wcat: 'Marketing', lim: 2000, rec: 'Monthly' },
    { id: 12, name: 'Aprons', share: 'Work', biz: '1', lim: 500, rec: 'Yearly' },
  ],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a business’s Budget tab has a By business area view: a card per area, and one for items with none', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { C } = await import('@/lib/config');
  expect(C.bud.f.find((f) => f.n === 'wcat')?.l).toBe('Business area');
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; expect(b).toBeTruthy(); await act(async () => { b.click(); }); };
  await click(/Owala's Kitchen/);
  await click(/By business area/);
  const card = (t: string) => [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes(t));
  expect(card('Kitchen')?.textContent).toContain('Gas cylinder');
  expect(card('Marketing')?.textContent).toContain('Instagram ads');
  expect(card('No business area')?.textContent).toContain('Aprons');
  // no 📌 here
  expect(el.querySelector('.role-c .role-star')).toBeNull();
  // ✋ dragged from Kitchen into Marketing, an item takes that business area
  const ptr = (type: string, target: EventTarget, x: number, y: number) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType: 'mouse' }); target.dispatchEvent(e); };
  const item = [...card('Kitchen')!.querySelectorAll('.role-p')].find((x) => (x.textContent || '').includes('Gas cylinder'))!;
  (document as any).elementFromPoint = () => card('Marketing')!.querySelector('h4');
  await act(async () => { ptr('pointerdown', item, 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); });
  await act(async () => { ptr('pointermove', window, 30, 30); });
  await act(async () => { ptr('pointerup', window, 30, 30); });
  expect(patch).toHaveBeenCalledWith('bud', 10, expect.objectContaining({ wcat: 'Marketing' }));
});

it('every Budget tab has a By category view: a card per category, and dragging moves an item to another', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.bud.push({ id: 20, name: 'Milk', share: 'Personal', cat: 'Food › Dairy', lim: 900, rec: 'Monthly' }, { id: 21, name: 'Netflix', share: 'Personal', cat: 'Entertainment', lim: 649, rec: 'Monthly' });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  // (the last test left the business's tab open)
  const personal = [...el.querySelectorAll('.sub button')].find((x) => /👤 Personal/.test(x.textContent || '')) as HTMLElement;
  await act(async () => { personal.click(); });
  const b = [...el.querySelectorAll('button')].find((x) => /By category/.test(x.textContent || '')) as HTMLElement;
  expect(b).toBeTruthy();
  await act(async () => { b.click(); });
  const card = (t: string) => [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes(t));
  expect(card('Food')?.textContent).toContain('Milk');
  expect(card('Entertainment')?.textContent).toContain('Netflix');
  const ptr = (type: string, target: EventTarget, x: number, y: number) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType: 'mouse' }); target.dispatchEvent(e); };
  const item = [...card('Entertainment')!.querySelectorAll('.role-p')].find((x) => (x.textContent || '').includes('Netflix'))!;
  (document as any).elementFromPoint = () => card('Food')!.querySelector('h4');
  await act(async () => { ptr('pointerdown', item, 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); });
  await act(async () => { ptr('pointermove', window, 30, 30); });
  await act(async () => { ptr('pointerup', window, 30, 30); });
  expect(patch).toHaveBeenCalledWith('bud', 21, expect.objectContaining({ cat: 'Food' }));
});

it('By category: an item for Both goes by its 💼 Category for work in a business’s tab, by its own category in Personal', async () => {
  await new Promise((r) => setTimeout(r, 100));
  // (Utility is one of the business's categories)
  rows.bcat = [{ id: 1, name: 'Utility', icon: '💡', subs: [] }];
  rows.bud.push({ id: 30, name: 'Wifi with router', share: 'Both', biz: ['1'], cat: 'Bills', catWork: 'Utility', lim: 1200, rec: 'Monthly' });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; expect(b).toBeTruthy(); await act(async () => { b.click(); }); };
  const card = (t: string) => [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes(t));
  await click(/Owala's Kitchen/, '.sub button');
  await click(/By category/);
  expect(card('Utility')?.textContent).toContain('Wifi with router');
  expect(card('No category')?.textContent || '').not.toContain('Wifi with router');
  await click(/👤 Personal/, '.sub button');
  await click(/By category/);
  expect(card('Bills')?.textContent).toContain('Wifi with router');
});

it('By category / By business area cards show 🟢 in stock or 🔴 out of stock by each item, and a tap asks how many you have', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.bud.push({ id: 40, name: 'Rice bag', share: 'Personal', cat: 'Groceries', stock: true }, { id: 41, name: 'Oil can', share: 'Personal', cat: 'Groceries', qty: 3 });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; await act(async () => { b.click(); }); };
  await click(/👤 Personal/, '.sub button');
  await click(/By category/);
  const dot = (name: string) => el.querySelector(`.stock-dot[aria-label^="${name}:"]`) as HTMLElement;
  expect(dot('Rice bag').textContent).toBe('🟢');
  expect(dot('Oil can').textContent).toBe('🔴');
  patch.mockClear();
  // 2 of its 3: still out of stock; all 3: in stock
  window.prompt = () => '2';
  await act(async () => { dot('Oil can').click(); });
  expect(patch).toHaveBeenCalledWith('bud', 41, expect.objectContaining({ have: 2, stock: false }));
  window.prompt = () => '3';
  await act(async () => { dot('Oil can').click(); });
  expect(patch).toHaveBeenCalledWith('bud', 41, expect.objectContaining({ have: 3, stock: true }));
});

it('the grouped Budget cards show each item’s purchase quantity', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.bud.push({ id: 50, name: 'Atta', share: 'Personal', cat: 'Staples', qty: 2, buyQty: 5, buyUnit: 'kg' }, { id: 51, name: 'Soap', share: 'Personal', cat: 'Staples', qty: 3 });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; await act(async () => { b.click(); }); };
  await click(/👤 Personal/, '.sub button');
  await click(/By category/);
  const row = (t: string) => [...el.querySelectorAll('.role-p')].find((x) => (x.textContent || '').includes(t))!;
  expect(row('Atta').querySelector('.buy-qty')?.textContent).toBe('* 2 × 5 kg');
  expect(row('Soap').querySelector('.buy-qty')?.textContent).toBe('* 3');
});

it('By category: a sub-card per sub-category inside its card (empty ones too), and dropping into one sets it', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.fcat = [{ id: 1, name: 'Food', icon: '🍔', subs: ['Dairy', 'Snacks'], subIc: { Dairy: '🥛' } }];
  rows.bud.push({ id: 60, name: 'Paneer', share: 'Personal', cat: 'Food › Dairy' }, { id: 61, name: 'Spices', share: 'Personal', cat: 'Food' });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; await act(async () => { b.click(); }); };
  await click(/👤 Personal/, '.sub button');
  await click(/By category/);
  const food = [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes('Food'))!;
  const sub = (t: string) => [...food.querySelectorAll('.role-sub')].find((x) => (x.querySelector('h5')?.textContent || '').includes(t)) as HTMLElement;
  expect(sub('Dairy').textContent).toContain('Paneer');
  expect(sub('Dairy').querySelector('h5')?.textContent).toContain('🥛');
  expect(sub('Snacks').textContent).toContain('Nothing here');
  // Spices (no sub-category) sits in the card itself, above the sub-cards
  const spices = [...food.querySelectorAll(':scope > .role-p')].find((x) => (x.textContent || '').includes('Spices')) as HTMLElement;
  expect(spices).toBeTruthy();
  const ptr = (type: string, target: EventTarget, x: number, y: number) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType: 'mouse' }); target.dispatchEvent(e); };
  (document as any).elementFromPoint = () => sub('Snacks').querySelector('h5');
  patch.mockClear();
  await act(async () => { ptr('pointerdown', spices, 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); ptr('pointermove', window, 30, 30); ptr('pointerup', window, 30, 30); });
  expect(patch).toHaveBeenCalledWith('bud', 61, expect.objectContaining({ cat: 'Food › Snacks' }));
});

it('in a business’s tab, By category shows business categories only: an item under a personal one (Diet) is under No category', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.bcat = [{ id: 1, name: 'Utility', icon: '💡', subs: [] }, { id: 2, name: 'Raw material', icon: '🧺', subs: [] }];
  rows.bud.push({ id: 70, name: 'Protein bars', share: 'Work', biz: '1', cat: 'Diet' }, { id: 71, name: 'Flour sacks', share: 'Work', biz: '1', cat: 'Raw material' });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; await act(async () => { b.click(); }); };
  await click(/Owala's Kitchen/, '.sub button');
  await click(/By category/);
  const heads = [...el.querySelectorAll('.role-c h4')].map((x) => x.textContent || '');
  expect(heads.join('|')).not.toMatch(/Diet/);
  const card = (t: string) => [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes(t));
  expect(card('No category')?.textContent).toContain('Protein bars');
  expect(card('Raw material')?.textContent).toContain('Flour sacks');
});

it('a removed sub-category gets no sub-card: its items sit in the card itself; names show in full', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.fcat = [{ id: 1, name: 'Transport', icon: '🚗', subs: ['Fuel'] }];
  rows.bud.push({ id: 80, name: 'EV charging at the office car park', share: 'Personal', cat: 'Transport › Charging' }, { id: 81, name: 'Petrol', share: 'Personal', cat: 'Transport › Fuel' });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp, sel = 'button') => { const b = [...el.querySelectorAll(sel)].find((x) => re.test(x.textContent || '')) as HTMLElement; await act(async () => { b.click(); }); };
  await click(/👤 Personal/, '.sub button');
  await click(/By category/);
  const card = [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes('Transport'))!;
  const subs = [...card.querySelectorAll('.role-sub h5')].map((x) => x.textContent || '');
  expect(subs.join('|')).toMatch(/Fuel/);
  expect(subs.join('|')).not.toMatch(/Charging/);
  expect([...card.querySelectorAll(':scope > .role-p')].map((x) => x.textContent).join('|')).toContain('EV charging at the office car park');
  expect(el.querySelector('.roles-wrap')).toBeTruthy();
});
