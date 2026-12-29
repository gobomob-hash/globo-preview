// נטען ראשון: מסמן שיש JavaScript, מחיל את הגדרות הנגישות שהגולש בחר, ובונה את תפריט הנגישות.
// ההגדרות נשמרות רק בדפדפן של הגולש.
(function () {
  const KEY = 'globo-a11y', root = document.documentElement;
  let set = {};
  try { set = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* דפדפן שחוסם שמירה */ }
  const OPTS = [['big', 'טקסט גדול יותר'], ['contrast', 'ניגודיות גבוהה'], ['links', 'קו מתחת לקישורים'], ['calm', 'עצירת תנועה וסרטונים']];
  const paint = () => OPTS.forEach(([k]) => root.classList.toggle('a11y-' + k, Boolean(set[k])));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* ממשיכים בלי שמירה */ } };
  // תרגום לדפים באנגלית: המילון נמצא ב-en.js. בעברית הטקסט חוזר כמו שהוא
  window.T = s => (window.EN_TEXT || {})[s] || s;
  root.classList.add('js');
  paint();
  window.CALM = Boolean(set.calm) || matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', () => {
    const box = document.createElement('div');
    box.className = 'a11y';
    box.innerHTML = `
      <button class="a11y__open" type="button" aria-expanded="false" aria-controls="a11y-panel" aria-label="${T('הגדרות נגישות')}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.5" r="1.6"/><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5M12 14.5L8.5 21M12 14.5l3.5 6.5"/></svg>
      </button>
      <div class="a11y__panel" id="a11y-panel" role="group" aria-label="${T('הגדרות נגישות')}" hidden>
        <b>${T('נגישות')}</b>
        ${OPTS.map(([k, t]) => `<button type="button" data-a11y="${k}" aria-pressed="${Boolean(set[k])}">${T(t)}</button>`).join('')}
        <button type="button" data-a11y-reset>${T('איפוס ההגדרות')}</button>
        <a href="${T('accessibility.html')}">${T('הצהרת נגישות')}</a>
      </div>`;
    document.body.append(box);
    const open = box.querySelector('.a11y__open'), panel = box.querySelector('.a11y__panel');
    const show = on => { panel.hidden = !on; open.setAttribute('aria-expanded', String(on)); };
    open.addEventListener('click', () => show(panel.hidden));
    box.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { show(false); open.focus(); } });
    document.addEventListener('click', e => { if (!box.contains(e.target)) show(false); });
    panel.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const wasCalm = Boolean(set.calm);
      if (b.dataset.a11y) set[b.dataset.a11y] = !set[b.dataset.a11y]; else set = {};
      save(); paint();
      panel.querySelectorAll('[data-a11y]').forEach(x => x.setAttribute('aria-pressed', String(Boolean(set[x.dataset.a11y]))));
      if (wasCalm !== Boolean(set.calm)) location.reload(); // הדגם והסרטונים קוראים את ההגדרה בטעינה
    });
  });
})();
