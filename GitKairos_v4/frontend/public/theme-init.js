// Runs before first paint so the page never flashes the wrong theme.
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('gitkairos.settings') || '{}');
    var theme = s.theme === 'light' || s.theme === 'dark' ? s.theme : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    var root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.type = s.typography === 'clean' ? 'clean' : 'editorial';
    root.dataset.accent = ['cobalt', 'emerald', 'violet', 'rose'].indexOf(s.accent) > -1 ? s.accent : 'cobalt';
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
