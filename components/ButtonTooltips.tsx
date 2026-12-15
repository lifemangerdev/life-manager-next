'use client';

import { useEffect } from 'react';

const buttonSelector = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"], input[type="image"]';

const iconLabels: Record<string, string> = {
  '✕': 'Close', '×': 'Close', '✏': 'Edit', '✎': 'Edit', '▶': 'Start',
  '›': 'Next', '‹': 'Previous', '🗄': 'Archive', '⧉': 'Duplicate',
  '🖨': 'Print', '⛶': 'Full screen', '+': 'Add', '⠿': 'Drag to reorder',
  '▾': 'Expand', '↑': 'Up', '↓': 'Down', '🗑': 'Delete', '🔎': 'Search',
  '📤': 'Export', '↳+': 'Add sub-item', '↗': 'Open', '🔒': 'Lock',
  '📌': 'Pin', '☰': 'Open menu', '⏺': 'Record', '⏹': 'Stop',
};

function buttonLabel(button: Element) {
  const labelledBy = button.getAttribute('aria-labelledby')?.trim().split(/\s+/)
    .map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ');
  const label = labelledBy || button.getAttribute('aria-label')?.trim();
  if (label) return label;

  if (button instanceof HTMLInputElement) {
    const defaultLabels: Record<string, string> = { button: 'Button', reset: 'Reset', submit: 'Submit', image: 'Submit' };
    return button.alt || button.value || defaultLabels[button.type] || 'Button';
  }

  const text = button.textContent?.replace(/\s+/g, ' ').trim() || '';
  const icon = text.normalize('NFKC').replace(/\uFE0F/g, '');
  return iconLabels[icon] || text || button.querySelector('img')?.alt || 'Button';
}

export function ButtonTooltips() {
  useEffect(() => {
    const generated = new WeakMap<Element, string>();

    function update(button: Element) {
      const title = button.getAttribute('title');
      const previous = generated.get(button);
      if (title?.trim() && title !== previous) {
        generated.delete(button);
        return;
      }
      if (button.getAttribute('data-tip')?.trim()) {
        if (previous && title === previous) button.removeAttribute('title');
        generated.delete(button);
        return;
      }
      const label = buttonLabel(button);
      generated.set(button, label);
      if (title !== label) button.setAttribute('title', label);
    }

    document.querySelectorAll(buttonSelector).forEach(update);

    const observer = new MutationObserver(records => {
      const buttons = new Set<Element>();
      for (const record of records) {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        const button = target?.closest(buttonSelector);
        if (button) buttons.add(button);
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(buttonSelector)) buttons.add(node);
          node.querySelectorAll(buttonSelector).forEach(child => buttons.add(child));
        }
      }
      buttons.forEach(button => {
        if (button.isConnected) update(button);
      });
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title', 'aria-label', 'aria-labelledby', 'data-tip', 'role', 'type', 'value', 'alt'],
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
