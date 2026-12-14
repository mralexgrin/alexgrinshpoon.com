{
const $ = (s, r = document) => r.querySelector(s);
const HASH = new URLSearchParams(location.hash.slice(1));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || HASH.has('calm');
// one piece of the film on its own, looping, with no captions: #v=hero, #v=quotes, ...
const REELS = { strip: [11], kit: [0], range: [2], hero: [0, 2], template: [1], expression: [3], quotes: [4], graphics: [5], density: [6], authors: [7], comments: [8], actions: [9], family: [10] };
const REEL = REELS[HASH.get('v')] || null;
document.documentElement.classList.toggle('reel', !!REEL);
const IMG = n => `img/${n}.jpg`;
document.documentElement.classList.toggle('calm', reduced);
const stage = $('#stage'), finger = $('#finger'), capEl = $('#cap'), bgs = $('#bgs');

/* ---------- viewport metrics ---------- */
const V = {};
function measure() {
  const W = innerWidth, H = innerHeight, mobile = W < 760;
  const foot = REEL ? (mobile ? 64 : 58) : mobile ? 118 : 116, top = mobile ? 14 : 22, avail = H - top - foot;
  Object.assign(V, { W, H, mobile, top, avail, cx: W / 2, cy: top + avail / 2 });
  V.P = mobile ? Math.min(avail, (W - 44) / .4855) : Math.min(avail, H * .88);
  V.PW = V.P * .4855;
  V.BW = mobile ? W - 24 : Math.min(W - 120, (avail - 38) / .625);
  V.BH = V.BW * .625 + 38;
  V.CW = mobile ? Math.min(W - 32, 600) : 600;
}
measure();

/* ---------- film clock: pausable waits ---------- */
let clock = 0, playing = true, last = performance.now(), timers = [], token = 0, pausedAnims = [];
const PACE = 1.7, sp = ms => ms / PACE; // whole film runs at this speed
function wait(ms) {
  return new Promise((res, rej) => timers.push({ t: clock + ms / PACE, res, rej }));
}
function tick() {
  const now = performance.now(), dt = Math.min(100, now - last); last = now;
  if (playing) {
    clock += dt;
    timers = timers.filter(t => (t.t <= clock ? (t.res(), false) : true));
  }
  progress();
}
function frame() { tick(); requestAnimationFrame(frame); }
const guard = () => { const my = token; return () => { if (my !== token) throw 'x'; }; };
addEventListener('unhandledrejection', e => { if (e.reason === 'x') e.preventDefault(); });

/* ---------- actors ---------- */
const actors = new Map();
function size(a) {
  if (a.type === 'phone') return [V.PW, V.P];
  if (a.type === 'browser') return [V.BW, V.BH];
  if (a.type === 'bar') return [V.CW, V.CW * a.h / a.w];
  return a.size(V);
}
function sizeEl(a) {
  const [w, h] = size(a);
  a.el.style.width = w + 'px'; a.el.style.height = h + 'px';
  if (a.type === 'phone') a.el.style.setProperty('--h', V.P + 'px');
  if (a.type === 'browser') { a.el.style.setProperty('--w', V.BW + 'px'); a.el.style.setProperty('--vh', V.BW * .625 + 'px'); a.el.style.setProperty('--bk', V.BW / 1280); }
  a.onsize?.(a);
}
function xf(a, p) {
  const [w, h] = size(a);
  return `translate(${p.x - w / 2}px,${p.y - h / 2}px) rotate(${p.r || 0}deg) scale(${p.s ?? 1})`;
}
function apply(a, ms = 0, ease = 'var(--ease)', resize = false) {
  const el = a.el, p = a.slot(V), o = p.o ?? 1;
  el.style.zIndex = p.z ?? 1;
  if (!ms) { el.style.transition = 'none'; if (resize) sizeEl(a); el.style.transform = xf(a, p); el.style.opacity = o; return; }
  if (reduced) {
    const t = xf(a, p), moved = el.style.transform && el.style.transform !== t && +el.style.opacity > .05 && o > 0;
    if (moved) {
      el.style.transition = 'opacity .3s'; el.style.opacity = 0;
      setTimeout(() => { el.style.transition = 'none'; if (resize) sizeEl(a); el.style.transform = xf(a, p); el.offsetWidth; el.style.transition = 'opacity .5s'; el.style.opacity = o; }, 320);
    } else { el.style.transition = 'opacity .6s'; if (resize) sizeEl(a); el.style.transform = t; el.style.opacity = o; }
    return;
  }
  el.getBoundingClientRect();
  el.style.transition = `transform ${sp(ms)}ms ${ease},opacity ${sp(Math.min(ms, 800))}ms ease,height ${sp(ms)}ms ${ease},width ${sp(ms)}ms ${ease}`;
  if (resize) sizeEl(a);
  el.style.transform = xf(a, p); el.style.opacity = o;
}
function mk(id, type, html, extra = {}) {
  const old = actors.get(id);
  if (old && !old.dead) return old;
  if (old) old.el.remove();
  const el = document.createElement('div');
  el.className = 'actor a-' + type; el.innerHTML = html; stage.appendChild(el);
  const a = { id, type, el, y: 0, cw: type === 'browser' ? 1280 : 375, ...extra };
  actors.set(id, a); sizeEl(a);
  return a;
}
const A = id => actors.get(id);
function put(id, slot) { const a = A(id); a.slot = slot; apply(a, 0); }
function go(id, slot, ms = 1100, ease) { const a = A(id); if (!a) return; a.slot = slot; apply(a, ms, ease); }
function out(id, slot, ms = 800) {
  const a = A(id); if (!a || a.dead) return;
  const prev = a.slot;
  a.slot = slot ? (V => slot(V, prev)) : (V => ({ ...prev(V), o: 0, s: (prev(V).s ?? 1) * .92 }));
  a.dead = true; apply(a, ms);
  setTimeout(() => { if (actors.get(id) === a) { a.el.remove(); actors.delete(id); } }, sp(ms) + 60);
}
function keep(...ids) { for (const [id] of actors) if (!ids.includes(id)) out(id); }
function clearStage() { for (const [, a] of actors) a.el.remove(); actors.clear(); }

const ovHTML = ov => (ov || []).map(o => `<div class="ov ${o.from || 'from-right'}${o.start ? ' in' : ''}" ${o.start ? 'data-start' : ''} data-ov="${o.id}">${o.html || `<img src="${o.src}" alt="" draggable="false">`}</div>`).join('');
function phone(id, src, slot, opts = {}) {
  const a = mk(id, 'phone', `<div class="phone"><div class="screen"><div class="sb"><span>9:41</span><b>▮▮▮</b></div><div class="vp"><div class="layer"><img src="${src}" alt="" draggable="false"></div>${ovHTML(opts.ov)}</div></div></div>`);
  paintSB(a, $('.layer img', a.el));
  if (slot) put(id, slot);
  return a;
}
function browser(id, src, slot, opts = {}) {
  mk(id, 'browser', `<div class="browser"><div class="bar"><i></i><i></i><i></i><span>${opts.url || ''}</span></div><div class="vp"><div class="layer"><img src="${src}" alt="" draggable="false"></div>${ovHTML(opts.ov)}</div></div>`);
  if (slot) put(id, slot);
}
function bar(id, src, w, h, slot) {
  mk(id, 'bar', `<div class="card"><img src="${src}" alt="" draggable="false"></div>`, { w, h });
  if (slot) put(id, slot);
}
function html(id, markup, sizeFn, slot, onsize) {
  mk(id, 'html', markup, { size: sizeFn, onsize });
  if (slot) put(id, slot);
}
function paintSB(a, img) {
  const sb = $('.sb', a.el); if (!sb) return;
  const go = () => { try { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(img, 6, 2, 1, 1, 0, 0, 1, 1); const [r, g, b] = x.getImageData(0, 0, 1, 1).data; sb.style.background = `rgb(${r},${g},${b})`; sb.style.color = (r * .3 + g * .59 + b * .11) > 140 ? '#000' : '#fff'; } catch (e) {} };
  img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true });
}

/* ---------- screen motion ---------- */
const compK = a => $('.vp', a.el).clientWidth / a.cw;
function setScroll(id, y, ms = 0) {
  const a = A(id); if (!a) return; a.y = y; const k = compK(a);
  for (const L of a.el.querySelectorAll('.vp .layer')) {
    L.style.transition = ms && !reduced ? `transform ${sp(ms)}ms cubic-bezier(.45,.05,.25,1)` : 'none';
    L.style.transform = `translateY(${-y * k}px)`;
  }
}
async function scroll(id, y, ms = 1500) { setScroll(id, y, ms); await wait(ms); }
/* ---------- assemble: a new screen builds itself from its own pieces ---------- */
// Finds the page's modules by looking for flat rows (gaps) and, inside each row, flat columns.
function cutsOf(flat, minGap, minRun, max) { // cut in the widest gaps first, never leaving a piece thinner than minRun
  const runs = []; let i = 0;
  while (i < flat.length) { if (flat[i]) { i++; continue; } let j = i; while (j < flat.length && !flat[j]) j++; runs.push([i, j]); i = j; }
  const gaps = []; for (let t = 1; t < runs.length; t++) { const g = runs[t][0] - runs[t - 1][1]; if (g >= minGap) gaps.push({ g, at: Math.round((runs[t - 1][1] + runs[t][0]) / 2) }); }
  gaps.sort((p, q) => q.g - p.g);
  const cuts = [];
  for (const { at } of gaps) {
    if (cuts.length >= max) break;
    const all = [0, ...cuts, at, flat.length].sort((p, q) => p - q);
    if (all.every((v, k) => !k || v - all[k - 1] >= minRun)) cuts.push(at);
  }
  return cuts.sort((p, q) => p - q);
}
function pieceRects(img, sx, sy, sw, sh) { // natural-px window of the image that is on screen
  const W = sw, Hn = Math.min(img.naturalHeight - sy, Math.ceil(sh)), cw = 160, f = cw / W, ch = Math.max(8, Math.round(Hn * f));
  const even = (n, y0, y1) => Array.from({ length: n }, (_, i) => [Math.round(y0 + (y1 - y0) * i / n), Math.round(y0 + (y1 - y0) * (i + 1) / n)]);
  let bands = even(6, 0, ch), cols = bands.map(() => []), bg = '#fff';
  try {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, sx, sy, W, Hn, 0, 0, cw, ch);
    const d = x.getImageData(0, 0, cw, ch).data, L = (px, py) => { const o = (py * cw + px) * 4; return d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11; };
    const sd = a => { let s = 0, q = 0; for (const v of a) { s += v; q += v * v; } const m = s / a.length; return Math.sqrt(Math.max(0, q / a.length - m * m)); };
    const rowFlat = []; for (let py = 0; py < ch; py++) { const a = []; for (let px = 0; px < cw; px += 2) a.push(L(px, py)); rowFlat.push(sd(a) < 5); }
    const fr = rowFlat.indexOf(true); if (fr >= 0) { const o = (fr * cw + 4) * 4; bg = `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`; }
    const ys = [0, ...cutsOf(rowFlat, 2, Math.round(ch * .07), 8), ch];
    while (ys.length < 5) { let bi = 0; for (let i = 1; i < ys.length - 1; i++) if (ys[i + 1] - ys[i] > ys[bi + 1] - ys[bi]) bi = i; ys.splice(bi + 1, 0, Math.round((ys[bi] + ys[bi + 1]) / 2)); }
    bands = ys.slice(1).map((y, i) => [ys[i], y]);
    cols = bands.map(([y0, y1]) => {
      if (y1 - y0 < 6) return [];
      const colFlat = []; for (let px = 0; px < cw; px++) { const a = []; for (let py = y0; py < y1; py++) a.push(L(px, py)); colFlat.push(sd(a) < 5); }
      return cutsOf(colFlat, 4, Math.round(cw * .18), 3);
    });
  } catch (e) {}
  const rects = [];
  bands.forEach(([y0, y1], i) => { const xs = [0, ...cols[i], cw]; for (let j = 0; j < xs.length - 1; j++) rects.push({ x: xs[j] / f, y: y0 / f, w: (xs[j + 1] - xs[j]) / f, h: (y1 - y0) / f }); });
  return { rects, bg };
}
let asmN = 0;
const ASM = [ // how each piece starts: i = order, cx = offset from centre, lw = width
  (i, cx) => `translate(${cx * .5 + ((i % 2) * 2 - 1) * 26}px, ${110 + (i % 3) * 36}px) scale(.86) rotate(${((i * 37) % 7 - 3) * 1.4}deg)`, // fly up
  (i, cx, lw) => `translateX(${(i % 2 ? 1 : -1) * lw * 1.1}px)`,                                                       // slide in from alternate sides
  (i) => `translateY(${-60 - (i % 3) * 20}px)`,                                                                         // drop from above
  () => 'scale(1.12)',                                                                                                  // settle down from slightly larger
];
async function assemble(host, img, visH, ms, geo) {
  const style = ASM[asmN++ % ASM.length];
  const lw = host.clientWidth, dw = geo ? geo.dw : lw, ox = geo ? geo.ox : 0, oy = geo ? geo.oy : 0, k = dw / img.naturalWidth;
  const { rects, bg } = pieceRects(img, ox / k, oy / k, lw / k, visH / k);
  const g = document.createElement('div'); g.className = 'asm'; g.style.height = Math.min(img.naturalHeight * k - oy, visH) + 'px';
  const base = document.createElement('i'); base.style.background = bg; g.appendChild(base);
  const n = rects.length, dur = sp(640), stag = sp(Math.min(85, Math.max(35, (ms - 640) / Math.max(1, n - 1))));
  const ps = rects.map((r, i) => {
    const p = document.createElement('b'), cx = (r.x + r.w / 2) * k - lw / 2;
    Object.assign(p.style, { left: r.x * k + 'px', top: r.y * k + 'px', width: Math.ceil(r.w * k + .5) + 'px', height: Math.ceil(r.h * k + .5) + 'px',
      backgroundImage: `url("${img.src}")`, backgroundSize: dw + 'px auto', backgroundPosition: `${-r.x * k - ox}px ${-r.y * k - oy}px`,
      transform: style(i, cx, lw), opacity: 0,
      transition: `transform ${dur}ms cubic-bezier(.25,1.25,.4,1) ${i * stag}ms, opacity ${dur * .5}ms ease ${i * stag}ms, box-shadow ${dur}ms ease ${i * stag + dur * .4}ms` });
    g.appendChild(p); return p;
  });
  host.appendChild(g); g.offsetWidth;
  base.style.opacity = 1;
  ps.forEach(p => { p.style.transform = 'none'; p.style.opacity = 1; p.style.boxShadow = '0 0 0 transparent'; });
  await wait((dur + (n - 1) * stag) * PACE + 60);
  return g;
}

async function swap(id, src, ms = 800, mode = 'fade', url) {
  const chk = guard(), a = A(id), L = $('.vp > .layer', a.el), olds = [...L.querySelectorAll(':scope > img')], lives = [...L.querySelectorAll(':scope > .live:not(.fresh)')];
  const n = new Image(); n.src = src; n.alt = ''; n.draggable = false;
  await n.decode().catch(() => {}); chk();
  lives.forEach(l => { l.style.transition = `opacity ${sp(Math.min(ms, 500))}ms ease`; l.style.opacity = 0; });
  olds.push(...lives); L.querySelectorAll(':scope > .live.fresh').forEach(l => l.classList.remove('fresh'));
  if ((mode === 'wipe' || mode === 'build') && !reduced) {
    if (a.y) setScroll(id, 0, 0);
    if (url) $('.bar span', a.el).textContent = url;
    const g = await assemble(L, n, $('.vp', a.el).clientHeight, ms * 1.5);
    olds.forEach(o => o.remove()); L.appendChild(n); g.remove();
    if (a.type === 'phone') paintSB(a, n);
    return;
  }
  const wipe = false;
  n.className = 'nx';
  if (wipe) n.style.clipPath = 'inset(0 100% 0 0)'; else n.style.opacity = 0;
  L.appendChild(n); n.offsetWidth;
  let edge;
  if (wipe) {
    n.style.transition = `clip-path ${ms}ms var(--ease)`; n.style.clipPath = 'inset(0 0% 0 0)';
    edge = document.createElement('div'); edge.className = 'edge'; edge.style.left = '0%';
    $('.vp', a.el).appendChild(edge); edge.offsetWidth;
    edge.style.transition = `left ${ms}ms var(--ease)`; edge.style.left = '100%';
  } else { n.style.transition = `opacity ${sp(ms)}ms ease`; n.style.opacity = 1; }
  if (url) $('.bar span', a.el).textContent = url;
  if (a.type === 'phone') paintSB(a, n);
  if (a.y) setScroll(id, 0, ms);
  await wait(ms);
  olds.forEach(o => o.remove()); n.className = ''; n.style.cssText = ''; edge?.remove();
}
async function barTo(id, src, w, h, ms = 700) {
  const chk = guard(), a = A(id); if (!a) return; const card = $('.card', a.el);
  const n = new Image(); n.src = src; n.alt = ''; await n.decode().catch(() => {}); chk();
  const olds = [...card.querySelectorAll('img')];
  n.style.opacity = 0; card.appendChild(n); n.offsetWidth; n.style.opacity = 1;
  a.w = w; a.h = h; apply(a, ms, undefined, true);
  await wait(ms); olds.forEach(o => o.remove());
}
function open(id, ov) { A(id)?.el.querySelector(`[data-ov="${ov}"]`)?.classList.add('in'); }
function close(id, ov) { A(id)?.el.querySelector(`[data-ov="${ov}"]`)?.classList.remove('in', 'under'); }
function under(id, ov) { A(id)?.el.querySelector(`[data-ov="${ov}"]`)?.classList.add('under'); }
function compare(id, src, p = 0) {
  const a = A(id), c = document.createElement('div');
  c.className = 'cmp'; c.style.setProperty('--p', p + '%');
  c.innerHTML = `<div class="layer"><img src="${src}" alt="" draggable="false"></div><div class="handle"><span></span></div>`;
  $('.vp', a.el).appendChild(c); setScroll(id, a.y, 0);
}
function settle(id) { // keep the revealed image as the base and drop the slider
  const a = A(id), c = $('.cmp', a.el); if (!c) return;
  const img = $('.vp > .layer img', a.el); img.src = $('img', c).src; c.remove();
  if (a.type === 'phone') paintSB(a, img);
}

/* ---------- finger ---------- */
function pt(id, x, y) {
  const a = A(id), r = $('.vp', a.el).getBoundingClientRect(), k = r.width / a.cw;
  return [r.left + x * k, r.top + (y - a.y) * k];
}
async function tapAt(x, y, { hide = true, travel = 700 } = {}) {
  if (reduced) { await wait(300); return; }
  if (!finger.classList.contains('show')) {
    finger.style.transition = 'none'; finger.style.left = x + 26 + 'px'; finger.style.top = y + 80 + 'px';
    finger.offsetWidth; finger.style.transition = ''; finger.classList.add('show'); await wait(60);
  }
  finger.style.left = x + 'px'; finger.style.top = y + 'px';
  await wait(travel);
  finger.classList.add('down'); finger.classList.remove('ring'); finger.offsetWidth; finger.classList.add('ring');
  await wait(170); finger.classList.remove('down');
  if (hide) { await wait(160); finger.classList.remove('show'); }
}
const tap = (id, x, y, o) => tapAt(...pt(id, x, y), o);
const hideFinger = () => finger.classList.remove('show', 'down');
async function swipe(id, toY, ms = 1400) {
  const a = A(id), r = $('.vp', a.el).getBoundingClientRect();
  if (!reduced) {
    finger.style.transition = 'none'; finger.style.left = r.left + r.width * .62 + 'px'; finger.style.top = r.top + r.height * .72 + 'px';
    finger.offsetWidth; finger.classList.add('show', 'down'); await wait(140);
    finger.style.transition = `top ${sp(ms)}ms cubic-bezier(.45,.05,.25,1),opacity .3s,transform .18s`;
    finger.style.top = r.top + r.height * .34 + 'px';
  }
  setScroll(id, toY, ms); await wait(ms);
  finger.classList.remove('down', 'show'); finger.style.transition = '';
}
async function sweep(id, p, ms = 2000, hand = true) {
  const a = A(id), c = $('.cmp', a.el), r = $('.vp', a.el).getBoundingClientRect();
  const from = parseFloat(c.style.getPropertyValue('--p')) || 0, ez = 'cubic-bezier(.65,0,.35,1)';
  if (reduced) { c.style.setProperty('--p', p + '%'); await wait(Math.min(ms, 600)); return; }
  if (hand) {
    finger.style.transition = 'none'; finger.style.left = r.left + r.width * from / 100 + 'px'; finger.style.top = r.top + r.height * .5 + 'px';
    finger.offsetWidth; finger.classList.add('show'); await wait(260); finger.classList.add('down'); await wait(160);
    finger.style.transition = `left ${sp(ms)}ms ${ez},opacity .3s,transform .18s`; finger.style.left = r.left + r.width * p / 100 + 'px';
  }
  c.style.transition = `--p ${sp(ms)}ms ${ez}`; c.style.setProperty('--p', p + '%');
  await wait(ms);
  if (hand) { finger.classList.remove('down'); await wait(160); finger.classList.remove('show'); finger.style.transition = ''; }
}

/* ---------- caption, title, backdrop ---------- */
let capT;
function say(t) {
  if (REEL) return;
  if (capEl.dataset.t === t) return; capEl.dataset.t = t;
  capEl.classList.add('out'); clearTimeout(capT);
  capT = setTimeout(() => { capEl.textContent = t; capEl.classList.toggle('out', !t); }, 220);
}
const title = on => $('#title').classList.toggle('on', on);
const bgEls = {};
function bg(name) {
  for (const k in bgEls) bgEls[k].classList.toggle('on', k === name);
  if (!name || bgEls[name]) return;
  const el = document.createElement('div'); el.className = 'bg';
  el.style.backgroundImage = `url("${IMG('bg-' + name + '-render')}")`;
  bgs.appendChild(el); bgEls[name] = el;
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
}

/* ---------- layouts ---------- */
const C = (o = {}) => V => ({ x: V.cx, y: V.cy, ...o });
function rowS(n) { const gap = V.mobile ? 12 : 48; return { gap, s: Math.min(1, (V.W - (V.mobile ? 20 : 96) - gap * (n - 1)) / (n * V.PW)) }; }
const row = (i, n, o = {}) => V => { const { gap, s } = rowS(n); return { x: V.cx + (i - (n - 1) / 2) * (V.PW * s + gap), y: V.cy, s, ...o }; };
const shift = (slot, dx, o = {}) => V => { const p = slot(V); return { ...p, x: p.x + dx * (V.mobile ? .5 : 1), ...o }; };
// browser with a phone tucked over its lower right corner
const comp = which => V => {
  if (V.mobile) {
    const ps = .55;
    if (which === 'b') return { x: V.cx, y: V.top + 8 + V.BH / 2, z: 1 };
    return { x: V.W - 14 - V.PW * ps / 2, y: V.top + V.avail - V.P * ps / 2, s: ps, z: 2 };
  }
  const bs = .9, ps = .68, bw = V.BW * bs, pw = V.PW * ps, total = bw + pw * .7, bx = V.cx - total / 2 + bw / 2;
  if (which === 'b') return { x: bx, y: V.cy - 10, s: bs, z: 1 };
  return { x: bx + bw / 2 + pw * .2, y: V.cy - 10 + V.BH * bs / 2 - V.P * ps / 2 + 34, s: ps, z: 2 };
};
// loose collage for the opening
const loose = (fx, fy, s, r, kind) => V => ({ x: fx * V.W, y: V.top + fy * V.avail, s: s * (kind === 'p' ? (V.mobile ? .6 : 1) : (V.mobile ? .95 : 1)), r, z: kind === 'p' ? 1 : 3 });
// header bar docked on a phone's screen, under the status bar
const dock = phoneSlot => V => {
  const p = phoneSlot(V), s = p.s ?? 1, P = V.P * s, PW = V.PW * s;
  const sw = PW - 2 * .0125 * P, top = p.y - P / 2 + .0125 * P + P * .975 * 47 / 812, bs = sw / V.CW;
  return { x: p.x, y: top + V.CW * bs * 72 / 375 / 2, s: bs, z: 8 };
};
// a column (or columns) of cards stacked to fit the stage
function stack(cols, gap = 14) { // cols: [[{w,h}, ...], ...] -> slots
  return (ci, k) => V => {
    const n = cols.length, colW = V.mobile ? V.W - 32 : Math.min(V.CW, (V.W - 140) / n - 30);
    const tall = Math.max(...cols.map(c => c.reduce((t, b) => t + V.CW * b.h / b.w, 0) + gap * (c.length - 1)));
    const s = Math.min(colW / V.CW, (V.avail - 20) / tall * (V.CW / V.CW));
    const col = cols[ci], hs = col.map(b => V.CW * s * b.h / b.w), tot = hs.reduce((a, b) => a + b, 0) + gap * (col.length - 1);
    let y = V.cy - tot / 2; for (let j = 0; j < k; j++) y += hs[j] + gap;
    const x = V.cx + (ci - (n - 1) / 2) * (colW + 40);
    return { x, y: y + hs[k] / 2, s, z: 3 };
  };
}
const fan = i => V => {
  const sc = [.72, .86, 1, .86, .72], of = V.mobile ? [-.64, -.37, 0, .37, .64] : [-1.5, -.84, 0, .84, 1.5];
  const k = Math.min(1, (V.W / 2 - 12) / ((Math.abs(of[0]) + sc[0] / 2) * V.PW));
  return { x: V.cx + of[i] * V.PW * k, y: V.cy, s: sc[i] * k, z: 10 - Math.abs(i - 2) };
};

/* ---------- tiles: a cropped piece of a comp ---------- */
const TILES = [
  { id: 'tHero', src: 'brand-01-standard', x: 0, y: 0, w: 375, h: 675, cw: 375, m: 1 },
  { id: 'tNav', src: 'nav-02-contextual-tabs', x: 0, y: 0, w: 375, h: 127, cw: 375, m: 1 },
  { id: 'tCircle', src: 'brand-09-graphic-parade-circle', x: 0, y: 75, w: 375, h: 365, cw: 375, m: 1 },
  { id: 'tByline', src: 'trust-02-byline-avatar', x: 0, y: 0, w: 375, h: 131, cw: 375, m: 1 },
  { id: 'tComments', src: 'engage-02-comments-panel', x: 0, y: 0, w: 507, h: 470, cw: 507 },
  { id: 'tCollage', src: 'photo-08-gallery-collage', x: 0, y: 190, w: 375, h: 470, cw: 375 },
  { id: 'tSub', src: 'engage-03-subscription-pro', x: 0, y: 115, w: 375, h: 460, cw: 375, m: 1 },
  { id: 'tHigh', src: 'brand-10-graphic-thestreet', x: 0, y: 520, w: 375, h: 120, cw: 375 },
  { id: 'tNews', src: 'engage-04-newsletter', x: 0, y: 165, w: 375, h: 330, cw: 375, m: 1 },
  { id: 'tPq', src: 'brand-05-pullquote-parade', x: 0, y: 240, w: 375, h: 418, cw: 375 },
  { id: 'tShop', src: 'engage-05-commerce', x: 0, y: 85, w: 375, h: 665, cw: 375 },
  { id: 'tSplit', src: 'brand-06-pullquote-desktop-split', x: 640, y: 0, w: 640, h: 800, cw: 1280 },
  { id: 'tScore', src: 'range-ath-score', x: 0, y: 0, w: 425, h: 272, cw: 425 },
  { id: 'tAuthor', src: 'range-ts-author', x: 0, y: 0, w: 310, h: 310, cw: 310 },
  { id: 'tWriter', src: 'range-pa-writer', x: 0, y: 0, w: 375, h: 204, cw: 375 },
];
let boardMemo = {};
function board(V) { // masonry that fits the stage, each column centred
  const key = V.W + 'x' + V.H;
  if (boardMemo.key === key) return boardMemo.L;
  const list = V.mobile ? TILES.filter(t => t.m) : TILES;
  const n = V.mobile ? 2 : V.W >= 1200 ? 5 : V.W >= 960 ? 4 : 3, g = V.mobile ? 10 : 18;
  const place = cw => {
    const H = Array(n).fill(0), pos = {};
    for (const t of list) { const c = H.indexOf(Math.min(...H)), h = cw * t.h / t.w; pos[t.id] = { c, y: H[c], h }; H[c] += h + g; }
    return { H: H.map(h => h - g), pos };
  };
  let colW = Math.min(270, (V.W - (V.mobile ? 24 : 120) - g * (n - 1)) / n), P = place(colW);
  for (let i = 0; i < 3; i++) { const m = Math.max(...P.H); if (m <= V.avail - 6) break; colW *= (V.avail - 6) / m; P = place(colW); }
  const x0 = V.cx - (n * colW + (n - 1) * g) / 2, slots = {};
  for (const t of list) { const p = P.pos[t.id]; slots[t.id] = { x: x0 + p.c * (colW + g) + colW / 2, y: V.cy - P.H[p.c] / 2 + p.y + p.h / 2 }; }
  boardMemo = { key, L: { colW, slots } };
  return boardMemo.L;
}
function fitTile(a) {
  const k = size(a)[0] / a.t.w;
  for (const img of a.el.querySelectorAll('img')) { img.style.width = a.t.cw * k + 'px'; img.style.left = -a.t.x * k + 'px'; img.style.top = -a.t.y * k + 'px'; }
}
function tile(t, slot) {
  mk(t.id, 'tile', `<div class="card tile"><img src="${IMG(t.src)}" alt="" draggable="false">${t.src === 'range-ath-score' ? SCORE_SVG : ''}</div>`, {
    t, size: V => { const w = board(V).colW; return [w, w * t.h / t.w]; }, onsize: fitTile,
  });
  fitTile(A(t.id));
  if (slot) put(t.id, slot);
}
const onBoard = id => V => { const s = board(V).slots[id]; return s ? { ...s, z: 3 } : { x: V.cx, y: V.cy, o: 0 }; };
async function tileTo(id, src, ms = 900) {
  const chk = guard(), a = A(id); if (!a) return;
  const card = $('.card', a.el), olds = [...card.querySelectorAll('img')];
  const n = new Image(); n.src = IMG(src); n.alt = ''; await n.decode().catch(() => {}); chk();
  card.appendChild(n); fitTile(a);
  if (reduced) { n.style.opacity = 0; n.offsetWidth; n.style.transition = `opacity ${sp(ms)}ms`; n.style.opacity = 1; }
  else { n.remove(); const kk = size(a)[0] / a.t.w; const g = await assemble(card, n, card.clientHeight, ms * 1.4, { dw: a.t.cw * kk, ox: a.t.x * kk, oy: a.t.y * kk }); olds.forEach(o => o.remove()); card.appendChild(n); fitTile(a); g.remove(); return; }
  await wait(ms); olds.forEach(o => o.remove()); n.style.cssText = ''; fitTile(a);
}

/* ---------- the option picker beside the device ---------- */
let swN = 0, swId = null, swMode = 'side';
const PH = V => (V.mobile ? { x: V.cx, y: V.cy - 22, s: .92 } : { x: V.cx + V.PW * .36, y: V.cy });
const BB = V => { if (V.mobile) return { x: V.cx, y: V.cy - 24 }; const s = Math.min(1, (V.avail - 70) / V.BH); return { x: V.cx, y: V.top + V.BH * s / 2 + 4, s }; };
const swSlot = mode => V => {
  if (V.mobile) return { x: V.cx, y: mode === 'below' ? V.cy - 24 + V.BH / 2 + 28 : V.top + V.avail - 18, z: 4 };
  if (mode === 'below') { const b = BB(V); return { x: V.cx, y: b.y + V.BH * b.s / 2 + 32, z: 4 }; }
  if (mode === 'range') return { x: V.cx, y: V.top + V.avail - 22, z: 9 };
  return { x: PH(V).x - V.PW / 2 - 60 - 140, y: V.cy, z: 4 };
};
function picker(labels, active = 0, mode = 'side') {
  if (swId) out(swId, null, 500);
  const id = swId = 'sw' + (++swN); swMode = mode;
  html(id, `<div class="switch">${labels.map(l => `<span>${l}</span>`).join('')}</div>`,
    V => (V.mobile ? [V.W - 12, 36] : mode !== 'side' ? [V.W - 40, 44] : [280, labels.length * 50]),
    V => ({ ...swSlot(mode)(V), o: 0 }),
    a => { const s = a.el.firstElementChild; s.classList.toggle('row', V.mobile); s.classList.toggle('h', !V.mobile && mode !== 'side'); });
  const items = [...A(id).el.querySelectorAll('span')];
  items[active]?.classList.add('on');
  go(id, swSlot(mode), 700);
}
async function pick(k, travel = 600) {
  const a = A(swId); if (!a) return;
  const items = [...a.el.querySelectorAll('span')];
  if (V.mobile) await wait(450);
  else { const r = items[k].getBoundingClientRect(); await tapAt(r.left + r.width / 2, r.top + r.height / 2, { hide: false, travel }); }
  items.forEach((s, i) => s.classList.toggle('on', i === k));
}
function dropPicker() { if (swId) out(swId, null, 500); swId = null; hideFinger(); }
// pick each option in turn; the device wipes to it
async function cycle(id, srcs, { from = 1, hold = 1500, after, url } = {}) {
  for (let k = from; k < srcs.length; k++) {
    await pick(k);
    await swap(id, IMG(srcs[k]), 900, 'wipe', url?.[k]);
    if (after) await after(k);
    await wait(hold);
  }
  hideFinger();
}
const hero = (src, slot = PH) => { if (!has('hero')) { phone('hero', IMG(src), V => ({ ...slot(V), o: 0 })); } go('hero', slot, 1100); };

/* ---------- live layers: parts of a screen that move on their own ---------- */
// Built at the comp's own size (375 or 1280 wide) and scaled to the screen.
function liveLayer(id, w, h, html) {
  const a = A(id), L = $('.vp > .layer', a.el), d = document.createElement('div');
  d.className = 'live fresh'; d.style.width = w + 'px'; d.style.height = h + 'px'; d.innerHTML = html;
  L.appendChild(d); fitLive(a); return d;
}
function fitLive(a) {
  const L = a && $('.vp > .layer', a.el); if (!L) return;
  for (const d of L.querySelectorAll(':scope > .live')) d.style.setProperty('--k', L.clientWidth / parseFloat(d.style.width));
}
const ms = v => sp(v) + 'ms';
// Athlon high expression: the hero rebuilt from its Figma layers
function liveCeltics(id) {
  const P = n => `img/live-celt-${n}.png`, t0 = 120;
  const line = (n, x, y, w, h, k) => `<div class="lm" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img src="${P(n)}" style="width:${w}px;animation:lineUp ${ms(720)} cubic-bezier(.2,1.15,.35,1) ${ms(t0 + 520 + k * 120)} both" alt=""></div>`;
  return liveLayer(id, 375, 677, `
    <div class="lm" style="left:0;top:0;width:375px;height:677px;animation:curtain ${ms(760)} var(--ease) ${ms(t0)} both"><img src="${IMG('live-celt-plate')}" style="left:-100px;width:904px;height:677px;animation:kb ${ms(7000)} cubic-bezier(.2,.6,.3,1) ${ms(t0)} both" alt=""></div>
    <img src="${P('nav')}" style="left:0;top:0;width:375px;animation:fadeIn ${ms(400)} ease ${ms(t0 + 300)} both" alt="">
    <img src="${P('live')}" style="left:150px;top:136px;width:76px;animation:fadeUp ${ms(500)} var(--ease) ${ms(t0 + 420)} both" alt="">
    <i class="pulse" style="left:174px;top:150.5px;animation-delay:${ms(t0 + 900)}"></i>
    ${line('l1', 60, 166, 255, 62, 0)}${line('l2', 60, 228, 255, 64, 1)}
    <img src="${P('vs')}" class="ring" style="left:148px;top:301px;width:79px;animation:ringA ${ms(800)} cubic-bezier(.6,0,.3,1) ${ms(t0 + 820)} both" alt="">
    ${line('l3', 60, 392, 255, 64, 3)}${line('l4', 60, 456, 255, 74, 4)}
    <img src="${P('score')}" style="left:0;top:586px;width:375px;animation:fadeUp ${ms(650)} var(--ease) ${ms(t0 + 1250)} both" alt="">`);
}
// Men's Journal pull quote types itself in (white keys over the comp's own lines)
function liveTypeQuote(id) {
  const lines = [[106, 309.5, 353, 334], [21, 353.5, 353, 378], [22, 397.5, 352, 426.5], [23, 441.5, 353, 466], [23, 485.5, 339, 510]];
  let t = 520, html = `<i class="cv" style="left:19px;top:258px;width:42px;height:38px;animation:popOff ${ms(260)} ease ${ms(t)} forwards"></i>`;
  t += 260;
  for (const [x0, y0, x1, y1] of lines) {
    const w = x1 - x0 + 6, n = Math.round(w / 15), d = n * 34;
    html += `<i class="cv" style="left:${x0 - 3}px;top:${y0 - 3}px;width:${w}px;height:${y1 - y0 + 6}px;animation:typeOff ${ms(d)} steps(${n}) ${ms(t)} forwards"></i>`
          + `<b class="caret" style="left:${x0 - 2}px;top:${y0 - 2}px;height:${y1 - y0 + 4}px;--w:${w - 3}px;animation:caret ${ms(d)} steps(${n}) ${ms(t)} forwards"></b>`;
    t += d + 60;
  }
  html += `<i class="cv" style="left:19px;top:530px;width:338px;height:9px;animation:typeOff ${ms(420)} var(--ease) ${ms(t)} forwards"></i>`;
  const d = liveLayer(id, 375, 810, html);
  d.style.animation = `fadeIn ${ms(450)} ease both`;
  return t + 420;
}
// Scoreboard: the orange ring draws itself around the final line, the dot pulses
const SCORE_SVG = `<svg class="sc" viewBox="0 0 425 272" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="316" cy="179.9" rx="70.4" ry="26.7" fill="none" stroke="#000" stroke-width="5"/><ellipse class="draw" cx="316" cy="179.9" rx="70.4" ry="26.7" fill="none" stroke="#FF9800" stroke-width="1.6" pathLength="1"/><circle class="pl" cx="401.6" cy="186.7" r="6.3" fill="none" stroke="#FF9800" stroke-width="1.5"/></svg>`;
// imagery settles a beat after its frame: a little depth inside each card
function innerDrift(id, delay = 0) {
  const el = A(id)?.el; if (!el || reduced) return;
  const ims = [...el.querySelectorAll('.card > img, .card > .sc')];
  ims.forEach(im => { im.style.transition = 'none'; im.style.transform = 'scale(1.14) translateY(4%)'; im.offsetWidth; });
  setTimeout(() => ims.forEach(im => { im.style.transition = `transform ${sp(1700)}ms cubic-bezier(.16,1,.3,1)`; im.style.transform = 'none'; }), sp(delay));
}

// Parade author page, made longer: it scrolls with depth and the profile sticks to the top
function liveAuthorDesk(id) {
  const cp = (x, y, w, h, extra = '') => `<div class="cp" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-position:${-x}px ${-y}px;${extra}"></div>`;
  const row = (R, cat, hl, src, bx, by, bw) => `<i class="rl" style="top:${R}px"></i><b class="cat" style="left:431px;top:${R + 50}px">${cat}</b><p class="hl" style="left:431px;top:${R + 83}px">${hl}</p>
    <div class="ph" style="left:986px;top:${R + 17}px;width:242px;height:182px"><img src="${IMG(src)}" style="width:${bw}px;left:${bx}px;top:${by}px" alt=""></div>`;
  return liveLayer(id, 1280, 1110, `<div class="au-d">
    <div class="tt">${cp(0, 70, 1280, 295)}</div>
    <div class="s2">${cp(0, 365, 400, 435)}</div>
    <div class="s1">${cp(0, 0, 1280, 70)}${cp(400, 365, 880, 283)}
      <div class="rows">${row(648, 'NEWS', 'Justin Timberlake’s Net Worth In 2024, From NSYNC to Trolls and Beyond', 'range-pa-jt', -8.3, -146, 258.5)}${row(862, 'POP CULTURE', 'Fans Say Miley Cyrus ‘Served’ Looks in Plunging Black Mini Dress With Toned Legs on Display', 'range-pa-miley', -9.3, -83, 267.7)}<i class="rl" style="top:1076px"></i></div></div>
    <div class="stk"><div class="cp av"></div><b class="nm">Mike Bloom</b><span class="rr">Staff writer</span>
      <div class="cp" style="left:570px;top:14px;width:140px;height:40px;background-position:-570px -30px"></div>
      <span class="fw">Follow</span><div class="cp" style="left:1196px;top:22px;width:24px;height:24px;background-position:-1196px -37px"></div></div>
  </div>`);
}
// TheStreet author page: Follow, then every story comes in as a list
const AU_ROWS = [['Apple’s AI push could be the best and fastest way to bring the new technology directly to the consumer.', 'TECH'],
  ['Stock Market Today: Stocks end higher, bank earnings, small cap stocks surge', 'MARKETS'], ['Average Americans Hold This Amount Of Money In Debt', 'PERSONAL FINANCE'],
  ['Amex Is Making It Easier To Snag Exclusive Restaurant Reservations', 'RETAIL'], ['Tristique mi nisi nibh quam eget. Ut velit venenatis sit malesuada interdum. Sollicitudin nisl sagittis lacinia id.', 'INVESTING'],
  ['Pellentesque lobortis quam tempor turpis aenean morbi. Elit pulvinar id praesent quisque a fermentum.', 'STOCKS']];
function liveAuthorPhone(id) {
  const cp = (y, h, z = '') => `<div class="cp" style="top:${y}px;height:${h}px;background-position:0 ${-y}px;${z}"></div>`;
  return liveLayer(id, 375, 810, `<div class="au-p">
    <div class="psc">${cp(126, 329)}<div class="fb">Following</div><div class="old">${cp(455, 306)}</div>
      <div class="lst"><span class="lbl">ALL STORIES</span>${AU_ROWS.map(([t, c], i) => `<div class="row" style="top:${41 + i * 117}px;transition-delay:${sp(220 + i * 90)}ms"><h4>${t}</h4><p>${c}<span>DOUG KASS</span></p><i></i></div>`).join('')}</div></div>
    ${cp(0, 126, 'z-index:3')}${cp(761, 49, 'z-index:3')}
  </div>`);
}

/* ---------- entrance styles: not everything flies ---------- */
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)', SPRING = 'cubic-bezier(.3,1.2,.45,1)';
const ENTER = {
  fly: (p, k) => ({ x: p.x + ((k * 97) % 7 - 3) * 70, y: p.y + ((k * 53) % 5 - 2) * 90 + 160, r: ((k * 31) % 9 - 4) * 3, s: .7, o: 0 }),
  left: p => ({ x: p.x - V.W * .7, o: 1 }),
  right: p => ({ x: p.x + V.W * .7, o: 1 }),
  rise: p => ({ y: p.y + 70, s: .97, o: 0 }),
  drop: p => ({ y: p.y - 90, o: 0 }),
  zoom: p => ({ s: 1.25, o: 0 }),
  pop: p => ({ s: .4, o: 0 }),
};
const EASES = { fly: SPRING, pop: SPRING };
function enter(id, slot, style, k = 0, ms = 1000) { // actor must exist; starts posed by style, settles into slot
  put(id, V => { const p = slot(V); return { ...p, ...ENTER[style](p, k) }; });
  go(id, slot, ms, EASES[style] || EASE_OUT);
}

/* ---------- range: each brand's bolder explorations ---------- */
// [image, width, height (375-pt comp units), corner radius, shown on phones]
const RANGE = [
  ['Athlon Sports', [['ath-baseball', 375, 865, 24, 1], ['ath-quote', 878, 548, 0, 1], ['ath-braves', 375, 647, 0], ['ath-redquote', 375, 579, 0, 1], ['ath-saleh', 375, 791, 24], ['ath-score', 425, 272, 14, 1], ['ath-giants', 375, 418, 24]]],
  ['TheStreet', [['ts-cards', 375, 810, 24, 1], ['ts-quote', 844, 527, 0, 1], ['ts-author', 310, 310, 14, 1], ['ts-article', 375, 810, 24, 1], ['ts-marble', 799, 622, 0], ['ts-pro', 581, 554, 0]]],
  ['Surfer', [['sf-giants', 375, 812, 0, 1], ['sf-sail', 851, 532, 0, 1], ['sf-lucy', 375, 780, 24, 1], ['sf-nathan', 375, 579, 0, 1], ['sf-related', 819, 520, 0], ['sf-pipeline', 375, 719, 24], ['sf-aerial', 375, 865, 24]]],
  ['Parade', [['pa-jt', 375, 865, 24, 1], ['pa-famous', 820, 550, 24, 1], ['pa-garden', 375, 683, 0, 1], ['pa-trending', 415, 702, 0], ['pa-yellow', 877, 548, 0], ['pa-miley', 375, 599, 0], ['pa-writer', 375, 204, 0, 1]]],
];
const rangeItems = k => RANGE[k][1].filter(p => !V.mobile || p[4]);
let rangeMemo = {};
function rangeLayout(k) { // rows of equal height, the row count that gives the biggest pieces
  const key = k + '|' + V.W + 'x' + V.H;
  if (rangeMemo[key]) return rangeMemo[key];
  const items = rangeItems(k), n = items.length, g = V.mobile ? 8 : 16;
  const box = V.mobile ? { w: V.W - 20, h: V.avail - 50, y: V.top } : { w: V.W - 120, h: V.avail - 64, y: V.top + 4 };
  const asp = items.map(p => p[1] / p[2]);
  const splits = [[]];
  for (let i = 1; i < n; i++) splits.push([i]);
  for (let i = 1; i < n; i++) for (let j = i + 1; j < n; j++) splits.push([i, j]);
  let best;
  for (const cut of splits) {
    const b = [0, ...cut, n], rows = [];
    for (let r = 0; r < b.length - 1; r++) { const idx = []; for (let i = b[r]; i < b[r + 1]; i++) idx.push(i); rows.push(idx); }
    const hs = rows.map(r => (box.w - g * (r.length - 1)) / r.reduce((t, i) => t + asp[i], 0));
    const tot = hs.reduce((t, h) => t + h, 0) + g * (rows.length - 1), sc = Math.min(1, box.h / tot);
    const area = rows.reduce((t, r, ri) => t + r.reduce((u, i) => { const ar = asp[i] * (hs[ri] * sc) ** 2; return u + (V.mobile ? Math.log(ar) : ar); }, 0), 0); // phones: keep pieces even
    if (!best || area > best.area) best = { rows, hs, sc, tot, area };
  }
  const slots = [], { rows, hs, sc, tot } = best;
  let y = box.y + (box.h - tot * sc) / 2;
  rows.forEach((r, ri) => {
    const h = hs[ri] * sc, rw = r.reduce((t, i) => t + asp[i] * h, 0) + g * (r.length - 1);
    let x = V.cx - rw / 2;
    for (const i of r) { const w = asp[i] * h; slots[i] = { x: x + w / 2, y: y + h / 2, w, h }; x += w + g; }
    y += h + g;
  });
  return (rangeMemo[key] = slots);
}
let rgN = 0, rgIds = [];
const RANGE_IN = [i => (i % 2 ? 'right' : 'left'), () => 'rise', () => 'zoom', () => 'pop'];
async function rangeIn(k) {
  const items = rangeItems(k); rgIds = [];
  items.forEach((p, i) => {
    const id = 'rg' + (++rgN); rgIds.push(id);
    const at = V => { const L = rangeLayout(k)[i] || { x: V.cx, y: V.cy }; return { x: L.x, y: L.y, z: 3 + i }; };
    const a0 = mk(id, 'piece', `<div class="card piece"><img src="${IMG('range-' + p[0])}" alt="" draggable="false">${p[0] === 'ath-score' ? SCORE_SVG : ''}</div>`, {
      size: () => { if (A(id)?.focus) return focusSize(p); const L = rangeLayout(k)[i]; return L ? [L.w, L.h] : [10, 10]; },
      onsize: a => { a.el.firstElementChild.style.borderRadius = Math.max(6, p[3] / p[1] * size(a)[0]) + 'px'; },
    });
    a0.home = at; a0.rg = { k, i, p }; a0.onsize(a0);
    const st = RANGE_IN[k % RANGE_IN.length](i);
    put(id, V => { const p = at(V); return { ...p, ...ENTER[st](p, i) }; });
    setTimeout(() => go(id, at, 900, EASES[st] || EASE_OUT), sp(i * 70)); innerDrift(id, i * 70);
  });
  await wait(900 + items.length * 70);
}
// one frame at a time: it comes forward at full size and builds itself, then settles back
function focusSize(p) {
  const asp = p[1] / p[2], maxW = V.mobile ? V.W - 28 : Math.min(V.W - 220, 1240), maxH = V.avail - (V.mobile ? 60 : 56);
  const w = Math.min(maxW, maxH * asp, p[1] * 2); return [w, w / asp];
}
const focusAt = V => ({ x: V.cx, y: V.top + (V.avail - (V.mobile ? 60 : 56)) / 2 + 2, z: 60 });
const shrink = a => V => { const L = rangeLayout(a.rg.k)[a.rg.i]; return L ? L.w / focusSize(a.rg.p)[0] : 1; };
const DIM = .22;
async function focusPiece(id) {
  const a = A(id); if (!a || a.dead) return;
  const r = shrink(a), card = $('.card', a.el), img = $('img', card);
  a.focus = true; sizeEl(a);
  put(id, V => ({ ...a.home(V), s: r(V), z: 60 }));
  go(id, focusAt, 760, EASE_OUT);
  card.classList.add('lift');
  if (reduced) { await wait(1300); return; }
  img.style.transition = 'none'; img.style.opacity = 0;
  const g = await assemble(card, img, card.clientHeight, 900);
  img.style.opacity = 1; g.remove();
  const sc = $('.sc', card); if (sc) card.appendChild(sc.cloneNode(true)) && sc.remove();
}
function unfocus(id, o = DIM) {
  const a = A(id); if (!a || a.dead) return;
  const r = shrink(a);
  go(id, V => ({ ...a.home(V), s: r(V), o, z: 59 }), 620, EASE_OUT);
  $('.card', a.el).classList.remove('lift');
  setTimeout(() => { if (A(id) !== a || a.dead) return; a.focus = false; sizeEl(a); put(id, V => ({ ...a.home(V), o })); }, sp(620) + 30);
}
// the strongest frames per brand get a close-up; the collage still shows them all
const TOUR = new Set(['ath-baseball', 'ath-quote', 'ath-redquote', 'ath-score', 'ts-quote', 'ts-author', 'ts-pro', 'sf-giants', 'sf-nathan', 'sf-pipeline', 'pa-famous', 'pa-jt', 'pa-writer']);
async function rangeTour(hold = 520) {
  const all = rgIds.filter(has), ids = all.filter(id => TOUR.has(A(id).rg.p[0]));
  all.forEach(id => go(id, V => ({ ...A(id).home(V), o: DIM }), 500));
  for (let i = 0; i < ids.length; i++) {
    await focusPiece(ids[i]); await wait(hold);
    unfocus(ids[i], i === ids.length - 1 ? 1 : DIM);
    await wait(i === ids.length - 1 ? 620 : 140);
  }
  all.forEach(id => has(id) && go(id, A(id).home, 500));
  await wait(450);
}
// each strip frame plays its own moment, built from its Figma layers: a clean plate plus the pieces that move
const FXK = .62; // moments run brisk inside the strip
const FXI = f => `img/fx/${f}`, OUTE = 'cubic-bezier(.16,1,.3,1)', IOE = 'cubic-bezier(.65,0,.35,1)', BACK = 'cubic-bezier(.34,1.56,.64,1)';
const rise = (L, rects, o = {}) => rects.forEach((r, i) => { const p = L.pc(r, { ...o, mask: true });
  L.an(p.in, [{ transform: 'translateY(105%)' }, { transform: 'none' }], o.d || 750, (o.at || 0) + i * (o.st || 110), OUTE); });
const wipe = (L, el, d, at, ease = IOE) => L.an(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], d, at, ease);
const pop = (L, el, at, origin = '50% 50%', d = 650) => { el.style.transformOrigin = origin; L.an(el, [{ transform: 'scale(0)' }, { transform: 'none' }], d, at, BACK); };
const ARC = (d, w = 1.6) => `<path d="${d}" pathLength="1" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
const FX = {
  'ath-baseball': { build(L) {
    const hero = L.pc([0, 0, 375, 447]); hero.el.style.transformOrigin = '50% 0';
    L.an(hero.el, [{ transform: 'scale(1.32)' }, { transform: 'none' }], 1800, 0, OUTE);
    const arcs = ['M140 142.8 A163.4 130 0 1 0 245 388.9', 'M230 141.6 A163.4 130 0 0 1 350.3 255.9', 'M232 146.8 A161.8 26.5 0 1 0 141 146.7'];
    const s = L.svg(arcs.map(d => ARC(d, 2.2)).join('') + arcs.map(d => ARC(d, 3.2)).join(''));
    const ps = [...s.querySelectorAll('path')];
    ps.slice(0, 3).forEach((p, i) => { p.style.strokeDasharray = 1; L.an(p, [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: .75 }, { strokeDashoffset: 0, opacity: .35 }], 1500, 1000 + i * 120, IOE); });
    ps.slice(3).forEach((p, i) => { p.style.strokeDasharray = '.07 .93'; p.style.filter = 'drop-shadow(0 0 3px #fff)';
      L.an(p, [{ strokeDashoffset: .07, opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { strokeDashoffset: -1, opacity: 0 }], 2300, 2100 + i * 260, 'linear', { iterations: Infinity }); });
    const card = L.pc([0, 446, 375, 419]); L.an(card.el, [{ transform: 'translateY(140px)' }, { transform: 'none' }], 1300, 250, OUTE);
  } },
  'ath-quote': { plate: 'ath-quote-p.jpg', build(L) {
    const g = L.pc([24, 45, 616, 458]), c = L.pc([650, 0, 228, 548]);
    L.an(g.el, [{ clipPath: 'inset(36% 40% round 229px)' }, { clipPath: 'inset(0% 0% round 229px)' }], 1600, 0, IOE);
    L.an(c.el, [{ transform: 'translateX(-246px)' }, { transform: 'none' }], 1600, 0, IOE);
    const s = L.svg(`<ellipse cx="332" cy="376.5" rx="59" ry="22.5" pathLength="1" fill="none" stroke="#fff" stroke-width="1.4"/>`), e = s.firstElementChild;
    e.style.strokeDasharray = 1; L.an(e, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 900, 1300, IOE);
  } },
  'ath-redquote': { plate: 'ath-redquote-p.jpg', srcs: { c: ['ath-redquote-color.jpg', [151, 329, 200, 200]] }, build(L) {
    const col = L.pc([151, 329, 200, 200], { src: 'c' }); L.an(col.el, [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], 2000, 200, IOE);
    [[50, 50, 8, 8], [62, 50, 8, 8]].forEach((r, i) => { const q = L.pc(r); L.an(q.el, [{ transform: 'translateY(-26px) scale(0)' }, { transform: 'translateY(2px) scale(1.3)', offset: .7 }, { transform: 'none' }], 550, i * 140, OUTE); });
    rise(L, [[46, 70, 306, 37], [46, 107, 306, 36], [46, 143, 306, 36], [46, 179, 306, 37]], { at: 200 });
    [[60, 260, 36, 15], [205, 319, 90, 10], [91, 402, 76, 15], [19, 446, 40, 15], [101, 477, 24, 15], [19, 527, 36, 15]].forEach((r, i) => wipe(L, L.pc(r).el, 420, 800 + i * 100, 'steps(7,end)'));
  } },
  'ath-score': { plate: 'ath-score-p.jpg', build(L) {
    const s = L.svg(`<ellipse cx="316" cy="179.9" rx="70.4" ry="26.7" pathLength="1" fill="none" stroke="#FF9800" stroke-width="1.6"/><ellipse cx="316" cy="179.9" rx="70.4" ry="26.7" pathLength="1" fill="none" stroke="#FFC46B" stroke-width="3" stroke-linecap="round" style="filter:drop-shadow(0 0 4px #FF9800)"/><circle cx="401.6" cy="186.7" r="6.3" fill="none" stroke="#FF9800" stroke-width="1.5"/>`);
    const [ring, glint, dot] = s.children;
    ring.style.strokeDasharray = 1; L.an(ring, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 1200, 150, IOE);
    glint.style.strokeDasharray = '.1 .9'; L.an(glint, [{ strokeDashoffset: .1, opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .88 }, { strokeDashoffset: -1, opacity: 0 }], 1700, 1300, 'linear', { iterations: Infinity });
    dot.style.transformBox = 'fill-box'; dot.style.transformOrigin = 'center';
    L.an(dot, [{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(1.1)', opacity: .9, offset: .12 }, { transform: 'scale(2.6)', opacity: 0 }], 1400, 1300, 'ease-out', { iterations: Infinity });
  } },
  'ts-quote': { plate: 'ts-quote-p.jpg', build(L) {
    const ph = L.pc([706, 149, 70, 96], { mask: true }); L.an(ph.in, [{ transform: 'scale(1.3)' }, { transform: 'none' }], 1600, 0, OUTE);
    wipe(L, L.pc([275, 184, 181, 38]).el, 800, 400);
    const P = [['GOLDMAN SACHS (GS)', '+1.28'], ['SHAKE SHACK INC.', '+1.76'], ['NVIDIA CORPORATION', '-8.34'], ['META PLATFORMS', '+2.32'], ['NASDAQ COMPOSITE', '-654.94'], ['APPLE INC.', '+0.87'], ['TESLA INC.', '-3.12']];
    const pills = P.map(([n, v]) => `<span>${n} <b class="${v[0] === '-' ? 'dn' : 'up'}">${v}</b></span>`).join('');
    const t = L.html([0, 353, 844, 24], `<div class="tk">${pills}${pills}</div>`, 'tkr'), tr = t.firstElementChild;
    requestAnimationFrame(() => requestAnimationFrame(() => { const w = tr.scrollWidth / 2; tr.animate([{ transform: 'translateX(-60px)' }, { transform: `translateX(${-60 - w}px)` }], { duration: w / .05, iterations: Infinity }); }));
  } },
  'ts-author': { plate: 'ts-author-p.jpg', build(L) {
    const n = L.pc([128, 40, 172, 38], { mask: true }); L.an(n.in, [{ transform: 'translateX(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 1000, 100, OUTE);
    wipe(L, L.pc([14, 122, 104, 16]).el, 500, 500, 'steps(12,end)');
    rise(L, [[14, 147, 286, 14], [14, 161, 286, 14], [14, 175, 286, 14], [14, 189, 286, 14], [14, 203, 286, 18]], { at: 750, st: 80, d: 600 });
    const b = L.html([18, 249, 127, 35], '', 'flash'); L.an(b, [{ opacity: 0, transform: 'none' }, { opacity: .3, transform: 'scale(.95)', offset: .35 }, { opacity: 0, transform: 'none' }], 700, 1650, 'ease-out');
  } },
  'ts-pro': { plate: 'ts-pro-p.jpg', build(L) {
    L.an(L.pc([26, 119, 56, 56]).el, [{ clipPath: 'inset(0 100% 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 700, 0, IOE);
    [[126, 112, 190, 70], [316, 112, 190, 70], [506, 112, 75, 70]].forEach((r, i) => L.an(L.pc(r).el, [{ transform: 'translateX(90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 950, 150 + i * 120, OUTE));
    rise(L, [[6, 243, 236, 26], [6, 269, 236, 26]], { at: 450 });
    wipe(L, L.pc([342, 248, 52, 13]).el, 500, 900);
    pop(L, L.pc([11, 307, 59, 21]).el, 1100, '0 50%');
  } },
  'sf-giants': { plate: 'sf-giants-p.jpg', srcs: { t: ['sf-giants-t.png', [0, 120, 375, 450]] }, build(L) {
    L.an(L.pc([0, 136, 375, 80], { src: 't' }).el, [{ transform: 'translateX(330px)' }, { transform: 'none' }], 1200, 0, OUTE);
    L.an(L.pc([0, 216, 375, 82], { src: 't' }).el, [{ transform: 'translateX(-330px)' }, { transform: 'none' }], 1200, 130, OUTE);
    L.an(L.pc([150, 476, 225, 94], { src: 't', mask: true }).in, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 1000, 380, OUTE);
    L.an(L.pc([10, 502, 85, 36], { src: 't' }).el, [{ opacity: 0 }, { opacity: 1 }], 600, 900);
  } },
  'sf-nathan': { plate: 'sf-nathan-p.jpg', srcs: { t: ['sf-nathan-t.png', [10, 388, 356, 177]] }, build(L) {
    pop(L, L.pc([11, 352, 51, 21]).el, 0, '0 50%');
    rise(L, [[10, 393, 356, 38], [10, 431, 356, 37], [10, 468, 356, 38]], { src: 't', at: 200, st: 140, d: 800 });
    L.an(L.pc([10, 528, 100, 37], { src: 't' }).el, [{ opacity: 0 }, { opacity: 1 }], 600, 900);
  } },
  'sf-pipeline': { plate: 'sf-pipeline-p.jpg', build(L) {
    const bar = L.html([0, 51, 230.5, 3.5], '', 'bar'); L.an(bar, [{ transform: 'scaleX(.4)' }, { transform: 'none' }], 2400, 0, IOE);
    [[20, 122, 335, 18], [20, 152, 335, 52], [20, 203, 335, 41], [20, 252, 335, 43], [20, 302, 335, 43], [20, 352, 335, 53], [20, 403, 335, 42], [20, 451, 335, 45]]
      .forEach((r, i) => L.an(L.pc(r).el, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 700, i * 120, OUTE));
  } },
  'pa-famous': { plate: 'pa-famous-p.jpg', srcs: { n: ['pa-famous-n.jpg', [0, 0, 820, 550]] }, build(L) {
    const ph = L.pc([541, 0, 279, 550], { mask: true }); L.an(ph.in, [{ transform: 'scale(1.14)' }, { transform: 'none' }], 2300, 0, OUTE);
    rise(L, [[124, 30, 412, 52], [124, 86, 412, 51], [124, 141, 412, 52], [124, 195, 412, 53], [124, 250, 412, 54]], { src: 'n', at: 100 });
    wipe(L, L.pc([156, 197, 149, 48]).el, 650, 1050, 'cubic-bezier(.5,0,.6,1)');
    const sc = L.pc([44, 28, 54, 80]); sc.el.style.transformOrigin = '100% 60%';
    L.an(sc.el, [{ transform: 'scale(.2) rotate(-25deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 650, 1400, BACK);
  } },
  'pa-jt': { plate: 'pa-jt-p.jpg', srcs: { ph: ['pa-jt-photo.jpg', [11.75, 130.5, 351, 351]], lg: ['pa-jt-logo.png', [18, 96, 236, 58]], sc: ['pa-jt-scrib.png', [251, 75, 112, 104]] }, build(L) {
    const ph = L.pc([12, 131, 351, 351], { mask: true, src: 'ph' }); ph.el.style.borderRadius = '14px';
    L.an(ph.in, [{ transform: 'scale(1.18)' }, { transform: 'none' }], 2000, 0, OUTE);
    L.pc([18, 96, 236, 58], { src: 'lg' });
    const sc = L.pc([251, 75, 112, 104], { src: 'sc' }); sc.el.style.transformOrigin = '15% 75%';
    L.an(sc.el, [{ transform: 'scale(.2) rotate(-30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 700, 1000, BACK);
    pop(L, L.pc([7, 498, 60, 27]).el, 500, '0 50%');
    rise(L, [[12, 531, 351, 32], [12, 566, 351, 35], [12, 601, 351, 32], [12, 637, 351, 37]], { at: 650 });
    L.an(L.pc([9, 688, 165, 22]).el, [{ transform: 'translateX(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 600, 1250, OUTE);
  } },
  'pa-writer': { plate: 'pa-writer-p.jpg', build(L) {
    pop(L, L.pc([18, 28, 68, 26]).el, 0, '0 50%');
    wipe(L, L.pc([18, 66, 290, 30]).el, 800, 250, 'steps(15,end)');
    rise(L, [[18, 104, 352, 27], [18, 131, 352, 24], [18, 155, 352, 24], [18, 179, 352, 25]], { at: 800, st: 90, d: 650 });
  } },
};
function fxMount(card, p) {
  const def = FX[p[0]]; if (!def || reduced) return null;
  const W = p[1], H = p[2], img = $('img', card), anims = [];
  const srcs = { o: [IMG('range-' + p[0]), [0, 0, W, H]] };
  Object.entries(def.srcs || {}).forEach(([k, [f, at]]) => srcs[k] = [FXI(f), at]);
  const root = document.createElement('div'); root.className = 'fx'; root.style.width = W + 'px'; root.style.height = H + 'px';
  const L = { root,
    pc(r, o = {}) {
      const [u, [ax, ay, aw, ah]] = srcs[o.src || 'o'], el = document.createElement('div');
      el.className = 'fp' + (o.mask ? ' m' : ''); Object.assign(el.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' });
      const inn = o.mask ? el.appendChild(document.createElement('i')) : el;
      Object.assign(inn.style, { backgroundImage: `url("${u}")`, backgroundSize: `${aw}px ${ah}px`, backgroundPosition: `${ax - r[0]}px ${ay - r[1]}px` });
      root.appendChild(el); return { el, in: inn };
    },
    html(r, h, cls) { const el = document.createElement('div'); el.className = 'fh ' + (cls || ''); el.innerHTML = h;
      Object.assign(el.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' }); root.appendChild(el); return el; },
    svg(h) { root.insertAdjacentHTML('beforeend', `<svg class="fs" viewBox="0 0 ${W} ${H}" aria-hidden="true">${h}</svg>`); return root.lastElementChild; },
    an(el, kf, d, at = 0, easing = OUTE, x = {}) { const a = el.animate(kf, { duration: sp(d * FXK), delay: sp(at * FXK), easing, fill: 'both', ...x }); a.pause(); anims.push(a); return a; },
  };
  def.build(L); card.appendChild(root);
  if (def.plate) { const pl = new Image(), need = [FXI(def.plate), ...Object.values(srcs).map(s => s[0])];
    Promise.all(need.map(u => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }))).then(() => { img.src = FXI(def.plate); }); }
  const fit = () => { root.style.transform = `scale(${card.clientWidth / W})`; }; fit();
  return { play() { anims.forEach(a => a.play()); }, fit };
}
// the highlight frames large, edge to edge, passing by; each one has its moment at centre
function stripSize(p) {
  const hMax = V.avail - (V.mobile ? 78 : 66), wMax = V.mobile ? V.W - 44 : V.W * .78;
  const h = Math.min(hMax, p[2] * 2, wMax * p[2] / p[1]); return [h * p[1] / p[2], h];
}
function stripX(items, f) { // centre of position f along the strip (f may run past either end)
  const g = V.mobile ? 14 : 28, ws = items.map(it => stripSize(it.p)[0]), L = [ws[0] / 2];
  for (let i = 1; i < ws.length; i++) L[i] = L[i - 1] + ws[i - 1] / 2 + g + ws[i] / 2;
  const n = L.length;
  if (f <= 0) return L[0] + f * (ws[0] + g);
  if (f >= n - 1) return L[n - 1] + (f - n + 1) * (ws[n - 1] + g);
  const i = Math.floor(f); return L[i] + (L[i + 1] - L[i]) * (f - i);
}
function setPick(k) { const a = A(swId); if (a) a.el.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', i === k)); }
function explode(id) { // the frame's modules lift apart and settle back
  const a = A(id); if (!a || a.dead || reduced) return;
  const card = $('.card', a.el), img = $('img', card), lw = card.clientWidth, H = card.clientHeight, k = lw / img.naturalWidth;
  const { rects, bg } = pieceRects(img, 0, 0, img.naturalWidth, H / k);
  const g = document.createElement('div'); g.className = 'asm'; g.style.height = H + 'px';
  const base = document.createElement('i'); base.style.cssText = `background:${bg};opacity:1;transition:none`; g.appendChild(base);
  const dur = sp(1750), stag = sp(28);
  rects.forEach((r, i) => {
    const p = document.createElement('b');
    Object.assign(p.style, { left: r.x * k + 'px', top: r.y * k + 'px', width: Math.ceil(r.w * k + .5) + 'px', height: Math.ceil(r.h * k + .5) + 'px',
      backgroundImage: `url("${img.src}")`, backgroundSize: lw + 'px auto', backgroundPosition: `${-r.x * k}px ${-r.y * k}px`, boxShadow: 'none' });
    g.appendChild(p);
    const dx = ((r.x + r.w / 2) * k - lw / 2) * .07, dy = ((r.y + r.h / 2) * k - H / 2) * .1;
    const apart = { transform: `translate(${dx}px,${dy}px) scale(.965)`, boxShadow: '0 20px 44px -12px rgba(0,0,0,.6)' };
    p.animate([{ transform: 'none', boxShadow: '0 0 0 transparent' }, { ...apart, offset: .38 }, { ...apart, offset: .58 }, { transform: 'none', boxShadow: '0 0 0 transparent' }],
      { duration: dur, delay: i * stag, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' });
  });
  card.appendChild(g);
  const sc = $('.sc', card); if (sc) { card.appendChild(sc.cloneNode(true)); sc.remove(); }
  setTimeout(() => g.remove(), dur + rects.length * stag + 80);
}
async function rangeStrip() {
  const items = RANGE.flatMap((r, k) => r[1].filter(p => TOUR.has(p[0])).map(p => ({ p, k }))), n = items.length;
  let f = -1.3;
  const slot = i => V => { const d = Math.abs(i - f), x = V.cx + stripX(items, i) - stripX(items, f);
    return { x, y: V.top + (V.avail - (V.mobile ? 60 : 50)) / 2, s: d < .5 ? 1 : .9, o: d < .5 ? 1 : .5, z: d < .5 ? 5 : 3 }; };
  const ids = items.map(({ p }, i) => {
    const id = 'st' + (++rgN);
    const live = FX[p[0]] && !reduced;
    mk(id, 'piece', `<div class="card piece"><img src="${IMG('range-' + p[0])}" alt="" draggable="false">${p[0] === 'ath-score' && !live ? SCORE_SVG : ''}</div>`, {
      size: () => stripSize(p), onsize: a => { a.el.firstElementChild.style.borderRadius = Math.max(8, p[3] / p[1] * size(a)[0]) + 'px'; a.fx?.fit(); } });
    A(id).onsize(A(id)); A(id).fx = fxMount(A(id).el.firstElementChild, p); put(id, slot(i)); return id;
  });
  const place = (ms, ease) => ids.forEach((id, i) => go(id, slot(i), ms, ease));
  picker(RANGE.map(r => r[0]), items[0].k, 'range');
  const SNAP = 'cubic-bezier(.8,0,.12,1)';
  for (let i = 0; i < n; i++) {
    f = i; place(1050, SNAP); setPick(items[i].k);
    await wait(560); const fx = A(ids[i])?.fx; fx ? fx.play() : explode(ids[i]); await wait(1950);
  }
  f = n + .8; place(1050, SNAP); await wait(1100);
  ids.forEach(id => out(id, null, 10)); dropPicker();
}
function rangeOut() {
  rgIds.forEach((id, i) => setTimeout(() => out(id, (V, prev) => { const p = prev(V); return { ...p, y: p.y - 70 - (i % 3) * 30, s: .9, o: 0 }; }, 600), sp(i * 35)));
  rgIds = [];
}

/* ---------- the film ---------- */
const THEMES = [['Surfer', 'brand-11-theme-surfer'], ['Men’s Journal', 'brand-12-theme-mensjournal'], ['Athlon Sports', 'brand-13-theme-athlon'], ['Parade', 'brand-14-theme-parade'], ['TheStreet', 'brand-15-theme-thestreet']];
const CHAPTERS = [
  { name: 'The kit', bg: 'nav-1' }, { name: 'One template', bg: 'brand-1' }, { name: 'Range', bg: 'photo-1' }, { name: 'Brand expression', bg: 'brand-1' },
  { name: 'Density', bg: 'density-1' }, { name: 'Trust', bg: 'trust-1' },
  { name: 'Engagement', bg: 'engage-1' }, { name: 'One family', bg: 'brand-1' },
];
const RIGHT = row(1, 2), LEFT = row(0, 2);
const has = id => A(id) && !A(id).dead;

const SCENES = [
  { ch: 0, d: 6066, imgs: [...new Set(TILES.map(t => t.src))], async play() {
    if (!REEL) { title(true); await wait(1900); title(false); await wait(250); }
    say('It starts with a shared kit of pieces.');
    const STY = ['left', 'drop', 'fly', 'rise', 'right', 'zoom', 'pop', 'left', 'rise', 'drop', 'right', 'fly', 'zoom', 'pop', 'rise'];
    const order = ['tNav', 'tByline', 'tHero', 'tCircle', 'tSub', 'tNews', 'tComments', 'tCollage', 'tScore', 'tHigh', 'tAuthor', 'tPq', 'tWriter', 'tShop', 'tSplit'].filter(id => board(V).slots[id]);
    for (const [k, id] of order.entries()) {
      tile(TILES.find(t => t.id === id), V => ({ ...onBoard(id)(V), o: 0 }));
      enter(id, V => ({ ...onBoard(id)(V), z: 3 + k }), STY[k % STY.length], k, 950); innerDrift(id);
      if (k === 5) say('Headers, quotes, bylines and modules, ready for any brand.');
      await wait(k < 3 ? 260 : 150);
    }
    await wait(1300);
    say('Each piece flexes to fit the brand.');
    tileTo('tNav', 'nav-06-subbrand-team-dark'); tileTo('tByline', 'trust-03-byline-pro'); await tileTo('tHero', 'brand-02-high', 1100);
    await wait(800);
    tileTo('tNav', 'nav-07-subbrand-team-color'); await tileTo('tByline', 'trust-04-byline-social');
    await wait(1000);
  } },
  { ch: 1, d: 11589, imgs: THEMES.map(t => t[1]), async play() {
    say('Put together, they make one template.');
    phone('hero', IMG(THEMES[2][1]), V => ({ ...PH(V), s: .62, o: 0, z: 1 }));
    const ids = TILES.map(t => t.id).filter(has);
    ids.forEach((id, k) => setTimeout(() => out(id, V => ({ x: PH(V).x, y: PH(V).y - V.P * .1, s: .18, r: 0, o: 0, z: 6 }), 1000), sp(k * 35)));
    await wait(450); go('hero', PH, 1300);
    await wait(1800);
    picker(THEMES.map(t => t[0]), 2);
    say('One template takes on each brand’s theme.');
    await wait(1000);
    for (const [k, j] of [0, 1, 3, 4].entries()) {
      if (k === 2) say('Color, type, spacing and corners change. The structure stays.');
      await pick(j); await swap('hero', IMG(THEMES[j][1]), 900, 'wipe'); await wait(1300);
    }
    await pick(2); await swap('hero', IMG(THEMES[2][1]), 900, 'wipe'); hideFinger(); await wait(700);
  } },
  { ch: 2, d: 22835, imgs: RANGE.flatMap(r => r[1].map(p => 'range-' + p[0])), async play() {
    dropPicker();
    if (has('hero')) out('hero', V => ({ ...PH(V), y: PH(V).y + 80, o: 0 }), 800);
    const left = TILES.map(t => t.id).filter(has); // the collage clears when the range follows it directly
    left.forEach((id, i) => setTimeout(() => out(id, (V, prev) => { const p = prev(V); return { ...p, y: p.y - 60 - (i % 3) * 24, s: (p.s ?? 1) * .9, o: 0 }; }, 600), sp(i * 30)));
    if (left.length) await wait(650);
    picker(RANGE.map(r => r[0]), 0, 'range');
    say('Each brand also pushed its own look much further.');
    await rangeIn(0);
    await wait(900); await rangeTour();
    for (let k = 1; k < RANGE.length; k++) {
      if (k === 2) say('Every direction still runs on the same system.');
      await pick(k); rangeOut(); await wait(420);
      await rangeIn(k); await wait(800); await rangeTour();
    }
    hideFinger(); rangeOut(); dropPicker(); await wait(700);
  } },
  { ch: 3, d: 4336, imgs: ['brand-01-standard', 'brand-02-high', 'live-celt-plate'], async play() {
    hero('brand-13-theme-athlon');
    picker(['Standard', 'High'], 0);
    await swap('hero', IMG('brand-01-standard'), 700);
    say('Brand expression turns up, from standard to high.');
    await wait(800);
    await pick(1); hideFinger();
    if (!reduced) { liveCeltics('hero'); await wait(900); } await swap('hero', IMG('brand-02-high'), 450);
    say('A transparent nav, a bigger hero, bolder type.');
    await wait(3600);
  } },
  { ch: 3, d: 5936, imgs: ['brand-03-pullquote-mensjournal', 'brand-05-pullquote-parade'], async play() {
    hero('brand-02-high');
    picker(['Men’s Journal', 'Parade'], 0);
    const typed = reduced ? 0 : liveTypeQuote('hero'); await swap('hero', IMG('brand-03-pullquote-mensjournal'), 450);
    say('Pull quotes speak in each brand’s voice.');
    await wait(Math.max(0, typed - 450) + 900);
    await cycle('hero', ['brand-03-pullquote-mensjournal', 'brand-05-pullquote-parade'], { hold: 2000 });
  } },
  { ch: 3, d: 7389, imgs: ['brand-07-graphic-parade-trending', 'brand-08-graphic-parade-pink', 'brand-09-graphic-parade-circle', 'brand-10-graphic-thestreet'], async play() {
    hero('brand-05-pullquote-parade');
    const S = ['brand-07-graphic-parade-trending', 'brand-08-graphic-parade-pink', 'brand-09-graphic-parade-circle', 'brand-10-graphic-thestreet'];
    picker(['Parade band', 'Parade color block', 'Parade circle', 'TheStreet highlight'], 0);
    await swap('hero', IMG(S[0]), 900, 'wipe');
    say('Graphic elements bring out each brand’s personality.');
    await wait(1400);
    await cycle('hero', S, { hold: 1300 });
  } },
  { ch: 4, d: 7656, imgs: ['density-01-immersive-surfer', 'density-02-efficient-thestreet'], async play() {
    dropPicker();
    hero('brand-10-graphic-thestreet', RIGHT);
    phone('sf', IMG('density-01-immersive-surfer'), shift(LEFT, -200, { o: 0 }));
    go('sf', LEFT, 1100);
    await swap('hero', IMG('density-02-efficient-thestreet'), 800);
    say('Pacing fits each brand: immersive for Surfer, efficient for TheStreet.');
    await wait(500);
    const a = [0, 760, 1500, 2280, 2980, 3556], b = [0, 360, 700, 1060, 1420, 1764];
    for (let k = 1; k < a.length; k++) { scroll('hero', b[k], 1500); await swipe('sf', a[k], 1500); await wait(650); }
  } },
  { ch: 5, d: 6230, imgs: ['trust-05-author-desktop', 'trust-06-author-phone', 'range-pa-jt', 'range-pa-miley'], async play() {
    dropPicker(); out('hero', shift(PH, 200, { o: 0 }), 700); if (has('sf')) out('sf', shift(LEFT, -260, { o: 0 }), 700);
    browser('au', IMG('trust-05-author-desktop'), V => ({ ...comp('b')(V), y: comp('b')(V).y + 40, o: 0 }), { url: 'parade.com' });
    phone('ap', IMG('trust-06-author-phone'), V => ({ ...comp('p')(V), x: comp('p')(V).x + 80, o: 0 }));
    const D = reduced ? null : $('.au-d', liveAuthorDesk('au')), P = reduced ? null : $('.au-p', liveAuthorPhone('ap'));
    go('au', comp('b'), 1200); await wait(250); go('ap', comp('p'), 1200);
    say('Every writer gets a page readers can follow.');
    await wait(2300);
    if (D) { D.classList.add('scrolled'); setTimeout(() => D?.classList.add('stuck'), sp(1350)); }
    await wait(900);
    await tap('ap', 261, 198); P?.classList.add('following'); await wait(650);
    P?.classList.add('all'); await wait(2300);
    P?.classList.add('more'); await wait(3000);
  } },
  { ch: 6, d: 6015, imgs: ['live-ts-closed', 'engage-02-comments-panel'], async play() {
    out('au', V => ({ ...comp('b')(V), y: comp('b')(V).y + 60, o: 0 }), 900); out('ap', V => ({ ...comp('p')(V), x: comp('p')(V).x + 120, o: 0 }), 900);
    const PANEL = `<div class="pnl"><img src="${IMG('engage-02-comments-panel')}" class="ptop" alt=""><div class="thr"><img src="${IMG('engage-02-comments-panel')}" alt=""></div>
      <div class="nc"><i></i><b>Sam Ortiz</b><span>Just now</span><p>Great breakdown. I’m holding until the Q3 numbers land.</p></div>
      <i class="ph"></i><div class="cin"></div><div class="cbtn">Post</div></div>`;
    browser('cm', IMG('live-ts-closed'), V => ({ ...C()(V), y: V.cy + 40, o: 0 }), { url: 'thestreet.com', ov: [
      { id: 'pill', start: true, from: 'fade', html: '<div class="cpill"><svg width="1.2em" height="1.2em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H8l-4 4z"/></svg>1200</div>' },
      { id: 'scrim', from: 'fade', html: '<div style="position:absolute;inset:0;background:#000b"></div>' },
      { id: 'panel', html: PANEL },
    ] });
    go('cm', C(), 1100);
    say('Comments open over the story, so readers keep their place.');
    await wait(1300);
    await tap('cm', 1218, 385); close('cm', 'pill'); open('cm', 'scrim'); open('cm', 'panel'); await wait(900);
    const P = A('cm').el.querySelector('.pnl'), cin = $('.cin', P);
    await tap('cm', 1000, 196, { hide: false });
    P.classList.add('typing'); say('Anyone can join in.');
    const msg = 'Great breakdown. I’m holding until the Q3 numbers land.';
    for (let i = 1; i <= msg.length; i++) { cin.textContent = msg.slice(0, i); await wait(i % 6 ? 26 : 60); }
    P.classList.add('ready'); await wait(250);
    await tap('cm', 1177, 225); P.classList.add('posted'); await wait(2400);
  } },
  { ch: 6, d: 7283, imgs: ['engage-03-subscription-pro', 'engage-04-newsletter', 'engage-05-commerce'], async play() {
    out('cm', V => ({ x: V.cx, y: V.cy + 40, s: .8, o: 0 }), 900);
    const S = ['engage-03-subscription-pro', 'engage-04-newsletter', 'engage-05-commerce'], T = [[66, 552], [190, 590], [93, 713]];
    phone('hero', IMG(S[0]), V => ({ ...PH(V), y: PH(V).y + 50, o: 0 })); go('hero', PH, 1100);
    picker(['Subscription', 'Newsletter', 'Commerce'], 0);
    say('Each brand leads with its own action: subscribe, sign up, shop.');
    await wait(1400);
    await tap('hero', ...T[0]); await wait(900);
    await cycle('hero', S, { hold: 900, after: async k => { await wait(300); await tap('hero', ...T[k]); } });
  } },
  { ch: 7, d: 3495, imgs: THEMES.map(t => t[1]), async play() {
    dropPicker(); keep();
    THEMES.forEach(([, src], i) => phone('f' + i, IMG(src), V => ({ ...C()(V), s: .9, o: 0, z: fan(i)(V).z })));
    go('f2', fan(2), 1000);
    await wait(700);
    for (const i of [1, 3, 0, 4]) { go('f' + i, fan(i), 1500); await wait(150); }
    say('Five brands. One family.');
    await wait(4600);
  } },
  { ch: 2, d: 20300, reelOnly: true, imgs: RANGE.flatMap(r => r[1].filter(p => TOUR.has(p[0])).map(p => 'range-' + p[0])), async play() {
    await rangeStrip();
  } },
];

/* ---------- player ---------- */
const DBG = window.__film = { times: [], get clock() { return clock; }, get scene() { return cur; }, jump: k => run(k) };
const segs = { innerHTML: '', children: [] };
const chDur = CHAPTERS.map((_, c) => SCENES.filter(s => s.ch === c).reduce((t, s) => t + s.d, 0));
const firstScene = c => SCENES.findIndex(s => s.ch === c);
segs.innerHTML = CHAPTERS.map((c, k) => `<button type="button" style="flex:${chDur[k]}" aria-label="${c.name}" title="${c.name}"><i><b></b></i></button>`).join('');
const segBtns = [...segs.children];
let cur = 0, curCh = -1, chStart = 0, ended = false;
function progress() { return;
  segBtns.forEach((b, k) => {
    const f = ended || k < curCh ? 1 : k > curCh ? 0 : Math.min(1, (clock - chStart) / chDur[k]);
    b.firstElementChild.firstElementChild.style.width = f * 100 + '%';
  });
}
function setPlaying(on) {
  playing = on;
  if (!on) { pausedAnims = document.getAnimations().filter(a => a.playState === 'running'); pausedAnims.forEach(a => a.pause()); }
  else { pausedAnims.forEach(a => { try { a.play(); } catch (e) {} }); pausedAnims = []; }
  $('#pp').setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z');
  $('#play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}
const ready = names => Promise.race([
  Promise.all((names || []).map(n => { const i = new Image(); i.src = IMG(n); return i.decode().catch(() => {}); })),
  new Promise(r => setTimeout(r, 7000)),
]);
const LIST = REEL || SCENES.map((_, i) => i).filter(i => !SCENES[i].reelOnly);
async function run(k0) {
  const my = ++token;
  timers.forEach(t => t.rej('x')); timers = [];
  clearStage(); hideFinger(); title(false); say(''); ended = false;
  $('#replay').classList.remove('hot');
  if (!playing) setPlaying(true);
  try {
    for (let q = k0; q < LIST.length; q++) {
      if (my !== token) return;
      const k = LIST[q], s = SCENES[k];
      await ready(s.imgs); if (my !== token) return;
      cur = k;
      if (s.ch !== curCh) { curCh = s.ch; chStart = clock; bg(CHAPTERS[s.ch].bg); }
      const t0 = clock; await s.play(); DBG.times[k] = Math.round(clock - t0);
    }
    if (REEL) { // loop: let it sit, clear, start again
      await wait(1500);
      for (const [id] of actors) out(id, null, 700); dropPicker(); hideFinger();
      await wait(900);
    }
  } catch (e) { if (e !== 'x') console.error(e); return; }
  if (my !== token) return;
  if (REEL) { run(0); return; }
  ended = true; hideFinger();
  $('#replay').classList.add('hot');
  $('#pp').setAttribute('d', 'M7 4l13 8-13 8z'); $('#play').setAttribute('aria-label', 'Play from the start');
}
const jumpCh = c => { curCh = -1; run(firstScene(Math.max(0, Math.min(CHAPTERS.length - 1, c)))); };
segBtns.forEach((b, k) => b.addEventListener('click', () => jumpCh(k)));
$('#play').onclick = () => (ended ? run(0) : setPlaying(!playing));
$('#replay').onclick = () => { curCh = -1; run(0); };
addEventListener('keydown', e => {
  if (REEL && e.key !== ' ') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); $('#play').click(); }
  else if (e.key === 'ArrowRight') jumpCh(curCh + 1);
  else if (e.key === 'ArrowLeft') jumpCh(clock - chStart > 2500 ? curCh : curCh - 1);
  else if (e.key === 'r') $('#replay').click();
});
let tx = null, ty = 0;
stage.parentElement.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
stage.parentElement.addEventListener('touchend', e => {
  if (tx == null || e.target.closest('#foot')) { tx = null; return; }
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
  if (!REEL && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) jumpCh(curCh + (dx < 0 ? 1 : -1));
}, { passive: true });
addEventListener('click', e => { if (!e.target.closest('#foot')) $('#play').click(); });
const onResize = () => {
  measure();
  for (const [, a] of actors) { sizeEl(a); apply(a, 0); if ($(".vp", a.el)) { setScroll(a.id, a.y, 0); fitLive(a); } }
  hideFinger();
};
const ro = new ResizeObserver(onResize); ro.observe(document.documentElement);

// warm the cache in film order, then start
// a page holding several reels pauses the ones out of view and restarts them when they come back
let away = false;
addEventListener('message', e => {
  if (e.source !== parent) return;
  if (e.data === 'film:leave' && !away) { away = true; setPlaying(false); }
  else if (e.data === 'film:enter' && away) { away = false; run(0); }
});
const all = [...new Set(LIST.flatMap(k => SCENES[k].imgs || []))];
(async () => {
  await ready(SCENES[LIST[0]].imgs);
  $('#load').classList.add('done');
  last = performance.now(); requestAnimationFrame(frame); setInterval(tick, 40);
  run(0);
  for (const n of all) { const i = new Image(); i.src = IMG(n); await i.decode().catch(() => {}); }
})();
}
