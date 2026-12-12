// The light / dark switch in the corner. The page opens light whatever the
// system prefers; a reader's choice is remembered and applied before first
// paint by the small script in index.html's <head>.

import { $, setAttr } from '../lib/dom.js';

const root = document.documentElement;
const KEY = 'theme';

export function initTheme() {
  const btn = $('#theme'), meta = $('meta[name=theme-color]');

  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    setAttr(btn, 'aria-pressed', String(dark));
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    // The browser's own toolbar takes the paper colour
    meta.content = getComputedStyle(document.body).backgroundColor;
  };

  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode: lasts for this visit */ }
    sync();
  });
  sync();
}
