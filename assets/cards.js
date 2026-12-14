/* Animated project cards (draft, 2026-12-01). Move next to ringer.js once Alex approves.
   Each .lp is a still until it plays. Fine pointers: plays while the card is hovered or keyboard-focused.
   Touch: one pass (under 5 s) each time the card comes into view, then back to its first frame.
   Device cards: the devices never move; the interface inside changes (one device: through its flow; several: one at a time).
   Hero cards (no data-lp) are stills.
   Never plays with reduced motion; stops as soon as a card leaves the screen.
   The frames after the first load only when a card is about to play (data-srcset). */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const STEP = 1250;

  class Loop {
    constructor(el) {
      this.el = el; this.kind = el.dataset.lp; this.n = +el.dataset.n; this.i = 0; this.on = false; this.t = 0;
      this.frames = [...el.querySelectorAll(".lp__screen img")];
      this.devs = [...el.querySelectorAll(".lp__dev")];
      this.page = el.querySelector(".lp__page");
    }
    hydrate() {
      if (this.hyd) return this.hyd;
      for (const img of this.el.querySelectorAll("img[data-srcset]")) { img.srcset = img.dataset.srcset; img.src = img.dataset.src; delete img.dataset.srcset; delete img.dataset.src; }
      const imgs = [...this.el.querySelectorAll("img")];
      // wait until every frame has really arrived (not just started), so a change never shows an empty screen
      const arrived = (i) => { if (i.loading === "lazy") i.loading = "eager"; return (i.complete && i.naturalWidth ? Promise.resolve() : new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); })).then(() => (i.decode ? i.decode().catch(() => {}) : 0)); };
      return (this.hyd = Promise.all(imgs.map(arrived)).then(() => { this.ok = imgs.every((i) => i.naturalWidth); if (this.page) this.page.classList.add("is-ready"); }));
    }
    play(once) {
      if (reduce.matches || this.on) return;
      this.on = true; this.once = once; this.done = 0;
      if (this.kind === "devices") { // one device: through all its screens; several: each to its second screen and back
        const live = this.live(); this.n = live.length === 1 ? live[0].querySelectorAll("img").length : 2 * live.length; }
      // a touch pass stays under 5 s, so it needs no pause button
      this.step = once ? Math.min(STEP, Math.floor(3800 / this.n)) : STEP;
      // a frame that failed to load: stay on the still
      this.hydrate().then(() => { if (!this.ok) { this.on = false; return; } if (this.on) this.t = setTimeout(() => this.tick(), once ? 300 : 350); });
    }
    tick() {
      if (!this.on) return;
      this.go(this.i + 1); this.done++;
      if (this.once && this.done >= this.n) { this.on = false; return; } // a pass ends on its first frame
      this.t = setTimeout(() => this.tick(), this.step);
    }
    stop() { this.on = false; clearTimeout(this.t); if (this.i) this.go(0); }
    live() { return this.devs.filter((d) => getComputedStyle(d).display !== "none"); }
    // one device changes its screen: push (drill in / back), menu (slides from the left edge), or fade (device renders)
    show(dev, j, reset) {
      const imgs = dev.querySelectorAll("img"), cur = dev.querySelector("img.is-on"), next = imgs[j];
      if (!next || cur === next) return;
      const t = dev.dataset.t;
      if (t === "fade" || reset) {
        if (t !== "fade") { [cur, next].forEach((x) => (x.style.transition = "opacity .3s")); setTimeout(() => [cur, next].forEach((x) => (x.style.transition = "")), 320); }
        next.classList.add("is-on"); cur.classList.remove("is-on"); return;
      }
      const fwd = j > 0, o = { duration: 460, easing: "cubic-bezier(.3, 0, .2, 1)" };
      let top, a, b;
      if (t === "menu") { top = fwd ? next : cur; a = fwd ? [{ transform: "translateX(-100%)" }, { transform: "none" }] : null; b = fwd ? null : [{ transform: "none" }, { transform: "translateX(-100%)" }]; }
      else { top = fwd ? next : cur; a = fwd ? [{ transform: "translateX(100%)" }, { transform: "none" }] : [{ transform: "translateX(-30%)" }, { transform: "none" }]; b = fwd ? [{ transform: "none" }, { transform: "translateX(-30%)" }] : [{ transform: "none" }, { transform: "translateX(100%)" }]; }
      top.style.zIndex = 2; next.classList.add("is-on");
      const anims = [a && next.animate(a, o), b && cur.animate(b, o)].filter(Boolean);
      Promise.all(anims.map((x) => x.finished.catch(() => {}))).then(() => { if (next.classList.contains("is-on")) cur.classList.remove("is-on"); top.style.zIndex = ""; });
    }
    go(i) {
      if (this.kind === "fade") {
        this.i = i % this.n;
        this.frames.forEach((f, k) => f.classList.toggle("is-on", k === this.i));
      } else if (this.kind === "scroll") {
        // n stops down the page, then back to the top
        this.i = i % this.n;
        this.page.style.setProperty("--p", (this.i / (this.n - 1)).toFixed(3));
        this.page.style.transitionDuration = this.i === 0 ? ".9s" : "";
      } else {
        // devices: one device at a time goes to its second screen; after a full round, one at a time back
        const live = this.live(), D = live.length;
        if (i === 0) { live.forEach((d) => this.show(d, 0, true)); this.i = 0; return; }
        if (D === 1) { // one device steps forward through its flow, then fades back to the first screen
          const j = i % this.n; this.show(live[0], j, j === 0); this.i = j; return;
        }
        const k = (i - 1) % D, round = Math.floor((i - 1) / D) % 2;
        this.show(live[k], round === 0 ? 1 : 0);
        this.i = i % this.n;
      }
    }
  }

  const init = () => {
    const loops = new Map();
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        const l = loops.get(e.target); if (!l) continue;
        if (!e.isIntersecting || e.intersectionRatio < 0.2) { l.stop(); l.seen = false; continue; }
        if (!fine.matches && e.intersectionRatio >= 0.6 && !l.seen) { l.seen = true; l.play(true); }
      }
    }, { threshold: [0, 0.2, 0.6] });
    for (const el of document.querySelectorAll(".lp[data-lp]")) {
      const l = new Loop(el); loops.set(el, l); io.observe(el);
      const card = el.closest("a") || el;
      const on = () => { if (fine.matches) l.play(false); };
      const off = () => { if (fine.matches) l.stop(); };
      card.addEventListener("pointerenter", on); card.addEventListener("pointerleave", off);
      card.addEventListener("focus", () => l.play(false)); card.addEventListener("blur", () => l.stop());
    }
    reduce.addEventListener?.("change", () => { if (reduce.matches) loops.forEach((l) => l.stop()); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
