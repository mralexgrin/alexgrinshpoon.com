// Renders a hub home (hub.html?h=<id>) or hub article (article.html?h=<id>) from window.HUBS.

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const params = new URLSearchParams(location.search);
const hub = window.HUBS[params.get("h")] || window.HUBS.ncaa;
const page = document.body.dataset.page; // "home" | "article"
const slugify = (t) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

// ---------- event state, from the schedule ----------
// Each state picks a ticker and a module order. The hub follows hub.schedule (when each state starts)
// on its own; an editor can pin a state instead. The prototype runs a simulated clock, kept per hub
// in sessionStorage, that reviewers can run, skip ahead or pin. ?state=<id> jumps the clock to that state.
const STATES = hub.states || [];
const SCHEDULE = (hub.schedule || []).map((p) => ({ ...p, t: Date.parse(p.at) }));
const SIM_KEY = `hub-sim-${hub.id}`;

function simStore(key, value) {
  try {
    if (value === undefined) return JSON.parse(sessionStorage.getItem(key));
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return null;
  }
}

const SIM = (() => {
  if (!SCHEDULE.length) return null;
  const saved = simStore(SIM_KEY);
  const jump = SCHEDULE.find((p) => p.state === params.get("state") && p.default) || SCHEDULE.find((p) => p.state === params.get("state"));
  const sim = jump || !saved ? { t: (jump || SCHEDULE.find((p) => p.default) || SCHEDULE[0]).t, at: Date.now(), playing: saved?.playing ?? true, speed: saved?.speed ?? 1, pin: null, open: saved?.open ?? false } : saved;
  sim.saved = simStore(SIM_KEY, sim) === true;
  // With storage the clock carries across pages, so links drop ?state; without it, links carry the state.
  if (jump && sim.saved) {
    params.delete("state");
    try {
      history.replaceState(null, "", `${location.pathname}?${params}${location.hash}`);
    } catch {}
  }
  return sim;
})();
const simNow = () => (SIM ? SIM.t + (SIM.playing ? (Date.now() - SIM.at) * SIM.speed : 0) : Date.now());
const phaseAt = (t) => SCHEDULE.reduce((cur, p) => (p.t <= t ? p : cur), SCHEDULE[0]);
const targetState = () => SIM.pin || phaseAt(simNow()).state;

const STATE = STATES.find((s) => s.id === (SIM ? targetState() : params.get("state"))) || STATES[0] || {};
const TICKER = STATE.ticker || hub.ticker;
const stateQ = SIM?.saved || !STATE.id ? "" : `&state=${STATE.id}`;
const storyHref = (title) => `article.html?h=${hub.id}&s=${slugify(title)}${stateQ}`;
const hubHref = `hub.html?h=${hub.id}${stateQ}`;

// One story, once per page. Every module claims its stories as it renders; a repeat is dropped
// from lists (and only warned about in fixed slots like the lead tiles) so a bad feed shows up fast.
const SEEN = new Set();
function claim(title, where) {
  const key = title.trim().toLowerCase();
  if (SEEN.has(key)) {
    console.warn(`[hub] Duplicate story on this page (${where}): "${title}"`);
    return false;
  }
  SEEN.add(key);
  return true;
}

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.2v14H6zM19 5v14L9.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.8 5H18v14h-2.2zM5 5l9.5 7L5 19z"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
const ARROW = `<img class="arrow" src="assets/shared/arrow-right.svg" alt="" width="29" height="8">`;

// ---------- small helpers ----------

function siMark() {
  return `<span class="si-mark" aria-hidden="true"><img src="assets/shared/si-mark-b.svg" alt="" width="11" height="10"><img src="assets/shared/si-mark-a.svg" alt="" width="5" height="10"></span>`;
}

function sourceIcon(key) {
  const s = window.SOURCES[key] || { name: key };
  return s.mark === "si" ? siMark() : s.logo ? `<img src="${s.logo}" alt="">` : "";
}

function byline(key, time) {
  const s = window.SOURCES[key] || { name: key };
  return `<span class="byline">${sourceIcon(key)}${s.name}${time ? ` • ${time}` : ""}</span>`;
}

// Lead tiles carry one display line ("FanNation • 3 Hours"); split it into source and time.
const META_SOURCE = { SI: "si", "Sports Illustrated": "si", FanNation: "fannation", AP: "ap", "Athlon Sports": "athlon", "The Spun": "spun" };
function fromMeta(t) {
  const parts = (t?.meta || "").split(" • ");
  const i = parts.findIndex((p) => META_SOURCE[p]);
  return i < 0 ? { source: "si" } : { source: META_SOURCE[parts[i]], time: parts[i + 1] };
}

// Every hub story (not the network rail) as one pool: lookups for per-story articles and related picks.
function storyPool() {
  const out = [];
  const add = (s, extra = {}) => s && s.title && out.push({ ...s, ...extra, topic: window.STORY_TOPICS?.[s.title] || null });
  for (const m of hub.modules) {
    if (m.type === "leadGrid") [m.top, m.a, m.b, m.wide].forEach((t) => add(t, fromMeta(t)));
    if (m.type === "leadCarousel") {
      m.slides.forEach((s) => add(s, fromMeta(s)));
      m.headlines.forEach((h) => add(h, { img: m.slides[0].img }));
    }
    if (m.type === "betting" || m.type === "news") m.cards.forEach((c) => add(c));
    if (m.type === "news") m.rail.forEach((s) => add(s));
  }
  (hub.upNext || []).forEach((s) => add(s));
  (hub.inArticle?.stories || []).forEach((s) => add(s));
  const seen = new Set();
  return out.filter((s) => !seen.has(s.title) && seen.add(s.title));
}
const POOL = storyPool();

// The article being read: the hub's main article, or any hub story by ?s=<slug>.
function currentArticle() {
  const main = { ...hub.article };
  const slug = params.get("s");
  const s = slug && POOL.find((x) => slugify(x.title) === slug);
  if (!s || s.title === main.title) return main;
  return {
    ...main,
    title: s.title,
    dek: s.dek || "",
    hero: s.img || main.hero,
    tags: [main.tags[0], s.chip || main.tags[1]].filter(Boolean),
    topic: s.topic || main.topic,
  };
}
const ARTICLE = page === "article" ? currentArticle() : null;

let toastTimer;
function toast(msg, ms = 2600) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

// ---------- ads ----------
// Neutral placeholders labelled with slot and size, so the ad plan reads honestly in reviews.

function adBox(slot, w, h, cls = "") {
  return `
    <figure class="ad-slot ${cls}" aria-label="Advertisement">
      <figcaption class="ad-slot__label">Advertisement</figcaption>
      <div class="ad-slot__box" style="width:${w}px;height:${h}px"><span>${slot}<br>${w} × ${h}</span></div>
    </figure>`;
}

const AD = {
  billboard: () => `<div class="ad-band">${adBox("Billboard", 970, 250, "only-desktop")}${adBox("In-feed", 300, 250, "only-mobile")}</div>`,
  leaderboard: () => `<div class="ad-band">${adBox("Leaderboard", 728, 90, "only-desktop")}${adBox("In-feed", 300, 250, "only-mobile")}</div>`,
  inFeed: () => adBox("In-feed", 300, 250, "only-mobile ad-slot--inline"),
  // 300x600 where the main column is long enough to carry it; 300x250 under the odds widget.
  rail: (h = 600) => `<div class="rail-ad only-desktop">${adBox("Sticky rail", 300, h)}</div>`,
  inContent: () => `<div class="article-ad">${adBox("In-content", 300, 250)}</div>`,
};

function anchorAd() {
  return `
    <div class="anchor-ad only-mobile" role="complementary" aria-label="Advertisement">
      <div class="ad-slot__box" style="width:320px;height:50px"><span>Sticky anchor · 320 × 50</span></div>
      <button class="anchor-ad__close" aria-label="Close ad"></button>
    </div>`;
}

// ---------- masthead: SI bar + hub bar (pinned) ----------

function renderMasthead() {
  const tabs = hub.tabs
    .map((t, i) => {
      const current = page === "home" && i === 0 ? ` aria-current="page"` : "";
      return `<a class="hubbar__tab" href="${i === 0 ? hubHref : "#"}"${current}${i ? ` data-stub="${t} isn’t part of this prototype"` : ""}>${t}</a>`;
    })
    .join("");

  return `
    <header class="masthead" data-masthead>
      <div class="si-nav">
        <button class="si-nav__menu" aria-label="Menu" data-stub><img src="assets/shared/icon-menu.svg" alt=""></button>
        <a class="si-nav__logo" href="${hubHref}" aria-label="Sports Illustrated"><img src="assets/shared/si-logo.svg" alt="" class="is-mark"></a>
        <div class="si-nav__right">
          <a class="si-nav__sub" href="#" data-stub>Subscribe</a>
          <button class="si-nav__search" aria-label="Search" data-stub><img src="assets/shared/icon-search.svg" alt=""></button>
        </div>
      </div>
      <div class="hubbar" style="background-image:url('${hub.headerArt}'); --bar-pos:${hub.art.bar}">
        <a class="hubbar__mark" href="${hubHref}" aria-label="${hub.name} hub home">
          <b>${hub.wordmark.main}</b><span>${hub.wordmark.sub}</span>
        </a>
        <nav class="hubbar__tabs" aria-label="${hub.name} sections">${tabs}</nav>
      </div>
      ${STATE.live ? renderTicker() : ""}
    </header>`;
}

// Scrolling down tucks the SI bar away and leaves the hub bar pinned; scrolling up brings it back.
function setupMasthead() {
  const m = $("[data-masthead]");
  let last = scrollY;
  addEventListener(
    "scroll",
    () => {
      const y = scrollY;
      if (y > 160 && y > last + 4) m.classList.add("is-tucked");
      else if (y < last - 4 || y <= 160) m.classList.remove("is-tucked");
      last = y;
    },
    { passive: true }
  );
  // Live states: the ticker sits under the hub bar. On the hub home it stays tucked while the live
  // module (scoreboard or draft tracker) is on screen and slides in once that module scrolls away.
  // On articles it is always showing. --sticky-h tells sticky rails how much masthead is covering.
  const hero = $("[data-hero]");
  const sync = () => {
    const css = getComputedStyle(document.documentElement);
    const px = (v) => parseFloat(css.getPropertyValue(v)) || 0;
    const h = (m.classList.contains("is-tucked") ? 0 : px("--si-h")) + px("--hub-h") + (m.classList.contains("show-ticker") ? px("--ticker-h") : 0);
    document.documentElement.style.setProperty("--sticky-h", h + "px");
  };
  if (STATE.live && $(".ticker", m)) {
    if (!hero) m.classList.add("show-ticker");
    else
      new IntersectionObserver(([e]) => {
        m.classList.toggle("show-ticker", !e.isIntersecting && e.boundingClientRect.top < 0);
        sync();
      }, { rootMargin: `-${m.offsetHeight}px 0px 0px 0px` }).observe(hero);
  }
  new MutationObserver(sync).observe(m, { attributes: true, attributeFilter: ["class"] });
  sync();

  // Fade hint on the tab row when more tabs are off-screen.
  const tabs = $(".hubbar__tabs", m);
  const fade = () => tabs.classList.toggle("has-more", tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 4);
  tabs.addEventListener("scroll", fade, { passive: true });
  addEventListener("resize", fade);
  fade();
}

// ---------- ticker (one line under the hub bar; scores expand into the full strip) ----------

function renderTicker() {
  const t = TICKER;
  if (t.type === "clock") return clockTicker();
  if (t.type === "schedule") {
    return `
      <section class="ticker" aria-label="${t.label}">
        <div class="ticker__inner">
          <span class="ticker__label">${t.label}</span>
          <ol class="ticker__track" tabindex="0" aria-label="${t.label}">${t.items.map((x) => `<li class="ticker__item"><b>${x.what}</b><span>${x.when}</span></li>`).join("")}</ol>
          <a class="ticker__more" href="#" data-stub="Draft order page isn’t part of this prototype">${t.more}${ARROW}</a>
        </div>
      </section>`;
  }
  const games = hub.scores.games;
  const live = games.filter((g) => g.status === "live").length;
  return `
    <section class="ticker" aria-label="Scores">
      <div class="ticker__inner">
        <span class="ticker__label">${live ? `<i class="live-dot" aria-hidden="true"></i>Live` : "Scores"}</span>
        <ol class="ticker__track" tabindex="0" aria-label="Scores" data-ticker-track></ol>
        <button class="ticker__more" aria-expanded="false" aria-controls="scores-panel" data-scores-toggle>
          <span data-more-label>All ${games.length} games</span><i class="chev" aria-hidden="true"></i>
        </button>
      </div>
      <div id="scores-panel" class="scores-panel" hidden>${scoresStrip()}</div>
    </section>`;
}

// Draft night: who is on the clock, the countdown, and the last few picks. Filled by setupDraft().
function clockTicker() {
  return `
    <section class="ticker" aria-label="On the clock">
      <div class="ticker__inner">
        <span class="ticker__label"><i class="live-dot" aria-hidden="true"></i>On the clock</span>
        <ol class="ticker__track" tabindex="0" aria-label="Latest picks" data-draft-ticker></ol>
        <a class="ticker__more" href="#draft-tracker">Tracker${ARROW}</a>
      </div>
    </section>`;
}

function tickerGame(g) {
  const logo = (c) => `<img src="${window.TEAM_LOGOS[c]}" alt="">`;
  let mid;
  if (g.status === "live") mid = `<b data-score>${g.as}–${g.hs}</b><span class="ticker__state is-live"><span>${g.period}</span> <span data-clock>${g.clock}</span></span>`;
  else if (g.status === "final") mid = `<b>${g.as}–${g.hs}</b><span class="ticker__state">${g.label}</span>`;
  else mid = `<span class="ticker__state">${g.time}</span>`;
  return `<li class="ticker__item ticker__game" data-g="${gameKey(g)}">${logo(g.away)}${g.away} ${mid} ${g.home}${logo(g.home)}</li>`;
}

// ---------- modules ----------

const MODULES = {
  billboard: AD.billboard,
  leaderboard: AD.leaderboard,

  // Game night: a compact scoreboard rail. The live game is the first, wider card (thin win-probability
  // bar); tonight's other games follow as small cards in one swipeable row, ending in "All scores".
  // Game night lead: one slim bar for the featured live game (tonight's other games are in the ticker).
  liveLead: (m) => {
    const g = hub.scores.games.find((x) => x.status === "live");
    if (!g) return "";
    const team = (code, side, score) => `<span class="lb__team"><img src="${window.TEAM_LOGOS[code]}" alt=""><span class="lb__name">${teamName(code)}</span><b class="lb__score" data-score-${side}>${score}</b></span>`;
    const status = g.period === "HALF" ? "Halftime" : `<i class="live-dot" aria-hidden="true"></i>Live <span aria-hidden="true">${halfName(g)}</span><span class="sr-only">${halfName(g)} half,</span> <span data-clock>${g.clock}</span>`;
    return `
    <section class="lb" data-hero aria-label="${m.title}">
      <div class="container lb__inner">
        <a class="lb__game" href="#" data-lgame data-g="${gameKey(g)}" data-stub="The live game center isn’t part of this prototype">
          <span class="lb__status">${status}</span>
          ${team(g.away, "away", g.as)}
          ${team(g.home, "home", g.hs)}
          <span class="lb__prob"><span class="lb__bar" aria-hidden="true"><i data-live-bar></i></span><span data-live-prob></span></span>
        </a>
        <div class="lb__actions">
          <button class="lb__mute" data-mute-scores aria-pressed="false">Mute score alerts</button>
          <button class="more-link" data-open-scores>All scores${ARROW}</button>
        </div>
      </div>
    </section>`;
  },

  // Pre-draft lead: countdown to Round 1, a sample three-pick mock and the Round 1 order.
  draftLead: (m) => `
    <section class="ev" data-hero aria-label="${m.title}" style="background-image:url('${hub.headerArt}')">
      <div class="container ev__inner">
        ${countdown(m, "Round 1 starts in")}
        <div class="ev__cell">
          <h2 class="ev__head">Mock draft <span>Sample</span></h2>
          <ol class="ev__list">${m.mock
            .map((p) => `<li><span class="ev__n">${p.n}</span><img src="${teamLogo(p.team)}" alt="${window.NFL_TEAM_NAMES[p.team]}"><span><b>${p.player}</b><small>${p.pos} · ${p.school}</small></span></li>`)
            .join("")}</ol>
          <a class="more-link" href="${storyHref("SI Mock Draft Central")}">Full mock draft${ARROW}</a>
        </div>
      </div>
      <div class="container ev__order">
        <h2 class="ev__head">Round 1 order</h2>
        <ol class="ev__strip" tabindex="0" aria-label="Round 1 order">${m.order.map((t, i) => `<li><span class="ev__n">${i + 1}</span><img src="${teamLogo(t)}" alt="">${teamShort(t)}</li>`).join("")}</ol>
        <a class="more-link" href="#" data-stub="The full draft order page isn’t part of this prototype">Full order${ARROW}</a>
      </div>
    </section>`,

  // Pre-game lead: countdown to the marquee tip, SI's pick for it, and the rest of tonight's games.
  pregameLead: (m) => {
    const g = marquee();
    if (!g) return "";
    const p = model(g);
    const later = hub.scores.games.filter((x) => !x.status && x !== g);
    return `
    <section class="ev" data-hero aria-label="${m.title}" style="background-image:url('${hub.headerArt}')">
      <div class="container ev__inner ev__inner--3">
        ${countdown({ start: g.tip, when: `${teamName(g.away)} ${AT} ${teamName(g.home)} · ${g.time} ET · ${g.tv}` }, "Tip-off in")}
        <div class="ev__cell">
          <h2 class="ev__head">SI's pick</h2>
          <p class="ev__bet">${teamName(p.team)} ${p.line}</p>
          <p class="ev__why">${p.reason}</p>
        </div>
        <div class="ev__cell ev__cell--last">
          <h2 class="ev__head">Also tonight</h2>
          <ul class="ev__games">${later.map((x) => `<li><span>${teamName(x.away)} ${AT} ${teamName(x.home)}</span><b>${x.time}</b></li>`).join("")}</ul>
        </div>
      </div>
    </section>`;
  },

  // Draft night lead: one slim bar for the pick on the clock (the latest picks are in the ticker).
  draftTracker: (m) => `
    <section class="lb" id="draft-tracker" data-hero aria-label="${m.title}">
      <div class="container lb__inner" data-draft-clock>
        <div class="lb__game">
          <span class="lb__status"><i class="live-dot" aria-hidden="true"></i>On the clock</span>
          <span class="lb__team"><img data-pick-logo src="${teamLogo(hub.draft.upcoming[0].team)}" alt=""><span class="lb__name" data-pick-team></span><span class="lb__meta" data-pick-meta></span></span>
          <span class="lb__timer"><b class="lb__score" data-pick-time role="timer" aria-label="Time left on the clock"></b><span class="lb__bar" aria-hidden="true"><i data-pick-bar></i></span></span>
          <span class="lb__last" data-pick-last></span>
          <p class="lb__announce" data-pick-announce aria-live="polite"></p>
        </div>
        <div class="lb__actions"><a class="more-link" href="#" data-stub="The full draft order isn’t part of this prototype">Full draft order${ARROW}</a></div>
      </div>
    </section>`,

  leadGrid: (m) => {
    const tile = (t, cls) => `
      <a class="tile ${cls}" href="${storyHref(t.title)}">
        <img src="${t.img}" alt=""${t.focus ? ` style="object-position: ${t.focus}"` : ""}>
        <div class="tile__body">
          ${t.featured ? `<span class="tile__bar"></span>` : ""}
          <h2 class="tile__title">${t.title}</h2>
          <span class="tile__meta">${t.meta}</span>
        </div>
      </a>`;
    [m.top, m.a, m.b, m.wide].forEach((t) => claim(t.title, "lead"));
    return `<section class="container lead" aria-label="Top stories">${tile(m.top, "tile--top")}${tile(m.a, "tile--a")}${tile(m.b, "tile--b")}${tile(m.wide, "tile--wide")}</section>`;
  },

  leadCarousel: (m) => `
    <section class="container lead-carousel" aria-label="Top stories">${(m.slides.forEach((s) => claim(s.title, "carousel")), "")}
      <div class="carousel" data-carousel tabindex="0" aria-roledescription="carousel" aria-label="Top stories. Use the arrow keys to change story.">
        <div class="carousel__track">
          ${m.slides
            .map(
              (s, i) => `
            <a class="carousel__slide" href="${storyHref(s.title)}" aria-label="${i + 1} of ${m.slides.length}: ${s.title}">
              <img src="${s.img}" alt="">
              <div class="carousel__body"><span class="tile__bar"></span><h2 class="carousel__title">${s.title}</h2><span class="tile__meta">${s.meta}</span></div>
            </a>`
            )
            .join("")}
        </div>
        <button class="carousel__btn carousel__btn--prev" aria-label="Previous story"><img src="assets/shared/chevron-left-white.svg" alt=""></button>
        <button class="carousel__btn carousel__btn--next" aria-label="Next story"><img src="assets/shared/chevron-right-white.svg" alt=""></button>
        <div class="carousel__dots">${m.slides.map((s, i) => `<button class="dot" aria-label="Show story ${i + 1}"${i ? "" : ` aria-current="true"`}></button>`).join("")}</div>
      </div>
      <div class="headlines">
        <h2 class="headlines__title">${m.headlinesTitle}</h2>
        <ol>${m.headlines.filter((h) => claim(h.title, "headlines")).map((h) => `<li><div><a href="${storyHref(h.title)}">${h.title}</a>${byline(h.source, h.time)}</div></li>`).join("")}</ol>
      </div>
      ${m.teams ? teamsStrip(m.teams) : ""}
    </section>`,

  // Featured video + "up next" list on desktop; featured + swipe rail on mobile. Everything opens the player.
  highlights: (m) => {
    const [lead, ...rest] = m.videos;
    return `
    <section class="band band--dark" aria-label="${m.title}">
      <div class="container">
        <div class="module-head">
          <h2 class="module-head__title">${m.title}</h2>
          <button class="more-link" data-play="0">Watch all ${m.videos.length}${ARROW}</button>
        </div>
        <div class="vhub">
          <button class="vhub__lead" data-play="0">
            <span class="vthumb vthumb--lead"><img src="${lead.img}" alt=""><span class="vplay vplay--lg">${ICON.play}</span><span class="video__time">${lead.time}</span></span>
            <span class="vhub__lead-title">${lead.title}</span>
          </button>
          <ol class="vhub__list">
            ${rest
              .slice(0, 4)
              .map(
                (v, i) => `
              <li><button class="vrow" data-play="${i + 1}">
                <span class="vthumb"><img src="${v.img}" alt="" loading="lazy"><span class="vplay">${ICON.play}</span><span class="video__time">${v.time}</span></span>
                <span class="vrow__title">${v.title}</span>
              </button></li>`
              )
              .join("")}
          </ol>
        </div>
      </div>
    </section>`;
  },

  betting: (m) => `
    <section class="band" aria-label="${m.title}">
      <div class="container with-rail">
        ${moduleHead(m.title, "All betting")}
        <aside class="with-rail__rail">${oddsWidget()}${AD.rail(250)}</aside>
        <div class="with-rail__main">
          <div class="grid">${m.cards.filter((c) => claim(c.title, "betting")).map((c, i) => card(c) + (i === 1 ? AD.inFeed() : "")).join("")}</div>
        </div>
      </div>
    </section>`,

  news: (m) => `
    <section class="band" aria-label="${m.title}">
      <div class="container with-rail">
        ${moduleHead(m.title, "All draft news")}
        <div class="with-rail__main">
          <div class="grid">${m.cards.filter((c) => claim(c.title, "news")).map((c, i) => card(c) + (i === 0 ? AD.inFeed() : "")).join("")}</div>
          <div class="compact-list">${m.rail.filter((s) => claim(s.title, "news rail")).map((s) => mini(s)).join("")}</div>
        </div>
        <aside class="with-rail__rail">${AD.rail()}</aside>
      </div>
    </section>`,

  network: () => `
    <section class="band" aria-label="Across our network">
      <div class="container">
        ${moduleHead("Across our network")}
        <div class="network">
          ${hub.network
            .map((col) => {
              const s = window.SOURCES[col.source];
              return `
              <div class="network__col">
                <h3 class="network__source">${sourceIcon(col.source)}${s.name}</h3>
                ${col.stories.filter((st) => claim(st.title, "network")).map((st) => mini({ ...st, source: col.source, time: st.time || "2 Hours" }, { hideSource: true, external: true })).join("")}
                <a class="more-link" href="#" data-stub="Opens ${s.name}, an Arena Group site">More from ${s.name}${ARROW}</a>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    </section>`,

  // Newsletter: the pitch (what it is, when it arrives, what's in it) beside a one-field form.
  newsletter: (m) => `
    <section class="container nl" aria-labelledby="nl-title" data-newsletter data-name="${m.name}">
      <div class="nl__pitch">
        <p class="nl__eyebrow">Free newsletter · ${m.name}</p>
        <h2 class="nl__title" id="nl-title">${m.title}</h2>
        <p class="nl__dek">${m.dek}</p>
        <ul class="nl__perks">${(m.perks || []).map((p) => `<li>${p}</li>`).join("")}</ul>
      </div>
      <div class="nl__panel">
        <form novalidate>
          <label class="newsletter__label" for="nl-email">Email address</label>
          <input id="nl-email" type="email" placeholder="name@example.com" autocomplete="email" aria-describedby="nl-error">
          <button class="btn-red" type="submit">Sign me up</button>
        </form>
        <p class="newsletter__error" id="nl-error" role="alert"></p>
        <p class="nl__legal">Free. Unsubscribe anytime. By signing up you agree to the Sports Illustrated <a href="#" data-stub>Terms of Use</a> and acknowledge the <a href="#" data-stub>Privacy Policy</a>.</p>
      </div>
    </section>`,
};

function countdown(m, label) {
  return `
    <div class="ev__count" data-countdown data-now="${m.now || ""}" data-start="${m.start}">
      <span class="ev__label">${label}</span>
      <p class="ev__digits" role="timer" aria-live="off" data-cd></p>
      <span class="ev__when">${m.when}</span>
    </div>`;
}

function setupCountdowns() {
  const t0 = Date.now();
  const units = (ms) => {
    const min = Math.max(0, Math.floor(ms / 60000));
    return { d: Math.floor(min / 1440), h: Math.floor((min % 1440) / 60), m: min % 60 };
  };
  const paint = () =>
    $$("[data-countdown]").forEach((el) => {
      const now = SIM ? simNow() : Date.parse(el.dataset.now) + (Date.now() - t0);
      const left = Date.parse(el.dataset.start) - now;
      const u = units(left);
      const parts = u.d ? [[u.d, "days"], [u.h, "hrs"], [u.m, "min"]] : [[u.h, "hrs"], [u.m, "min"]];
      $("[data-cd]", el).innerHTML = parts.map(([v, l]) => `<span><b>${String(v).padStart(2, "0")}</b><i>${l}</i></span>`).join("");
      $("[data-cd]", el).setAttribute("aria-label", parts.map(([v, l]) => `${v} ${{ days: "day", hrs: "hour", min: "minute" }[l]}${v === 1 ? "" : "s"}`).join(", "));
    });
  paint();
  setInterval(paint, SIM ? 1000 : 30000);
}

function moduleHead(title, seeAll) {
  return `
    <div class="module-head">
      <h2 class="module-head__title">${title}</h2>
      ${seeAll ? `<a class="more-link" href="#" data-stub="${seeAll} isn’t part of this prototype">${seeAll}${ARROW}</a>` : ""}
    </div>`;
}

function teamsStrip(m) {
  return `
    <div class="teams" role="group" aria-label="${m.title}">
      <h2 class="teams__title">${m.title}</h2>
      <div class="teams__track">${m.logos.map((t) => `<a href="#" data-stub="${t.name} team page" title="${t.name}"><img src="${t.img}" alt="${t.name}"></a>`).join("")}</div>
      <button class="teams__next" aria-label="More teams"><img src="assets/shared/chevron-right-dark.svg" alt=""></button>
    </div>`;
}

// The one card family: stacked (image over text), wide (side by side on desktop), compact row (mini).
function card(c) {
  return `
    <a class="card${c.layout === "wide" ? " card--wide" : ""}" href="${storyHref(c.title)}">
      <div class="card__img"><img src="${c.img}" alt="" loading="lazy"></div>
      <div class="card__body">
        ${c.chip ? `<span class="chip">${c.chip}</span>` : ""}
        <h3 class="card__title">${c.title}</h3>
        ${c.dek ? `<p class="card__dek">${c.dek}</p>` : ""}
        ${byline(c.source, c.time)}
      </div>
    </a>`;
}

// Compact row. Network rail stories are external (they open the partner site); everything else opens a hub article.
function mini(s, { hideSource = false, external = false } = {}) {
  const site = window.SOURCES[s.source]?.name;
  return `
    <a class="mini" href="${external ? "#" : storyHref(s.title)}" ${external ? `data-stub="Opens ${site}, an Arena Group site"` : ""}>
      <img class="mini__img" src="${s.img}" alt="" loading="lazy">
      <div class="mini__body"><h3 class="mini__title">${s.title}</h3>${hideSource ? `<span class="byline">${s.time}${external ? ` · on ${site}<span class="sr-only"> (opens partner site)</span>` : ""}</span>` : byline(s.source, s.time)}</div>
    </a>`;
}

// ---------- scores strip (inside the ticker panel) ----------

function scoresStrip() {
  const s = hub.scores;
  return `
    <div class="scores">
      <div class="scores__inner">
        <div class="scores__sport">
          <label for="sport">Sport</label>
          <select id="sport">${s.sports.map((x) => `<option>${x}</option>`).join("")}</select>
        </div>
        <div class="scores__date">
          <button class="icon-btn" data-day="-1" aria-label="Previous day"></button>
          <div class="scores__date-label" aria-live="polite"></div>
          <button class="icon-btn" data-day="1" aria-label="Next day"></button>
        </div>
        <div class="scores__track"></div>
        <button class="scores__mute" data-mute-scores aria-pressed="false">Mute score alerts</button>
      </div>
    </div>`;
}

// Screen readers hear score changes through one polite live region (not every clock tick).
// Every "Mute score alerts" button (live rail, scores panel) shares one setting.
let scoresMuted = false;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-mute-scores]");
  if (!b) return;
  scoresMuted = !scoresMuted;
  $$("[data-mute-scores]").forEach((x) => x.setAttribute("aria-pressed", String(scoresMuted)));
  toast(scoresMuted ? "Score alerts muted." : "Score alerts on.");
});
function announce(msg) {
  if (scoresMuted) return;
  let el = $("#live-announcer");
  if (!el) {
    document.body.insertAdjacentHTML("beforeend", '<p id="live-announcer" class="sr-only" aria-live="polite"></p>');
    el = $("#live-announcer");
  }
  el.textContent = msg;
}

// ---------- marquee game (follows the schedule clock) ----------
// Each half maps onto its schedule window (20:00 down to 0:00); the score builds basket by basket
// toward the final, so the same moment always shows the same score.

const marquee = () => hub.scores?.games.find((g) => g.marquee);
const halfName = (g) => (g.period === "1ST" ? "1st" : "2nd");

function marqueePhase(t) {
  const at = (fn) => SCHEDULE.find(fn)?.t;
  const share = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const half1 = at((p) => p.period === "1ST");
  const half = at((p) => p.state === "halftime");
  const half2 = at((p) => p.period === "2ND");
  const end = half2 + (half - half1); // the 2nd half runs as long as the 1st
  if (STATE.id === "halftime") return { status: "live", period: "HALF", secs: 0, f: 0.5 };
  if (STATE.id === "live" && t < half) {
    const x = share(half1, half);
    return { status: "live", period: "1ST", secs: Math.round(1200 * (1 - x)), f: x / 2 };
  }
  if (STATE.id === "live") {
    const x = share(half2, end);
    return { status: "live", period: "2ND", secs: Math.round(1200 * (1 - x)), f: 0.5 + x / 2 };
  }
  return { status: undefined, f: 0 };
}

function pointsBy(g, side, f) {
  const baskets = [];
  for (let sum = 0, n = 0; sum < g.final[side]; n++) {
    const r = seeded(`${g.away}${g.home}${side}${n}`);
    const b = Math.min(g.final[side] - sum, r < 0.18 ? 1 : r < 0.78 ? 2 : 3);
    baskets.push(b);
    sum += b;
  }
  return baskets.reduce((acc, b, k) => acc + ((k + 1) / baskets.length <= f + 1e-9 ? b : 0), 0);
}

// Other games: a two-hour window from tip, split into halves; the score builds the same way.
function gamePhase(g, t) {
  if (g.marquee) return marqueePhase(t);
  const x = (t - Date.parse(g.tip)) / 7.2e6;
  if (x < 0) return { status: undefined, f: 0 };
  if (x >= 1) return { status: "final", label: g.label || "Final", f: 1 };
  const second = x >= 0.5;
  return { status: "live", period: second ? "2ND" : "1ST", secs: Math.round(1200 * (1 - (second ? x * 2 - 1 : x * 2))), f: x };
}

const gameKey = (g) => `${g.away}-${g.home}`;

function syncGame(g, t) {
  if (!g.final) return;
  const p = gamePhase(g, t);
  Object.assign(g, p, {
    as: pointsBy(g, 0, p.f),
    hs: pointsBy(g, 1, p.f),
    clock: p.period && p.period !== "HALF" ? `${Math.floor(p.secs / 60)}:${String(p.secs % 60).padStart(2, "0")}` : "",
  });
}

// Live win probability: lead, sharpened as the clock runs down (2nd half, 20:00).
function paintLive(g, secs) {
  const box = $("[data-lgame]");
  if (!box) return;
  const margin = g.hs - g.as;
  const k = 0.12 + (1 - secs / 1200) * 0.25;
  const pHome = 1 / (1 + Math.exp(-k * margin));
  const lead = pHome >= 0.5 ? g.home : g.away;
  const pLead = Math.max(pHome, 1 - pHome);
  $("[data-live-prob]").textContent = `${teamName(lead)} ${pct(pLead)} to win`;
  $("[data-live-bar]").style.transform = `scaleX(${pLead})`;
  box.classList.toggle("is-home-lead", margin > 0);
  box.classList.toggle("is-away-lead", margin < 0);
}

function setupScores() {
  const panel = $("#scores-panel");
  if (!panel) return;
  const s = hub.scores;
  const tickerTrack = $("[data-ticker-track]");
  const toggle = $("[data-scores-toggle]");
  let offset = 0;
  const base = new Date(s.date + "T12:00:00");
  const track = $(".scores__track", panel);

  tickerTrack.innerHTML = s.games.map(tickerGame).join("");

  $("[data-open-scores]")?.addEventListener("click", () => {
    $(".masthead")?.classList.add("show-ticker");
    if (toggle.getAttribute("aria-expanded") !== "true") toggle.click();
    toggle.focus();
  });
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
    $("[data-more-label]", toggle).textContent = open ? "Hide scores" : `All ${s.games.length} games`;
  });

  function gamesFor(off) {
    if (off === 0) return s.games;
    // Other days: same matchups, all final (past) or all scheduled (future).
    return s.games.map((g, i) =>
      off < 0
        ? { away: g.away, home: g.home, homeRank: g.homeRank, status: "final", label: "Final", as: 60 + ((i * 7) % 25), hs: 58 + ((i * 11) % 27) }
        : { away: g.away, home: g.home, homeRank: g.homeRank, time: ["6:00 PM", "6:30 PM", "7:00 PM", "8:00 PM"][i % 4] }
    );
  }

  const team = (code, rank) => `<span class="game__team"><img src="${window.TEAM_LOGOS[code]}" alt=""><span>${rank ? `<small>(${rank})</small>` : ""}${code}</span></span>`;

  function render() {
    const d = new Date(base);
    d.setDate(d.getDate() + offset);
    $(".scores__date-label", panel).innerHTML = `<b>${d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}</b><span>${d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase()}</span>`;
    const md = `${d.getMonth() + 1}/${d.getDate()}`;
    track.innerHTML = gamesFor(offset)
      .map((g) => {
        let mid;
        if (g.status === "live") mid = `<span class="game__status">${g.period}<span class="game__clock" data-clock>${g.clock}</span></span><span class="game__score" data-score>${g.as} - ${g.hs}</span>`;
        else if (g.status === "final") mid = `<span class="game__status">${g.label}</span><span class="game__score">${g.as} - ${g.hs}</span>`;
        else mid = `<span class="game__score">${md}</span><span class="game__time">${g.time}</span>`;
        return `<a class="game ${g.status === "live" ? "game--live" : ""}" href="#" data-g="${gameKey(g)}" data-stub="Game pages aren’t part of this prototype">${team(g.away)}<span class="game__mid">${mid}</span>${team(g.home, g.homeRank)}</a>`;
      })
      .join("");
  }

  $$("[data-day]", panel).forEach((b) =>
    b.addEventListener("click", () => {
      offset += Number(b.dataset.day);
      render();
    })
  );
  $("#sport", panel).addEventListener("change", (e) => toast(`${e.target.value} scores aren’t in the prototype; showing NCAAB.`));

  // Every game follows the schedule clock (each second). A status change (tip-off, final) re-renders the
  // ticker and strip; otherwise each game's clock and score update in place wherever it appears. Marquee scores are announced at most every 15s.
  let announced = 0;
  const lead = s.games.find((g) => g.marquee && g.status === "live");
  const tick = () => {
    const before = s.games.map((g) => [g.status, g.as, g.hs, g.clock]);
    s.games.forEach((g) => syncGame(g, simNow()));
    if (s.games.some((g, i) => g.status !== before[i][0])) {
      tickerTrack.innerHTML = s.games.map(tickerGame).join("");
      render();
      return;
    }
    s.games.forEach((g, i) => {
      const scored = g.as !== before[i][1] || g.hs !== before[i][2];
      if (!scored && g.clock === before[i][3]) return;
      $$(`[data-g="${gameKey(g)}"]`).forEach((box) => {
        if (panel.contains(box) && offset !== 0) return;
        $$("[data-clock]", box).forEach((c) => (c.textContent = g.clock));
        if (!scored) return;
        $$("[data-score], [data-score-away], [data-score-home]", box).forEach((c) => {
          if (c.hasAttribute("data-score-away")) c.textContent = g.as;
          else if (c.hasAttribute("data-score-home")) c.textContent = g.hs;
          else c.textContent = panel.contains(c) ? `${g.as} - ${g.hs}` : `${g.as}–${g.hs}`;
          c.classList.remove("bump");
          void c.offsetWidth;
          c.classList.add("bump");
        });
      });
      if (g === lead) {
        paintLive(g, g.period === "2ND" ? g.secs : 1200);
        if (scored && Date.now() - announced > 15000) {
          announced = Date.now();
          announce(`${teamName(g.away)} ${g.as}, ${teamName(g.home)} ${g.hs}. ${g.clock} left in the ${halfName(g)} half.`);
        }
      }
    });
  };
  if (SIM && lead?.period !== "HALF") setInterval(tick, 1000);
  if (lead) paintLive(lead, lead.period === "2ND" ? lead.secs : 1200);
  render();
}

// ---------- odds ----------

// One control: the market. The slate's date is a label; more games load below.
function oddsWidget() {
  return `
    <section class="odds" aria-label="Betting odds">
      <div class="odds__top"><h2 class="odds__title">Betting odds</h2><span class="odds__book">SI Sportsbook</span></div>
      <p class="odds__hint"><span data-odate></span> · Select a game for the preview.</p>
      <div class="odds__markets" role="group" aria-label="Market">${["Spread", "Moneyline", "Total"].map((m, i) => `<button data-market="${m}" aria-pressed="${i === 0}">${m}</button>`).join("")}</div>
      <div data-orows></div>
      <button class="odds__more" data-omore>Load more games</button>
      <p class="odds__legal">21+. Odds and lines subject to change. Gambling problem? Call 1-800-GAMBLER.</p>
    </section>`;
}

const fmtLine = (n) => (n > 0 ? "+" : "") + n;
const juice = (seed) => [-105, -110, -115, -110, -120][seed % 5];

function oddsCells(g, market, i) {
  if (market === "Moneyline") {
    const fav = Math.round(110 + Math.abs(g.spread) * 32);
    const dog = fav - 20;
    return g.spread > 0 ? [`+${dog}`, `-${fav}`] : [`-${fav}`, `+${dog}`];
  }
  if (market === "Total") {
    const total = 128.5 + ((i * 7) % 15);
    return [`O ${total} (${juice(i)})`, `U ${total} (${juice(i + 1)})`];
  }
  return [`${fmtLine(g.spread)} (${juice(i)})`, `${fmtLine(-g.spread)} (${juice(i + 2)})`];
}

// SI's sample model: a home margin near the market's, nudged per matchup. The pick is whichever side
// the model likes against the line; the "best bet" is the largest gap on the slate.
function model(g) {
  let m = Math.round((g.spread + (seeded(g.away + g.home) - 0.5) * 6) * 2) / 2;
  if (m === g.spread) m += seeded(g.home) > 0.5 ? 0.5 : -0.5; // a pick needs a side: never exactly the line
  const edge = Math.abs(m - g.spread);
  const homeSide = m > g.spread;
  const team = homeSide ? g.home : g.away;
  const line = fmtLine(homeSide ? -g.spread : g.spread);
  const fav = m >= 0 ? g.home : g.away;
  const reason = `SI’s model has ${teamName(fav)} by ${Math.abs(m)}, ${edge} ${edge === 1 ? "point" : "points"} ${homeSide === m >= 0 ? "more" : "less"} than the line.`;
  return { m, edge, team, line, reason };
}
const bestOf = (list) => list.reduce((b, g) => (model(g).edge > (b ? model(b).edge : -1) ? g : b), null);
const spreadPlain = (code, line) => {
  const n = parseFloat(line);
  return n > 0 ? `${teamName(code)} ${line} covers if they win, or lose by fewer than ${n}.` : `${teamName(code)} ${line} covers if they win by more than ${Math.abs(n)}.`;
};
const mlPlain = (code, price) => (price.startsWith("-") ? `${teamName(code)} ${price}: bet $${price.slice(1)} to win $100.` : `${teamName(code)} ${price}: bet $100 to win $${price.slice(1)}.`);

function setupOdds() {
  const root = $(".odds");
  if (!root) return;
  const o = hub.odds;
  let games = [...o.games];
  let market = "Spread";
  const date = new Date(o.date + "T12:00:00");
  const rowsEl = $("[data-orows]", root);
  rowsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-game]");
    if (b) openPreview(games, Number(b.dataset.game), { market, date: $("[data-odate]", root).textContent, opener: b });
  });

  function render() {
    $("[data-odate]", root).textContent = date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    $$("[data-market]", root).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.market === market)));
    const best = bestOf(games);
    // Focus comes back to the same row when the market changes.
    const focused = rowsEl.contains(document.activeElement) ? document.activeElement.dataset.game : null;
    rowsEl.innerHTML = games
      .map((g, i) => {
        const [a, h] = oddsCells(g, market, i);
        const said = `${g.time}: ${teamName(g.away)} ${AT} ${teamName(g.home)}. ${market}: ${teamName(g.away)} ${a}, ${teamName(g.home)} ${h}.${g === best ? " SI best bet." : ""} Open game preview.`;
        return `
        <button class="odds__row${g === best ? " is-best" : ""}" data-game="${i}">
          <span class="sr-only">${said}</span>
          <span class="odds__time" aria-hidden="true">${g.time}${g === best ? '<span class="odds__best">Best bet</span>' : ""}</span>
          <span class="odds__teams" aria-hidden="true">
            <span class="odds__team"><img src="${window.TEAM_LOGOS[g.away]}" alt="">${g.away}</span>
            <span class="odds__team"><img src="${window.TEAM_LOGOS[g.home]}" alt="">${g.home}</span>
          </span>
          <span class="odds__lines" aria-hidden="true"><span>${a}</span><span>${h}</span></span>
          <i class="chev chev--right" aria-hidden="true"></i>
        </button>`;
      })
      .join("");
    if (focused != null) $(`[data-game="${focused}"]`, rowsEl)?.focus();
    $("[data-omore]", root).hidden = games.length > o.games.length;
  }

  $$("[data-market]", root).forEach((b) => b.addEventListener("click", () => ((market = b.dataset.market), render())));
  $("[data-omore]", root).addEventListener("click", () => {
    games = [...games, ...o.more];
    render();
  });
  render();
}

// ---------- draft night ----------

const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10] || "th");
const teamShort = (t) => t[0].toUpperCase() + t.slice(1);
const teamLogo = (t) => `assets/nfl/team-logo-${t}.png`;

function setupDraft() {
  const d = hub.draft;
  const tracker = $("[data-draft-clock]");
  const tickerTrack = $("[data-draft-ticker]");
  if (!d || (!tracker && !tickerTrack)) return;
  const made = [...d.made];
  const queue = [...d.upcoming];
  const clock = Number(params.get("clock")) || d.clock; // ?clock=5 fast-forwards demos
  let secs = clock;
  let paused = false;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  function render(fresh) {
    const now = queue[0];
    if (tickerTrack) {
      tickerTrack.innerHTML =
        (now
          ? `<li class="ticker__item ticker__game"><b>Pick ${now.n}</b><img src="${teamLogo(now.team)}" alt="">${teamShort(now.team)} <span class="ticker__state is-live" data-draft-time>${fmt(secs)}</span></li>`
          : `<li class="ticker__item"><b>Round 1 complete in this prototype</b></li>`) +
        made.slice(-3).reverse().map((p) => `<li class="ticker__item ticker__game"><b>${p.n}</b><img src="${teamLogo(p.team)}" alt="${teamShort(p.team)}">${p.player} <span class="ticker__state">${p.pos}</span></li>`).join("");
    }
    if (!tracker) return;
    if (now) {
      $("[data-pick-logo]", tracker).src = teamLogo(now.team);
      $("[data-pick-team]", tracker).textContent = window.NFL_TEAM_NAMES[now.team] || teamShort(now.team);
      $("[data-pick-meta]", tracker).textContent = `Round ${d.round} · Pick ${now.n}`;
    }
    $("[data-pick-time]", tracker).textContent = now ? fmt(secs) : "—";
    $("[data-pick-bar]", tracker).style.transform = `scaleX(${now ? secs / clock : 0})`;
    const last = made[made.length - 1];
    $("[data-pick-last]", tracker).innerHTML = last ? `Last pick: <b>${last.n}. ${teamShort(last.team)}</b> ${last.player}, ${last.pos}` : "";
    $("[data-pick-last]", tracker).classList.toggle("is-new", Boolean(fresh));
  }

  function pickIsIn() {
    const p = queue.shift();
    made.push(p);
    const msg = `With the ${ordinal(p.n)} pick, the ${window.NFL_TEAM_NAMES[p.team]} select ${p.player}, ${p.pos}, ${p.school}.`;
    if (tracker) {
      tracker.classList.add("is-pick");
      $("[data-pick-announce]", tracker).textContent = msg;
    } else toast(msg);
    paused = true;
    setTimeout(() => {
      tracker?.classList.remove("is-pick");
      secs = clock;
      paused = false;
      render(true);
    }, 3200);
  }

  setInterval(() => {
    if (paused || !queue.length) return;
    secs -= 1;
    if (secs <= 0) return pickIsIn();
    const t = fmt(secs);
    $$("[data-draft-time], [data-pick-time]").forEach((el) => (el.textContent = t));
    if (tracker) $("[data-pick-bar]", tracker).style.transform = `scaleX(${secs / clock})`;
  }, 1000);
  render();
}

// ---------- carousels / rails ----------

function setupCarousel() {
  $$("[data-carousel]").forEach((root) => {
    const track = $(".carousel__track", root);
    const dots = $$(".dot", root);
    let i = 0;
    const go = (n) => {
      i = (n + dots.length) % dots.length;
      track.style.transform = `translateX(-${i * 100}%)`;
      dots.forEach((d, k) => d.setAttribute("aria-current", k === i ? "true" : "false"));
      $$(".carousel__slide", root).forEach((sl, k) => (sl.inert = k !== i));
    };
    go(0);
    root.addEventListener("scroll", () => (root.scrollLeft = 0));
    $(".carousel__btn--prev", root).addEventListener("click", () => go(i - 1));
    $(".carousel__btn--next", root).addEventListener("click", () => go(i + 1));
    dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
    root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") go(i - 1);
      if (e.key === "ArrowRight") go(i + 1);
    });
    let x0 = null;
    root.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
    root.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  });
}

function setupTeams() {
  $$(".teams").forEach((t) => $(".teams__next", t).addEventListener("click", () => $(".teams__track", t).scrollBy({ left: 220 })));
}

// ---------- dialogs (shared by the player and the game preview) ----------

let lastOpener = null;
function openDialog(el, opener) {
  lastOpener = opener || document.activeElement;
  el.hidden = false;
  document.documentElement.classList.add("is-locked");
  requestAnimationFrame(() => el.classList.add("is-open"));
}
function closeDialog(el) {
  el.classList.remove("is-open");
  document.documentElement.classList.remove("is-locked");
  setTimeout(() => (el.hidden = true), 260);
  lastOpener?.focus();
}
function trapFocus(root, e) {
  if (e.key !== "Tab") return;
  const f = $$('button, [href], input, select, [tabindex]:not([tabindex="-1"])', root).filter((x) => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0];
  const last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

// ---------- video player ----------
// Playback is simulated (the prototype has posters, not video files): time advances at 4x,
// the poster drifts while playing, and the next video starts after a 5-second "Up next" countdown.

const SPEED = 4;
const toSecs = (t) => t.split(":").reduce((a, b) => a * 60 + Number(b), 0);
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function setupPlayer() {
  const mod = hub.modules.find((m) => m.type === "highlights");
  if (!mod) return;
  const videos = mod.videos;
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <div class="theater" role="dialog" aria-modal="true" aria-label="${mod.title} player" hidden>
      <div class="theater__top">
        <span class="theater__brand">${hubWordmark()} <span>${mod.title}</span></span>
        <span class="theater__count" data-count></span>
        <button class="icon-round" data-close aria-label="Close player">${ICON.close}</button>
      </div>
      <div class="theater__main">
        <div class="theater__stage">
          <div class="player" data-player>
            <div class="player__frame"><img class="player__poster" data-poster src="${videos[0].img}" alt=""></div>
            <p class="player__cc" data-cc-text></p>
            <button class="player__big" data-toggle aria-label="Play">${ICON.play}</button>
            <p class="sr-only" aria-live="polite" data-player-status></p>
            <div class="player__upnext" data-upnext hidden>
              <span class="player__upnext-label">Up next in <b data-upnext-n>5</b></span>
              <span class="player__upnext-title" data-upnext-title></span>
              <span class="player__upnext-actions"><button class="btn-red" data-play-now>Play now</button><button class="btn-ghost" data-cancel-next>Cancel</button></span>
            </div>
            <div class="player__controls">
              <div class="player__scrub" data-scrub role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0"><span class="player__track"><i data-progress></i></span></div>
              <div class="player__row">
                <button class="icon-btn-lg" data-prev aria-label="Previous video">${ICON.prev}</button>
                <button class="icon-btn-lg" data-toggle aria-label="Play">${ICON.play}</button>
                <button class="icon-btn-lg" data-next aria-label="Next video">${ICON.next}</button>
                <span class="player__time" data-time></span>
                <span class="player__note">Simulated playback · 4×</span>
                <button class="icon-btn-lg player__ccbtn" data-cc aria-pressed="true" aria-label="Captions">CC</button>
                <button class="icon-btn-lg" data-mute aria-label="Mute">${ICON.sound}</button>
              </div>
            </div>
          </div>
          <h2 class="theater__title" data-title></h2>
          <p class="theater__meta" data-meta></p>
          <p class="theater__exits"><a class="more-link" data-story-link hidden></a><a class="more-link" href="${hubHref}">All ${hub.name} coverage${ARROW}</a></p>
        </div>
        <aside class="theater__list" aria-label="Playlist">
          <h3>Up next</h3>
          <ol>${videos
            .map(
              (v, i) => `
            <li><button class="plrow" data-pl="${i}">
              <span class="plrow__thumb"><img src="${v.img}" alt="" loading="lazy"><span class="video__time">${v.time}</span></span>
              <span class="plrow__title">${v.title}</span>
              <span class="plrow__now">Now playing</span>
            </button></li>`
            )
            .join("")}</ol>
          <div class="theater__ad">${adBox("Companion", 300, 250)}</div>
        </aside>
      </div>
    </div>`
  );

  const el = $(".theater");
  const q = (s) => $(s, el);
  let i = 0;
  let t = 0;
  let playing = false;
  let muted = false;
  let timer = null;
  let countdown = null;
  let captions = true;
  // Sample caption track (playback is simulated): one line per 6 seconds of video.
  const CC = ["[Crowd noise]", "Inbound with the game on the line.", "Drives baseline, kicks it out…", "Shot goes up. Tipped… and it's in!", "[Crowd roars]", "What a finish to this one.", "Let's take another look at that.", "Watch the weak-side help here."];
  const status = (msg) => (q("[data-player-status]").textContent = msg);

  function load(n, autoplay = true) {
    i = (n + videos.length) % videos.length;
    t = 0;
    stopCountdown();
    const v = videos[i];
    q("[data-poster]").src = v.img;
    q("[data-poster]").style.animation = "none";
    void q("[data-poster]").offsetWidth;
    q("[data-poster]").style.animation = "";
    q("[data-title]").textContent = v.title;
    q("[data-meta]").textContent = `${hub.name} · ${v.time}`;
    const story = v.story && POOL.find((x) => x.title === v.story);
    const link = q("[data-story-link]");
    link.hidden = !story;
    if (story) (link.href = storyHref(story.title)), (link.innerHTML = `Read: ${story.title}${ARROW}`);
    q("[data-count]").textContent = `${i + 1} / ${videos.length}`;
    $$("[data-pl]", el).forEach((b, k) => {
      b.classList.toggle("is-current", k === i);
      b.setAttribute("aria-current", k === i ? "true" : "false");
    });
    $$("[data-pl]", el)[i].scrollIntoView({ block: "nearest" });
    paint();
    setPlaying(autoplay);
  }

  function paint() {
    const dur = toSecs(videos[i].time);
    q("[data-progress]").style.transform = `scaleX(${t / dur})`;
    q("[data-time]").textContent = `${clockOf(t)} / ${videos[i].time}`;
    q("[data-scrub]").setAttribute("aria-valuemax", String(dur));
    q("[data-scrub]").setAttribute("aria-valuenow", String(Math.floor(t)));
    q("[data-scrub]").setAttribute("aria-valuetext", `${clockOf(t)} of ${videos[i].time}`);
    q("[data-cc-text]").textContent = captions ? CC[Math.floor(t / 6) % CC.length] : "";
  }

  function setPlaying(on) {
    playing = on;
    el.classList.toggle("is-playing", on);
    $$("[data-toggle]", el).forEach((b) => {
      b.innerHTML = on ? ICON.pause : ICON.play;
      b.setAttribute("aria-label", on ? "Pause" : "Play");
    });
    clearInterval(timer);
    if (on)
      timer = setInterval(() => {
        t += SPEED / 4;
        if (t >= toSecs(videos[i].time)) {
          t = toSecs(videos[i].time);
          setPlaying(false);
          startCountdown();
        }
        paint();
      }, 250);
  }

  function startCountdown() {
    const next = videos[(i + 1) % videos.length];
    let n = 5;
    q("[data-upnext-title]").textContent = next.title;
    q("[data-upnext-n]").textContent = n;
    q("[data-upnext]").hidden = false;
    status(`Video ended. Up next in 5 seconds: ${next.title}. Play now or Cancel.`);
    countdown = setInterval(() => {
      n -= 1;
      q("[data-upnext-n]").textContent = n;
      if (n <= 0) load(i + 1);
    }, 1000);
  }
  function stopCountdown() {
    clearInterval(countdown);
    q("[data-upnext]").hidden = true;
  }

  function seek(delta) {
    t = Math.max(0, Math.min(toSecs(videos[i].time) - 0.25, t + delta));
    stopCountdown();
    paint();
  }

  function close() {
    setPlaying(false);
    stopCountdown();
    closeDialog(el);
  }

  $$("[data-toggle]", el).forEach((b) => b.addEventListener("click", () => setPlaying(!playing)));
  q("[data-prev]").addEventListener("click", () => load(t > 3 ? i : i - 1));
  q("[data-next]").addEventListener("click", () => load(i + 1));
  q("[data-play-now]").addEventListener("click", () => load(i + 1));
  q("[data-cancel-next]").addEventListener("click", () => (stopCountdown(), status("Autoplay canceled."), q("[data-next]").focus()));
  q("[data-cc]").addEventListener("click", (e) => {
    captions = !captions;
    e.currentTarget.setAttribute("aria-pressed", String(captions));
    paint();
  });
  q("[data-close]").addEventListener("click", close);
  q("[data-mute]").addEventListener("click", (e) => {
    muted = !muted;
    e.currentTarget.innerHTML = muted ? ICON.muted : ICON.sound;
    e.currentTarget.setAttribute("aria-label", muted ? "Unmute" : "Mute");
  });
  q("[data-scrub]").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    t = ((e.clientX - r.left) / r.width) * toSecs(videos[i].time);
    seek(0);
  });
  $$("[data-pl]", el).forEach((b) => b.addEventListener("click", () => load(Number(b.dataset.pl))));
  el.addEventListener("keydown", (e) => {
    trapFocus(el, e);
    if (e.key === "Escape") close();
    if (e.target.matches("button") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === " " || e.key === "k") (e.preventDefault(), setPlaying(!playing));
    if (e.key === "ArrowRight") seek(10);
    if (e.target.matches("[data-scrub]") && e.key === "Home") (e.preventDefault(), (t = 0), seek(0));
    if (e.target.matches("[data-scrub]") && e.key === "End") (e.preventDefault(), seek(Infinity));
    if (e.key === "c" || e.key === "C") q("[data-cc]").click();
    if (e.key === "ArrowLeft") seek(-10);
    if (e.key === "n" || e.key === "N") load(i + 1);
    if (e.key === "p" || e.key === "P") load(i - 1);
    if (e.key === "m" || e.key === "M") q("[data-mute]").click();
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-play]");
    if (!b) return;
    openDialog(el, b);
    load(Number(b.dataset.play));
    setTimeout(() => q("[data-close]").focus(), 30);
  });
}

function hubWordmark() {
  return `<b class="mark-inline">${hub.wordmark.main}</b>`;
}

// ---------- game preview (from the odds rows) ----------
// Lines, win probability and projected score are derived from the sample spread; records, form
// and player props are seeded placeholders until the stats and props feeds are wired up.

const TEAM_INFO = {
  CHSO: ["Charleston Southern", "Buccaneers"], UNCA: ["UNC Asheville", "Bulldogs"], NCAT: ["N.C. A&T", "Aggies"], RAD: ["Radford", "Highlanders"],
  BALL: ["Ball State", "Cardinals"], WMU: ["Western Michigan", "Broncos"], BUFF: ["Buffalo", "Bulls"], KENT: ["Kent State", "Golden Flashes"],
  BGSU: ["Bowling Green", "Falcons"], TOL: ["Toledo", "Rockets"], RICH: ["Richmond", "Spiders"], SBON: ["St. Bonaventure", "Bonnies"],
  CMY: ["Central Michigan", "Chippewas"], "M-OH": ["Miami (OH)", "RedHawks"], HAMP: ["Hampton", "Pirates"], HP: ["High Point", "Panthers"],
  XAV: ["Xavier", "Musketeers"], SJU: ["St. John’s", "Red Storm"], TXAM: ["Texas A&M", "Aggies"], ALA: ["Alabama", "Crimson Tide"],
  CCSU: ["Central Connecticut", "Blue Devils"], BRY: ["Bryant", "Bulldogs"],
};
Object.assign(TEAM_INFO, window.NCAA_TEAMS);
const teamName = (c) => (TEAM_INFO[c] || [c])[0];
const AT = hub.neutral ? "vs." : "at"; // tournament games are at neutral sites
// FNV-1a with a final mix, so near-identical keys ("BALL0", "BALL1") still spread across 0–1.
const seeded = (s) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};
const american = (p) => (p >= 0.5 ? `-${Math.round((p / (1 - p)) * 100)}` : `+${Math.round(((1 - p) / p) * 100)}`);
const pct = (p) => `${Math.round(p * 100)}%`;

let previewEl = null;
function openPreview(list, idx, ctx) {
  if (!previewEl) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="gp-title" hidden>
        <div class="drawer__scrim" data-dclose></div>
        <section class="drawer__panel" data-dpanel></section>
      </div>`
    );
    previewEl = $(".drawer");
    previewEl.addEventListener("click", (e) => {
      if (e.target.closest("[data-dclose]")) closeDialog(previewEl);
      const nav = e.target.closest("[data-dnav]");
      if (nav) {
        const dir = nav.textContent.includes("Next") ? "Next" : "Previous";
        render(Number(nav.dataset.dnav));
        [...previewEl.querySelectorAll("[data-dnav]")].find((b) => b.textContent.includes(dir))?.focus();
      }
    });
    previewEl.addEventListener("keydown", (e) => {
      trapFocus(previewEl, e);
      if (e.key === "Escape") closeDialog(previewEl);
    });
  }

  function render(n) {
    const g = list[n];
    const home = g.home;
    const away = g.away;
    // Probability and projected score come from SI's model, the same number behind the pick.
    const pick = model(g);
    const pHome = 1 / (1 + Math.exp(-0.135 * pick.m));
    const total = 128.5 + ((n * 7) % 15);
    const hs = Math.round((total + pick.m) / 2);
    const as = Math.round((total - pick.m) / 2);
    const fav = pick.m >= 0 ? home : away;
    const lineFav = g.spread >= 0 ? home : away;
    const readStory = POOL.find((s) => s.topic === "betting" && s.title !== hub.article.title);
    const [spA] = oddsCells(g, "Spread", n);
    const [mlA, mlH] = oddsCells(g, "Moneyline", n);
    const lines = ["Spread", "Moneyline", "Total"].map((m) => [m, ...oddsCells(g, m, n)]);
    const record = (c) => `${14 + Math.floor(seeded(c + "w") * 12)}–${7 + Math.floor(seeded(c + "l") * 8)}`;
    const form = (c) =>
      Array.from({ length: 5 }, (_, k) => (seeded(c + k) > 0.38 ? "W" : "L"))
        .map((r) => `<i class="form form--${r}" title="${r === "W" ? "Win" : "Loss"}">${r}</i>`)
        .join("");
    const props = (c, pTeam) =>
      [
        { role: "Leading scorer", prop: `${15 + Math.floor(seeded(c + "pts") * 6)}+ points` },
        { role: "Top rebounder", prop: `${7 + Math.floor(seeded(c + "reb") * 3)}+ rebounds` },
      ]
        .map((x) => {
          const p = Math.min(0.82, Math.max(0.22, 0.42 + seeded(c + x.role) * 0.22 + (pTeam - 0.5) * 0.3));
          return `
          <li class="prop">
            <span class="prop__who"><b>${x.role}</b><span>${teamName(c)} · ${x.prop}</span></span>
            <span class="prop__bar" aria-hidden="true"><i style="transform:scaleX(${p})"></i></span>
            <span class="prop__p"><b>${pct(p)}</b><span>${american(p)}</span></span>
          </li>`;
        })
        .join("");
    const team = (c, side) => `
      <div class="gp-team gp-team--${side}">
        <img src="${window.TEAM_LOGOS[c]}" alt="">
        <b>${teamName(c)}</b>
        <span>${TEAM_INFO[c]?.[1] || ""} · ${record(c)}</span>
        <span class="gp-form" aria-label="Last five games">${form(c)}</span>
      </div>`;

    $("[data-dpanel]", previewEl).innerHTML = `
      <header class="drawer__head">
        <div>
          <h2 id="gp-title">${teamName(away)} ${AT} ${teamName(home)}</h2>
          <p>${ctx.date} · ${g.time}${/\d:\d\d/.test(g.time) ? " ET" : ""} · Game preview</p>
        </div>
        <button class="icon-round icon-round--dark" data-dclose aria-label="Close game preview">${ICON.close}</button>
      </header>
      <div class="drawer__body">
        <div class="gp-matchup">${team(away, "away")}<span class="gp-at">at</span>${team(home, "home")}</div>

        <section class="gp-pick" aria-label="SI pick">
          <span class="gp-pick__label">${g === bestOf(list) ? "SI best bet" : "SI pick"}</span>
          <b class="gp-pick__bet">${teamName(pick.team)} ${pick.line}</b>
          <p class="gp-pick__why">${pick.reason}</p>
          ${readStory ? `<a class="more-link" href="${storyHref(readStory.title)}">Read: ${readStory.title}${ARROW}</a>` : ""}
        </section>

        <section class="gp-block">
          <h3>Win probability <span>SI model</span></h3>
          <div class="gp-prob" role="img" aria-label="${teamName(away)} ${pct(1 - pHome)}, ${teamName(home)} ${pct(pHome)}">
            <span style="flex:${1 - pHome}"><b>${away}</b> ${pct(1 - pHome)}</span>
            <span style="flex:${pHome}">${pct(pHome)} <b>${home}</b></span>
          </div>
          <p class="gp-note">${pick.m ? `SI's model has ${teamName(fav)} by ${Math.abs(pick.m)}` : "SI's model has it even"}; the market has ${teamName(lineFav)} by ${Math.abs(g.spread)}. Projected score: ${teamName(away)} ${as}, ${teamName(home)} ${hs}.</p>
        </section>

        <section class="gp-block">
          <h3>Lines <span>SI Sportsbook</span></h3>
          <table class="gp-lines">
            <thead><tr><th></th><th>${away}</th><th>${home}</th></tr></thead>
            <tbody>${lines.map(([m, a, h]) => `<tr><th>${m}</th><td${m === ctx.market ? ' class="is-sel"' : ""}>${a}</td><td${m === ctx.market ? ' class="is-sel"' : ""}>${h}</td></tr>`).join("")}</tbody>
          </table>
          <p class="gp-note gp-explain"><b>How to read it.</b> ${spreadPlain(away, spA.split(" ")[0])} ${mlPlain(home, mlH)} ${mlPlain(away, mlA)}</p>
        </section>

        <section class="gp-block">
          <h3>Players to watch</h3>
          <ul class="props">${props(away, 1 - pHome)}${props(home, pHome)}</ul>
          <p class="gp-note">The percentage is SI’s chance the player gets there; the price is that chance in betting odds (−170 means bet $170 to win $100). Sample data until the player-props feed is connected.</p>
        </section>

      </div>
      <footer class="drawer__foot">
        <a class="btn-red btn-block drawer__cta" href="#" data-stub="SI Sportsbook isn’t part of this prototype">Bet ${teamName(pick.team)} ${pick.line} on SI Sportsbook</a>
        <p class="drawer__legal">21+. Odds and lines subject to change. Gambling problem? Call 1-800-GAMBLER.</p>
        <div class="drawer__nav">
        <button class="btn-ghost-dark" data-dnav="${(n - 1 + list.length) % list.length}" ${list.length < 2 ? "disabled" : ""}><i class="chev chev--left" aria-hidden="true"></i>Previous game</button>
        <span>${n + 1} of ${list.length}</span>
        <button class="btn-ghost-dark" data-dnav="${(n + 1) % list.length}" ${list.length < 2 ? "disabled" : ""}>Next game<i class="chev chev--right" aria-hidden="true"></i></button>
        </div>
      </footer>`;
    $("[data-dpanel]", previewEl).scrollTop = 0;
  }

  render(idx);
  openDialog(previewEl, ctx.opener);
  setTimeout(() => $("[data-dclose].icon-round", previewEl)?.focus(), 30);
}

function setupNewsletter() {
  $$("[data-newsletter]").forEach((box) => {
    const form = $("form", box);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("input", form);
      const err = $(".newsletter__error", box);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
        input.setAttribute("aria-invalid", "true");
        err.textContent = "Enter an email address like name@example.com.";
        input.focus();
        return;
      }
      err.textContent = "";
      form.outerHTML = `<p class="newsletter__done" tabindex="-1"><span class="newsletter__check" aria-hidden="true"></span>You’re in. Look for the ${box.dataset.name || hub.name} newsletter at ${input.value.trim()}.</p>`;
      $(".newsletter__done", box).focus();
    });
    $("input", form).addEventListener("input", (e) => {
      if (e.target.getAttribute("aria-invalid") !== "true") return;
      e.target.removeAttribute("aria-invalid");
      $(".newsletter__error", box).textContent = "";
    });
  });
}

function setupStubs() {
  $(".anchor-ad__close")?.addEventListener("click", (e) => e.currentTarget.parentElement.remove());
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-stub]");
    if (!el) return;
    e.preventDefault();
    toast(el.dataset.stub || "Not part of this prototype.");
  });
}

// ---------- article ----------

// The design's article body is lorem ipsum; these paragraphs repeat the way the frames do.
const LOREM = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec vel sollicitudin ligula. Cras non dui ullamcorper, auctor eros nec, scelerisque orci.",
  `Aliquam dignissim, <a href="#" data-stub>magna nec sagittis finibus,</a> justo leo dictum ante, eget pharetra mauris enim eget magna. Fusce et malesuada felis. Integer <a href="#" data-stub>vehicula imperdiet</a>, ut posuere ante posuere ut. Phasellus laoreet, quam id porta maximus, ex nisl viverra dui, nec mollis felis mi et magna. Nulla aliquet velit eros, a iaculis arcu convallis quis.`,
  `<a href="#" data-stub>Integer vehicula</a> imperdiet magna, ut posuere ante posuere ut. Phasellus laoreet, quam id porta maximus, ex nisl viverra dui, nec mollis felis mi et magna. Nulla aliquet velit eros, a iaculis arcu convallis quis. Aliquam dignissim, magna nec sagittis finibus, justo leo dictum ante, eget pharetra mauris enim eget magna.`,
];

function renderArticle() {
  const a = ARTICLE;
  claim(a.title, "article");
  const p = (i) => `<p>${LOREM[i]}</p>`;
  return `
    <div class="article-layout">
      <article class="article">
        <header class="article__head">
          <div class="article__tags">${a.tags.map((t) => `<a class="article__tag" href="${hubHref}">${t}</a>`).join("")}</div>
          <h1 class="article__title">${a.title}</h1>
          ${a.dek ? `<p class="article__dek">${a.dek}</p>` : ""}
          <p class="article__byline">${a.byline}</p>
          <span class="article__bar"></span>
        </header>
        <figure class="article__hero"><img src="${a.hero}" alt=""></figure>
        <div class="article__body">
          ${p(0)}${p(1)}${p(0)}
          ${AD.inContent()}
          ${p(1)}
          ${inArticleModule()}
          ${p(0)}${p(2)}
          ${AD.inContent()}
          ${p(1)}
          ${hubNewsletterCard()}
          ${p(2)}
        </div>
        <footer class="article__foot">
          <h2>In this article <span>[${a.entities.length}]</span></h2>
          <div class="entity-row">${a.entities.map((e) => `<a class="entity" href="#" data-stub="${e} topic page">${e}</a>`).join("")}</div>
          <div class="author">
            <div class="author__top"><img src="assets/ncaa/author-avatar.png" alt="" width="32" height="32"><b>Greg Bishop</b></div>
            <p>A senior writer for Sports Illustrated whose feature subjects have ranged from Ricky Williams to Adrian Peterson to Aaron Rodgers. He spent time as the Jets beat writer for the New York Times and the Seahawks beat writer for the Seattle Times.</p>
            <div class="author__social">
              <a href="#" data-stub aria-label="Twitter"><img src="assets/shared/social-twitter.svg" alt=""></a>
              <a href="#" data-stub aria-label="Facebook"><img src="assets/shared/social-facebook.svg" alt=""></a>
            </div>
          </div>
        </footer>
        ${upNext()}
      </article>
      <aside class="article-layout__rail">${AD.rail()}</aside>
    </div>`;
}

// The hub's own newsletter, in the article body (replaces the generic Extra Mustard card on hub articles).
function hubNewsletterCard() {
  const title = (hub.modules.find((m) => m.type === "newsletter") || {}).title || `Keep up with ${hub.name}`;
  return `
    <aside class="nl-card" data-newsletter aria-label="${hub.name} newsletter">
      <h2 class="nl-card__title">${title}</h2>
      <p class="nl-card__dek">Get the ${hub.name} newsletter from Sports Illustrated.</p>
      <form novalidate>
        <label class="newsletter__label" for="nl-card-email">Email address</label>
        <input id="nl-card-email" type="email" placeholder="name@example.com" autocomplete="email" aria-describedby="nl-card-error">
        <button class="btn-red" type="submit">Subscribe</button>
      </form>
      <p class="newsletter__error" id="nl-card-error" role="alert"></p>
    </aside>`;
}

// The hub-branded module that pulls readers from an article back into the hub.
// Never lists the story being read.
function inArticleModule() {
  // Same-topic hub stories first (a betting article gets betting stories), topped up from the rest of the hub.
  const same = POOL.filter((s) => s.img && s.topic && s.topic === ARTICLE.topic);
  const rest = POOL.filter((s) => s.img && s.topic !== ARTICLE.topic);
  const unseen = (s) => !SEEN.has(s.title.trim().toLowerCase());
  const stories = [...same, ...rest].filter(unseen).slice(0, 3);
  stories.forEach((s) => claim(s.title, "in-article"));
  return `
    <aside class="in-article" aria-label="More from ${hub.name}">
      <a class="in-article__head" href="${hubHref}" style="--strip-pos:${hub.art.strip}">
        <span class="in-article__art${hub.art.stripFlip ? " is-flipped" : ""}" style="background-image:url('${hub.headerArt}')"></span>
        <h2 class="in-article__title">More from ${hub.name}</h2>${ARROW}
      </a>
      <div class="in-article__rows">${stories.map((s) => mini(s)).join("")}</div>
    </aside>`;
}

function upNext() {
  return `
    <section class="up-next" aria-label="Up next in ${hub.name}">
      ${moduleHead(`Up next in ${hub.name}`)}
      <div class="up-next__grid">
        ${POOL.filter((s) => s.img && !SEEN.has(s.title.trim().toLowerCase()))
          .slice(0, 3)
          .filter((s) => claim(s.title, "up next"))
          .map(
            (s) => `
          <a class="up-next__item" href="${storyHref(s.title)}">
            <img src="${s.img}" alt="" loading="lazy">
            <h3>${s.title}</h3>
            ${byline(s.source, s.time)}
          </a>`
          )
          .join("")}
      </div>
      <a class="btn-outline" href="${hubHref}">Back to the ${hub.name} hub</a>
    </section>`;
}

// ---------- schedule panel (prototype reviewer control) ----------
// Shows the simulated clock and the schedule. Reviewers can run or pause the clock, change its speed,
// skip to the next change, jump to any state, or pin a state the way an editor would.
// When the hub's state changes it reloads in place (the new page fades in),
// keeps the reader's scroll position and says what changed. It waits while a dialog is open or a field has focus.

const stateLabel = (id) => STATES.find((s) => s.id === id)?.label || id;
const etTime = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
const etDay = (t) => new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });
const stepName = (p) => stateLabel(p.state) + (p.period ? ` · ${p.period === "1ST" ? "1st" : "2nd"} half` : "");

function saveSim(changes = {}) {
  SIM.t = simNow();
  SIM.at = Date.now();
  Object.assign(SIM, changes);
  simStore(SIM_KEY, SIM);
}

function schedulePanel() {
  return `
    <aside class="sim" aria-label="Prototype: event schedule">
      <div class="sim__panel" id="sim-panel"${SIM.open ? "" : " hidden"}>
        <div class="sim__top"><h2>Event schedule</h2><span class="sim__tag">Prototype</span></div>
        <p class="sim__now"><span data-sim-day></span> <b data-sim-time></b> ET</p>
        <p class="sim__status" data-sim-status></p>
        <ol class="sim__steps">
          ${SCHEDULE.map((p, i) => `<li><button id="sim-jump-${i}" data-sim-jump="${i}"><span>${stepName(p)}</span><span class="sim__when">${etDay(p.t)}, ${etTime(p.t)}</span></button></li>`).join("")}
        </ol>
        <div class="sim__controls">
          <button class="sim__btn" id="sim-play" data-sim-play>${SIM.playing ? "Pause clock" : "Run clock"}</button>
          <label class="sr-only" for="sim-speed">Clock speed</label>
          <select class="sim__select" id="sim-speed" data-sim-speed>
            ${[[1, "Real time"], [60, "1 min per second"], [600, "10 min per second"]].map(([v, l]) => `<option value="${v}"${SIM.speed === v ? " selected" : ""}>${l}</option>`).join("")}
          </select>
          <button class="sim__btn sim__btn--next" id="sim-next" data-sim-next></button>
        </div>
        <label class="sim__label" for="sim-pin">Editor override</label>
        <select class="sim__select" id="sim-pin" data-sim-pin>
          <option value="">Follow the schedule</option>
          ${STATES.map((s) => `<option value="${s.id}"${SIM.pin === s.id ? " selected" : ""}>Pin: ${s.label}</option>`).join("")}
        </select>
      </div>
      <button class="sim__pill" data-sim-toggle aria-expanded="${SIM.open}" aria-controls="sim-panel">
        <i class="sim__dot${STATE.live ? " is-live" : ""}" aria-hidden="true"></i><span data-sim-pill-time></span><b>${STATE.label}</b><span class="sim__mode">${SIM.pin ? "Pinned" : "Auto"}</span>
      </button>
    </aside>`;
}

function setupSchedule() {
  if (!SIM) return;
  document.body.insertAdjacentHTML("beforeend", schedulePanel());
  const root = $(".sim");
  const panel = $("#sim-panel");
  const pill = $("[data-sim-toggle]", root);
  const nextOf = (t) => SCHEDULE.find((p) => p.t > t);
  const loaded = phaseAt(simNow()); // a jump between two windows of the same state (1st and 2nd half) also re-renders
  let pending = null;

  function paint() {
    const t = simNow();
    const next = nextOf(t);
    const scheduled = phaseAt(t);
    $("[data-sim-day]", root).textContent = etDay(t);
    $("[data-sim-time]", root).textContent = etTime(t);
    $("[data-sim-pill-time]", root).textContent = etTime(t);
    $$("[data-sim-jump]", root).forEach((b, i) => b.setAttribute("aria-current", SCHEDULE[i] === scheduled ? "step" : "false"));
    const nb = $("[data-sim-next]", root);
    nb.textContent = next ? `Skip to ${stateLabel(next.state)}` : "No more changes";
    nb.disabled = !next;
    let status = SIM.pin
      ? `Pinned to ${stateLabel(SIM.pin)} by an editor. ${scheduled.state === SIM.pin ? "The schedule agrees." : `The schedule says ${stateLabel(scheduled.state)}.`}`
      : `Following the schedule. ${next ? `Next: ${stepName(next)} at ${etTime(next.t)}.` : "No more changes scheduled."}`;
    if (pending) status = `Switching to ${pending} when you close the ${$(".theater:not([hidden])") ? "player" : $(".drawer.is-open") ? "preview" : "form"}.`;
    if (!SIM.playing) status += " Clock paused.";
    $("[data-sim-status]", root).textContent = status;
  }

  function check() {
    paint();
    const want = targetState();
    if (want === STATE.id && (SIM.pin || phaseAt(simNow()) === loaded)) return (pending = null);
    const field = document.activeElement?.matches("input, textarea, select") && !root.contains(document.activeElement);
    if ($(".theater:not([hidden])") || $(".drawer.is-open") || field) {
      const name = SIM.pin ? stateLabel(want) : stepName(phaseAt(simNow()));
      if (pending !== name) (pending = name), paint();
      return;
    }
    saveSim();
    simStore(`${SIM_KEY}-switch`, { y: scrollY, focus: root.contains(document.activeElement) ? document.activeElement.id : null });
    if (SIM.saved) location.replace(location.href);
    else {
      params.set("state", want);
      location.replace(`${location.pathname}?${params}`);
    }
  }

  const setOpen = (open) => {
    panel.hidden = !open;
    pill.setAttribute("aria-expanded", String(open));
    saveSim({ open });
  };
  pill.addEventListener("click", () => setOpen(panel.hidden));
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) (setOpen(false), pill.focus());
  });
  $$("[data-sim-jump]", root).forEach((b) => b.addEventListener("click", () => (saveSim({ t: SCHEDULE[b.dataset.simJump].t, pin: null }), check())));
  $("[data-sim-next]", root).addEventListener("click", () => {
    const next = nextOf(simNow());
    if (next) saveSim({ t: next.t, pin: null }), check();
  });
  $("[data-sim-play]", root).addEventListener("click", (e) => {
    saveSim({ playing: !SIM.playing });
    e.currentTarget.textContent = SIM.playing ? "Pause clock" : "Run clock";
    paint();
  });
  $("[data-sim-speed]", root).addEventListener("change", (e) => saveSim({ speed: Number(e.target.value) }));
  $("[data-sim-pin]", root).addEventListener("change", (e) => (saveSim({ pin: e.target.value || null }), check()));

  // Arrived from a switch: put the reader back where they were and say what changed.
  const arrived = simStore(`${SIM_KEY}-switch`);
  if (arrived) {
    simStore(`${SIM_KEY}-switch`, null);
    document.body.classList.add("is-switched");
    window.scrollTo(0, arrived.y || 0);
    if (arrived.focus) $(`#${arrived.focus}`)?.focus();
    toast(STATE.notice || `The hub switched to ${STATE.label}.`, 6000);
  }
  paint();
  setInterval(check, 1000);
}

// ---------- boot ----------

function boot() {
  document.title = `${page === "article" ? ARTICLE.title : hub.name} | SI`;
  if (SIM) (hub.scores?.games || []).forEach((g) => syncGame(g, simNow()));
  $("#chrome").innerHTML = renderMasthead() + (page === "home" && !STATE.live ? renderTicker() : "");
  const order = STATE.order || hub.modules.map((m) => m.type).filter((t) => t !== "draftTracker");
  const mods = order.map((t) => hub.modules.find((m) => m.type === t) || { type: t });
  $("#main").innerHTML =
    page === "article" ? renderArticle() : `<h1 class="sr-only">${hub.name}: latest from Sports Illustrated</h1>` + mods.map((m) => MODULES[m.type]({ ...m, title: (STATE.titles || {})[m.type] || m.title })).join("");
  document.body.insertAdjacentHTML("beforeend", anchorAd());
  if (hub.accent) document.documentElement.style.setProperty("--hub-accent", hub.accent);
  setupMasthead();
  setupScores();
  setupDraft();
  setupCountdowns();
  setupOdds();
  setupCarousel();
  setupTeams();
  setupPlayer();
  setupNewsletter();
  setupStubs();
  setupSchedule();
  renderCredits();
}

// Footer: a credit for every freely licensed photo on this page (CC licenses require one).
function renderCredits() {
  const used = new Set([...$$("img[src]").map((i) => i.getAttribute("src")), ...$$("[style*='background-image']").map((e) => (e.getAttribute("style").match(/url\('([^']+)'\)/) || [])[1])]);
  const list = (window.PHOTO_CREDITS || []).filter((c) => used.has(c.file));
  if (!list.length) return;
  $("#main").insertAdjacentHTML(
    "afterend",
    `<footer class="credits"><div class="container"><h2 class="credits__title">Photo credits</h2><p>${list
      .map((c) => `<a href="${c.url}" target="_blank" rel="noopener">${c.title.replace(/\.jpe?g$/i, "").replace(/_/g, " ")}</a> by ${c.by}, ${c.license}, resized`)
      .join(" · ")}. Other images are placeholders from the design file.</p></div></footer>`
  );
}

boot();
