// דף הקטלוגים ודף הידע המקצועי: סינון, חיפוש, תמונות בגדול, ופריטים שנוספו מאזור הניהול.
// פריט נשמר במאגר התוכן כ-cat.<מזהה> (קטלוג) או vid.<מזהה> (סרטון), והערך הוא JSON.
(function () {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const okUrl = u => /^(https:\/\/|assets\/|data:image\/)/.test(u || '') ? u : '';
  const ytId = u => (String(u || '').match(/^https:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/) || [])[1] || '';
  const root = $('[data-lib]');
  if (!root) return;
  const kind = root.dataset.lib;

  function items(prefix) {
    const st = (window.LazySite && window.LazySite.state) || {};
    return Object.keys(st).filter(k => k.startsWith(prefix)).sort().reverse().map(k => {
      try { return { id: k.slice(prefix.length), ...JSON.parse(st[k]) }; } catch { return null; }
    }).filter(x => x && x.title);
  }

  function section(name) {
    let s = $$('.lib__sec', root).find(x => x.dataset.cat === name);
    if (s) return s;
    s = el('section', 'lib__sec'); s.dataset.cat = name;
    s.append(el('h2', '', name), el('div', 'lib__grid' + (kind === 'videos' ? ' lib__grid--v' : '')));
    const end = $('.lib__end', root); root.insertBefore(s, end);
    return s;
  }

  function catalogCard(i) {
    const c = el('article', 'lib__card');
    const photos = (i.photos || []).filter(okUrl).map(u => [u, i.title]);
    const cover = okUrl(i.cover) || (photos[0] && photos[0][0]);
    const file = okUrl(i.file);
    if (cover) {
      const b = el(photos.length ? 'button' : file ? 'a' : 'div', 'lib__cover' + (file && !photos.length ? ' lib__cover--file' : ''));
      if (photos.length) { b.type = 'button'; b.dataset.photos = JSON.stringify(photos); b.setAttribute('aria-label', 'תמונות: ' + i.title); }
      else if (file) { b.href = file; b.target = '_blank'; b.rel = 'noopener'; b.setAttribute('aria-label', 'פתיחת הקטלוג: ' + i.title); }
      const im = el('img'); im.src = cover; im.alt = i.title; im.loading = 'lazy'; b.append(im);
      if (photos.length > 1) b.append(el('span', 'lib__count', photos.length + ' תמונות'));
      c.append(b);
    }
    const body = el('div', 'lib__body'); body.append(el('h3', '', i.title));
    if (i.text) body.append(el('p', '', i.text));
    if (file) { const l = el('div', 'lib__links'), a = el('a', '', 'לפתיחת הקטלוג'); a.href = file; a.target = '_blank'; a.rel = 'noopener'; l.append(a); body.append(l); }
    c.append(body);
    return c;
  }

  const poster = i => okUrl(i.cover) || (ytId(i.url) ? `https://i.ytimg.com/vi/${ytId(i.url)}/hqdefault.jpg` : 'assets/106.jpg');
  function videoCard(i) {
    const a = el('a', 'lib__vid'); a.href = 'video.html?v=' + encodeURIComponent(i.id);
    const t = el('span', 'lib__thumb'), im = el('img'); im.src = poster(i); im.alt = ''; im.loading = 'lazy'; t.append(im);
    a.append(t, el('strong', '', i.title));
    return a;
  }

  // ---------- סינון וחיפוש ----------
  const bar = $('.lib__bar', root), find = $('.lib__search', root), none = $('.lib__none', root);
  let on = '';
  function filter() {
    const plain = t => t.replace(/["'״׳”“]/g, '').toLowerCase();
    const words = plain(find ? find.value : '').split(/\s+/).filter(Boolean); let shown = 0;
    $$('.lib__sec', root).forEach(s => {
      let n = 0, top = false;
      $$('.lib__grid > *', s).forEach(c => { const t = plain(c.textContent + ' ' + (c.dataset.k || '')), hit = words.every(w => t.includes(w)); c.hidden = !hit; if (hit) n++;
        const sm = $('summary', c); if (hit && sm && words.length) { const h = plain(sm.textContent + ' ' + (c.dataset.k || '')); if (words.every(w => h.includes(w))) top = true; } });
      if (kind === 'questions') s.style.order = top || !words.length ? 1 : 2; // נושא שהמילה מופיעה בו בשאלה עצמה עולה למעלה
      s.hidden = Boolean(on && s.dataset.cat !== on) || !n; if (!s.hidden) shown++;
    });
    if (none) none.hidden = Boolean(shown);
  }
  function chips() {
    if (!bar) return;
    $$('.lib__chip', bar).forEach(b => b.remove());
    ['', ...$$('.lib__sec', root).map(s => s.dataset.cat)].forEach(c => {
      const b = el('button', 'lib__chip', c || 'הכול'); b.type = 'button'; b.setAttribute('aria-pressed', String(c === on));
      b.addEventListener('click', () => { on = c; $$('.lib__chip', bar).forEach(x => x.setAttribute('aria-pressed', String(x === b))); filter(); });
      find ? bar.insertBefore(b, find) : bar.append(b);
    });
  }
  if (find) find.addEventListener('input', filter);

  // ---------- תמונות בגדול ----------
  let box, list = [], at = 0;
  const show = n => { at = (n + list.length) % list.length; $('img', box).src = list[at][0]; $('img', box).alt = list[at][1]; $('.lib-box__cap', box).textContent = `${list[at][1]} (${at + 1} מתוך ${list.length})`; };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-photos]'); if (!b) return;
    if (!box) {
      box = el('dialog', 'lib-box'); box.setAttribute('aria-label', 'תמונות');
      const row = el('div', 'lib-box__row'), prev = el('button', '', 'הקודמת'), next = el('button', '', 'הבאה'), close = el('button', '', 'סגירה');
      [prev, next, close].forEach(x => { x.type = 'button'; });
      prev.onclick = () => show(at - 1); next.onclick = () => show(at + 1); close.onclick = () => box.close();
      const nav = el('div'); nav.style.cssText = 'display:flex;gap:8px'; nav.append(prev, next, close);
      row.append(el('span', 'lib-box__cap'), nav); box.append(el('img'), row);
      box.addEventListener('click', x => { if (x.target === box) box.close(); });
      box.addEventListener('keydown', x => { if (x.key === 'ArrowLeft') show(at + 1); if (x.key === 'ArrowRight') show(at - 1); });
      document.body.append(box);
    }
    list = JSON.parse(b.dataset.photos); show(Number(b.dataset.at) || 0); box.showModal();
  });

  // ---------- דף של סרטון שנוסף מאזור הניהול ----------
  function watch() {
    const i = items('vid.').find(x => x.id === new URLSearchParams(location.search).get('v'));
    if (!i) { location.replace('knowledge.html'); return; }
    const url = 'https://www.globomobile.co.il/video?v=' + encodeURIComponent(i.id), id = ytId(i.url), desc = i.text || i.title;
    document.title = i.title + ' | Globo-Mobil';
    $('meta[name="description"]').content = desc.slice(0, 155);
    $('link[rel="canonical"]').href = url;
    $('[data-w="title"]').textContent = i.title; $('[data-w="crumb"]').textContent = i.title;
    $('[data-w="text"]').replaceChildren(...desc.split(/\n+/).filter(Boolean).map(t => el('p', '', t)));
    $('.watch').classList.toggle('watch--wide', Boolean(i.wide));
    const p = $('.watch__player');
    if (id) { const f = el('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + id; f.title = i.title; f.allow = 'encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; p.append(f); }
    else if (okUrl(i.url)) { const v = el('video'); v.src = i.url; v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.poster = poster(i); p.append(v); }
    const ld = { '@context': 'https://schema.org', '@type': 'VideoObject', name: i.title, description: desc, thumbnailUrl: new URL(poster(i), location.href).href, uploadDate: i.date, url };
    if (id) ld.embedUrl = 'https://www.youtube.com/embed/' + id; else ld.contentUrl = i.url;
    const s = el('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(ld); document.head.append(s);
    root.hidden = false;
  }

  function fill() {
    if (kind === 'watch') { watch(); return; }
    if (kind === 'projects' || kind === 'project') return;
    items(kind === 'videos' ? 'vid.' : 'cat.').forEach(i => {
      $('.lib__grid', section(i.cat || 'עוד')).prepend(kind === 'videos' ? videoCard(i) : catalogCard(i));
    });
    chips(); filter();
  }
  if (kind !== 'watch') { chips(); filter(); }
  if (window.LazySite && window.LazySite.ready) fill(); else document.addEventListener('site:ready', fill, { once: true });
})();
