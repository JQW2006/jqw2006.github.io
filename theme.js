(() => {
  const page = document.documentElement;
  const key = 'qiwei-theme';
  let theme;
  try { theme = localStorage.getItem(key); } catch { /* Storage may be disabled. */ }
  page.dataset.theme = theme === 'dark' ? 'dark' : 'light';

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme');
    const sync = () => button.setAttribute('aria-pressed', page.dataset.theme === 'dark');
    sync();
    button.hidden = false;
    button.addEventListener('click', () => {
      page.dataset.theme = page.dataset.theme === 'dark' ? 'light' : 'dark';
      sync();
      try { localStorage.setItem(key, page.dataset.theme); } catch { /* Use this tab only. */ }
    });
  });
})();
