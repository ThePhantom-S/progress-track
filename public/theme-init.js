(() => {
  const storageKey = 'theme-scheme';
  let theme = 'dark';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') {
      theme = saved;
    }
  } catch {
    // Storage unavailable; keep default dark theme.
  }
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = theme;
  }
  document.documentElement.dataset.theme = theme;
})();
