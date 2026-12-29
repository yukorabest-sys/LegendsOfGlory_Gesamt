/* Dunkel/Hell-Umschalter der lokalen Oberfläche. Die Wahl wird im Browser gespeichert. */
(() => {
  'use strict';
  const KEY = 'log_ui_mode';
  const html = document.documentElement;
  const param = new URLSearchParams(location.search).get('glory_skin');
  let mode = localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  if (param === 'dark' || param === 'light' || param === 'gold') {
    mode = param === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, mode); } catch (e) {}
  }
  const apply = () => {
    html.classList.toggle('ui-light', mode === 'light');
    html.classList.toggle('ui-dark', mode === 'dark');
    for (const a of document.querySelectorAll('.lager-skin-toggle')) {
      const next = mode === 'dark' ? 'light' : 'dark';
      a.textContent = next === 'light' ? 'DESIGN: HELL' : 'DESIGN: DUNKEL';
      a.href = '?glory_skin=' + next;
      a.title = next === 'light' ? 'Helles Design einschalten' : 'Dunkles Design einschalten';
    }
  };
  html.classList.toggle('ui-light', mode === 'light');
  html.classList.toggle('ui-dark', mode === 'dark');
  document.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('.lager-skin-toggle');
    if (!link) return;
    event.preventDefault();
    mode = mode === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, mode); } catch (e) {}
    apply();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
