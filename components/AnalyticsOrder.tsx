'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { placeManyIn, usePointerSort } from './PointerSort';

type Orders = Record<string, string[]>;
type SortGroup = { key: string; element: HTMLElement; items: HTMLElement[] };

export function moveAnalyticsItems(order: string[], movedIds: string[], index: number): string[] {
  const rows = order.map((id) => ({ id }));
  const moved = movedIds.map((id) => ({ id })).filter((item) => order.includes(item.id));
  return placeManyIn(rows, moved, index).map(({ id }) => id);
}

function cardLabel(item: HTMLElement, index: number): string {
  const label = item.matches('.stat')
    ? item.querySelector('small')?.textContent
    : item.querySelector('.card h3, h3, h4')?.textContent;
  return (label || `Card ${index + 1}`).trim().replace(/\s+/g, ' ');
}

function groupsIn(root: HTMLElement): SortGroup[] {
  const groups: SortGroup[] = [];
  const occurrences: Record<string, number> = {};
  const add = (base: string, element: HTMLElement, items: HTMLElement[]) => {
    if (items.length < 2) return;
    const occurrence = occurrences[base] || 0;
    occurrences[base] = occurrence + 1;
    groups.push({ key: `${base}:${occurrence}`, element, items });
  };

  root.querySelectorAll<HTMLElement>('.an-grid, .stats').forEach((element) => {
    if (element.closest('.analytics-order-surface') !== root) return;
    const items = element.matches('.stats')
      ? [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.matches('.stat'))
      : [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute('data-sort-ph'));
    add(element.matches('.stats') ? 'stats' : 'an-grid', element, items);
  });

  const directCards = new Map<HTMLElement, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>('.card, .stat').forEach((item) => {
    if (item.closest('.an-grid, .stats, .analytics-order-surface') !== root) return;
    const parent = item.parentElement;
    if (!parent) return;
    const items = directCards.get(parent) || [];
    items.push(item);
    directCards.set(parent, items);
  });
  directCards.forEach((items, element) => {
    const display = window.getComputedStyle(element).display;
    if (['grid', 'inline-grid', 'flex', 'inline-flex'].includes(display)) {
      const base = `cards-${[...element.classList].sort().join('-') || 'group'}`;
      add(base, element, items);
    }
  });
  return groups;
}

export function AnalyticsOrderSurface({ id, children }: { id: string; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [orders, setOrders] = useState<Orders>({});
  const [loaded, setLoaded] = useState(false);
  const [groupCount, setGroupCount] = useState(0);
  const storageKey = `lifemgr-analytics-order:${typeof window === 'undefined' ? '' : window.location.pathname}:${id}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          setOrders(Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string[]] =>
            Array.isArray(entry[1]) && entry[1].every((item) => typeof item === 'string')
          )));
        }
      }
    } catch {}
    setLoaded(true);
  }, [storageKey]);

  const saveDrop = (id: string, group: string, index: number, ids: string[]) => {
    const root = rootRef.current;
    const zone = [...(root?.querySelectorAll<HTMLElement>('[data-sort-zone]') || [])].find((item) => item.dataset.sortZone === group);
    if (!zone) return;
    const current = [...zone.querySelectorAll<HTMLElement>('[data-sort-id]')]
      .filter((item) => item.dataset.sortGroup === group)
      .sort((a, b) => +(a.dataset.sortIndex || 0) - +(b.dataset.sortIndex || 0))
      .map((item) => item.dataset.sortId || '');
    setOrders((previous) => {
      const order = moveAnalyticsItems(previous[group] || current, ids.length ? ids : [id], index);
      const next = { ...previous, [group]: order };
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const sort = usePointerSort(saveDrop);
  const sortRef = useRef(sort);
  sortRef.current = sort;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !loaded) return;
    const cleanups: (() => void)[] = [];

    const install = () => {
      cleanups.splice(0).forEach((cleanup) => cleanup());
      const groups = groupsIn(root);
      setGroupCount(groups.length);
      groups.forEach(({ key, element, items }) => {
        const group = `${id}/${key}`;
        element.classList.add('analytics-order-zone');
        element.dataset.sortZone = group;
        const itemIds = items.map((item, index) => {
          const label = cardLabel(item, index);
          const duplicate = items.slice(0, index).filter((previous) => cardLabel(previous, items.indexOf(previous)) === label).length;
          return `${group}/${label.toLocaleLowerCase()}/${duplicate}`;
        });
        const saved = orders[group] || [];
        const order = [...saved.filter((itemId) => itemIds.includes(itemId)), ...itemIds.filter((itemId) => !saved.includes(itemId))];
        element.dataset.sortCount = String(items.length);
        items.forEach((item, index) => {
          const itemId = itemIds[index];
          const orderIndex = order.indexOf(itemId);
          const wasTabIndex = item.hasAttribute('tabindex');
          const oldTabIndex = item.getAttribute('tabindex');
          const oldDescription = item.getAttribute('aria-description');
          const oldShortcuts = item.getAttribute('aria-keyshortcuts');
          const oldOrder = item.style.order;
          item.classList.add('analytics-order-item');
          if (item.matches('.stat')) item.classList.add('analytics-order-stat');
          item.dataset.sortId = itemId;
          item.dataset.sortGroup = group;
          item.dataset.sortIndex = String(orderIndex);
          item.style.order = String(orderIndex);
          if (!wasTabIndex) item.tabIndex = 0;
          item.setAttribute('aria-description', `Reorder ${cardLabel(item, index)} with Alt+Arrow Up or Alt+Arrow Down.`);
          item.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
          const onPointerDown = (event: PointerEvent) => {
            const rect = item.getBoundingClientRect();
            const onHandle = item.matches('.analytics-order-stat')
              ? event.clientX >= rect.right - 36 && event.clientY <= rect.top + 36
              : event.clientX <= rect.left + 36 && event.clientY <= rect.top + 36;
            if (onHandle) sortRef.current.item(itemId, group, orderIndex).onPointerDown(event);
          };
          const onKeyDown = (event: KeyboardEvent) => sortRef.current.item(itemId, group, orderIndex).onKeyDown(event);
          item.addEventListener('pointerdown', onPointerDown);
          item.addEventListener('keydown', onKeyDown);
          cleanups.push(() => {
            item.removeEventListener('pointerdown', onPointerDown);
            item.removeEventListener('keydown', onKeyDown);
            item.classList.remove('analytics-order-item', 'analytics-order-stat');
            delete item.dataset.sortId;
            delete item.dataset.sortGroup;
            delete item.dataset.sortIndex;
            item.style.order = oldOrder;
            if (!wasTabIndex) item.removeAttribute('tabindex');
            else if (oldTabIndex !== null) item.setAttribute('tabindex', oldTabIndex);
            if (oldDescription === null) item.removeAttribute('aria-description');
            else item.setAttribute('aria-description', oldDescription);
            if (oldShortcuts === null) item.removeAttribute('aria-keyshortcuts');
            else item.setAttribute('aria-keyshortcuts', oldShortcuts);
          });
        });
        cleanups.push(() => {
          element.classList.remove('analytics-order-zone');
          delete element.dataset.sortZone;
          delete element.dataset.sortCount;
        });
      });
    };

    install();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(install, 0);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
      cleanups.splice(0).forEach((cleanup) => cleanup());
    };
  }, [children, id, loaded, orders]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll('[data-sort-ph]').forEach((item) => item.remove());
    if (!sort.at) return;
    const zone = [...root.querySelectorAll<HTMLElement>('[data-sort-zone]')].find((item) => item.dataset.sortZone === sort.at?.group);
    if (!zone) return;
    const placeholder = document.createElement('div');
    placeholder.className = 'analytics-order-placeholder';
    placeholder.dataset.sortPh = '1';
    placeholder.style.order = String(sort.at.index);
    const next = [...zone.querySelectorAll<HTMLElement>('[data-sort-id]')]
      .filter((item) => item.dataset.sortGroup === sort.at?.group)
      .find((item) => +(item.dataset.sortIndex || 0) >= (sort.at?.index || 0));
    zone.insertBefore(placeholder, next || null);
    return () => placeholder.remove();
  }, [sort.at]);

  const reset = () => {
    setOrders({});
    try { localStorage.removeItem(storageKey); } catch {}
  };

  return (
    <div className="analytics-order-surface" ref={rootRef}>
      {groupCount ? (
        <div className="analytics-order-toolbar">
          <span className="mu">Drag the ⠿ handle to rearrange cards.</span>
          <button type="button" className="fclear" onClick={reset}>↺ Reset to default</button>
        </div>
      ) : null}
      {children}
    </div>
  );
}
