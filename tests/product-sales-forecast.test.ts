// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ProductSalesForecast } from '@/components/ProductSalesForecast';
import { moneyFine } from '@/lib/util';

vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { productSalesForecast: { price: '250', days: '20', customOrders: [15] } },
    list: () => [],
  }),
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('includes custom order counts in every forecast view, including beyond eight pie slices', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const click = async (name: string) => {
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === name)!.click());
  };
  try {
    await act(async () => root.render(createElement(ProductSalesForecast)));
    expect(host.querySelectorAll('tbody tr')).toHaveLength(9);
    const cells = host.querySelectorAll('tbody tr:first-child td');
    expect(cells[0].textContent).toBe(moneyFine(250, 0));
    expect(cells[2].textContent).toBe(moneyFine(5000, 0));
    await click('Bar Graph');
    expect(host.querySelectorAll('.hb-row')).toHaveLength(9);
    expect(host.querySelector('.hb')?.textContent).toContain(moneyFine(75000));
    await click('Daily');
    expect(host.querySelector('.hb')?.textContent).toContain(moneyFine(3750));
    await click('Graph');
    expect(host.querySelectorAll('svg circle')).toHaveLength(9);
    expect(host.querySelector('svg [aria-label^="15 orders"]')?.getAttribute('aria-label')).toContain(moneyFine(3750));
    await click('Pie');
    expect(host.querySelectorAll('svg [role="img"]')).toHaveLength(9);
    expect(host.querySelector('svg [aria-label^="15 orders"]')?.getAttribute('aria-label')).toContain(moneyFine(3750));
    await click('Table');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(9);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
