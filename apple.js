// תנועה ומגע בסגנון אפל: בורר מחליק, תפריט לטלפון, כניסה לתמונה בגלילה, וגלריה עם תנופה.
document.addEventListener('DOMContentLoaded', () => {
  const calm = window.CALM, root = document.documentElement;

  // הסימון בבורר מחליק אל האפשרות שנבחרה
  document.querySelectorAll('.seg').forEach(seg => {
    const t = document.createElement('i'); t.className = 'seg__thumb'; t.setAttribute('aria-hidden', 'true'); seg.prepend(t);
    const place = () => {
      const b = seg.querySelector('[aria-pressed="true"]');
      if (b) { t.style.setProperty('--x', b.offsetLeft + 'px'); t.style.setProperty('--w', b.offsetWidth + 'px'); }
      t.classList.toggle('is-set', Boolean(b));
    };
    place();
    new MutationObserver(place).observe(seg, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    if ('ResizeObserver' in window) new ResizeObserver(place).observe(seg);
  });

  // תפריט לטלפון
  const links = document.querySelector('.nav__links'), acts = document.querySelector('.nav__actions');
  if (links && acts) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'menu-btn'; btn.innerHTML = '<i></i><i></i>';
    const menu = document.createElement('div');
    menu.className = 'menu'; menu.id = 'menu'; menu.setAttribute('role', 'navigation'); menu.setAttribute('aria-label', T('תפריט'));
    [...links.children].forEach(a => menu.append(a.cloneNode(true)));
    const foot = document.createElement('div'); foot.className = 'menu__foot';
    const tel = document.querySelector('.nav__phone'), wa = document.querySelector('.wa-float');
    const add = (src, text) => { if (!src) return; const a = document.createElement('a'); a.textContent = text; a._src = src; foot.append(a); };
    add(tel, T('חיוג אלינו')); add(wa, T('הודעה בוואטסאפ')); menu.append(foot);
    menu.querySelectorAll('a').forEach((a, i) => a.style.setProperty('--n', i));
    btn.setAttribute('aria-controls', 'menu');
    const set = on => {
      root.classList.toggle('menu-on', on); menu.inert = !on;
      btn.setAttribute('aria-expanded', String(on)); btn.setAttribute('aria-label', on ? T('סגירת התפריט') : T('פתיחת התפריט'));
      // המספרים נלקחים ברגע הפתיחה, כדי ששינוי באזור הניהול יופיע גם כאן
      if (on) foot.querySelectorAll('a').forEach(a => { a.href = a._src.href; });
    };
    set(false);
    btn.addEventListener('click', () => set(!root.classList.contains('menu-on')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.querySelector('.logo').addEventListener('click', () => set(false));
    acts.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-on')) { set(false); btn.focus(); } });
    matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) set(false); });
    acts.append(btn); document.querySelector('.nav-wrap').after(menu);
  }

  // כניסה לתמונה: רק למה שעוד לא נראה על המסך, ופעם אחת
  if (!calm && 'IntersectionObserver' in window) {
    const items = [...document.querySelectorAll('.highlights .title, .showroom .title, .section .title, .section .lead-in, .level, .price, .tile, .bento__cell, .clients__row li, .team__photo, .people > *, .house, .cta__title, .lead')]
      .filter(e => e.getBoundingClientRect().top > innerHeight);
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target); const t = e.target;
      t.classList.add('rv-in');
      setTimeout(() => { t.classList.remove('rv', 'rv-in'); t.style.removeProperty('--d'); }, 1500);
    }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(e => {
      const sib = items.filter(o => o.parentElement === e.parentElement && !e.matches('.title, .lead-in'));
      e.style.setProperty('--d', Math.min(3, Math.max(0, sib.indexOf(e)) % 4) * .07 + 's');
      e.classList.add('rv'); io.observe(e);
    });
  }

  // גלריית הפרויקטים בעכבר: נצמדת ליד, ממשיכה בתנופה ומתיישבת על כרטיס
  const track = document.querySelector('.projects');
  if (track) {
    let drag = null, raf = 0, moved = false, over = 0;
    const rtl = root.dir === 'rtl';
    const max = () => track.scrollWidth - track.clientWidth; // מימין לשמאל: הגלילה מ-0 עד מינוס
    const band = x => x * 240 * .55 / (240 + .55 * Math.abs(x)); // התנגדות רכה בקצה
    const clampX = x => rtl ? Math.min(0, Math.max(-max(), x)) : Math.max(0, Math.min(max(), x));
    const put = pos => {
      const p = clampX(pos); track.scrollLeft = p; over = pos - p;
      track.style.transform = over ? `translateX(${-band(over)}px)` : '';
    };
    const free = () => { track.classList.remove('is-dragging'); track.style.transform = ''; over = 0; };
    const spring = (from, to, v) => {
      if (calm) { put(to); free(); return; }
      const w = 2 * Math.PI / .55; let x = from - to, last = performance.now();
      const tick = now => {
        let dt = Math.min(.032, (now - last) / 1000); last = now;
        const e = Math.exp(-w * dt), c = v + w * x; // קפיץ בריסון מלא, ממשיך מהמהירות של היד
        const nx = (x + c * dt) * e; v = (v - w * c * dt) * e; x = nx;
        put(to + x);
        if (Math.abs(x) < .5 && Math.abs(v) < 8) { put(to); free(); raf = 0; } else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(raf); raf = 0; moved = false;
      drag = { x: e.clientX, s: track.scrollLeft + over, h: [[e.timeStamp, e.clientX]] };
    });
    window.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6 && !moved) { moved = true; track.classList.add('is-dragging'); }
      drag.h.push([e.timeStamp, e.clientX]); if (drag.h.length > 6) drag.h.shift();
      if (moved) put(drag.s - dx);
    });
    const end = e => {
      if (!drag) return;
      const h = drag.h.filter(p => e.timeStamp - p[0] < 110); drag = null;
      if (!moved) { free(); return; }
      const a = h[0], b = h[h.length - 1];
      const v = Math.max(-3600, Math.min(3600, a && b[0] > a[0] ? -(b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0));
      const pos = track.scrollLeft + over, aim = pos + v / 1000 * .996 / .004;
      const at = c => rtl ? c.getBoundingClientRect().right : c.getBoundingClientRect().left, cs = getComputedStyle(track);
      const edge = at(track) + (rtl ? -parseFloat(cs.paddingRight) : parseFloat(cs.paddingLeft)), sl = track.scrollLeft;
      const stops = [...track.querySelectorAll('.proj:not(.is-hidden)')].map(c => clampX(sl + at(c) - edge));
      const to = stops.reduce((m, s) => Math.abs(s - aim) < Math.abs(m - aim) ? s : m, stops[0] ?? 0);
      spring(pos, to, v);
    };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    track.addEventListener('wheel', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; free(); } }, { passive: true });
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', e => e.preventDefault());
  }

  // ברשימות: מה שכלול מקבל וי, ומה שעולה בנפרד מקבל פלוס
  const mark = ul => [...ul.children].forEach(li => li.classList.toggle('is-extra', /בתוספת|בתשלום|extra|separate|additional/i.test(li.textContent)));
  document.querySelectorAll('.level__list').forEach(ul => { mark(ul); new MutationObserver(() => mark(ul)).observe(ul, { childList: true }); });
});

/* התבליט של אותיות הנירוסטה: ברק בקצוות, עובי של פח וצל. בספארי נשארת הגרסה הקלה מ-steel.css. */
(() => {
  if (/^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent)) return;
  const f = (id, blur, h, t) => `<filter id="${id}" x="-3%" y="-12%" width="106%" height="140%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
<feSpecularLighting in="b" surfaceScale="${h}" specularConstant="1.15" specularExponent="26" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="42"/></feSpecularLighting>
<feComposite in="s" in2="SourceAlpha" operator="in" result="s1"/>
<feDiffuseLighting in="b" surfaceScale="${h * .8}" diffuseConstant="1.25" lighting-color="#fff" result="d"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
<feBlend in="SourceGraphic" in2="d" mode="multiply" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in" result="f"/>
<feComposite in="s1" in2="f" operator="arithmetic" k2=".7" k3="1" result="face"/>
<feFlood flood-color="#4a525b"/><feComposite in2="SourceAlpha" operator="in" result="e"/>
${Array.from({ length: t }, (_, i) => `<feOffset in="e" dy="${i + 1}" result="e${i}"/>`).join('')}
<feFlood flood-color="#111418"/><feComposite in2="SourceAlpha" operator="in"/><feOffset dy="${t + 1}" result="k"/>
<feGaussianBlur in="SourceAlpha" stdDeviation="8"/><feOffset dy="${t * 4}"/><feComponentTransfer result="sh"><feFuncA type="linear" slope=".65"/></feComponentTransfer>
<feMerge><feMergeNode in="sh"/><feMergeNode in="k"/>${Array.from({ length: t }, (_, i) => `<feMergeNode in="e${t - 1 - i}"/>`).join('')}<feMergeNode in="face"/></feMerge></filter>`;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  box.innerHTML = `<svg width="0" height="0">${f('steel', 1.4, 5, 3)}${f('steel-s', .7, 2.4, 1)}</svg>`;
  document.body.append(box);
  document.documentElement.classList.add('has-steel');
})();
