// מדידה: עד איפה גללו, באיזה אזור נעצרו ועל מה לחצו.
// פועלת רק אם מולא מזהה ב-config.js, רק בכתובת של האתר האמיתי, ורק אחרי שהגולש אישר.
// לבדיקה בלי לשלוח כלום: מוסיפים ?stats=demo לכתובת, והאירועים נרשמים ב-window.STATS_LOG.
(function () {
  const C = window.SITE_CONFIG || {}, KEY = 'globo-stats', T = window.T || (s => s), root = document.documentElement;
  const demo = new URLSearchParams(location.search).get('stats') === 'demo';
  const live = /(^|\.)globomobile\.co\.il$/.test(location.hostname) && Boolean(C.clarityId || C.gaId);
  if (!demo && !live) return;

  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = v => { try { localStorage.setItem(KEY, v); } catch { /* ממשיכים בלי שמירה */ } };
  const log = window.STATS_LOG = [];
  let on = false;

  // שם קבוע באנגלית לגוגל, ושם קריא בעברית למיקרוסופט
  function send(name, label, data) {
    if (!on) return;
    if (demo) { log.push([name, label, data || {}]); return; }
    if (window.gtag) gtag('event', name, data || {});
    if (window.clarity) clarity('event', label);
  }
  function load(src) { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); }
  function start() {
    if (on) return;
    on = true;
    if (!demo && C.clarityId) {
      window.clarity = window.clarity || function () { (clarity.q = clarity.q || []).push(arguments); };
      clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      load('https://www.clarity.ms/tag/' + encodeURIComponent(C.clarityId));
    }
    if (!demo && C.gaId) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { dataLayer.push(arguments); };
      gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
      gtag('js', new Date());
      gtag('config', C.gaId);
      load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.gaId));
    }
    watch();
  }

  function watch() {
    // האזורים: לפי השם שנקבע לכל אזור, ובדפים בלי שמות לפי כותרות המשנה
    let spots = [...document.querySelectorAll('[data-section]')].map(el => [el, el.dataset.section]);
    if (!spots.length) spots = [...document.querySelectorAll('main h1, main h2')].map(el => [el, el.textContent.trim().slice(0, 60)]);
    const seen = new Set(), slow = new Set(), depths = [25, 50, 75, 90];
    let now = '', stay = 0, last = '', depth = 0, queued = false;
    const look = () => {
      queued = false;
      const mid = innerHeight / 2;
      let name = '';
      for (const [el, n] of spots) if (el.getClientRects().length && el.getBoundingClientRect().top <= mid) name = n;
      if (name !== now) { now = name; stay = 0; }
      const full = root.scrollHeight;
      depth = Math.max(depth, Math.min(100, Math.round((scrollY + innerHeight) / full * 100)));
      while (depths.length && depth >= depths[0]) { const d = depths.shift(); send('scroll_depth', 'גלילה ' + d + '%', { percent: d }); }
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(look); } }, { passive: true });
    look();
    setInterval(() => {
      if (document.hidden || !now) return;
      stay += 1;
      if (stay >= 2 && !seen.has(now)) { seen.add(now); send('section_view', 'הגיעו: ' + now, { section: now }); }
      if (stay >= 10 && !slow.has(now)) { slow.add(now); send('section_stay', 'התעכבו: ' + now, { section: now }); }
    }, 1000);
    // האזור שבו היו כשעזבו את הדף
    const bye = () => { const k = now + depth; if (!now || k === last) return; last = k; send('stopped_at', 'עצרו ב: ' + now, { section: now, percent: depth }); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });
    addEventListener('pagehide', bye);

    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const h = a.getAttribute('href'), at = { section: now };
      if (h.startsWith('tel:')) send('click_phone', 'לחצו: טלפון', at);
      else if (/wa\.me|whatsapp/.test(h)) send('click_whatsapp', 'לחצו: וואטסאפ', at);
      else if (h.startsWith('mailto:')) send('click_email', 'לחצו: מייל', at);
      else if (/\.pdf($|[?#])/.test(h)) send('click_catalog', 'לחצו: קטלוג', at);
    }, true);
    const form = document.getElementById('lead-form'), done = form && form.querySelector('.lead__done');
    if (form) form.addEventListener('focusin', () => send('form_begin', 'התחילו למלא טופס'), { once: true });
    if (done) new MutationObserver((m, o) => { if (!done.hidden) { o.disconnect(); send('generate_lead', 'שלחו טופס'); } }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  }

  function stop() {
    write('no');
    if (!on) return;
    if (window.clarity) clarity('consent', false);
    document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^(_ga|_clck|_clsk)/.test(n)).forEach(n =>
      ['', '; domain=' + location.hostname, '; domain=.globomobile.co.il'].forEach(d => { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d; }));
    setTimeout(() => location.reload(), 300);
  }

  function ask() {
    if (document.querySelector('.ask')) return;
    const box = document.createElement('section');
    box.className = 'ask';
    box.setAttribute('aria-label', T('אישור מדידה'));
    box.innerHTML = `<p>${T('אפשר למדוד גלילה ולחיצות, בעזרת גוגל ומיקרוסופט, כדי לשפר את האתר?')} <a href="${T('privacy.html')}">${T('פרטים')}</a></p>
      <div><button type="button" data-ask="yes">${T('מאשר/ת')}</button><button type="button" data-ask="no">${T('לא תודה')}</button></div>`;
    const css = document.createElement('style');
    css.textContent = `.ask{position:fixed;z-index:60;inset-inline:16px;bottom:16px;max-width:760px;margin-inline:auto;padding:16px 20px;border-radius:20px;background:#16161B;color:#F5F5F7;border:1px solid rgb(255 255 255/.22);box-shadow:0 12px 40px rgb(0 0 0/.5);display:flex;gap:16px;align-items:center;font-size:16px;line-height:1.5}
      .ask p{margin:0;flex:1}.ask a{color:inherit;text-decoration:underline}.ask div{display:flex;gap:10px}
      .ask button{min-height:44px;min-width:104px;padding:8px 18px;border-radius:999px;border:1px solid #F5F5F7;background:#F5F5F7;color:#0B0B0E;font:inherit;font-weight:600;cursor:pointer}
      html.asking .a11y,html.asking .wa-float{bottom:calc(var(--ask,0px) + 20px)}
      @media(max-width:640px){.ask{flex-direction:column;align-items:stretch;gap:8px;padding:10px 14px;bottom:10px;inset-inline:10px;line-height:1.4}.ask button{flex:1}}`;
    document.head.append(css);
    document.body.append(box);
    const size = () => root.style.setProperty('--ask', box.offsetHeight + 'px');
    root.classList.add('asking'); size(); addEventListener('resize', size);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-ask]');
      if (!b) return;
      box.remove(); css.remove(); root.classList.remove('asking'); removeEventListener('resize', size);
      if (b.dataset.ask === 'yes') { write('yes'); start(); } else stop();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-stats-choice]').forEach(b => { b.hidden = false; b.addEventListener('click', ask); });
    const v = read();
    if (v === 'yes') start();
    else if (v !== 'no' && !navigator.globalPrivacyControl) ask();
  });
})();
