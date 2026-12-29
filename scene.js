// המבנה התלת-ממדי: נבנה בקוד, בלי קבצי מודל.
// אותו מבנה מופיע פעמיים: בסיפור הפתיחה (נשלט על ידי הגלילה) וברמות הגימור (נשלט על ידי הכפתורים).
// אם הדפדפן לא תומך בתלת-ממד, האתר עובר לתצוגה רגילה עם תמונה (המחלקה no3d).
document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const story = document.querySelector('.story');
  const stage = document.querySelector('.story__stage');
  const showroom = document.querySelector('.showroom');
  if (!story || !stage) return;
  const T = window.THREE;
  const calm = window.CALM;

  let renderer;
  try {
    if (!T) throw new Error('three');
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    root.classList.add('no3d');
    return;
  }

  const canvas = renderer.domElement;
  canvas.className = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  renderer.toneMapping = 7 /* Neutral */; renderer.toneMappingExposure = 1.04;

  const scene = new T.Scene();
  // שמיים לתאורה ולהשתקפויות בזכוכית, מצוירים בקוד
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 256);
    [[0, '#5d8fc9'], [.34, '#a9c8e6'], [.49, '#f3efe6'], [.51, '#b9ad98'], [1, '#7d7362']].forEach(([a, k]) => sky.addColorStop(a, k));
    g.fillStyle = sky; g.fillRect(0, 0, 512, 256);
    g.filter = 'blur(7px)'; g.fillStyle = 'rgb(255 255 255 / .85)';
    [[60, 84, 60, 9], [150, 60, 80, 11], [280, 90, 70, 8], [390, 66, 90, 12], [470, 96, 50, 7]].forEach(([x, y, w, h]) => { g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); });
    const t = new T.CanvasTexture(c); t.mapping = 303 /* Equirectangular */; t.colorSpace = T.SRGBColorSpace;
    scene.environment = t; scene.environmentIntensity = .8;
  }
  const camera = new T.PerspectiveCamera(28, 1, 1, 420);

  // ---------- עזרים ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  // ערך לפי נקודות ציון: [[מיקום, ערך], ...]
  const kf = (p, keys) => {
    if (p <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        const [a, va] = keys[i - 1], [b, vb] = keys[i];
        return va + (vb - va) * smooth((p - a) / (b - a));
      }
    }
    return keys[keys.length - 1][1];
  };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const tex = (w, h, metersX, metersY, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(1 / metersX, 1 / metersY);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  // חומר מצולם: צבע אחיד עד שהצילום נטען, ואז הצילום עצמו. הקבצים הוכנו מצילומי השטח שלנו
  const photo = (file, metersX, metersY, color) => {
    const t = tex(4, 4, metersX, metersY, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); });
    const img = new Image();
    img.onload = () => { t.dispose(); t.image = img; t.needsUpdate = true; };
    img.src = `assets/${file}`;
    return t;
  };

  // ---------- חומרים ----------
  const clip = new T.Plane(new T.Vector3(0, -1, 0), 50);
  const clipped = { clippingPlanes: [clip], clipShadows: true };
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .85, ...o });
  const bmat = (color, o = {}) => std(color, { ...clipped, side: T.DoubleSide, ...o });

  const texRibs = tex(256, 64, 1, 1, (g, w, h) => {
    g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d3d9e2'; g.fillRect(0, 0, 5, h); g.fillRect(w / 2, 0, 5, h);
  });
  // טיח בז' עם קווי חיבור עדינים בין הפאנלים, כמו במיצד
  const texBeige = photo('132.jpg', 2.42, 2.42, '#b8aa9a');
  const texSolar = tex(128, 192, 1, 1, (g, w, h) => {
    g.fillStyle = '#1a2436'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3d4b63'; for (let i = 1; i < 4; i++) g.fillRect(i * w / 4, 0, 1, h); for (let i = 1; i < 8; i++) g.fillRect(0, i * h / 8, w, 1);
    g.strokeStyle = '#c3cad3'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
  });
  const texWool = tex(256, 256, .9, .9, (g, w, h) => {
    g.fillStyle = '#b39a58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.strokeStyle = `rgb(${rnd() > .5 ? '222 202 140' : '104 84 40'} / ${.1 + rnd() * .25})`;
      const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 18 - 9, y + rnd() * 6 - 3); g.stroke();
    }
  });
  const texSiding = tex(64, 256, 1, 1, (g, w, h) => {
    g.fillStyle = '#dcd6ca'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b9b1a1'; for (let i = 0; i < 5; i++) g.fillRect(0, i * h / 5, w, 5);
  });
  const texStone = photo('131.jpg', 3, 2, '#d2c6b0'); // אבן מסותתת, מהקיר בצילומים
  const texWood = photo('130.jpg', 1, .385, '#a8794f'); // פסי עץ, מצילום של חיפוי שלנו
  const texParquet = tex(512, 512, 2, 2, (g, w, h) => {
    g.fillStyle = '#8f6238'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 12; r++) for (let c = -1; c < 3; c++) {
      g.fillStyle = `hsl(${29 + rnd() * 5} 42% ${54 + rnd() * 12}%)`;
      g.fillRect(c * 200 + (r % 3) * 66, r * h / 12 + 1, 198, h / 12 - 2);
    }
  });
  const texTile = tex(256, 256, 1.2, 1.2, (g, w, h) => {
    g.fillStyle = '#b8bcc2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eceae6';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(i * w / 2 + 2, j * h / 2 + 2, w / 2 - 4, h / 2 - 4);
  });
  const texPvc = tex(64, 64, 1, 1, (g, w, h) => { g.fillStyle = '#b9bec6'; g.fillRect(0, 0, w, h); });
  const texGlow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,190,90,.75)'); r.addColorStop(.5, 'rgba(255,170,60,.22)'); r.addColorStop(1, 'rgba(255,160,40,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  })();

  const M = {
    clad: bmat(0xffffff, { map: texBeige, bumpMap: texBeige, bumpScale: 1.6, roughness: .95 }),
    surround: bmat(0xb3a594, { roughness: .9 }), grill: bmat(0x24282c, { roughness: .5 }), pipe: bmat(0xe6e6e2, { roughness: .45 }),
    panel10: bmat(0xffffff, { map: texRibs }), wool: bmat(0xffffff, { map: texWool, roughness: 1 }), gypsum: bmat(0xd0675c),
    inner: bmat(0xf6f4ef),
    trim: bmat(0x1b2a47, { roughness: .6 }),
    steel: bmat(0x3d4145, { roughness: .55, metalness: .3 }),
    wood: bmat(0xffffff, { map: texWood, bumpMap: texWood, bumpScale: 2.6, roughness: .55 }),
    floor: bmat(0xffffff, { map: texParquet }),
    roof: bmat(0xeef0f1, { roughness: .42 }),
    solar: bmat(0xffffff, { map: texSolar, roughness: .16, metalness: .35 }), frame: bmat(0xe9e4dc, { roughness: .6 }), shutter: bmat(0xffffff, { roughness: .5 }), glassy: bmat(0xbfd6e2, { roughness: .2 }),
    glass: bmat(0x3a4f68, { roughness: .04, metalness: .6, envMapIntensity: 1.8, transparent: true, opacity: .52, emissive: 0xffb545, emissiveIntensity: 0, depthWrite: false }),
    door: bmat(0x6a5a4c, { roughness: .45 }),
    cab: bmat(0xfafafa), counter: bmat(0x4d4a48, { roughness: .4 }), wall2: bmat(0xe6e2da),
    bed: bmat(0x3b588c), sofa: bmat(0xd4a43c), oak: bmat(0xb98a55), white: bmat(0xffffff, { roughness: .4 }),
    lamp: new T.MeshStandardMaterial({ color: 0xf6f3ec, emissive: 0xffa030, emissiveIntensity: 0, clippingPlanes: [clip] })
  };
  // הקיר לא נקי ואחיד: מעט אבק למטה, צל מתחת לגג וכתמי גוון גדולים
  const NOISE = `
    float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
    float fb(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 3.) * .3 + vn(p * 4.3 + 9.) * .15; }`;
  const inject = (mat, code) => {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;${NOISE}`).replace('#include <map_fragment>', code);
    };
    mat.customProgramCacheKey = () => code;
    return mat;
  };
  const WEATHER = `#include <map_fragment>
    { float y = vAt.y - .3, n = fb(vec2(vAt.x + vAt.z, y) * 1.3);
      float dust = smoothstep(.75, 0., y - n * .35) * .5;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.78, .66, .52), dust);
      diffuseColor.rgb *= (1. - .3 * smoothstep(2.05, 2.6, y)) * (.93 + .14 * n); }`;
  inject(M.clad, WEATHER);
  const lineMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const roofLineMat = lineMat.clone(), thinMat = lineMat.clone(); // thinMat: שלד ופנים, בקו חלש

  const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const addLines = (mesh, mat = lineMat) => {
    const l = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 25), mat);
    l.userData.line = true;
    mesh.add(l);
    return mesh;
  };
  const box = (parent, w, h, d, x, y, z, mat, lines = true, lm = thinMat) => {
    const m = shadow(new T.Mesh(new T.BoxGeometry(w, h, d), mat));
    m.position.set(x, y + h / 2, z);
    if (lines) addLines(m, lm);
    parent.add(m);
    return m;
  };

  // ---------- המבנה: בית של 100 מ"ר ממיצד, "משטח כפול, רחוב עליון" ----------
  // המידות, הפתחים, השיפוע והחדרים מתוך סט התוכניות (07-08.2025). הגוון, התריסים והפאנלים מתמונות השטח.
  // הבית מיוצר ומובל בשני חצאים לאורך, שמתחברים בקו הרכס: דרומי (z חיובי, פונה למצלמה) וצפוני.
  const L = 12.1, W = 8.4, HW = W / 2, FY = .3; // אורך, רוחב, רוחב של חצי, גובה הרצפה מהקרקע
  const D = W / 2, E = L / 2, TILT = Math.atan(.35 / 4.4);
  const under = z => 2.53 + (4.4 - Math.abs(z)) * .35 / 4.4; // תחתית הגג: רכס 3.03, שוליים 2.68, פחות עובי הפאנל
  const HS = under(D), HR = under(0);
  const house = new T.Group(); scene.add(house);
  const swing = new T.Group(); house.add(swing);
  const SIDES = [1, -1]; // 1 דרום, -1 צפון
  const halves = SIDES.map(() => { const g = new T.Group(); swing.add(g); return g; });
  const [south, north] = halves;
  const small = new T.Group(); swing.add(small); // הבית של 50 מ"ר, מפורט בהמשך

  // בסיס ורצפה לכל חצי
  [...halves, small].forEach((g, i) => {
    const s = SIDES[i] || 1;
    [.12, 2.1, 4.05].forEach(z => box(g, L, .18, .14, 0, 0, s * z, M.steel));
    for (let k = 0; k < 9; k++) box(g, .1, .1, HW - .1, -5.8 + k * 1.45, .08, s * HW / 2, M.steel);
    box(g, L - .2, .12, HW - .12, 0, .18, s * HW / 2, M.steel, false);
    const fl = shadow(new T.Mesh(new T.PlaneGeometry(L - .3, HW - .15), M.floor));
    fl.rotation.x = -Math.PI / 2; fl.position.set(0, FY + .012, s * (HW - .15) / 2); g.add(fl);
    const pos = fl.geometry.attributes.position, uv = fl.geometry.attributes.uv; // משבצות במידות אמיתיות, רציפות בין החצאים
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k), pos.getY(k) - fl.position.z);
  });

  // קיר: שלוש שכבות עם פתחים (פנים, בידוד, חיפוי). הגובה יכול להשתנות משמאל לימין לפי השיפוע
  const panel = (x0, x1, y0, y1, holes, thick, mat, z) => {
    const s = new T.Shape();
    s.moveTo(x0, 0); s.lineTo(x1, 0); s.lineTo(x1, y1); s.lineTo(x0, y0); s.closePath();
    holes.forEach(([a, b, lo, hi]) => {
      const p = new T.Path();
      p.moveTo(a, lo); p.lineTo(a, hi); p.lineTo(b, hi); p.lineTo(b, lo); p.closePath();
      s.holes.push(p);
    });
    const m = shadow(new T.Mesh(new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }), mat));
    m.position.set(0, FY, z);
    return m;
  };
  // פתח: [שמאל, ימין, תחתית, עליון, סוג]. סוג: door דלת, shut חלון עם תריס הזזה, ריק זכוכית בלבד
  const opening = (g, [x0, x1, y0, y1, kind], z) => {
    const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, t = .07;
    const bar = (bw, bh, x, y, d = .13) => box(g, bw, bh, d, x, y, z, M.frame, false);
    bar(w + .1, t, cx, FY + y1 - .02); bar(t, h, x0, FY + y0); bar(t, h, x1, FY + y0);
    if (kind === 'door') {
      box(g, w - .06, h - .03, .06, cx, FY + y0 + .01, z, M.door, false);
      [.35, .7, 1.05, 1.4, 1.75].forEach(y => box(g, w - .34, .018, .02, cx - .06, FY + y, z + .026, M.steel, false));
      box(g, .035, .9, .035, x1 - .17, FY + .65, z + .1, M.pipe, false); [.72, 1.46].forEach(y => box(g, .03, .03, .1, x1 - .17, FY + y, z + .06, M.pipe, false)); box(g, .05, .12, .03, x1 - .1, FY + 1.02, z + .04, M.pipe, false);
      return;
    }
    bar(w + .16, t, cx, FY + y0 - .05, .2); // אדן
    const rim = (bw, bh, x, y) => box(g, bw, bh, .05, x, y, z + .035, M.surround, false);
    rim(w + .34, .11, cx, FY + y1 + .05); rim(w + .34, .11, cx, FY + y0 - .16); rim(.11, h + .1, x0 - .115, FY + y0 - .05); rim(.11, h + .1, x1 + .115, FY + y0 - .05);
    const n = w > 1 ? 2 : 1;
    for (let i = 1; i < n; i++) bar(.05, h, x0 + w * i / n, FY + y0);
    const pane = new T.Mesh(new T.PlaneGeometry(w - .06, h - .04), M.glass);
    pane.position.set(cx, FY + (y0 + y1) / 2, z); g.add(pane);
    if (kind === 'shut') for (let y = y0 + .05; y < y1 - .05; y += .085) {
      const s = box(g, w / 2 - .06, .07, .02, x0 + w / 4 + .01, FY + y, z + .055, M.shutter, false); s.rotation.x = .5;
    }
  };
  // half: החצי שאליו שייך הקיר. cz: מרכז הקיר לעומק. join: הצד שמתחבר לחצי השני, שם השכבות מגיעות עד הקצה
  const wall = (half, len, depth, rotY, h0, h1, holes, cz = 0, join = 0) => {
    const g = new T.Group(); g.rotation.y = rotY; g.position.z = cz; half.add(g);
    // מבחוץ פנימה: שליכט, פנל 10, צמר סלעים, גבס אדום כפול. הצד הפנימי של הגבס צבוע
    const [outer, panel10, wool, gyp1, gyp2] = [0, 1, 2, 3, 4].map(() => { const l = new T.Group(); g.add(l); return l; });
    const layer = (trim, thick, mat, z) => {
      const x0 = -len / 2 + (join < 0 ? 0 : trim), x1 = len / 2 - (join > 0 ? 0 : trim), y = x => h0 + (h1 - h0) * (x / len + .5);
      return panel(x0, x1, y(x0), y(x1), holes, thick, mat, z);
    };
    outer.add(addLines(layer(0, .02, M.clad, depth)));
    panel10.add(layer(.02, .095, M.panel10, depth - .1));
    wool.add(layer(.1, .045, M.wool, depth - .15));
    gyp1.add(layer(.14, .013, M.gypsum, depth - .166));
    gyp2.add(layer(.16, .013, M.gypsum, depth - .182), layer(.16, .005, M.inner, depth - .188));
    holes.forEach(h => opening(outer, h, depth - .02));
    return { g, outer, layers: [outer, panel10, wool, gyp1, gyp2] };
  };
  const KITCHEN = [-4.06, -2.91, 1.2, 2.1, 'shut'], BATHS = [[.51, 1.21, 1.5, 2.1], [2.21, 2.91, 1.5, 2.1]];
  const RIGHT = Math.PI / 2, C = HW / 2;
  const frontStd = [wall(south, L, D, 0, HS, HS, [KITCHEN, ...BATHS, [3.96, 5.11, 1.2, 2.1, 'shut']])];
  const frontWide = [wall(south, L, D, 0, HS, HS, [KITCHEN, ...BATHS, [3.55, 5.5, .2, 2.2]])];
  const sideStd = [wall(south, HW, E, RIGHT, HS, HR, [[.06, 1.26, 1.05, 2.1, 'shut']], C, 1), wall(north, HW, E, RIGHT, HR, HS, [[-1.3, -.1, 1.05, 2.1, 'shut']], -C, -1)];
  const sideWide = [wall(south, HW, E, RIGHT, HS, HR, [[-1.2, 1.4, .2, 2.2]], C, 1), wall(north, HW, E, RIGHT, HR, HS, [[-1.4, 1.2, .2, 2.2]], -C, -1)];
  const back = wall(north, L, D, Math.PI, HS, HS, [[1.82, 4.32, .02, 2.1], [-2.12, -.82, 1.05, 2.1, 'shut'], [-5.19, -3.89, 1.05, 2.1, 'shut']]);
  const leftS = wall(south, HW, E, -RIGHT, HR, HS, [[-.7, .8, 1.05, 2.1, 'shut']], C, -1);
  const leftN = wall(north, HW, E, -RIGHT, HS, HR, [[-1.2, .3, 1.05, 2.1, 'shut'], [1.05, 2.05, .02, 2.1, 'door']], -C, 1);
  // ---------- בית של 50 מ"ר: "משטח אחד, רחוב עליון" ----------
  // לפי סט התוכניות (19.08.2025): 12.10 על 4.20, שיפוע אחד מ-3.03 בצפון ל-2.68 בדרום. אותן צירים כמו בחצי הדרומי
  const SK = [-3.94, -2.74, 1.2, 2.1, 'shut'], SB = [1.11, 1.91, 1.5, 2.1];
  const sFrontStd = wall(small, L, D, 0, HS, HS, [SK, SB, [3.33, 4.73, 1.2, 2.1, 'shut']]);
  const sFrontWide = wall(small, L, D, 0, HS, HS, [SK, SB, [3.05, 5, .2, 2.2]]);
  const sSideStd = wall(small, HW, E, RIGHT, HS, HR, [[.1, 1.3, 1.05, 2.1, 'shut']], C);
  const sSideWide = wall(small, HW, E, RIGHT, HS, HR, [[-1.2, 1.4, .2, 2.2]], C);
  const sBack = wall(small, L, 0, Math.PI, HR, HR, [[1.34, 3.84, .02, 2.1], [4.55, 5.55, .02, 2.1, 'door']]);
  const sLeft = wall(small, HW, E, -RIGHT, HR, HS, [[-.65, .85, 1.05, 2.1, 'shut']], C);
  const smallWalls = [sFrontStd, sFrontWide, sSideStd, sSideWide, sBack, sLeft];
  const walls = [...frontWide, ...frontStd, ...sideWide, ...sideStd, back, leftS, leftN, ...smallWalls];
  // גופי תאורה, לפי החזיתות
  const lampOn = (w, x, y, depth) => box(w.outer, .2, .14, .12, x, FY + y, depth + .08, M.lamp, false);
  [...frontWide, ...frontStd].forEach(w => [-5.05, -1.2, 3.43].forEach(x => lampOn(w, x, 2.24, D)));
  [4.92, 1.22, -3].forEach(x => lampOn(back, x, 2.24, D));
  [sideWide[1], sideStd[1]].forEach(w => lampOn(w, -1.95, 2.5, E));
  lampOn(leftN, 1.55, 2.38, E);
  [sFrontStd, sFrontWide].forEach(w => [-5, -.82, 2.6].forEach(x => lampOn(w, x, 2.24, D)));
  [2.35, -2.58].forEach(x => lampOn(sBack, x, 2.5, 0));
  // מה שיש על כל בית אמיתי: מזגנים, ארון חשמל, מרזבים וצינורות
  const tube = (parent, rad, h, x, y, z, mat, flat = false) => {
    const m = shadow(new T.Mesh(new T.CylinderGeometry(rad, rad, h, 18), mat)); if (flat) m.rotation.x = Math.PI / 2;
    m.position.set(x, flat ? y : y + h / 2, z); parent.add(m); return m;
  };
  const aircon = (g, x, y, z) => {
    box(g, .86, .58, .32, x, y, z + .2, M.white, false); box(g, .9, .03, .36, x, y + .57, z + .2, M.pipe, false);
    tube(g, .235, .02, x - .1, y + .3, z + .365, M.grill, true); tube(g, .05, .03, x - .1, y + .3, z + .372, M.white, true);
    for (let i = -3; i < 4; i++) box(g, Math.sqrt(1 - (i / 4) ** 2) * .46, .009, .02, x - .1, y + .3 + i * .058, z + .372, M.pipe, false);
    [-.3, .3].forEach(k => box(g, .04, .05, .42, x + k, y - .05, z + .2, M.steel, false));
  };
  const cabinet = (g, x, y, z) => { box(g, .42, .56, .15, x, y, z + .08, M.pipe, false); box(g, .36, .5, .02, x, y + .03, z + .16, M.white, false); tube(g, .022, y - FY, x, FY - .1, z + .05, M.pipe); };
  aircon(leftS.outer, 1.42, 1.72, E); aircon(sLeft.outer, 1.42, 1.72, E); aircon(back.outer, -3, .62, D);
  [...frontStd, ...frontWide].forEach(w => { cabinet(w.outer, -5.35, 1.25, D); [1.55, 1.7].forEach(x => tube(w.outer, .04, .95, x, .05, D + .05, M.pipe)); });
  cabinet(leftN.outer, .62, 1.4, E); [sFrontStd, sFrontWide].forEach(w => cabinet(w.outer, -5.35, 1.25, D));
  [...frontStd, ...frontWide, back, sFrontStd, sFrontWide].forEach(w => [-6, 6].forEach(x => { tube(w.outer, .042, HS + .08, x, .22, D + .07, M.pipe); [.7, 2].forEach(y => box(w.outer, .12, .03, .1, x, y, D + .05, M.steel, false)); }));
  // חיפוי עץ: רק ברמות הגימור הגבוהות
  const woodPanels = [...frontWide, ...frontStd, sFrontStd, sFrontWide].map(w => {
    const g = new T.Group(); w.outer.add(g);
    for (let i = 0; i < 3; i++) box(g, .84, HS, .05, -2.3 + i * .84, FY, D + .035, M.wood, false);
    return g;
  });

  // פנים הבית, לפי תכנית ההעמדה. המספרים הם מידות מהשרטוט, ו-plan ממיר אותם למטרים ומחלק בין שני החצאים
  const insides = halves.map(h => { const g = new T.Group(); h.add(g); return g; });
  let into = insides;
  const F = FY + .02, MID = 544.5;
  const plan = (x0, x1, y0, y1, h, base, mat, lines = true) => {
    if (y0 < MID - 2 && y1 > MID + 2) { plan(x0, x1, y0, MID, h, base, mat, lines); plan(x0, x1, MID, y1, h, base, mat, lines); return; }
    const k = 81, cy = (y0 + y1) / 2;
    box(into[cy > MID ? 0 : 1], (x1 - x0) / k, h, (y1 - y0) / k, ((x0 + x1) / 2 - 858) / k, F + base, (cy - MID) / k, mat, lines);
  };
  [[836, 847, 217, 465], [847, 1033, 455, 465], [1100, 1114, 455, 465], [1104, 1114, 217, 478], [1104, 1114, 540, 567], [1104, 1114, 620, 650], [1104, 1114, 706, 872],
    [1114, 1336, 543, 553], [874, 885, 465, 535], [836, 889, 535, 545], [944, 1021, 535, 545], [1010, 1021, 465, 535], [780, 896, 628, 638], [957, 1104, 628, 638],
    [836, 847, 638, 872], [1013, 1024, 638, 750], [978, 1013, 738, 750], [966, 978, 738, 872], [516, 526, 820, 872]].forEach(a => plan(...a, 2.42, 0, M.wall2));
  // סלון
  plan(387, 462, 225, 418, .42, 0, M.sofa); plan(462, 516, 225, 303, .42, 0, M.sofa); plan(387, 402, 225, 418, .8, 0, M.sofa, false); plan(402, 516, 225, 239, .8, 0, M.sofa, false);
  plan(670, 750, 317, 478, .05, .72, M.white); plan(703, 717, 340, 354, .72, 0, M.counter, false); plan(703, 717, 440, 454, .72, 0, M.counter, false);
  const chair = (x, y, dx, dy, mat) => {
    plan(x - 16, x + 16, y - 16, y + 16, .45, 0, mat, false);
    if (dx) plan(x + dx * 14 - 3, x + dx * 14 + 3, y - 16, y + 16, .88, 0, mat, false); else plan(x - 16, x + 16, y + dy * 14 - 3, y + dy * 14 + 3, .88, 0, mat, false);
  };
  [349, 397, 446].forEach(y => { chair(658, y, -1, 0, M.counter); chair(762, y, 1, 0, M.counter); });
  chair(710, 302, 0, -1, M.counter); chair(710, 493, 0, 1, M.counter);
  plan(813, 836, 222, 443, 2, 0, M.oak);
  // מטבח
  plan(593, 698, 649, 742, .05, .72, M.oak); plan(638, 652, 688, 702, .72, 0, M.counter, false);
  [626, 667].forEach(x => chair(x, 640, 0, -1, M.bed)); [678, 718].forEach(y => chair(582, y, -1, 0, M.bed));
  plan(577, 834, 824, 871, .86, 0, M.cab); plan(788, 834, 724, 824, .86, 0, M.cab); plan(527, 577, 822, 871, .9, 0, M.cab);
  plan(577, 834, 822, 871, .05, .86, M.white, false); plan(786, 834, 722, 822, .05, .86, M.white, false); plan(529, 575, 824, 869, .02, .9, M.counter, false);
  plan(684, 760, 832, 862, .02, .91, M.steel, false); plan(626, 820, 847, 871, .7, 1.5, M.oak, false);
  plan(783, 834, 650, 716, 1.8, 0, M.counter);
  // שירותי אורחים, חדר אמבטיה ויחידת הורים
  const vanity = (...a) => { plan(...a, .8, 0, M.oak); plan(...a, .05, .8, M.white, false); };
  const tub = (x0, x1, y0, y1) => { plan(x0, x1, y0, y1, .5, 0, M.white); plan(x0 + 9, x1 - 9, y0 + 8, y1 - 8, .02, .49, M.glassy, false); };
  vanity(839, 873, 467, 533); plan(965, 1008, 486, 515, .42, 0, M.white);
  vanity(848, 885, 640, 735); plan(856, 897, 757, 787, .42, 0, M.white); tub(848, 965, 809, 871); plan(971, 1012, 690, 737, .85, 0, M.white);
  vanity(1025, 1049, 640, 737); plan(979, 1027, 768, 797, .42, 0, M.white); tub(979, 1103, 817, 871);
  // חדרי שינה. head: הצד של הכרית, 1- צפון, 1 דרום
  const bed = (x0, x1, y0, y1, head) => {
    plan(x0, x1, y0, y1, .28, 0, M.oak); plan(x0 + 2, x1 - 2, y0 + 2, y1 - 2, .18, .28, M.white, false);
    const [a, b, q, w] = head > 0 ? [y0 + 2, y1 - 50, y1 - 34, y1 - 8] : [y0 + 50, y1 - 2, y0 + 8, y0 + 34];
    plan(x0 + 1, x1 - 1, a, b, .05, .45, M.bed, false); plan(x0 + 12, x1 - 12, q, w, .1, .46, M.white, false);
  };
  bed(849, 921, 219, 371, -1); plan(849, 959, 398, 453, .75, 0, M.white); plan(1057, 1103, 219, 363, 2.1, 0, M.cab);
  bed(1261, 1334, 219, 371, -1); plan(1189, 1335, 494, 542, 2.1, 0, M.cab);
  bed(1116, 1201, 708, 870, 1); bed(1249, 1334, 708, 870, 1); plan(1190, 1335, 554, 602, 2.1, 0, M.cab);
  // פנים הבית של 50 מ"ר. המידות מתוכנית ההעמדה שלו, ו-q מעביר אותן לקנה המידה של plan
  const sIn = new T.Group(); small.add(sIn); into = [sIn];
  const qx = x => (x - 252) / 118.3 * 81 + 858 - 6.05 * 81, qy = y => (y - 416) / 118.3 * 81 + MID;
  const q = (x0, x1, y0, y1, ...o) => plan(qx(x0), qx(x1), qy(y0), qy(y1), ...o);
  [[879, 1040, 545, 558], [1134, 1342, 545, 558], [1328, 1342, 532, 545], [962, 976, 558, 894], [1210, 1224, 558, 894], [484, 497, 800, 894]].forEach(a => q(...a, 2.42, 0, M.wall2));
  q(976, 988, 707, 802, 1.2, 0, M.wall2);
  q(272, 315, 435, 575, .9, 0, M.oak);
  q(282, 468, 776, 892, .42, 0, M.sofa); q(282, 468, 868, 892, .8, 0, M.sofa, false);
  q(497, 662, 492, 586, .05, .72, M.white); [520, 640].forEach(x => q(x - 8, x + 8, 531, 547, .72, 0, M.counter, false));
  [543, 614].forEach(x => { chair(qx(x), qy(476), 0, -1, M.counter); chair(qx(x), qy(604), 0, 1, M.counter); });
  q(497, 962, 823, 894, .86, 0, M.cab); q(890, 962, 677, 823, .86, 0, M.cab);
  q(497, 962, 820, 894, .05, .86, M.white, false); q(887, 962, 675, 820, .05, .86, M.white, false);
  q(499, 571, 826, 890, .02, .91, M.counter, false); q(734, 850, 832, 880, .02, .91, M.steel, false); q(650, 933, 859, 894, .7, 1.5, M.oak, false);
  q(881, 958, 570, 668, 1.8, 0, M.counter);
  vanity(qx(976), qx(1034), qy(565), qy(700)); q(988, 1050, 732, 776, .42, 0, M.white); tub(qx(976), qx(1208), qy(804), qy(892)); q(1151, 1210, 560, 630, .85, 0, M.white);
  q(1452, 1664, 436, 507, 2.1, 0, M.cab); [[1275, 1398], [1495, 1618]].forEach(([a, b]) => bed(qx(a), qx(b), qy(655), qy(892), 1));
  q(1403, 1490, 727, 889, .6, 0, M.oak); q(1409, 1484, 733, 883, .04, .58, M.white, false);

  const bulbs = [[-3.6, 1.8], [4.5, 2.3], [-3.2, -2], [3.2, -2.6]].map(([x, z]) => {
    const i = z > 0 ? 0 : 1, p = new T.PointLight(0xffb95e, 0, 8, 1.7); p.position.set(x, FY + 2.1, z); halves[i].add(p);
    box(insides[i], .22, .08, .22, x, FY + 2.36, z, M.lamp, false);
    return p;
  });
  [[-4, 1.7], [-1.5, 1.7], [1.2, 2.6], [4.2, 2.1]].forEach(([x, z]) => {
    const p = new T.PointLight(0xffb95e, 0, 8, 1.7); p.position.set(x, FY + 2.1, z); small.add(p); bulbs.push(p);
    box(sIn, .22, .08, .22, x, FY + 2.36, z, M.lamp, false);
  });

  // גג: שני שיפועים לבנים של 8%, 12.50 על 8.80, אחד לכל חצי
  const roofs = [...halves, small].map(h => { const g = new T.Group(); h.add(g); return g; });
  const onRoof = (i, w, h, d, x, z, lift, mat, lines = false) => {
    const m = box(roofs[i], w, h, d, x, FY + under(z) + lift, (SIDES[i] || 1) * z, mat, lines, roofLineMat); m.rotation.x = (SIDES[i] || 1) * TILT; return m;
  };
  roofs.forEach((g, i) => {
    onRoof(i, 12.5, .15, 4.4, 0, 2.2, 0, M.roof, true);
    onRoof(i, 12.5, .2, .05, 0, 4.4, -.05, M.roof);
    [-6.25, 6.25].forEach(x => onRoof(i, .05, .2, 4.4, x, 2.2, -.05, M.roof));
    for (let k = 0; k < 41; k++) onRoof(i, .05, .035, 4.36, -6.1 + k * .305, 2.2, .15, M.roof);
    if (i === 2) { onRoof(i, 12.5, .2, .05, 0, .02, -.05, M.roof); return; } // בתוכנית של 50 יש רק קולט ודוד
    const cols = i ? 10 : 6;
    [1.2, 3.2].forEach(z => { for (let k = 0; k < cols; k++) onRoof(i, 1.12, .04, 1.9, -5.4 + k * 1.18, z, .22, M.solar, true); });
  });
  // קולט ודוד שמש
  [0, 2].forEach(i => {
  onRoof(i, 1.9, .08, 1.0, 4.73, 3.5, .5, M.solar, true).rotation.x = .7;
  [3.93, 5.53].forEach(x => onRoof(i, .05, .55, .05, x, 3.15, .15, M.steel));
    const t = shadow(new T.Mesh(new T.CylinderGeometry(.27, .27, 1.35, 20), M.white));
    t.rotation.z = Math.PI / 2; t.position.set(4.73, FY + under(2.6) + .5, 2.6); roofs[i].add(addLines(t, roofLineMat));
  });

  // כבלים של המנוף: לכל חצי קורת הרמה אדומה משלו
  const rig = new T.Group(); house.add(rig);
  const cableMat = std(0x2a2d33), hookMat = std(0xb3372a, { roughness: .5 });
  const rigs = SIDES.map(s => {
    const g = new T.Group(); rig.add(g);
    const cable = (a, b, r = .025) => {
      const d = new T.Vector3().subVectors(b, a);
      const m = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), cableMat);
      m.position.copy(a).addScaledVector(d, .5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      m.castShadow = true; g.add(m);
    };
    const c0 = s * HW / 2, apex = new T.Vector3(0, 8.4, c0);
    [.25, 3.95].forEach(z => {
      const end = new T.Vector3(0, 7.2, s * z);
      [-3.4, 3.4].forEach(x => cable(new T.Vector3(x, FY + under(z) + .1, s * z), end));
      cable(end, apex);
    });
    cable(apex, new T.Vector3(0, 40, c0), .05);
    box(g, .22, .24, 3.9, 0, 7.12, c0, hookMat, false); box(g, .3, .45, .3, 0, 8.3, c0, hookMat, false);
    return g;
  });

  // ---------- משאית ----------
  const truck = new T.Group(); scene.add(truck);
  const tNavy = std(0x14233f), tWhite = std(0xe3e6e8, { roughness: .28 }), tGold = std(0xd4a43c), tRub = std(0x20242c), tGlass = std(0x18222e, { roughness: .06, metalness: .5 }), tSteel = std(0xa9aeb3, { roughness: .35, metalness: .7 }), tRed = std(0xa81f1a, { roughness: .3 }), tLight = std(0xf2f5f8, { roughness: .1, metalness: .3 });
  box(truck, 13, .22, 2.5, .3, .95, 0, tNavy, false);
  box(truck, 13, .08, 2.54, .3, .98, 0, tGold, false).scale.y = .6;
  box(truck, 15.4, .2, 1.0, -.9, .7, 0, tRub, false);
  {
    const p = new T.Shape(); [[-9.12, .55], [-9.2, 1.35], [-9.12, 1.95], [-8.86, 3.02], [-8.55, 3.38], [-6.95, 3.5], [-6.82, 3.3], [-6.82, .75]].forEach(([x, y], i) => { if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath();
    const cab = shadow(new T.Mesh(new T.ExtrudeGeometry(p, { depth: 2.3, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 3 }), tWhite)); cab.position.z = -1.15; truck.add(cab);
    const tilt = Math.atan(.26 / 1.07), shield = box(truck, .05, .98, 2.12, -9.03, 1.98, 0, tGlass, false); shield.rotation.z = -tilt;
    [1, -1].forEach(z => {
      box(truck, 1.0, .72, .03, -8.1, 2.12, z * 1.225, tGlass, false); box(truck, .02, 1.75, .02, -7.52, 1.1, z * 1.225, tRub, false); box(truck, .16, .03, .04, -7.68, 1.86, z * 1.235, tRub, false);
      box(truck, .12, .56, .24, -8.98, 2.12, z * 1.44, tRub, false); box(truck, .06, .04, .26, -8.94, 2.6, z * 1.3, tRub, false);
      box(truck, .08, .2, .42, -9.24, .98, z * .92, tLight, false); box(truck, 1.32, .1, .4, -8.2, 1.1, z * 1.06, tRub, false);
      const tank = shadow(new T.Mesh(new T.CylinderGeometry(.3, .3, 1.3, 18), tSteel)); tank.rotation.z = Math.PI / 2; tank.position.set(-6.75, .72, z * .95); truck.add(tank);
      box(truck, 9.4, .05, .05, 1.2, .74, z * 1.2, tSteel, false); for (let k = 0; k < 9; k++) box(truck, .05, .24, .05, -3.4 + k * 1.1, .74, z * 1.2, tSteel, false);
      box(truck, .06, .14, .3, 7.02, .92, z * 1.02, tRed, false); box(truck, 3.7, .05, .42, 4.8, 1.07, z * 1.05, tRub, false);
    });
    box(truck, .05, .78, 1.7, -9.23, 1.15, 0, tRub, false); for (let k = 0; k < 5; k++) box(truck, .03, .035, 1.6, -9.27, 1.22 + k * .14, 0, tSteel, false);
    box(truck, .16, .34, 2.36, -9.2, .5, 0, tSteel, false); box(truck, .4, .1, 2.0, -8.5, 3.42, 0, tWhite, false);
  }
  const wheels = [];
  [-8.2, -5.4, 3.6, 4.8, 6].forEach(x => [-1.05, 1.05].forEach(z => {
    const w = shadow(new T.Mesh(new T.CylinderGeometry(.5, .5, .34, 32), tRub)); w.rotation.x = Math.PI / 2; w.position.set(x, .5, z);
    [[.3, .36, tSteel], [.2, .37, tRub], [.11, .42, tSteel]].forEach(([q, h, m]) => w.add(new T.Mesh(new T.CylinderGeometry(q, q, h, 24), m)));
    for (let k = 0; k < 8; k++) { const b = new T.Mesh(new T.CylinderGeometry(.022, .022, .4, 6), tSteel); b.position.set(Math.cos(k * .785) * .25, 0, Math.sin(k * .785) * .25); w.add(b); }
    truck.add(w); wheels.push(w);
  }));
  const dashes = new T.Group(); scene.add(dashes);
  const dashMat = new T.MeshBasicMaterial({ color: 0x14233f, transparent: true, opacity: 0 });
  for (let i = 0; i < 22; i++) {
    const d = new T.Mesh(new T.PlaneGeometry(1.7, .13), dashMat); d.rotation.x = -Math.PI / 2; d.position.set(i * 3.4 - 37, .01, 5.7); dashes.add(d);
  }

  // ---------- סביבה: עצים, מדרגה ואור על הקרקע ----------
  const garden = new T.Group(); scene.add(garden);
  const trunk = std(0x71675a, { roughness: 1 }), stone = std(0xcfc6b4);
  // עלווה: מאות אשכולות עלים קטנים על צורת הצמרת, במקום כדורים חלקים
  const texLeaf = tex(256, 256, 1, 1, (g, w, h) => {
    for (let i = 0; i < 230; i++) {
      const a = rnd() * 6.3, d = Math.sqrt(rnd()) * 104;
      g.save(); g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); g.rotate(rnd() * 6.3);
      g.fillStyle = `hsl(${72 + rnd() * 20} ${14 + rnd() * 16}% ${26 + rnd() * 30}%)`; g.beginPath(); g.ellipse(0, 0, 11, 3, 0, 0, 7); g.fill(); g.restore();
    }
  });
  const foliage = std(0xe9ecd8, { map: texLeaf, alphaTest: .45, side: T.DoubleSide, roughness: .95 });
  const crown = (() => {
    const pos = [], nor = [], uv = [], o = new T.Group(), q = new T.Vector3(), n = new T.Vector3();
    [[.1, 2.3, 0, .82], [.78, 1.9, .3, .6], [-.72, 2.02, -.35, .66], [.15, 1.8, -.8, .55], [-.3, 1.72, .74, .5]].forEach(([x, y, z, r]) => {
      for (let i = 0; i < 170; i++) {
        n.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
        const d = r * (.45 + rnd() * .68), w = .13 + rnd() * .12;
        o.position.set(x + n.x * d, y + n.y * d * .82, z + n.z * d); o.rotation.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3); o.updateMatrix();
        [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { q.set(a * w, b * w, 0).applyMatrix4(o.matrix); pos.push(q.x, q.y, q.z); nor.push(n.x, n.y * .7 + .3, n.z); uv.push((a + 1) / 2, (b + 1) / 2); });
      }
    });
    const g = new T.BufferGeometry();
    [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]].forEach(([k, v, c]) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), c)));
    return g;
  })();
  const tree = (x, z, s) => {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rnd() * 6; g.userData.s = s; garden.add(g);
    [[0, 0, .07, .13, 1.7, 0], [.16, 1.35, .035, .06, .9, -.45], [-.15, 1.3, .035, .06, .9, .42]].forEach(([a, b, r0, r1, h, t]) => {
      const m = shadow(new T.Mesh(new T.CylinderGeometry(r0, r1, h, 8), trunk)); m.position.set(a, b + h / 2, 0); m.rotation.z = t; g.add(m);
    });
    g.add(shadow(new T.Mesh(crown, foliage)));
  };
  tree(9.6, -7.4, 1.3); tree(9.6, -1.6, 1.5); tree(3.2, 8.4, 1.3); tree(9.6, 3.8, 1.2); tree(-4.4, 9.4, 1);
  const ground = new T.Group(); garden.add(ground);
  [[-9.2, -.7], [-10.1, -.4]].forEach(([x, z]) => box(ground, .65, .05, 1.1, x, 0, z, stone, false));
  // מרפסת עץ ופרגולה, לפי סרטון הרחפן ממיצד. הן לא מופיעות בתוכנית, ולכן המידות משוערות
  const deck = new T.Group(); scene.add(deck);
  {
    const boards = [0xc08a55, 0xb57f4c, 0xc99561].map(k => std(k)), beam = std(0x6e4628);
    const Z0 = -4.24, Z1 = -7.5, X0 = -8.1, X1 = 6.05, row = (x0, x1, z, i) => box(deck, x1 - x0, .05, .15, (x0 + x1) / 2, .24, z, boards[i % 3], false);
    for (let z = Z1 + .08, i = 0; z < Z0; z += .163, i++) row(X0, X1, z, i);
    for (let z = Z0 + .1, i = 0; z < 4.2; z += .163, i++) row(X0, -E - .06, z, i);
    box(deck, X1 - X0, .18, .06, (X0 + X1) / 2, .07, Z1, beam, false);
    box(deck, .06, .18, 4.2 - Z1, X0, .07, (4.2 + Z1) / 2, beam, false);
    for (let i = 0; i < 6; i++) box(deck, .14, 2.5, .14, X1 - .1 - i * 2.4, 0, Z1 + .15, beam, false);
    box(deck, 12.5, .18, .1, .05, 2.5, Z1 + .15, beam, false);
    box(deck, 12.1, .16, .06, 0, 2.5, -4.27, beam, false);
    for (let x = -5.95; x < 6.1; x += .74) box(deck, .06, .15, 3.45, x, 2.68, -5.98, beam, false);
    box(deck, .5, .15, 1.6, -8.36, 0, -.55, boards[1], false);
  }
  // מרפסת לבית של 50, מול הדלת והוויטרינה בצפון. לא מופיעה בתוכנית, ולכן גם כאן המידות משוערות
  const deckS = new T.Group(); scene.add(deckS);
  {
    const boards = [0xc08a55, 0xb57f4c, 0xc99561].map(k => std(k)), beam = std(0x6e4628), Z0 = -2.14, Z1 = -5.2, X0 = -6.05, X1 = -.7, cx = (X0 + X1) / 2, w = X1 - X0;
    for (let z = Z1 + .08, i = 0; z < Z0; z += .163, i++) box(deckS, w, .05, .15, cx, .24, z, boards[i % 3], false);
    box(deckS, w, .18, .06, cx, .07, Z1, beam, false); [X0, X1].forEach(x => box(deckS, .06, .18, Z0 - Z1, x, .07, (Z0 + Z1) / 2, beam, false));
    [X0 + .1, cx, X1 - .1].forEach(x => box(deckS, .14, 2.5, .14, x, 0, Z1 + .15, beam, false));
    box(deckS, w + .3, .18, .1, cx, 2.5, Z1 + .15, beam, false); box(deckS, w + .1, .16, .06, cx, 2.5, -2.17, beam, false);
    for (let i = 0; i < 8; i++) box(deckS, .06, .15, 3.25, X0 + .08 + i * (w - .16) / 7, 2.68, -3.75, beam, false);
    box(deckS, 1.6, .15, .5, -5, 0, Z1 - .26, boards[1], false);
  }
  const glowMat = new T.MeshBasicMaterial({ map: texGlow, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const glows = [[-3.6, 5.8, 7, 5], [3.8, 5.8, 8, 5], [-7.8, 0, 5, 8], [-3, -6, 8, 5]].map(([x, z, w, d]) => {
    const g = new T.Mesh(new T.PlaneGeometry(w, d), glowMat); g.rotation.x = -Math.PI / 2; g.position.set(x, z === -6 ? .31 : .02, z); g.userData.z = z; scene.add(g); return g;
  });

  const shade = new T.ShadowMaterial({ color: 0x14233f, opacity: .22 });
  const plane = new T.Mesh(new T.PlaneGeometry(160, 160), shade); plane.rotation.x = -Math.PI / 2; plane.receiveShadow = true; scene.add(plane);

  // ---------- הנוף: שמיים, גבעות וקרקע מצילומי השטח שלנו ----------
  const world = new T.Group(), rocks = new T.Group(); scene.add(world, rocks);
  const drop = (file, rad, y0, h, turns, order) => {
    const m = new T.Mesh(new T.CylinderGeometry(rad, rad, h, 64, 1, true), new T.MeshBasicMaterial({ map: photo(file, 1 / turns, 1, 'rgb(0 0 0 / 0)'), transparent: true, opacity: 0, depthWrite: false, side: 1 /* מבפנים */, toneMapped: false }));
    m.material.map.wrapT = 1001 /* בלי חזרה לגובה */;
    m.position.y = y0 + h / 2; m.renderOrder = order; world.add(m); return m;
  };
  const skyDrop = drop('133.webp', 170, -4, 74, 4, -4), hills = drop('128.webp', 150, -9, 17.5, 8, -3);
  const land = new T.Mesh(new T.PlaneGeometry(300, 300), inject(std(0xffffff, { map: photo('129.jpg', 1, 1, '#c9b18c'), roughness: 1, transparent: true, depthWrite: false }), `
    { vec2 u = vAt.xy; float r = length(u), n = fb(u * .11), k = fb(u * .16 + 7.);
      vec3 a = texture2D(map, u * vec2(.36, .42)).rgb, b = texture2D(map, mat2(.8, .6, -.6, .8) * u * .15 + .3).rgb;
      vec3 c = mix(a, b, smoothstep(.38, .62, n)) * (.8 + .4 * fb(u * .7));
      c = mix(c, c * vec3(.6, .7, .4), smoothstep(.46, .66, k) * smoothstep(8., 18., r) * .85);
      c = mix(c, vec3(.27, .235, .16), smoothstep(22., 100., r) * .7);
      diffuseColor.rgb *= c * vec3(.8, .79, .77); diffuseColor.a *= 1. - smoothstep(48., 112., r); }`));
  land.rotation.x = -Math.PI / 2; land.renderOrder = -2; land.receiveShadow = true; world.add(land);
  {
    const small = innerWidth < 760, rockMat = std(0xcfc0a6, { roughness: .95 }), rock2 = std(0xb79f80, { roughness: .95 });
    const spot = (lo, hi) => { let x, z; do { const a = rnd() * 6.283, d = lo + (hi - lo) * Math.pow(rnd(), .7); x = Math.cos(a) * d; z = Math.sin(a) * d; } while (Math.abs(z) < 6.6 + (x < 7 && z < 0 ? 2 : 0)); return [x, z]; };
    for (let i = 0; i < (small ? 170 : 420); i++) {
      const big = i % 8 === 0, g = new T.IcosahedronGeometry(1, big ? 1 : 0), q = g.attributes.position, s = big ? .16 + rnd() * .3 : .04 + rnd() * .11, sd = rnd() * 50;
      for (let k = 0; k < q.count; k++) { const f = .78 + .4 * Math.abs(Math.sin(q.getX(k) * 5.1 + sd) * Math.cos(q.getY(k) * 4.3 + sd * 2) + .4 * Math.sin(q.getZ(k) * 7.7 + sd)); q.setXYZ(k, q.getX(k) * f, q.getY(k) * f, q.getZ(k) * f); }
      g.computeVertexNormals();
      const m = shadow(new T.Mesh(g, rnd() > .35 ? rockMat : rock2)), [x, z] = spot(7, big ? 34 : 26);
      m.position.set(x, s * .18, z); m.scale.set(s * (1 + rnd() * .6), s * (.55 + rnd() * .3), s); m.rotation.y = rnd() * 6; rocks.add(m);
    }
    for (let i = 0; i < (small ? 9 : 26); i++) { // שיחים נמוכים
      const m = shadow(new T.Mesh(crown, foliage)), [x, z] = spot(11, 40), s = .2 + rnd() * .22;
      m.position.set(x, -s * 1.1, z); m.scale.set(s * 1.3, s, s * 1.3); m.rotation.y = rnd() * 6; rocks.add(m);
    }
  }
  let worldOn = 0;
  const setWorld = (o, n = 0) => {
    worldOn = o; world.visible = o > .01; rocks.visible = o > .05; rocks.scale.y = Math.max(.001, o);
    skyDrop.material.opacity = o * (1 - .93 * n); hills.material.opacity = o; hills.material.color.setRGB(1 - .9 * n, 1 - .87 * n, 1 - .78 * n);
    land.material.opacity = o;
  };

  // צל מגע רך מתחת לבית, רק ב"אצלך במגרש": בלעדיו הבית נראה מרחף מעל התמונה
  const texSoft = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), d = g.createImageData(128, 128), side = t => { const q = clamp(Math.min(t, 127 - t) / 20, 0, 1); return smooth(q); };
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) d.data[(y * 128 + x) * 4 + 3] = 255 * side(x) * side(y);
    g.putImageData(d, 0, 0);
    return new T.CanvasTexture(c);
  })();
  const contact = [[0, 0, 15, 11.2], [-1, -4.2, 17, 9.5]].map(([x, z, w, d]) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: 0x000000, map: texSoft, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); m.visible = false; scene.add(m); return m;
  });

  // ---------- איחוד חלקים: פחות פעולות ציור, תנועה חלקה גם במחשב בלי כרטיס מסך ----------
  const bake = (list, attrs) => {
    const out = new T.BufferGeometry();
    const parts = list.map(({ geo, m }) => { const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m); return g; });
    attrs.forEach(([name, size]) => {
      const total = parts.reduce((n, g) => n + g.attributes[name].array.length, 0);
      const arr = new Float32Array(total); let o = 0;
      parts.forEach(g => { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; });
      out.setAttribute(name, new T.BufferAttribute(arr, size));
    });
    return out;
  };
  const merge = (group, keep = []) => {
    const solids = new Map(), lines = new Map(), put = (map, k, v) => { if (!map.has(k)) map.set(k, []); map.get(k).push(v); };
    [...group.children].forEach(c => {
      if (!c.isMesh || keep.includes(c)) return;
      c.updateMatrix();
      put(solids, c.material, { geo: c.geometry, m: c.matrix });
      c.children.forEach(l => { if (l.isLineSegments) put(lines, l.material, { geo: l.geometry, m: c.matrix }); });
      group.remove(c);
    });
    solids.forEach((list, mat) => {
      const m = shadow(new T.Mesh(bake(list, [['position', 3], ['normal', 3], ['uv', 2]]), mat));
      if (mat === M.glass || mat === M.lamp) m.castShadow = false;
      group.add(m);
    });
    lines.forEach((list, mat) => group.add(new T.LineSegments(bake(list, [['position', 3]]), mat)));
  };
  walls.forEach(w => merge(w.outer));
  [...woodPanels, ...insides, sIn, ...roofs, ...rigs, ...halves, small, ground, deck, deckS].forEach(g => merge(g));
  merge(rocks); merge(truck, wheels);
  // משאית לכל חצי
  const own = truck.children.map(m => wheels.includes(m)), truck2 = truck.clone(); scene.add(truck2);
  truck2.children.forEach((m, i) => { if (own[i]) wheels.push(m); });
  garden.children.forEach(g => { if (g !== ground) merge(g); });

  // ---------- תאורה ----------
  const hemi = new T.HemisphereLight(0xffffff, 0xc9d3e4, 2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff3dc, 2); sun.position.set(-10, 13, 13); sun.castShadow = true;
  const phone = innerWidth < 760;
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, near: 1, far: 60 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 2.5;
  scene.add(sun);
  const dayC = new T.Color(0xfff6e8), nightC = new T.Color(0x8fb0ff);

  const setNight = n => {
    hemi.intensity = .34 - .1 * n; scene.environmentIntensity = .62 - .5 * n;
    sun.intensity = 3.7 - 3.2 * n;
    sun.color.copy(dayC).lerp(nightC, n);
    bulbs.forEach(b => { b.intensity = 22 * n; });
    M.lamp.emissiveIntensity = 1.1 * n;
    M.glass.emissiveIntensity = .5 * n;
    M.glass.opacity = .52 - .12 * n;
  };
  const looks = {
    story: { clad: texBeige, wide: false, wood: false, floor: texTile },
    0: { clad: texBeige, wide: false, wood: false, floor: texPvc },
    1: { clad: texSiding, wide: false, wood: true, floor: texTile },
    2: { clad: texStone, wide: true, wood: true, floor: texParquet }
  };
  let lookNow = null;
  const setLook = k => {
    if (lookNow === k) return;
    lookNow = k;
    const l = looks[k];
    M.clad.map = M.clad.bumpMap = l.clad; M.clad.roughness = .85; M.floor.map = l.floor;
    [...frontWide, ...sideWide, sFrontWide, sSideWide].forEach(w => { w.g.visible = l.wide; });
    [...frontStd, ...sideStd, sFrontStd, sSideStd].forEach(w => { w.g.visible = !l.wide; });
    woodPanels.forEach(w => { w.visible = l.wood; });
  };
  // החלפה בין הבתים. הבית של 50 בנוי בצירים של החצי הדרומי, ולכן מזיזים אותו למרכז
  small.position.z = -HW / 2;
  const setSize = (m, decks) => {
    const is50 = m === 50;
    halves.forEach(h => { h.visible = !is50; }); small.visible = is50;
    rigs[1].visible = !is50; if (is50) rigs[0].position.set(0, 0, -HW / 2);
    deck.visible = decks > .01 && !is50; deckS.visible = decks > .01 && is50;
    deck.scale.y = deckS.scale.y = Math.max(.001, decks);
    glows.forEach(g => { g.position.z = g.userData.z * (is50 ? .64 : 1); });
  };
  const explode = (e, open) => walls.forEach(w => w.layers.forEach((l, i) => {
    l.position.z = [2.6, 1.85, 1.1, .3, 0][i] * e;
    if (i === 2 || i === 3) l.visible = open; // בידוד וגבס חיצוני: מציירים רק כשרואים אותם
  }));
  // חתך בקיר הקדמי: כל שכבה מתחילה ימינה יותר מזו שמאחוריה, וכך רואים את כולן
  const CUT = [1.7, -.6, -2.6, -5.3], cuts = CUT.map(() => new T.Plane(new T.Vector3(1, 0, 0), 50)), cutMeshes = [];
  frontStd[0].layers.slice(0, 4).forEach((l, i) => l.traverse(m => {
    if (!m.material) return;
    const cut = m.material.clone(); cut.clippingPlanes = [clip, cuts[i]]; cut.onBeforeCompile = m.material.onBeforeCompile; cut.customProgramCacheKey = m.material.customProgramCacheKey;
    cutMeshes.push({ m, base: m.material, cut });
  }));
  let cutOn = false;
  const section = e => {
    const on = e > .01;
    if (on !== cutOn) { cutOn = on; cutMeshes.forEach(({ m, base, cut }) => { if (on) cut.opacity = base.opacity; m.material = on ? cut : base; }); }
    cuts.forEach((pl, i) => { pl.constant = -(-6.4 + (CUT[i] + 6.4) * e); });
  };
  // המרחק בין שני החצאים בזמן ההובלה: gap לכל צד, lag לאורך
  const part = (gap, lag) => SIDES.forEach((s, i) => {
    halves[i].position.set(i * lag, 0, s * gap); rigs[i].position.copy(halves[i].position);
  });
  const liftRoof = (y, on) => roofs.forEach(g => { g.position.y = y; g.visible = on; });
  const setLines = (o, roofO) => {
    thinMat.opacity = o * .3; thinMat.visible = o > .01;
    lineMat.opacity = o; roofLineMat.opacity = roofO;
    lineMat.visible = o > .01; roofLineMat.visible = roofO > .01;
  };

  const aim = (az, el, dist, tx, ty) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    camera.position.set(tx + Math.sin(a) * Math.cos(e) * dist, ty + Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist);
    camera.lookAt(tx, ty, 0);
  };

  // איכות מסתגלת: אם המכשיר איטי, הרזולוציה של הדגם יורדת מעט במקום שהתנועה תקפוץ
  let quality = 1, slow = 0, last = 0, frames = 0;
  const pace = ms => {
    const dt = ms - last; last = ms;
    if (dt > 250 || document.hidden) return;
    slow += (dt - slow) * .06;
    if (++frames > 45 && slow > 24 && quality > .55) { quality -= .15; frames = 0; slow = 16; vw = 0; }
  };
  let host = null, vw = 0, vh = 0, lastP = -1;
  const mount = el => {
    if (host !== el) { el.prepend(canvas); host = el; vw = 0; }
    const w = el.clientWidth, h = el.clientHeight;
    if (w === vw && h === vh) return;
    vw = w; vh = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
  };

  // ---------- הסיפור שבפתיחה: שישה מצבים, 0 עד 5 ----------
  const panels = [...stage.querySelectorAll('.panel')];
  const ticks = [...stage.querySelectorAll('.progress i')];
  const tagsBox = stage.querySelector('.tags');
  const tags = [...stage.querySelectorAll('.tags span')];
  const anchors = [[0, 5.7, 0], [3.4, .8, 6.8], [.05, 1.9, 6.1], [-1.7, .9, 5.2], [-4.7, 1.9, 4.4]].map(a => new T.Vector3(...a));
  const SKY = [[11, 11, 14], [11, 11, 14], [11, 11, 14], [11, 11, 14], [11, 11, 14], [11, 11, 14]]; // שחור הבמה
  const v = new T.Vector3();

  const drawStory = (p, time) => {
    mount(stage); sunAt(78);
    setLook('story');
    const mobile = vw / vh < .95;
    const night = kf(p, [[0, .72], [.55, .1], [1, 0], [4.35, 0], [4.95, 1]]);
    setNight(night);

    house.position.set(0, kf(p, [[0, 0], [3.05, 0], [3.5, 2.6], [3.7, 2.6], [3.92, 1.17], [4.1, 1.17], [4.4, 2.7], [4.55, 2.7], [4.95, 0]]), 0);
    const hung = kf(p, [[0, 0], [3.1, 0], [3.4, 1], [3.75, 1], [3.95, 0], [4.12, .6], [4.4, 1], [4.7, 1], [4.98, 0]]);
    swing.rotation.z = calm ? 0 : Math.sin(time * .9) * .012 * hung;
    swing.rotation.y = calm ? 0 : Math.sin(time * .5) * .035 * hung;
    rig.rotation.copy(swing.rotation);
    rig.position.y = kf(p, [[0, 24], [3.1, 24], [3.32, 0], [3.88, 0], [3.98, 24], [4.04, 24], [4.18, 0], [4.93, 0], [5, 24]]);
    rig.visible = rig.position.y < 22;

    // הציור הטכני: המישור החותך יורד, והקווים נשארים
    clip.constant = kf(p, [[.25, 14], [.85, -.1], [1.2, -.1], [1.85, 1.75], [2.2, 1.75], [2.6, 12]]);
    setLines(kf(p, [[.2, 0], [.6, .9], [1.3, .9], [1.9, .3], [2.25, .3], [2.6, 0]]), kf(p, [[.2, 0], [.6, .9], [1.15, .9], [1.5, 0]]));
    liftRoof(kf(p, [[1.1, 0], [1.7, 3], [2.4, 3], [2.8, 2.3], [3.1, 2.3], [3.38, 0]]), !(p > 1.72 && p < 2.28));
    const apart = kf(p, [[3.4, 0], [3.6, 1], [4.5, 1], [4.85, 0]]);
    part(1.4 * apart, 3 * apart);
    const wallOpen = kf(p, [[2.3, 0], [2.85, 1], [3.1, 1], [3.36, 0]]);
    explode(wallOpen, p > .2 && p < 3.4); section(wallOpen);

    truck.position.x = kf(p, [[3.3, 40], [3.7, 0], [4.32, 0], [4.7, -52]]);
    truck.position.z = HW / 2 + 1.4;
    truck2.position.set(truck.position.x + 3, 0, -truck.position.z);
    truck.visible = truck2.visible = p > 3.3 && p < 4.7;
    const roll = calm ? 0 : time * 5 * kf(p, [[3.85, 0], [3.95, 1], [4.1, 1], [4.2, 0]]);
    wheels.forEach(w => { w.rotation.y = roll + truck.position.x; });
    dashMat.opacity = 0;
    dashes.visible = dashMat.opacity > .01;
    dashes.position.x = (time * (calm ? 0 : 4.5)) % 3.4;

    const grow = kf(p, [[4.45, 0], [4.95, 1]]);
    garden.visible = grow > .01;
    garden.children.forEach((g, i) => g.scale.setScalar(Math.max(.001, (g.userData.s || 1) * clamp(grow * 1.5 - i * .08, 0, 1))));
    const built = kf(p, [[4.7, 0], [4.98, 1]]); setSize(100, built);
    glowMat.opacity = .55 * kf(p, [[4.7, 0], [5, 1]]);
    setWorld(kf(p, [[.12, 1], [.55, 0], [3.4, 0], [3.7, 1]]), night);
    shade.opacity = (1 - worldOn) * kf(p, [[0, .2], [.7, 0], [1.4, 0], [2, .3], [3, .16], [4, .2], [5, .45]]);

    const f = Math.max(1, 1.25 / camera.aspect) * (mobile ? .84 : 1);
    aim(
      kf(p, [[0, -36], [1, 24], [2, 0], [3, -34], [4, -18], [4.5, -40], [5, -122]]) + (calm ? 0 : Math.sin(time * .25) * 1.2),
      kf(p, [[0, 8], [1, 15], [2, 76], [3, 22], [4, 9], [5, 8]]),
      kf(p, [[0, mobile ? 33 : 28], [1, mobile ? 32 : 29], [2, mobile ? 29 : 37], [3, mobile ? 48 : 58], [4, mobile ? 40 : 44], [5, mobile ? 40 : 35]]) * f,
      kf(p, [[3.4, 0], [4, .6], [4.6, 0]]),
      kf(p, [[0, 1.6], [1, 1.6], [2, .8], [3, 2.6], [4, 2.3], [5, 1.7]])
    );
    // הטקסט למעלה במרכז, והמבנה על הבמה מתחתיו
    camera.setViewOffset(vw, vh, 0, -vh * (mobile ? .12 : .17), vw, vh);
    camera.updateProjectionMatrix();

    const i = clamp(Math.floor(p), 0, 4), t = smooth(clamp((p - i - .2) / .6, 0, 1));
    const rgb = SKY[i].map((c, k) => Math.round(c + (SKY[i + 1][k] - c) * t));
    stage.style.backgroundColor = `rgb(${rgb})`;
    const dark = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11 < 130;
    stage.classList.add('is-dark');
    root.classList.toggle('nav-dark', dark && story.getBoundingClientRect().bottom > 60);

    panels.forEach((el, k) => {
      const d = p - k, o = clamp(1.9 - Math.abs(d) * 5, 0, 1);
      el.style.opacity = o;
      el.style.visibility = o < .02 ? 'hidden' : 'visible';
      el.style.transform = `translate3d(0,${(-d * 60).toFixed(1)}px,0)`;
    });
    ticks.forEach((el, k) => el.style.setProperty('--f', clamp(p - k, 0, 1).toFixed(3)));
    stage.classList.toggle('is-started', p > .55);

    if (Math.abs(p - lastP) > .0004 || frames % 4 === 0) { renderer.shadowMap.needsUpdate = true; lastP = p; }
    renderer.render(scene, camera);

    const to = clamp(1 - Math.abs(p - 3) * 7, 0, 1);
    tagsBox.style.opacity = to;
    if (to > .01) tags.forEach((el, k) => {
      v.copy(anchors[k]).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2 * vw).toFixed(1)}px,${((1 - v.y) / 2 * vh).toFixed(1)}px)`;
    });
  };

  const ground50 = (is50, o1, o2) => contact.forEach((m, i) => {
    const [x, z, sx, sy] = is50 ? [[0, 0, 1, .64], [-3.35, -3.4, .5, .72]][i] : [[0, 0, 1, 1], [-1, -4.2, 1, 1]][i];
    m.visible = true; m.position.set(x, .012, z); m.scale.set(sx, sy, 1); m.material.opacity = i ? o2 : o1;
  });

  // ---------- רמות הגימור ----------
  const show = { size: 100, az: -96, level: 1, spin: 0, target: 0, drag: null, lid: 0, lidTo: 0, night: 0 };
  const frame = showroom?.querySelector('.showroom__frame');
  const tabs = showroom ? [...showroom.querySelectorAll('.level')] : [];
  const picks = showroom ? [...showroom.querySelectorAll('.level__pick')] : [];
  const pick = i => {
    show.level = i;
    tabs.forEach((t, k) => t.classList.toggle('is-on', k === i));
    picks.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    showroom.dataset.level = i;
    if (!calm) show.target += 22 * (show.target > 30 ? -1 : 1);
  };
  picks.forEach((b, k) => b.addEventListener('click', () => pick(k)));
  if (showroom) pick(1);
  const sizeBtns = showroom ? [...showroom.querySelectorAll('.showroom__m')] : [];
  sizeBtns.forEach(b => b.addEventListener('click', () => {
    show.size = Number(b.dataset.m); show.target = 0; show.spin = 0;
    sizeBtns.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    showroom.querySelectorAll('[data-rooms]').forEach(r => { r.hidden = r.dataset.rooms !== b.dataset.m; });
  }));
  const lidBtn = showroom?.querySelector('.showroom__lid');
  lidBtn?.addEventListener('click', () => {
    show.lidTo = show.lidTo ? 0 : 1;
    lidBtn.setAttribute('aria-pressed', String(Boolean(show.lidTo)));
    lidBtn.textContent = show.lidTo ? lidBtn.dataset.close : lidBtn.dataset.open;
  });
  frame?.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    show.drag = { x: e.clientX, t: show.target }; frame.setPointerCapture(e.pointerId);
  });
  frame?.addEventListener('pointermove', e => { if (show.drag) show.target = clamp(show.drag.t - (e.clientX - show.drag.x) * .4, -210, 210); });
  ['pointerup', 'pointercancel'].forEach(n => frame?.addEventListener(n, () => { show.drag = null; }));

  const drawShow = () => {
    mount(frame); sunAt(22);
    setLook(String(show.level));
    show.spin += (show.target - show.spin) * .08;
    show.lid += (show.lidTo - show.lid) * .08;
    show.night += ((show.level === 2 ? 1 : .8) - show.night) * .06;
    setNight(show.night * .72);
    house.position.y = 0; swing.rotation.set(0, 0, 0); rig.visible = truck.visible = truck2.visible = dashes.visible = false; part(0, 0);
    clip.constant = 50; setLines(0, 0); explode(0, show.lid > .01); section(0);
    liftRoof(show.lid * 2.6, true);
    setSize(show.size, 1); garden.visible = true; garden.children.forEach((g, i) => g.scale.setScalar(i === 2 || (g === ground && show.size === 50) ? .001 : g.userData.s || 1));
    glowMat.opacity = .5 * show.night; shade.opacity = 0; setWorld(1, show.night * .85);
    const f = Math.max(1, 1.5 / camera.aspect) * (show.size === 50 && camera.aspect < 1 ? .78 : 1);
    show.az += ((show.size === 50 ? -146 : -96) - show.az) * .07;
    aim(show.az + show.spin, 11 + show.lid * 24, ((camera.aspect < 1 ? 32 : 28) + show.lid * 10) * f, 0, 1.1 + show.lid * .9);
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    ground50(show.size === 50, .34, .26);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    contact.forEach(m => { m.visible = false; });
  };

  // ---------- הבית אצלך במגרש: הדגם על תמונה של הגולש ----------
  const plotBox = document.querySelector('.plot'), pf = plotBox?.querySelector('.plot__frame');
  const START = { size: 50, az: -32, el: 6, sun: 0, x: 0, y: 0 };
  const plot = { ...START, level: 1, size50: false, deck: true, light: 1, land: null, done: false, box: null, own: false, aspect: 1.5 };
  const sunAt = az => { const a = az * Math.PI / 180, x = -10, z = 13; sun.position.set(x * Math.cos(a) + z * Math.sin(a), 13, z * Math.cos(a) - x * Math.sin(a)); };
  const corners = [-6.3, 6.3].flatMap(x => [0, 3.5].flatMap(y => [-4.4, 4.4].map(z => new T.Vector3(x, y, z))));

  // מצייר את הבית בגודל w על h. k: התקדמות ההנפה, 0 באוויר ו-1 על הקרקע
  const renderPlot = (w, h, k, time) => {
    setLook(String(plot.level)); setNight(0);
    hemi.intensity *= plot.light; sun.intensity *= plot.light; scene.environmentIntensity *= plot.light;
    sunAt(plot.az + plot.sun);
    const hung = kf(k, [[0, 1], [.7, 0]]);
    house.position.y = 19 * kf(k, [[0, 1], [.72, 0]]);
    swing.rotation.set(0, Math.sin(time * 1.3) * .05 * hung, Math.sin(time * 1.7) * .012 * hung);
    rig.rotation.copy(swing.rotation); rig.position.y = kf(k, [[.76, 0], [1, 24]]); rig.visible = k < 1;
    truck.visible = truck2.visible = dashes.visible = garden.visible = false; part(0, 0);
    clip.constant = 50; setLines(0, 0); explode(0, false); section(0); liftRoof(0, true);
    const built = plot.deck ? kf(k, [[.78, 0], [1, 1]]) : 0;
    setSize(plot.size50 ? 50 : 100, built);
    glowMat.opacity = 0; shade.opacity = .42; setWorld(0);
    ground50(plot.size50, .7 * kf(k, [[.4, 0], [.72, 1]]), .5 * built);
    camera.aspect = w / h;
    aim(plot.az, plot.el, 95 * Math.pow(17 / 95, plot.size / 100) * Math.max(1, 1.35 / camera.aspect), 0, 1.4);
    camera.setViewOffset(w, h, -plot.x * w, -plot.y * h, w, h);
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    contact.forEach(m => { m.visible = false; });
  };
  const drawPlot = ms => {
    mount(pf);
    // ההנפה מתחילה רק כשרואים את רוב התמונה
    const r = pf.getBoundingClientRect(), seen = r.top + r.height * .7 < innerHeight;
    if (!plot.done && (seen || calm)) { plot.done = true; plot.land = calm ? null : ms; }
    const k = !plot.done ? 0 : plot.land === null ? 1 : clamp((ms - plot.land) / 4200, 0, 1);
    if (k === 1) plot.land = null;
    renderPlot(vw, vh, k, ms / 1000);
    const pts = corners.map(c => v.set(c.x, c.y, c.z * (plot.size50 ? .55 : 1)).project(camera).clone()), xs = pts.map(q => (q.x + 1) / 2 * vw), ys = pts.map(q => (1 - q.y) / 2 * vh);
    plot.box = [Math.min(...xs) - 14, Math.max(...xs) + 14, Math.min(...ys) - 14, Math.max(...ys) + 14];
  };

  if (pf) {
    const photo = pf.querySelector('.plot__photo'), sample = plotBox.querySelector('.plot__src'), msg = plotBox.querySelector('.plot__msg');
    const file = plotBox.querySelector('.plot__file input'), pickBtns = [...plotBox.querySelectorAll('.plot__pick')], ranges = [...plotBox.querySelectorAll('[data-plot]')];
    const TURN = n => ((n + 180) % 360 + 360) % 360 - 180;
    const LIMIT = { size: [0, 100], el: [1, 45], x: [-.6, .6], y: [-.6, .6] };
    const set = o => {
      for (const key in o) plot[key] = LIMIT[key] ? clamp(o[key], ...LIMIT[key]) : key === 'az' || key === 'sun' ? TURN(o[key]) : o[key];
      ranges.forEach(r => { r.value = plot[r.dataset.plot]; });
    };
    let source = null;
    const layout = () => {
      if (!source) return;
      const iw = source.naturalWidth, ih = source.naturalHeight, narrow = innerWidth < 760;
      const a = clamp(iw / ih, .72, narrow ? 1.05 : 1.78);
      pf.style.setProperty('--a', a);
      // התמונה נחתכת מעט רק אם היא רחבה או צרה מדי למסך
      const cw = Math.min(iw, ih * a), ch = cw / a, s = Math.min(1, 2000 / Math.max(cw, ch));
      photo.width = Math.round(cw * s); photo.height = Math.round(ch * s);
      photo.getContext('2d').drawImage(source, (iw - cw) / 2, (ih - ch) / 2, cw, ch, 0, 0, photo.width, photo.height);
      // התאורה של הבית מתאימה את עצמה לבהירות התמונה
      try {
        const t = document.createElement('canvas'); t.width = t.height = 16;
        const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(photo, 0, 0, 16, 16);
        const d = g.getImageData(0, 0, 16, 16).data; let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
        plot.light = clamp(.5 + sum / 256 / 255 * .85, .5, 1.05);
      } catch { plot.light = .9; }
    };
    const use = (img, own) => {
      source = img; plot.own = own; layout();
      plotBox.classList.toggle('is-own', own);
      set(own ? START : { size: innerWidth < 760 ? 50 : 68, az: -34, el: 5, sun: -70, x: innerWidth < 760 ? 0 : .08, y: .13 });
      plot.done = false;
    };
    sample.addEventListener('load', () => { if (!plot.own) use(sample, false); });
    if (sample.complete && sample.naturalWidth) use(sample, false);
    let wide = innerWidth;
    addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; layout(); } });

    file.addEventListener('change', () => {
      const f = file.files[0]; file.value = '';
      if (!f) return;
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => { use(img, true); msg.textContent = T('התמונה נטענה. עכשיו אפשר לגרור את הבית למקום.'); pf.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); };
      img.onerror = () => { URL.revokeObjectURL(url); msg.textContent = T('לא הצלחנו לפתוח את התמונה. נסו תמונה אחרת, או צילום מסך שלה.'); };
      img.src = url;
    });
    ranges.forEach(r => r.addEventListener('input', () => set({ [r.dataset.plot]: Number(r.value) })));
    pickBtns.forEach((b, i) => b.addEventListener('click', () => { plot.level = i; pickBtns.forEach((q, j) => q.setAttribute('aria-pressed', String(i === j))); }));

    // 50 או 100 מ"ר. הבית הקטן נכנס מהצד של הכניסה, והיחס ביניהם נשמר
    const sizes = [...plotBox.querySelectorAll('.plot__m')];
    sizes.forEach(b => b.addEventListener('click', () => {
      const to = b.dataset.m === '50';
      sizes.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
      if (to === plot.size50) return;
      plot.size50 = to; set({ az: to ? -148 : START.az }); plot.done = false;
    }));

    // גרירה באצבע או בעכבר, ושתי אצבעות להגדלה ולסיבוב. נגיעה מחוץ לבית ממשיכה לגלול את העמוד
    const fingers = new Map(); let grip = null;
    const regrip = () => {
      const p = [...fingers.values()];
      grip = p.length ? { ...plot, px: p.reduce((n, q) => n + q.x, 0) / p.length, py: p.reduce((n, q) => n + q.y, 0) / p.length, d: p[1] ? Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) : 0, r: p[1] ? Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) : 0 } : null;
    };
    const onHouse = e => { const r = pf.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = plot.box; return b && x > b[0] && x < b[1] && y > b[2] && y < b[3]; };
    pf.addEventListener('touchstart', e => { if (e.touches.length > 1 || onHouse(e.touches[0])) e.preventDefault(); }, { passive: false });
    pf.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' && !fingers.size && !onHouse(e)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); pf.setPointerCapture(e.pointerId); regrip();
    });
    pf.addEventListener('pointermove', e => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...fingers.values()], r = pf.getBoundingClientRect();
      const mx = p.reduce((n, q) => n + q.x, 0) / p.length, my = p.reduce((n, q) => n + q.y, 0) / p.length;
      const o = { x: grip.x + (mx - grip.px) / r.width, y: grip.y + (my - grip.py) / r.height };
      if (p[1] && grip.d) {
        o.size = grip.size + Math.log(Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) / grip.d) / Math.log(95 / 17) * 100;
        o.az = grip.az - (Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) - grip.r) * 180 / Math.PI;
      }
      set(o);
    });
    ['pointerup', 'pointercancel'].forEach(n => pf.addEventListener(n, e => { fingers.delete(e.pointerId); regrip(); }));
    pf.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key];
      if (d) { e.preventDefault(); set({ x: plot.x + d[0], y: plot.y + d[1] }); }
    });

    // התמונה המוכנה: הצילום, הבית מעליו, ושורת הסבר
    const compose = () => new Promise((ok, no) => {
      const c = document.createElement('canvas'), w = c.width = photo.width, h = c.height = photo.height, g = c.getContext('2d');
      g.drawImage(photo, 0, 0);
      renderer.setPixelRatio(1); renderer.setSize(w, h, false);
      renderPlot(w, h, 1, 0);
      g.drawImage(canvas, 0, 0, w, h);
      vw = 0; // הגודל הרגיל חוזר בציור הבא
      const s = Math.max(15, Math.min(w, h) * .03), name = document.querySelector('.logo__text')?.textContent.trim() || '';
      g.fillStyle = 'rgb(0 0 0 / .62)'; g.fillRect(0, h - s * 2.4, w, s * 2.4);
      g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `600 ${s}px Heebo, sans-serif`;
      g.fillText(`${name} | ${T('הדמיה, הגודל והמיקום משוערים')}`, w - s, h - s * 1.2, w - s * 2);
      c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .9);
    });
    const save = async () => {
      let blob;
      try { blob = await compose(); } catch { msg.textContent = T('לא הצלחנו להכין את התמונה. אפשר לצלם את המסך ולשלוח לנו.'); return; }
      const f = new File([blob], T('הבית-במגרש.jpg'), { type: 'image/jpeg' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
        try { await navigator.share({ files: [f] }); msg.textContent = T('אם שמרתם את התמונה, אפשר לעבור לשלב 2 ולצרף אותה בשיחה.'); return; }
        catch (err) { if (err.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      msg.textContent = T('התמונה ירדה למכשיר. בשלב 2 נפתחת שיחה איתנו, ושם מצרפים אותה.');
    };
    plotBox.addEventListener('click', e => {
      const b = e.target.closest('[data-plot-do]'); if (!b) return;
      if (b.dataset.plotDo === 'land') { plot.done = false; pf.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }
      if (b.dataset.plotDo === 'deck') { plot.deck = !plot.deck; b.setAttribute('aria-pressed', String(plot.deck)); }
      if (b.dataset.plotDo === 'save') save();
    });
    plotBox.querySelector('.plot__wa').addEventListener('click', e => {
      const text = window.EN_TEXT ? `Hi, I placed a ${plot.size50 ? 50 : 100} m² home on my plot on your website, ${pickBtns[plot.level].textContent.trim()} finish${plot.deck ? ' with a deck and pergola' : ''}. The picture is attached, and I would like a quote.` : `היי, שמתי באתר בית של ${plot.size50 ? 50 : 100} מ"ר על המגרש שלי, ברמת ${pickBtns[plot.level].textContent.trim()}${plot.deck ? ' עם מרפסת ופרגולה' : ''}. מצורפת תמונה, ואשמח להצעת מחיר.`;
      e.currentTarget.href = e.currentTarget.href.split('?')[0] + '?text=' + encodeURIComponent(text);
    });
  }

  // ---------- לולאה ----------
  // כל מצב "נח" על המסך לפני שעוברים לבא, כדי שאפשר יהיה לקרוא
  const plateau = r => { const i = Math.floor(r), f = r - i; return i + smooth(clamp((f - .22) / .56, 0, 1)); };
  const scrollP = () => {
    const r = story.getBoundingClientRect();
    return plateau(clamp(-r.top / (r.height - innerHeight), 0, 1) * 5);
  };
  let p = scrollP();
  const tick = ms => {
    const step = Math.min(.25, (ms - last) / 1000);
    pace(ms);
    const s = story.getBoundingClientRect();
    if (s.bottom > 0 && s.top < innerHeight) {
      const to = scrollP();
      p = calm ? to : p + (to - p) * (1 - Math.exp(-step * 8));
      if (Math.abs(to - p) < .0005) p = to;
      drawStory(p, ms / 1000);
    } else {
      p = scrollP();
      // יש דגם אחד, והוא מצויר במסגרת שהכי קרובה למרכז המסך
      const off = el => { const r = el?.getBoundingClientRect(); return r && r.height && r.bottom > 0 && r.top < innerHeight ? Math.abs((r.top + r.bottom - innerHeight) / 2) : Infinity; };
      const a = off(frame), b = off(pf);
      if (b < a) drawPlot(ms); else if (a < Infinity) drawShow();
    }
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); canvas.remove(); panels.forEach(el => { el.style.cssText = ''; }); root.classList.add('no3d'); });
  root.classList.add('has3d');
  renderer.setAnimationLoop(tick);
  // קפיצה מהסרגל אל שלב
  stage.querySelectorAll('.progress button').forEach((b, k) => b.addEventListener('click', () => {
    scrollTo({ top: story.offsetTop + (story.offsetHeight - innerHeight) * (k + 1) / 5, behavior: 'smooth' });
  }));
});
