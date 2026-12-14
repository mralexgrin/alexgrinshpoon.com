// Portfolio site interactions. Every page works without this file: it only adds motion and
// shortcuts on top of plain HTML (carousel, archive filters, reveals, lightbox, page transitions).
// 2026-11-30 (aesthetic pass): the lightbox skips images inside a .loop, so prototype figures keep their card
// classes and no page has to remove "shot" before this file runs.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduceMq = matchMedia("(prefers-reduced-motion: reduce)");
  const fineMq = matchMedia("(hover: hover) and (pointer: fine)");
  const still = () => reduceMq.matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  };

  /* ---------- Page-to-page transitions: the card you click grows into the case cover ---------- */
  // CSS turns on cross-document view transitions; here we only name the matching card image "hero".
  const mediaFor = (url) => {
    const link = $$("a.card, a.fcard__link, a.next-card").find((a) => a.href === url);
    if (!link) return null;
    return link.matches(".card") ? $(".card__media", link) : link.closest(".fcard") || link;
  };
  const named = new Set();
  const clearNames = () => { named.forEach((n) => { n.style.viewTransitionName = ""; }); named.clear(); };
  const nameHero = (node) => { node.style.viewTransitionName = "hero"; named.add(node); };
  addEventListener("pageswap", (e) => {
    if (!e.viewTransition || !e.activation) return;
    const target = mediaFor(e.activation.entry.url);
    if (!target) return;
    // A case page already owns the "hero" name; hand it to the next-project card instead.
    $$(".case-hero__media, .case-hero__card").forEach((n) => { n.style.viewTransitionName = "none"; named.add(n); });
    nameHero(target);
  });
  addEventListener("pagereveal", (e) => {
    if (!e.viewTransition || !window.navigation || !navigation.activation || !navigation.activation.from) return;
    const target = mediaFor(navigation.activation.from.url);
    if (!target) return;
    nameHero(target);
    e.viewTransition.finished.finally(clearNames);
  });
  addEventListener("pageshow", clearNames);

  document.addEventListener("DOMContentLoaded", () => {
    $$("[data-year]").forEach((n) => { n.textContent = new Date().getFullYear(); });

    /* ---------- Header: hides on the way down, returns on the way up; reading progress on case pages ---------- */
    const bar = $(".bar");
    const isCase = !!$(".case-hero");
    if (isCase) root.classList.add("has-progress");
    let lastY = scrollY;
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const y = scrollY;
      if (bar) {
        bar.classList.toggle("is-scrolled", y > 8);
        if (Math.abs(y - lastY) > 6) {
          bar.classList.toggle("is-hidden", y > lastY && y > 240 && !bar.contains(document.activeElement));
          lastY = y;
        }
        if (isCase) {
          const max = root.scrollHeight - innerHeight;
          bar.style.setProperty("--progress", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
        }
      }
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    if (bar) bar.addEventListener("focusin", () => bar.classList.remove("is-hidden"));

    /* ---------- Reveal on scroll (only for content that starts below the fold) ---------- */
    if (!still() && "IntersectionObserver" in window) {
      const targets = $$([
        ".shead", ".chips", ".grid > li", ".panel", ".skills > li", ".exp", ".statement",
        ".brief", ".chapter__head", ".shot", ".points > li", ".facts-box", ".case-meta",
        ".dir-cards > li", ".dir-method", ".next-card", ".np-body", ".ctas", ".flow > li", ".switcher",
      ].join(","));
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      const fold = innerHeight * 0.92;
      targets.forEach((t) => {
        if (t.closest("[data-reveal]") || t.getBoundingClientRect().top < fold) return;
        // Items that share a row arrive one after another.
        const sibs = [...t.parentElement.children];
        t.style.setProperty("--i", sibs.indexOf(t) % 4);
        t.setAttribute("data-reveal", "");
        io.observe(t);
      });
      // Never leave content hidden if the observer is late (anchor jumps, find-in-page, print).
      addEventListener("beforeprint", () => $$("[data-reveal]").forEach((t) => t.classList.add("is-in")));
    }

    /* ---------- Home: featured carousel (native scroll-snap) with dots, arrows, keys, and mouse drag ---------- */
    const track = $("#track");
    if (track && track.children.length > 1) {
      const slides = [...track.children];
      const dots = $$("#dots .dot");
      const prev = $("#prev");
      const next = $("#next");
      const count = $("#count");
      // The current slide comes from the scroll position, not from visibility, so the arrows stay
      // correct mid-animation; snap points sit one card-plus-gap apart.
      const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
      const clamp = (i) => Math.max(0, Math.min(slides.length - 1, i));
      const fromScroll = () => clamp(Math.round(track.scrollLeft / step()));
      let current = 0;
      let target = null; // set while an arrow or dot scroll is animating
      const sync = (i) => {
        current = i;
        dots.forEach((d, j) => d.setAttribute("aria-current", j === i ? "true" : "false"));
        slides.forEach((s, j) => s.classList.toggle("is-current", j === i));
        prev.disabled = i === 0;
        next.disabled = i === slides.length - 1;
        if (count) count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      };
      const go = (i) => {
        target = clamp(i);
        sync(target);
        track.scrollTo({ left: target * step(), behavior: still() ? "auto" : "smooth" });
      };
      let frame = 0;
      track.addEventListener("scroll", () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (target === null) sync(fromScroll());
          else if (Math.abs(track.scrollLeft - target * step()) < 2) target = null;
        });
      }, { passive: true });
      track.addEventListener("scrollend", () => { target = null; sync(fromScroll()); });
      // A swipe or wheel during an animated jump takes over from it.
      ["wheel", "touchstart"].forEach((t) => track.addEventListener(t, () => { target = null; }, { passive: true }));
      dots.forEach((d, i) => d.addEventListener("click", () => go(i)));
      prev.addEventListener("click", () => go(current - 1));
      next.addEventListener("click", () => go(current + 1));
      track.closest("section").addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { go(current + 1); e.preventDefault(); }
        if (e.key === "ArrowLeft") { go(current - 1); e.preventDefault(); }
      });

      // Mouse drag: grab the card and throw it. Touch keeps the native swipe.
      let drag = null;
      track.addEventListener("pointerdown", (e) => {
        target = null;
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        drag = { x: e.clientX, left: track.scrollLeft, moved: false, id: e.pointerId };
      });
      track.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < 8) return;
        if (!drag.moved) {
          drag.moved = true;
          track.setPointerCapture(drag.id);
          track.classList.add("is-dragging");
        }
        track.scrollLeft = drag.left - dx;
      });
      const endDrag = (e) => {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (!d.moved) return;
        const dx = e.clientX - d.x;
        const from = Math.round(d.left / step());
        const dest = Math.abs(dx) > 60 ? from + (dx < 0 ? 1 : -1) : from;
        track.classList.remove("is-dragging");
        go(dest);
        // The click that ends a drag must not open the project.
        track.addEventListener("click", (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
        setTimeout(() => track.dispatchEvent(new Event("dragdone")), 0);
      };
      track.addEventListener("pointerup", endDrag);
      track.addEventListener("pointercancel", endDrag);
      track.addEventListener("dragstart", (e) => e.preventDefault());
      sync(0);
    }

    /* ---------- Pointer parallax on the big image cards ---------- */
    if (fineMq.matches && !still()) {
      $$(".fcard, .next-card").forEach((card) => {
        card.addEventListener("pointermove", (e) => {
          const r = card.getBoundingClientRect();
          card.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          card.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        });
        card.addEventListener("pointerleave", () => { card.style.setProperty("--mx", 0); card.style.setProperty("--my", 0); });
      });
      // Contact panel: a soft glow follows the pointer.
      $$(".panel--contact").forEach((p) => p.addEventListener("pointermove", (e) => {
        const r = p.getBoundingClientRect();
        p.style.setProperty("--gx", `${e.clientX - r.left}px`);
        p.style.setProperty("--gy", `${e.clientY - r.top}px`);
      }));
    }

    [[".fcard", "View case study"], ["a.card", "View project"], [".next-card", "Next project"]].forEach(([s, t]) => $$(s).forEach((n) => { n.dataset.cursor = t; }));

    /* ---------- Cursor label: says what a click will do ("View case study", "Expand") ---------- */
    if (fineMq.matches) {
      const pill = el("div", "cursor-pill");
      pill.setAttribute("aria-hidden", "true");
      document.body.append(pill);
      let px = 0, py = 0, tx = 0, ty = 0, raf = 0, on = false;
      const loop = () => {
        px += (tx - px) * (still() ? 1 : 0.22);
        py += (ty - py) * (still() ? 1 : 0.22);
        pill.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
        raf = on || Math.abs(tx - px) > 0.5 || Math.abs(ty - py) > 0.5 ? requestAnimationFrame(loop) : 0;
      };
      document.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const host = e.target.closest ? e.target.closest("[data-cursor]") : null;
        const dragging = track && track.classList.contains("is-dragging");
        tx = e.clientX; ty = e.clientY;
        if (host && !dragging) {
          if (!on) { px = tx; py = ty; }
          on = true;
          pill.textContent = host.dataset.cursor;
          pill.classList.add("is-on");
          if (!raf) raf = requestAnimationFrame(loop);
        } else if (on) {
          on = false;
          pill.classList.remove("is-on");
        }
      }, { passive: true });
      document.addEventListener("pointerleave", () => { on = false; pill.classList.remove("is-on"); });
      addEventListener("scroll", () => { on = false; pill.classList.remove("is-on"); }, { passive: true });
    }

    /* ---------- Home: archive filter chips, with counts and a shuffle between states ---------- */
    const chips = $$("#chips .chip");
    if (chips.length) {
      const items = $$("#grid > li");
      const status = $("#grid-status");
      chips.forEach((chip) => {
        const f = chip.dataset.filter;
        if (!$("span", chip)) chip.append(el("span", "", String(items.filter((li) => f === "all" || li.dataset.co === f).length)));
      });
      const apply = (chip) => {
        const f = chip.dataset.filter;
        chips.forEach((c) => c.setAttribute("aria-pressed", c === chip ? "true" : "false"));
        let shown = 0;
        items.forEach((li) => {
          const show = f === "all" || li.dataset.co === f;
          li.hidden = !show;
          if (show) shown++;
        });
        status.textContent = `${shown} project${shown === 1 ? "" : "s"} shown`;
      };
      chips.forEach((chip) => chip.addEventListener("click", () => {
        if (chip.getAttribute("aria-pressed") === "true") return;
        if (!document.startViewTransition || still()) return apply(chip);
        items.forEach((li, i) => { li.classList.add("is-in"); li.style.viewTransitionName = `tile-${i}`; });
        root.classList.add("is-filtering");
        const done = () => { items.forEach((li) => { li.style.viewTransitionName = ""; }); root.classList.remove("is-filtering"); };
        document.startViewTransition(() => apply(chip)).finished.then(done, done);
      }));
    }

    /* ---------- Case pages: concept switcher (same screen, several versions, one at a time) ---------- */
    $$("[data-switcher]").forEach((group, g) => {
      const figs = $$(":scope > figure", group);
      if (figs.length < 2) return;
      const wrap = el("div", "switcher");
      const tabs = el("div", "switcher__tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", group.dataset.switcher || "Versions");
      const thumb = el("span", "switcher__thumb");
      thumb.setAttribute("aria-hidden", "true");
      tabs.append(thumb);
      group.before(wrap);
      wrap.append(tabs, group);
      group.classList.add("switcher__stage");
      const btns = figs.map((fig, i) => {
        const cap = $("figcaption", fig);
        const b = el("button", "switcher__tab");
        b.type = "button";
        b.id = `sw${g}-tab${i}`;
        b.textContent = cap ? cap.textContent : `Version ${i + 1}`;
        b.setAttribute("role", "tab");
        fig.id = fig.id || `sw${g}-panel${i}`;
        b.setAttribute("aria-controls", fig.id);
        fig.setAttribute("role", "tabpanel");
        fig.setAttribute("aria-labelledby", b.id);
        tabs.append(b);
        return b;
      });
      const pick = (i, focus) => {
        btns.forEach((b, j) => {
          b.setAttribute("aria-selected", j === i ? "true" : "false");
          b.tabIndex = j === i ? 0 : -1;
          figs[j].classList.toggle("is-active", j === i);
        });
        thumb.style.width = `${btns[i].offsetWidth}px`;
        thumb.style.transform = `translateX(${btns[i].offsetLeft}px)`;
        if (focus) btns[i].focus();
      };
      btns.forEach((b, i) => {
        b.addEventListener("click", () => pick(i));
        b.addEventListener("keydown", (e) => {
          const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          pick((i + d + btns.length) % btns.length, true);
        });
      });
      pick(0);
      addEventListener("resize", () => pick(btns.findIndex((b) => b.getAttribute("aria-selected") === "true")));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => pick(btns.findIndex((b) => b.getAttribute("aria-selected") === "true")));
    });

    /* ---------- Case pages: click any image to see it large; arrow keys move through the page ---------- */
    // Images inside a .loop (prototype and motion pieces) are not lightbox images: their hotspots must stay clickable.
    const shots = $$("main .shot img, main .case-hero__media img").filter((img) => !img.closest(".loop"));
    if (shots.length && typeof HTMLDialogElement !== "undefined") {
      const largest = (img) => {
        const set = (img.getAttribute("srcset") || "").split(",").map((s) => s.trim().split(/\s+/)).filter((p) => p[0]);
        if (!set.length) return img.currentSrc || img.src;
        set.sort((a, b) => parseInt(a[1] || 0, 10) - parseInt(b[1] || 0, 10));
        return new URL(set[set.length - 1][0], document.baseURI).href;
      };
      const box = el("dialog", "lightbox", `
        <div class="lightbox__bar">
          <span class="lightbox__count" aria-live="polite"></span>
          <button class="lightbox__btn" type="button" data-act="close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        </div>
        <button class="lightbox__btn lightbox__nav lightbox__nav--prev" type="button" data-act="prev" aria-label="Previous image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
        <figure class="lightbox__fig"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><figcaption></figcaption></figure>
        <button class="lightbox__btn lightbox__nav lightbox__nav--next" type="button" data-act="next" aria-label="Next image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>`);
      box.setAttribute("aria-label", "Image viewer");
      document.body.append(box);
      const big = $("img", box);
      const cap = $("figcaption", box);
      const cnt = $(".lightbox__count", box);
      let at = 0;
      let opener = null;
      const show = (i) => {
        at = (i + shots.length) % shots.length;
        const src = shots[at];
        big.classList.remove("is-ready");
        big.onload = () => big.classList.add("is-ready");
        big.src = largest(src);
        big.alt = src.alt;
        if (big.complete) big.classList.add("is-ready");
        cap.textContent = src.alt;
        cnt.textContent = `${at + 1} / ${shots.length}`;
      };
      shots.forEach((img, i) => {
        const host = img.closest(".shot") || img.closest(".case-hero__media");
        // One trigger per image; a cover made of several images (the four-up) gets one per tile.
        const trigger = $$("img", host).length > 1 ? img : host;
        trigger.classList.add("zoomable");
        trigger.tabIndex = 0;
        trigger.setAttribute("role", "button");
        trigger.setAttribute("aria-label", `Expand image: ${img.alt || "project image"}`);
        trigger.dataset.cursor = "Expand";
        const open = () => { opener = trigger; show(i); box.showModal(); };
        trigger.addEventListener("click", open);
        trigger.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      });
      box.addEventListener("click", (e) => {
        const act = e.target.closest("[data-act]");
        if (act) {
          if (act.dataset.act === "close") box.close();
          else show(at + (act.dataset.act === "next" ? 1 : -1));
        } else if (e.target === box || e.target.classList.contains("lightbox__fig")) box.close();
      });
      box.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") show(at + 1);
        if (e.key === "ArrowLeft") show(at - 1);
      });
      box.addEventListener("close", () => { if (opener) opener.focus({ preventScroll: true }); });
      if (shots.length < 2) box.classList.add("lightbox--single");
    }

    /* ---------- Case pages: section rail (where you are, and a jump to any chapter) ---------- */
    const heads = $$("main h2[id]").filter((h) => !h.closest(".dir-card"));
    if (isCase && heads.length > 2) {
      const rail = el("nav", "rail");
      rail.setAttribute("aria-label", "On this page");
      const list = el("ol", "rail__list");
      const links = heads.map((h) => {
        const li = el("li");
        const a = el("a", "rail__link", `<span class="rail__dot" aria-hidden="true"></span><span class="rail__label">${h.textContent.trim()}</span>`);
        a.href = `#${h.id}`;
        li.append(a);
        list.append(li);
        return a;
      });
      rail.append(list);
      document.body.append(rail);
      const mark = () => {
        const line = innerHeight * 0.4;
        let active = -1;
        heads.forEach((h, i) => { if (h.getBoundingClientRect().top < line) active = i; });
        links.forEach((a, i) => { if (i === active) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        rail.classList.toggle("is-on", scrollY > innerHeight * 0.5 && scrollY < root.scrollHeight - innerHeight * 1.6);
      };
      let rf = 0;
      addEventListener("scroll", () => { if (!rf) rf = requestAnimationFrame(() => { rf = 0; mark(); }); }, { passive: true });
      mark();
    }
  });
})();
