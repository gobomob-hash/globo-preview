// גלריית הפרויקטים, תצוגת תמונות בגדול, סרטונים, מספרים וכפתור הוואטסאפ.
// המבנה התלת-ממדי נמצא ב-scene.js. בלי JavaScript, כל התוכן מוצג כרגיל.
document.addEventListener('DOMContentLoaded', () => {
  const R = document.documentElement.dir === 'rtl' ? 1 : -1; // כיוון הקריאה: 1 מימין לשמאל, 1- משמאל לימין
  // תצוגת תמונות בגדול: לחיצה על תמונה בפרויקט פותחת את כל התמונות שלו
  const lb = document.querySelector('.lightbox');
  if (lb) {
    const lbImg = lb.querySelector('img'), lbTitle = lb.querySelector('figcaption b'), lbText = lb.querySelector('figcaption span');
    let pics = [], idx = 0, title = '', lastFocus = null;
    const show = () => {
      const im = pics[idx];
      lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
      lbTitle.textContent = title; lbText.textContent = `${im.alt} · ${idx + 1} ${T('מתוך')} ${pics.length}`;
    };
    // התמונה צומחת מהמקום שבו לחצו, וחוזרת אליו. אפשר לעצור באמצע ולהפוך כיוון
    let from = null, leaving = null;
    const spot = el => {
      const a = el?.getBoundingClientRect(), b = lbImg.getBoundingClientRect();
      if (!a || !a.width || !b.width || a.right < 0 || a.left > innerWidth || a.bottom < 0 || a.top > innerHeight) return 'scale(.92)';
      return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${Math.max(.1, Math.min(1, a.width / b.width))})`;
    };
    const EASE = 'cubic-bezier(.22, 1, .36, 1)';
    const open = (proj, i) => {
      leaving?.forEach(a => a.cancel()); leaving = null;
      pics = [...proj.querySelectorAll('.proj__pics img')]; idx = i; from = proj.querySelector('.proj__main img');
      title = proj.querySelector('h3')?.textContent || '';
      lastFocus = document.activeElement; show(); lbImg.style.transform = '';
      lb.hidden = false; document.body.classList.add('lb-open'); lb.querySelector('.lightbox__close').focus({ preventScroll: true });
      if (window.CALM) return;
      const grow = () => { if (!lb.hidden && !leaving) lbImg.animate([{ transform: spot(from) }, { transform: 'none' }], { duration: 480, easing: EASE }); };
      lb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      if (lbImg.complete && lbImg.naturalWidth) grow(); else lbImg.addEventListener('load', grow, { once: true });
    };
    const close = () => {
      if (lb.hidden || leaving) return;
      const done = () => { leaving = null; lb.hidden = true; lbImg.style.transform = ''; document.body.classList.remove('lb-open'); lastFocus?.focus({ preventScroll: true }); };
      if (window.CALM) { done(); return; }
      const now = getComputedStyle(lbImg).transform;
      lbImg.getAnimations().forEach(a => a.cancel()); lbImg.style.transform = '';
      const to = spot(from);
      leaving = [lbImg.animate([{ transform: now }, { transform: to }], { duration: 300, easing: EASE, fill: 'forwards' }), lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' })];
      const mine = leaving;
      mine[0].finished.then(() => { if (leaving === mine) { done(); mine.forEach(a => a.cancel()); } }).catch(() => {});
    };
    const step = d => { idx = (idx + d + pics.length) % pics.length; show(); };
    document.querySelectorAll('.proj').forEach(proj => {
      proj.querySelectorAll('.proj__pics button').forEach((b, i) => b.addEventListener('click', () => open(proj, i)));
    });
    lb.querySelector('.lightbox__close').addEventListener('click', close);
    // בעברית "הבא" הוא שמאלה
    lb.querySelector('.lightbox__nav--next').addEventListener('click', () => step(1));
    lb.querySelector('.lightbox__nav--prev').addEventListener('click', () => step(-1));
    let swiped = false;
    lb.addEventListener('click', e => { if (e.target === lb && !swiped) close(); });
    document.addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { // המקלדת נשארת בתוך החלון הפתוח
        const b = [...lb.querySelectorAll('button')], at = b.indexOf(document.activeElement);
        e.preventDefault(); b[(at + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
      }
      if (e.key === 'ArrowLeft') step(R);
      if (e.key === 'ArrowRight') step(-R);
    });
    // החלקה: התמונה צמודה לאצבע, והתנופה מחליטה אם עוברים תמונה
    let g = null;
    lb.addEventListener('pointerdown', e => { if (e.target.closest('button') || leaving) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, h: [[e.timeStamp, e.clientX]], on: false }; });
    lb.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      if (!g.on && Math.abs(dx) > 8) { g.on = true; lb.setPointerCapture(g.id); lbImg.getAnimations().forEach(a => a.cancel()); }
      g.h.push([e.timeStamp, e.clientX]); if (g.h.length > 5) g.h.shift();
      if (g.on) lbImg.style.transform = `translateX(${pics.length > 1 ? dx : dx * .3}px)`;
    });
    const drop = e => {
      if (!g || e.pointerId !== g.id) return;
      const s = g; g = null; if (!s.on) return;
      swiped = true; setTimeout(() => { swiped = false; }, 0);
      const dx = e.clientX - s.x, a = s.h[0], b = s.h[s.h.length - 1], v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0;
      const aim = dx + v * .25, turn = pics.length > 1 && e.type === 'pointerup' && Math.abs(aim) > innerWidth * .22 && Math.sign(aim) === Math.sign(dx);
      lbImg.style.transform = '';
      if (window.CALM) { if (turn) step(dx > 0 ? R : -R); return; }
      if (!turn) { lbImg.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 420, easing: EASE }); return; }
      const side = Math.sign(dx);
      lbImg.animate([{ transform: `translateX(${dx}px)`, opacity: 1 }, { transform: `translateX(${side * innerWidth * .7}px)`, opacity: 0 }], { duration: 170, easing: 'linear' }).finished.then(() => {
        step(side > 0 ? R : -R);
        lbImg.animate([{ transform: `translateX(${-side * innerWidth * .35}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
      }).catch(() => {});
    };
    lb.addEventListener('pointerup', drop); lb.addEventListener('pointercancel', drop);
  }

  // הפתיחה המצולמת: גרסה לאורך בטלפון, שמות השלבים לפי הזמן בסרטון, וכהות עדינה בגלילה
  const openBox = document.querySelector('.open'), ov = openBox?.querySelector('video');
  if (ov) {
    const own = 'assets/110.mp4', beats = [...openBox.querySelectorAll('.open__beats li')];
    if (matchMedia('(max-width: 759px)').matches && ov.getAttribute('src') === own) { ov.poster = ov.dataset.phonePoster; ov.src = ov.dataset.phone; }
    const mark = () => {
      // סרטון אחר מאזור הניהול: השלבים לא מתאימים לו
      openBox.querySelector('.open__beats').hidden = ![own, ov.dataset.phone].includes(ov.getAttribute('src'));
      const t = ov.currentTime;
      beats.forEach(b => {
        const a = Number(b.dataset.a), z = Number(b.dataset.b);
        b.classList.toggle('is-on', t >= a && t < z);
        b.firstElementChild.style.setProperty('--f', Math.min(1, Math.max(0, (t - a) / (z - a))).toFixed(3));
      });
      if (!ov.paused) requestAnimationFrame(mark);
    };
    ov.addEventListener('play', () => requestAnimationFrame(mark)); mark();
    const story = document.querySelector('.story');
    const dim = () => {
      const top = story.getBoundingClientRect().top;
      openBox.style.setProperty('--k', window.CALM ? 0 : Math.min(1, Math.max(0, 1 - top / innerHeight)).toFixed(3));
      document.documentElement.classList.toggle('nav-open', top > 60);
    };
    dim(); addEventListener('scroll', dim, { passive: true }); addEventListener('resize', dim);
    if (!window.CALM && 'IntersectionObserver' in window) new IntersectionObserver(es => { if (es[0].isIntersecting && !ov.dataset.hold) ov.play().catch(() => {}); else ov.pause(); }, { threshold: .05 }).observe(openBox.querySelector('.open__stage'));
  }

  // סרטונים קצרים: מתנגנים רק כשהם על המסך, כדי לחסוך גלישה
  const reels = document.querySelectorAll('.reel video');
  const calm = window.CALM;
  if (reels.length && 'IntersectionObserver' in window && !calm) {
    const vio = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting && !en.target.dataset.hold) en.target.play().catch(() => {}); else en.target.pause();
    }), { threshold: 0.4 });
    reels.forEach(v => vio.observe(v));
  } else {
    reels.forEach(v => { v.controls = true; });
  }

  // סרטון הבית האמיתי: מתחיל בלחיצה, עם קול ועם פקדים
  const hv = document.querySelector('.house video'), hp = document.querySelector('.house__play');
  if (hv && hp) {
    hp.addEventListener('click', () => { hv.controls = true; hv.play().catch(() => {}); hv.focus(); });
    hv.addEventListener('play', () => { hp.hidden = true; });
    hv.addEventListener('ended', () => { hp.hidden = false; hv.controls = false; hv.load(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (!es[0].isIntersecting) hv.pause(); }).observe(hv);
  }

  // כפתורי עצירה וקול. סרטון שהגולש עצר לא מתחיל שוב לבד
  const ICON = { pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5l11 7-11 7z"/>', off: '<path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/>', on: '<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>' };
  const face = (b, icon, label) => { b.setAttribute('aria-label', label); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[icon]}</svg>`; };
  const button = (host, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vbtn ' + cls; host.append(b); return b; };
  document.querySelectorAll(calm ? '.open__video' : '.open__video, .reel video, .field__video').forEach(v => {
    const b = button(v.closest('.open__stage, .reel, .field__stage'), 'vbtn--play');
    const sync = () => face(b, v.paused ? 'play' : 'pause', v.paused ? T('הפעלת הסרטון') : T('עצירת הסרטון'));
    b.addEventListener('click', () => { if (v.paused) { delete v.dataset.hold; v.play().catch(() => {}); } else { v.dataset.hold = '1'; v.pause(); } });
    v.addEventListener('play', sync); v.addEventListener('pause', sync); sync();
  });

  // הסיורים בבתים: סרטון אחד מתנגן בכל פעם, וכשהוא נגמר עוברים לבא
  const rail = document.querySelector('.tours');
  if (rail) {
    const vids = [...rail.querySelectorAll('video')], sound = [];
    let at = 0, held = calm, seen = false, muted = true;
    const start = i => {
      at = i;
      vids.forEach((v, k) => { if (k !== i) v.pause(); v.closest('.tour').classList.toggle('is-on', k === i); });
      vids[i].muted = muted;
      vids[i].play().catch(() => {});
    };
    const center = i => { const r = vids[i].getBoundingClientRect(), b = rail.getBoundingClientRect(); rail.scrollBy({ left: r.left + r.width / 2 - b.left - b.width / 2, behavior: calm ? 'auto' : 'smooth' }); };
    vids.forEach((v, i) => {
      const host = v.parentElement, name = host.nextElementSibling.querySelector('strong');
      v.controls = false;
      const p = button(host, 'vbtn--play'), s = button(host, 'vbtn--sound');
      sound.push(() => face(s, muted ? 'off' : 'on', muted ? T('הפעלת הקול') : T('השתקה'))); sound[i]();
      const sync = () => face(p, v.paused ? 'play' : 'pause', (v.paused ? T('הפעלת הסיור: ') : T('עצירת הסיור: ')) + name.textContent);
      const toggle = () => { held = !v.paused; if (held) v.pause(); else start(i); };
      p.addEventListener('click', toggle); v.addEventListener('click', toggle);
      s.addEventListener('click', () => { muted = !muted; sound.forEach(f => f()); held = false; start(i); });
      v.addEventListener('play', sync); v.addEventListener('pause', sync); sync();
      v.addEventListener('ended', () => { v.load(); if (i < vids.length - 1) { start(i + 1); center(i + 1); } else held = true; });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => {
      seen = es[0].isIntersecting;
      if (seen && !held) start(at); else if (!seen) vids[at].pause();
    }, { threshold: .35 }).observe(rail);
  }

  // פרויקטים: סינון לפי קטגוריה, חצים וגרירה בעכבר
  const track = document.querySelector('.projects');
  if (track) {
    const buttons = document.querySelectorAll('.filter'), cards = [...track.querySelectorAll('.proj')];
    const count = document.querySelector('.projects-nav__count');
    const update = () => { const n = cards.filter(c => !c.classList.contains('is-hidden')).length; count.textContent = n === 1 ? T('פרויקט אחד') : `${n} ${T('פרויקטים')}`; };
    update();
    buttons.forEach(btn => btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      buttons.forEach(b => { b.classList.toggle('is-on', b === btn); b.setAttribute('aria-pressed', b === btn); });
      cards.forEach(c => c.classList.toggle('is-hidden', f !== 'all' && c.dataset.cat !== f));
      track.scrollTo({ left: 0 });
      update();
    }));
    // בעברית "הבא" הוא שמאלה, ולכן הגלילה שלילית
    document.querySelectorAll('.projects-nav button').forEach(b => b.addEventListener('click', () => {
      track.scrollBy({ left: -R * Number(b.dataset.dir) * track.clientWidth * .7, behavior: calm ? 'auto' : 'smooth' });
    }));
    // הגרירה בעכבר נמצאת ב-apple.js
  }

  // מספרים: ריבוע לכל 100 מ"ר, לפי המספר שכתוב באתר
  const area = document.querySelector('.stats__field');
  if (area) {
    const num = document.querySelector('[data-edit="stats.1.num"]');
    const draw = () => {
      const n = Math.min(4000, Math.round(Number(num.textContent.replace(/\D/g, '')) / 100));
      const cols = innerWidth < 760 ? 26 : 40, rows = Math.ceil(n / cols);
      let d = '';
      for (let i = 0; i < n; i++) d += `M${i % cols + .12} ${Math.floor(i / cols) + .12}h.76v.76h-.76z`;
      area.innerHTML = `<svg viewBox="0 0 ${cols} ${rows}"><path d="${d}"/></svg>`;
    };
    draw();
    new MutationObserver(draw).observe(num, { childList: true, characterData: true, subtree: true });
    matchMedia('(max-width: 759px)').addEventListener('change', draw);
    if ('IntersectionObserver' in window) new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { area.classList.add('in'); o.disconnect(); } }), { threshold: .25 }).observe(area);
    else area.classList.add('in');
  }

  // כפתור הוואטסאפ הצף מופיע רק אחרי שגוללים מעבר לפתיחה, כדי לא להסתיר אותה
  const wa = document.querySelector('.wa-float');
  if (wa) {
    const onScroll = () => wa.classList.toggle('is-shown', document.querySelector('.field').getBoundingClientRect().top < window.innerHeight * .5);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // סרטון הרחפן: החלון נפתח למסך מלא תוך כדי גלילה, והסרטון נטען רק כשמתקרבים אליו
  const field = document.querySelector('.field');
  if (field) {
    const v = field.querySelector('video');
    const grow = () => {
      const r = field.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (innerHeight * .55 - r.top) / (innerHeight * 1.05)));
      field.style.setProperty('--k', calm ? 1 : k.toFixed(4));
    };
    grow();
    window.addEventListener('scroll', grow, { passive: true });
    window.addEventListener('resize', grow);
    if (!calm && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !v.dataset.hold) v.play().catch(() => {}); else v.pause(); }), { rootMargin: '30% 0px' }).observe(field);
    } else v.controls = true;
    v.addEventListener('error', () => { v.hidden = true; }, true);
  }

  // הנקודות החשובות: כרטיסים עם מעבר אוטומטי, נקודות ועצירה
  const hls = document.querySelector('.hls');
  if (hls) {
    const items = [...hls.children], dots = document.querySelector('.hls__dots'), play = document.querySelector('.hls__play');
    let at = 0, on = !calm, seen = false, timer = 0;
    const paint = () => [...dots.children].forEach((d, k) => { d.classList.toggle('is-on', k === at); d.setAttribute('aria-current', String(k === at)); });
    const arm = () => {
      clearTimeout(timer);
      dots.classList.toggle('is-playing', on && seen);
      play.classList.toggle('is-paused', !on);
      play.setAttribute('aria-label', on ? T('עצירת המעבר האוטומטי') : T('הפעלת המעבר האוטומטי'));
      if (on && seen) timer = setTimeout(() => { if (at === items.length - 1) { on = false; arm(); } else go(at + 1); }, 5000);
    };
    const go = k => {
      const c = items[k].getBoundingClientRect(), b = hls.getBoundingClientRect();
      hls.scrollBy({ left: c.left + c.width / 2 - b.left - b.width / 2, behavior: calm ? 'auto' : 'smooth' });
      at = k; paint(); arm();
    };
    items.forEach((_, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${T('נקודה')} ${k + 1} ${T('מתוך')} ${items.length}`); b.innerHTML = '<i></i>'; b.addEventListener('click', () => go(k)); dots.append(b); });
    play.addEventListener('click', () => { on = !on; if (on && at === items.length - 1) go(0); else arm(); });
    // גלילה ידנית מעדכנת את הנקודה, ומחזיקה את המעבר האוטומטי
    let idle = 0;
    hls.addEventListener('scroll', () => { clearTimeout(idle); idle = setTimeout(() => {
      const mid = hls.getBoundingClientRect().left + hls.clientWidth / 2;
      const near = items.map(c => { const r = c.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); });
      const k = near.indexOf(Math.min(...near)); if (k !== at) { at = k; paint(); arm(); }
    }, 140); }, { passive: true });
    paint(); arm();
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; arm(); }, { threshold: .5 }).observe(hls);
  }

  // המשפט הגדול נדלק מילה אחרי מילה
  const say = document.querySelector('.say__text');
  if (say && !calm) {
    let words = [];
    const split = () => { const w = say.textContent.trim().split(/\s+/); say.replaceChildren(...w.flatMap(x => { const e = document.createElement('span'); e.textContent = x; return [e, ' ']; })); words = [...say.children]; };
    const light = () => {
      if (!words.length || !words[0].isConnected) split();
      const r = say.getBoundingClientRect(), k = (innerHeight * .82 - r.top) / (r.height + innerHeight * .3);
      words.forEach((w, i) => { w.style.opacity = Math.min(1, Math.max(.16, (k * (words.length + 3) - i) / 3)); });
    };
    setTimeout(light, 300);
    window.addEventListener('scroll', light, { passive: true });
  }

  // מעל האזור השחור גם התפריט שחור (בפתיחה scene.js מחליט)
  const black = document.querySelector('.section--dark'), story = document.querySelector('.story');
  if (black) window.addEventListener('scroll', () => {
    if (story.getBoundingClientRect().bottom > 0) return;
    const r = black.getBoundingClientRect();
    document.documentElement.classList.toggle('nav-dark', r.top < 30 && r.bottom > 30);
  }, { passive: true });
});
