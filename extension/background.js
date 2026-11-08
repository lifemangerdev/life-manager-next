// Life Manager quick capture: opens the app's ⚡ Quick capture, filled in, in a small window over the page you're on.
// The app is opened at <app>/?capture=<text>&kind=<type>&popup=1 (it closes the window once saved).
const DEFAULT_APP = 'https://life-manager-next.vercel.app';

async function appUrl() {
  const { app } = await chrome.storage.sync.get('app');
  return String(app || DEFAULT_APP).replace(/\/+$/, '');
}

async function capture(text, kind) {
  const q = new URLSearchParams({ capture: String(text || '').trim(), popup: '1' });
  if (kind) q.set('kind', kind);
  const url = `${await appUrl()}/?${q}`;
  // near the top right, where the toolbar button is
  let left;
  try { const w = await chrome.windows.getLastFocused(); left = Math.max(0, (w.left || 0) + (w.width || 1200) - 560); } catch {}
  chrome.windows.create({ url, type: 'popup', width: 540, height: 640, focused: true, ...(left !== undefined ? { left, top: 80 } : {}) });
}

const isVideo = (u) => /youtube\.com\/(watch|shorts)|youtu\.be\/|vimeo\.com\/\d/i.test(u || '');
// a page: its title and link (YouTube's " - YouTube" dropped); the app works out the rest from the link
const pageText = (tab) => `${String(tab.title || '').replace(/\s*-\s*YouTube$/i, '')} ${tab.url || ''}`.trim();

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'word', title: 'Add “%s” to Words', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'sel', title: 'Quick capture “%s”', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'note', title: 'Save “%s” as a note', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'video', title: 'Save this video to Life Manager', contexts: ['page', 'video'], documentUrlPatterns: ['*://*.youtube.com/*', '*://youtu.be/*', '*://*.vimeo.com/*'] });
    chrome.contextMenus.create({ id: 'link', title: 'Save this link to Life Manager', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'page', title: 'Save this page to Life Manager', contexts: ['page'] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const sel = String(info.selectionText || '').trim();
  if (info.menuItemId === 'word') return capture(sel, 'word');
  if (info.menuItemId === 'note') return capture(`${sel}${tab?.url ? `\n${tab.url}` : ''}`, 'note');
  if (info.menuItemId === 'sel') return capture(sel);
  if (info.menuItemId === 'link') return capture(`${info.linkText || ''} ${info.linkUrl}`.trim(), isVideo(info.linkUrl) ? 'video' : undefined);
  if (info.menuItemId === 'video') return capture(pageText(tab), 'video');
  if (info.menuItemId === 'page' && tab) return capture(pageText(tab), isVideo(tab.url) ? 'video' : undefined);
});

// the toolbar button (or Alt+Shift+L): this page
chrome.action.onClicked.addListener((tab) => capture(pageText(tab), isVideo(tab.url) ? 'video' : undefined));
