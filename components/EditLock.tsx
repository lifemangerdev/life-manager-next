'use client';
import { useEffect, useState } from 'react';
import { setEditingLocked, useEditLock } from '@/lib/editLock';

const browsing = 'input[type="search"], [role="search"], .lsearch, .nsearch, input[placeholder*="search" i], input[aria-label*="search" i], .vtog, [role="tablist"], .sub, .msubs';
const fields = 'input:not([readonly]), textarea:not([readonly]), [contenteditable="true"], select[name]';

export function EditLock() {
  const locked = useEditLock();
  const [notice, setNotice] = useState(false);
  useEffect(() => {
    if (!locked) { setNotice(false); return; }
    let timer: ReturnType<typeof setTimeout>;
    const protect = (event: Event) => {
      const el = event.target;
      if (!(el instanceof Element) || !el.closest('#main-content, [role="dialog"], .modal') ||
          el.closest('.lockscr, [data-edit-lock]')) return;
      if (el.closest(browsing)) return;
      if (event.type === 'click' || event.type === 'pointerdown') {
        const button = el.closest('button, [role="button"]');
        const action = button?.getAttribute('aria-label') || button?.textContent || '';
        const edits = button && (/^[^\p{L}]*?(add|new|edit|save|delete|remove|archive|restore|upload|import|duplicate|create|rename|reorder|change password|revoke)\b/iu.test(action)
          || button.matches('.addbtn, [type="submit"]'));
        if (!edits && !el.closest('.draghd, [data-sort-handle], input[type="file"], input[type="checkbox"], input[type="radio"], input[type="color"], input[type="range"], select[name]')) return;
      } else if (event.type !== 'drop' && event.type !== 'submit' && !el.closest(fields)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setNotice(true);
      clearTimeout(timer);
      timer = setTimeout(() => setNotice(false), 2400);
    };
    const events = ['beforeinput', 'input', 'paste', 'cut', 'drop', 'submit', 'pointerdown', 'click', 'change'];
    events.forEach(name => window.addEventListener(name, protect, true));
    return () => {
      clearTimeout(timer);
      events.forEach(name => window.removeEventListener(name, protect, true));
    };
  }, [locked]);
  return <>
    <button type="button" data-edit-lock className="fclear" aria-pressed={locked}
      title={locked ? 'Unlock editing on all pages and tabs' : 'Lock editing on all pages and tabs'}
      onClick={() => { setNotice(false); setEditingLocked(!locked); }}>
      {locked ? '🔒 Unlock editing' : '🔓 Lock editing'}
    </button>
    {locked && notice && <span role="status" className="card" style={{ position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)', zIndex: 10000, pointerEvents: 'none' }}>🔒 Unlock editing in the page header first.</span>}
  </>;
}
