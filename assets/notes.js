/* The work, not notes (Alex, 2026-12-04). Case pages only; move next to ringer.js once approved.
   The step lists and tab rows beside three prototypes are hidden, so a click on the device itself moves them on:
   the SI hub scrolls to its next section, the SI event tabs switch events, the Pearson+ concept browser shows the next concept.
   Clicks on real controls (buttons, links, the pause control) keep their own behaviour. */
(() => {
  const MAP = [[".loop.hs", ".hs__steps button"], [".loop.te", ".tg__tabs button"], [".loop.ct", ".ct__tabs button"]];
  const isOn = (b) => (b.getAttribute("aria-current") || "false") !== "false" || b.getAttribute("aria-selected") === "true"
    || b.getAttribute("aria-pressed") === "true" || /\bis-(on|active|current)\b/.test(b.className);
  addEventListener("click", (e) => {
    for (const [fig, sel] of MAP) {
      const f = e.target.closest(fig); if (!f) continue;
      if (e.target.closest("button, a, input, .loop__toggle")) return;
      const bs = [...f.querySelectorAll(sel)]; if (!bs.length) return;
      const i = bs.findIndex(isOn);
      e.stopPropagation(); e.preventDefault();
      bs[(i + 1) % bs.length].click();
      return;
    }
  }, true);
})();
