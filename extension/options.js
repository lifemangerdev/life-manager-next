const box = document.getElementById('app');
chrome.storage.sync.get('app').then(({ app }) => { box.value = app || ''; });
document.getElementById('save').onclick = async () => {
  await chrome.storage.sync.set({ app: box.value.trim() });
  document.getElementById('ok').textContent = '✓ Saved';
};
