// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sw: [{ id: 7, name: 'Instagram' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📡 a channel is online or offline; an online one picks its app from Lists › Software', async () => {
  expect(C.mchan.f.find((f) => f.n === 'mode')).toMatchObject({ t: 'select', o: ['🌐 Online', '🏪 Offline'] });
  expect(C.mchan.f.find((f) => f.n === 'sw')).toMatchObject({ t: 'ref', ref: 'sw', showWhen: ['mode', ['🌐 Online']] });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Marketing)); });
  const chTab = [...el.querySelectorAll('button')].find((b) => /Channels/.test(b.textContent || '')) as HTMLButtonElement | undefined;
  if (chTab) await act(async () => { chTab.click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add channel/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = document.querySelector('form') as HTMLFormElement;
  const swBox = () => (form.querySelector('[name="sw"]') as HTMLElement | null)?.closest('label, .fld, div') as HTMLElement | null;
  const mode = form.querySelector('select[name="mode"]') as HTMLSelectElement;
  expect(mode).toBeTruthy();
  await act(async () => { mode.value = '🌐 Online'; mode.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(swBox()).toBeTruthy();
});
