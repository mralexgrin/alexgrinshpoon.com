// Hub configs. Each hub is a name, a wordmark, art, tabs, a ticker and an ordered module list;
// the renderer in hub.js builds the page from this alone.
// Ad slots are modules too: "billboard" (970x250 desktop / 300x250 mobile in-feed),
// "leaderboard" (728x90 desktop / 300x250 mobile in-feed). The mobile anchor and the
// desktop 300x600 rails are added by the renderer on every page.
//
// Content rules (the renderer enforces the first one and warns in the console):
// - A story appears once per page.
// - Each hub carries only its own sport; every headline describes the photo it sits on.
// Headlines that aren't from the design frames are generic placeholders written to fit their photo.

const SOURCES = {
  si: { name: "Sports Illustrated", mark: "si" },
  spun: { name: "The Spun", logo: "assets/ncaa/logo-thespun.png" },
  fannation: { name: "FanNation", logo: "assets/ncaa/logo-fannation.png" },
  athlon: { name: "Athlon Sports", logo: "assets/ncaa/logo-athlon.png" },
  ap: { name: "AP" },
};

window.HUBS = {
  ncaa: {
    id: "ncaa",
    name: "NCAA Tournament",
    headerArt: "assets/ncaa/header-art.jpg",
    wordmark: { main: "NCAA", sub: "Tournament" },
    accent: "#ffa04d", // court orange, used sparingly on hub-branded surfaces
    neutral: true, // tournament games are at neutral sites: "vs.", not "at"
    art: { bar: "center 38% / 1440px auto", strip: "-125px -208px / 823px auto" },
    ticker: { type: "scores" },
    // Event states. Each picks a ticker and a module order; `notice` is what the reader is told when the hub switches.
    states: [
      {
        id: "pregame",
        label: "Pre-game",
        ticker: { type: "scores" },
        order: ["pregameLead", "leadGrid", "billboard", "betting", "highlights", "leaderboard", "network", "newsletter"],
        notice: "Pre-game: tonight's games and SI's pick lead the hub.",
      },
      { id: "live", label: "Game night", live: true, ticker: { type: "scores" }, order: ["liveLead", "leadGrid", "billboard", "highlights", "betting", "leaderboard", "network", "newsletter"], notice: "Tip-off: the hub switched to live coverage." },
      {
        id: "halftime",
        label: "Halftime",
        live: true,
        ticker: { type: "scores" },
        order: ["liveLead", "highlights", "leadGrid", "billboard", "betting", "leaderboard", "network", "newsletter"],
        titles: { highlights: "First-half highlights" },
        notice: "Halftime: first-half highlights moved up.",
      },
    ],
    // When each state starts. The hub follows this on its own; an editor can pin a state instead.
    // Game day is Thu, Mar 17, 2022, the First Round (marquee tip 7 PM ET, a 20-minute halftime).
    // The hub opens on the 2nd half (`default`), which is also where a ?state=live link lands.
    schedule: [
      { state: "pregame", at: "2022-03-17T16:00:00-04:00" },
      { state: "live", period: "1ST", at: "2022-03-17T19:00:00-04:00" },
      { state: "halftime", at: "2022-03-17T19:52:00-04:00" },
      { state: "live", period: "2ND", at: "2022-03-17T20:12:00-04:00", default: true },
    ],
    article: {
      tags: ["NCAA Tournament", "NCAAM"],
      title: "Eight Teams With the Best Odds to Win the Men’s NCAA Tournament",
      dek: "The favorites, the best values and the long shots worth a look before the bracket is set.",
      byline: "SI Staff  •  Mar 16, 2022",
      hero: "assets/ncaa/lead-top.jpg",
      topic: "betting",
      entities: ["Gonzaga Bulldogs", "Arizona Wildcats", "Kentucky Wildcats"],
    },
    inArticle: {
      stories: [
        { img: "assets/ncaa/net-athlon-3.jpg", title: "Georgetown Releases Statement Supporting Patrick Ewing", source: "athlon", time: "Yesterday" },
        { img: "assets/ncaa/net-fn-3.jpg", title: "Roy Williams’s Wife Stopped Him From Working With Bob Knight", source: "fannation", time: "7 Hours" },
        { img: "assets/ncaa/net-spun-1.jpg", title: "Baylor vs. Gonzaga: Revisiting the Last National Title Game", source: "spun", time: "3 Hours" },
      ],
    },
    upNext: [
      { img: "assets/ncaa/lead-sm1.jpg", title: "Duke Ends Longest ACC Title Drought of Coach K‘s Tenure", source: "fannation", time: "3 Hours" },
      { img: "assets/ncaa/lead-wide.jpg", title: "Caitlin Clark, Iowa Jump to No. 12 in Women’s AP Top 25", source: "ap", time: "Yesterday" },
      { img: "assets/ncaa/story-winners.jpg", title: "Winners Club: Men’s NCAAB Futures and the Latest Bracket", source: "si", time: "6 Hours" },
    ],
    tabs: ["Home", "Men’s Tournament", "Women’s Tournament", "Brackets", "Live Games", "Teams", "Schedule", "Betting", "FanNation"],
    modules: [
      { type: "pregameLead", title: "Tonight" },
      { type: "liveLead", title: "Tonight’s games" },
      {
        type: "leadGrid",
        top: { featured: true, img: "assets/ncaa/lead-top.jpg", focus: "center 72%", title: "Eight Teams With the Best Odds to Win the Men’s NCAA Tournament", meta: "Kevin Sweeney • SI • 1 Hour" },
        a: { img: "assets/ncaa/lead-sm1.jpg", title: "Duke Ends Longest ACC Title Drought of Coach K‘s Tenure", meta: "FanNation • 3 Hours" },
        b: { img: "assets/ncaa/lead-sm2.jpg", title: "Gonzaga, Arizona Lead Men’s AP Poll Despite Losses", meta: "AP • 5 Hours" },
        wide: { img: "assets/ncaa/lead-wide.jpg", title: "Caitlin Clark, Iowa Jump to No. 12 in Women’s AP Top 25", meta: "AP • Yesterday" },
      },
      { type: "billboard" },
      {
        type: "highlights",
        title: "Game highlights",
        videos: [
          { img: "assets/ncaa/hl-1.jpg", title: "Buzzer‑Beater Tip‑In Caps a Wild Finish", time: "2:30" },
          { img: "assets/ncaa/hl-2.jpg", title: "Gonzaga Highlights: The Zags’ Second-Half Surge", time: "3:10", story: "Gonzaga, Arizona Lead Men’s AP Poll Despite Losses" },
          { img: "assets/ncaa/hl-3.jpg", title: "Once-Viral Sensation Seventh Woods Picks Up the Pieces in the MEAC", time: "1:45" },
          { img: "assets/ncaa/hl-4.jpg", title: "Baylor Highlights: The Bears Lock In on Defense", time: "2:19" },
          { img: "assets/ncaa/lead-sm1.jpg", title: "Coach K’s Final Season: Inside the Last Stretch at Cameron", time: "4:02", story: "Duke Ends Longest ACC Title Drought of Coach K‘s Tenure" },
          { img: "assets/ncaa/lead-wide.jpg", title: "Caitlin Clark’s Best Plays From Iowa’s Win Streak", time: "3:47", story: "Caitlin Clark, Iowa Jump to No. 12 in Women’s AP Top 25" },
        ],
      },
      {
        type: "betting",
        title: "Betting & analysis",
        cards: [
          { layout: "wide", chip: "Betting", img: "assets/ncaa/story-eightteams.jpg", title: "Bracket Value: Five Teams the Odds Are Underrating", source: "si", time: "1 Hour" },
          { chip: "Opinion", img: "assets/ncaa/story-favorites.jpg", title: "There Are 3 Favorites To Win The 2022 NCAA Tournament", dek: "With March now officially upon us, it’s time to start making predictions for this year’s NCAA Tournament.", source: "spun", time: "4 Hours" },
          { chip: "Betting", img: "assets/ncaa/story-winners.jpg", title: "Winners Club: Men’s NCAAB Futures and the Latest Bracket", dek: "Tuesday was the first day of March, and five top-25 college basketball teams lost – three of those losses in upset fashion. Coincidence? Or just March?", source: "si", time: "6 Hours" },
        ],
      },
      { type: "leaderboard" },
      { type: "network" },
      {
        type: "newsletter",
        name: "SI March Madness Daily",
        title: "March Madness, every morning",
        dek: "Last night’s results, today’s must-watch games and SI’s best bets. In your inbox by 7 AM ET through the title game.",
        perks: ["Every result in two minutes", "Today’s best games and where to watch", "SI’s picks against the spread"],
      },
    ],
    network: [
      {
        source: "spun",
        stories: [
          { img: "assets/ncaa/net-spun-1.jpg", title: "Baylor vs. Gonzaga: Revisiting the Last National Title Game", time: "3 Hours" },
          { img: "assets/ncaa/net-spun-2.jpg", title: "Charleston Southern Pulls Off Upset With Buzzer Beater Tip-In", time: "5 Hours" },
          { img: "assets/ncaa/net-spun-3.jpg", title: "Baylor Enters March With a Title to Defend", time: "8 Hours" },
        ],
      },
      {
        source: "fannation",
        stories: [
          { img: "assets/ncaa/net-fn-1.jpg", title: "Iowa’s Offense Is Built for a March Run", time: "2 Hours" },
          { img: "assets/ncaa/net-fn-2.jpg", title: "Five Freshmen Who Could Swing Your Bracket", time: "4 Hours" },
          { img: "assets/ncaa/net-fn-3.jpg", title: "Roy Williams’s Wife Stopped Him From Working With Bob Knight", time: "7 Hours" },
        ],
      },
      {
        source: "athlon",
        stories: [
          { img: "assets/ncaa/net-athlon-1.jpg", title: "Mid-Major Guards Who Can Win Your Bracket Pool", time: "1 Hour" },
          { img: "assets/ncaa/net-athlon-2.jpg", title: "Defense Wins in March: The Field’s Stingiest Teams", time: "6 Hours" },
          { img: "assets/ncaa/net-athlon-3.jpg", title: "Georgetown Releases Statement Supporting Patrick Ewing", time: "Yesterday" },
        ],
      },
    ],
    scores: {
      sports: ["NCAAB", "NCAAW", "NBA", "NHL"],
      date: "2022-03-17",
      games: [
        { away: "LONG", home: "TENN", tip: "2022-03-17T12:15:00-04:00", time: "12:15 PM", final: [56, 88] },
        { away: "NORF", home: "BAY", tip: "2022-03-17T12:40:00-04:00", time: "12:40 PM", final: [49, 85] },
        { away: "MARQ", home: "UNC", tip: "2022-03-17T13:45:00-04:00", time: "1:45 PM", final: [63, 95] },
        { away: "RICH", home: "IOWA", marquee: true, tip: "2022-03-17T19:00:00-04:00", time: "7:00 PM", tv: "truTV", spread: 10, final: [67, 63] },
        { away: "SPC", home: "UK", tip: "2022-03-17T21:40:00-04:00", time: "9:40 PM", final: [85, 79], label: "F/OT" },
        { away: "SDST", home: "PROV", tip: "2022-03-17T21:50:00-04:00", time: "9:50 PM", final: [57, 66] },
      ],
    },
    odds: {
      date: "2022-03-18",
      games: [
        { time: "12:15 PM", away: "LUC", home: "OSU", spread: 1.5 },
        { time: "2:00 PM", away: "DAV", home: "MSU", spread: 1.5 },
        { time: "3:10 PM", away: "UAB", home: "HOU", spread: 8.5 },
        { time: "4:30 PM", away: "CHAT", home: "ILL", spread: 7 },
        { time: "7:10 PM", away: "TCU", home: "SHU", spread: 1 },
      ],
      more: [
        { time: "7:20 PM", away: "DEL", home: "VILL", spread: 15.5, top25: true },
        { time: "7:27 PM", away: "CSUF", home: "DUKE", spread: 18, top25: true },
        { time: "9:20 PM", away: "WSU", home: "ARIZ", spread: 19.5, top25: true },
        { time: "9:40 PM", away: "JVST", home: "AUB", spread: 16.5, top25: true },
      ],
    },
  },
};

const NFL_TEAMS = ["bills", "dolphins", "jets", "patriots", "bengals", "browns", "ravens", "steelers", "colts", "jaguars", "texans", "titans", "broncos", "chargers", "chiefs", "raiders", "cowboys", "eagles", "commanders", "giants", "bears", "lions", "packers", "vikings", "buccaneers", "falcons", "panthers", "saints", "49ers", "cardinals", "rams", "seahawks"];

window.HUBS.nfl = {
  id: "nfl",
  name: "NFL Draft",
  headerArt: "assets/nfl/header-art.jpg",
  wordmark: { main: "NFL", sub: "Draft 2022" },
  accent: "#8fb8ff", // shield blue, lifted for dark surfaces
  art: { bar: "right 40% / 1440px auto", strip: "-762px -40px / 1202px auto", stripFlip: true },
  // 2022 NFL Draft, Las Vegas.
  states: [
    { id: "predraft", label: "Pre-draft", order: ["draftLead", "leadCarousel", "billboard", "news", "leaderboard", "network", "newsletter"], notice: "Pre-draft: the countdown and mock draft lead the hub." },
    { id: "draftnight", label: "Draft night", live: true, ticker: { type: "clock" }, order: ["draftTracker", "leadCarousel", "billboard", "news", "leaderboard", "network", "newsletter"], notice: "The draft is on: the pick tracker leads the hub." },
  ],
  // Combine week through Round 1.
  schedule: [
    { state: "predraft", at: "2022-03-04T12:00:00-05:00" },
    { state: "draftnight", at: "2022-04-28T20:00:00-04:00" },
  ],
  // 2022 NFL Draft, Round 1. The real clock is 10:00 a pick; the prototype runs 1:12 so a pick lands while you watch.
  draft: {
    round: 1,
    clock: 72,
    made: [
      { n: 1, team: "jaguars", player: "Travon Walker", pos: "DE", school: "Georgia" },
      { n: 2, team: "lions", player: "Aidan Hutchinson", pos: "DE", school: "Michigan" },
      { n: 3, team: "texans", player: "Derek Stingley Jr.", pos: "CB", school: "LSU" },
      { n: 4, team: "jets", player: "Sauce Gardner", pos: "CB", school: "Cincinnati" },
      { n: 5, team: "giants", player: "Kayvon Thibodeaux", pos: "EDGE", school: "Oregon" },
      { n: 6, team: "panthers", player: "Ikem Ekwonu", pos: "OT", school: "NC State" },
      { n: 7, team: "giants", player: "Evan Neal", pos: "OT", school: "Alabama" },
      { n: 8, team: "falcons", player: "Drake London", pos: "WR", school: "USC" },
    ],
    upcoming: [
      { n: 9, team: "seahawks", player: "Charles Cross", pos: "OT", school: "Mississippi State" },
      { n: 10, team: "jets", player: "Garrett Wilson", pos: "WR", school: "Ohio State" },
      { n: 11, team: "saints", player: "Chris Olave", pos: "WR", school: "Ohio State" },
      { n: 12, team: "lions", player: "Jameson Williams", pos: "WR", school: "Alabama" },
    ],
  },
  ticker: {
    type: "schedule",
    label: "Draft schedule",
    items: [
      { when: "Thu, Apr 28 · 8 PM ET", what: "Round 1" },
      { when: "Fri, Apr 29 · 7 PM ET", what: "Rounds 2–3" },
      { when: "Sat, Apr 30 · 12 PM ET", what: "Rounds 4–7" },
      { when: "No. 1 pick", what: "Jacksonville" },
    ],
    more: "Draft order",
  },
  article: {
    tags: ["NFL", "NFL Draft"],
    title: "NFL combine 2022: what to know from QB measurements",
    dek: "Keep up to date while the quarterbacks go through official measurements.",
    byline: "SI Staff  •  Mar 3, 2022",
    hero: "assets/nfl/article-hero.jpg",
    topic: "combine",
    entities: ["Kenny Pickett", "Malik Willis", "Matt Corral"],
  },
  inArticle: {
    stories: [
      { img: "assets/nfl/module-thumb-1.jpg", title: "Kayvon Thibodeaux Scouting Report: Edge, Oregon", source: "si", time: "4 Hours" },
      { img: "assets/nfl/module-thumb-2.jpg", title: "Aidan Hutchinson Scouting Report: Edge, Michigan", source: "fannation", time: "3 Hours" },
      { img: "assets/nfl/module-thumb-3.jpg", title: "Kyle Hamilton Scouting Report: Safety, Notre Dame", source: "athlon", time: "5 Hours" },
    ],
  },
  upNext: [
    { img: "assets/nfl/hero-1.jpg", title: "SI Mock Draft Central", source: "si", time: "1 Hour" },
    { img: "assets/nfl/story-bills-strategy.jpg", title: "Inside Look at the Bills Draft Strategy from the 2022 NFL Combine", source: "si", time: "2 Hours" },
    { img: "assets/nfl/story-combine-interview.jpg", title: "Combine Interview with Former Biletnikoff Nominee", source: "fannation", time: "6 Hours" },
  ],
  tabs: ["Home", "Rankings", "Scouting Reports", "Mock Draft", "Drafted Players", "FanNation"],
  modules: [
    { type: "draftTracker", title: "Round 1 tracker" },
    // Pre-draft lead: the prototype's "now" is combine week. Round 1 order is the first 12 picks entering draft week.
    {
      type: "draftLead",
      title: "Draft countdown",
      now: "2022-03-04T12:00:00-05:00",
      start: "2022-04-28T20:00:00-04:00",
      when: "Thu, Apr 28 · 8 PM ET · Las Vegas",
      mock: [
        { n: 1, team: "jaguars", player: "Aidan Hutchinson", pos: "EDGE", school: "Michigan" },
        { n: 2, team: "lions", player: "Kayvon Thibodeaux", pos: "EDGE", school: "Oregon" },
        { n: 3, team: "texans", player: "Ikem Ekwonu", pos: "OT", school: "NC State" },
      ],
      order: ["jaguars", "lions", "texans", "jets", "giants", "panthers", "giants", "falcons", "seahawks", "jets", "commanders", "vikings"],
    },
    {
      type: "leadCarousel",
      slides: [
        { img: "assets/nfl/hero-1.jpg", title: "SI Mock Draft Central", meta: "Kevin Sweeney • SI • 1 Hour" },
        { img: "assets/nfl/module-thumb-2.jpg", title: "Aidan Hutchinson Scouting Report: Edge, Michigan", meta: "Sports Illustrated • 3 Hours" },
        { img: "assets/nfl/module-thumb-1.jpg", title: "Kayvon Thibodeaux Scouting Report: Edge, Oregon", meta: "Sports Illustrated • 4 Hours" },
        { img: "assets/nfl/thumb-georgetown.jpg", title: "Kyle Hamilton Scouting Report: Safety, Notre Dame", meta: "FanNation • 5 Hours" },
      ],
      headlinesTitle: "NFL Draft Headlines",
      headlines: [
        { title: "NFL combine: Top 5 prospects at each offensive position", source: "si", time: "1 Hour" },
        { title: "NFL mock draft: A star CB’s slide", source: "fannation", time: "2 Hours" },
        { title: "Three-round 2022 NFL mock draft 1.0", source: "athlon", time: "4 Hours" },
        { title: "Pre-combine edition lands 4 QBs in Round 1", source: "si", time: "6 Hours" },
        { title: "NFL combine tracker: Best performances from Indy", source: "si", time: "Yesterday" },
      ],
      teams: { title: "Follow The Teams", logos: NFL_TEAMS.map((t) => ({ name: t[0].toUpperCase() + t.slice(1), img: `assets/nfl/team-logo-${t}.png` })) },
    },
    { type: "billboard" },
    {
      type: "news",
      title: "More NFL Draft 2022 News",
      cards: [
        { layout: "wide", img: "assets/nfl/story-bills-strategy.jpg", title: "Inside Look at the Bills Draft Strategy from the 2022 NFL Combine", source: "si", time: "2 Hours" },
        { img: "assets/nfl/story-combine-results.jpg", title: "2022 NFL Scouting Combine Testing Results", dek: "Testing results for the 2022 NFL Draft prospects at the Scouting Combine. Note: This will be updated as information arrives.", source: "athlon", time: "3 Hours" },
        { img: "assets/nfl/story-combine-interview.jpg", title: "Combine Interview with Former Biletnikoff Nominee", dek: "Purdue’s David Bell sat down with the media ahead of his field drills at the 2022 NFL Combine", source: "fannation", time: "6 Hours" },
      ],
      rail: [
        { img: "assets/nfl/thumb-zappe.jpg", title: "Garrett Wilson or Drake London? Ranking the Top Receivers", source: "si", time: "1 Hour" },
        { img: "assets/nfl/thumb-eight-teams.jpg", title: "SEC Prospects to Watch on Day 2", source: "fannation", time: "4 Hours" },
        { img: "assets/nfl/thumb-rics-rankings.jpg", title: "Ric’s Rankings: 2022 NFL Draft Big Board | Defensive Line", source: "fannation", time: "5 Hours" },
        { img: "assets/nfl/article-hero.jpg", title: "Quarterback Interviews: What We Learned at the Podium", source: "athlon", time: "7 Hours" },
      ],
    },
    { type: "leaderboard" },
    { type: "network" },
    {
      type: "newsletter",
      name: "SI Draft Daily",
      title: "The draft, every morning",
      dek: "Mock drafts, prospect reports and what teams are saying. In your inbox by 7 AM ET through Round 7.",
      perks: ["SI’s latest mock draft", "Prospect reports from the combine", "Trade talk, sorted"],
    },
  ],
  network: [
    {
      source: "spun",
      stories: [
        { img: "assets/nfl/net-spun-1.jpg", title: "Edge Rushers Lead a Deep Defensive Class", time: "2 Hours" },
        { img: "assets/nfl/net-spun-2.jpg", title: "Malik Willis Scouting Report: Quarterback, Liberty", time: "4 Hours" },
        { img: "assets/nfl/net-spun-3.jpg", title: "Combine Interviews: Prospects Make Their Case", time: "6 Hours" },
      ],
    },
    {
      source: "fannation",
      stories: [
        { img: "assets/nfl/net-fn-1.jpg", title: "Giants Hold Two Top-10 Picks: How They Could Use Them", time: "1 Hour" },
        { img: "assets/nfl/net-fn-2.jpg", title: "Kenny Pickett Scouting Report: Quarterback, Pitt", time: "3 Hours" },
        { img: "assets/nfl/net-fn-3.jpg", title: "GM Pressers: Five Takeaways From Combine Week", time: "5 Hours" },
      ],
    },
    {
      source: "athlon",
      stories: [
        { img: "assets/nfl/net-athlon-1.jpg", title: "Combine 40 Times: The Fastest Runs in Indianapolis", time: "2 Hours" },
        { img: "assets/nfl/net-athlon-2.jpg", title: "Alabama’s Draft Class: Who Goes in Round 1?", time: "4 Hours" },
        { img: "assets/nfl/net-athlon-3.jpg", title: "Day 2 Quarterbacks Worth a Look", time: "8 Hours" },
      ],
    },
  ],
};

window.SOURCES = SOURCES;

// Freely licensed photos from Wikimedia Commons (resized). Each page credits the ones it shows, in its footer.
window.PHOTO_CREDITS = [
  { file: "assets/ncaa/header-art.jpg", title: "2022 NCAA Final Four UNC-Kansas Panorama.jpg", by: "Disc Wheel", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:2022_NCAA_Final_Four_UNC-Kansas_Panorama.jpg" },
  { file: "assets/ncaa/lead-top.jpg", title: "2022 NCAA Final Four Kansas vs. Villanova 2nd Half 32 seconds to go.jpg", by: "Disc Wheel", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:2022_NCAA_Final_Four_Kansas_vs._Villanova_2nd_Half_32_seconds_to_go.jpg" },
  { file: "assets/ncaa/story-favorites.jpg", title: "2022 NCAA National Championship Kansas North Carolina PreGame.jpg", by: "Disc Wheel", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:2022_NCAA_National_Championship_Kansas_North_Carolina_PreGame.jpg" },
  { file: "assets/ncaa/lead-sm2.jpg", title: "Hunter Sallis Chet Holmgren.jpg", by: "Steve Cheng, Bruin Report Online", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Hunter_Sallis_Chet_Holmgren.jpg" },
  { file: "assets/ncaa/lead-sm1.jpg", title: "Mike Krzyzewski (34013989955).jpg", by: "Chairman of the Joint Chiefs of Staff", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Mike_Krzyzewski_(34013989955).jpg" },
  { file: "assets/ncaa/net-fn-1.jpg", title: "Keegan Murray 2022.jpg", by: "Alexander Jonesi", license: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Keegan_Murray_2022.jpg" },
  { file: "assets/ncaa/net-athlon-2.jpg", title: "AJ Wilson vs. Tennessee.jpg", by: "Gamecock Central", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:AJ_Wilson_vs._Tennessee.jpg" },
  { file: "assets/ncaa/net-athlon-3.jpg", title: "Patrick Ewing 2021.jpg", by: "Alexander Jonesi", license: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Patrick_Ewing_2021.jpg" },
  { file: "assets/nfl/net-athlon-3.jpg", title: "DesmondRidder2021.jpg", by: "R24KBerg Photos", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:DesmondRidder2021.jpg" },
  { file: "assets/nfl/net-spun-1.jpg", title: "Travon Walker vs Commanders 2022.jpg", by: "All-Pro Reels", license: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Travon_Walker_vs_Commanders_2022.jpg" },
  { file: "assets/nfl/module-thumb-2.jpg", title: "UM Northwestern 10.23.21 1320 (51628030218).jpg", by: "Maize & Blue Nation", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:UM_Northwestern_10.23.21_1320_(51628030218).jpg" },
];

// Story topics: an article's "More from" module shows stories that share its topic.
window.STORY_TOPICS = {
  "Eight Teams With the Best Odds to Win the Men’s NCAA Tournament": "betting",
  "Bracket Value: Five Teams the Odds Are Underrating": "betting",
  "There Are 3 Favorites To Win The 2022 NCAA Tournament": "betting",
  "Winners Club: Men’s NCAAB Futures and the Latest Bracket": "betting",
  "Duke Ends Longest ACC Title Drought of Coach K‘s Tenure": "teams",
  "Gonzaga, Arizona Lead Men’s AP Poll Despite Losses": "teams",
  "Caitlin Clark, Iowa Jump to No. 12 in Women’s AP Top 25": "teams",
  "2022 NFL Scouting Combine Testing Results": "combine",
  "Combine Interview with Former Biletnikoff Nominee": "combine",
  "Quarterback Interviews: What We Learned at the Podium": "combine",
  "NFL combine: Top 5 prospects at each offensive position": "combine",
  "NFL combine tracker: Best performances from Indy": "combine",
  "Aidan Hutchinson Scouting Report: Edge, Michigan": "prospects",
  "Kayvon Thibodeaux Scouting Report: Edge, Oregon": "prospects",
  "Kyle Hamilton Scouting Report: Safety, Notre Dame": "prospects",
  "Garrett Wilson or Drake London? Ranking the Top Receivers": "prospects",
  "Ric’s Rankings: 2022 NFL Draft Big Board | Defensive Line": "prospects",
  "SEC Prospects to Watch on Day 2": "prospects",
  "SI Mock Draft Central": "mock",
  "NFL mock draft: A star CB’s slide": "mock",
  "Three-round 2022 NFL mock draft 1.0": "mock",
  "Pre-combine edition lands 4 QBs in Round 1": "mock",
  "Inside Look at the Bills Draft Strategy from the 2022 NFL Combine": "mock",
};

// Tournament teams: name, nickname, and a brand-like color for the monogram badge used where there's no logo art.
window.NCAA_TEAMS = {
  GONZ: ["Gonzaga", "Bulldogs", "#041e42"], GAST: ["Georgia State", "Panthers", "#0039a6"], BSU: ["Boise State", "Broncos", "#0033a0"], MEM: ["Memphis", "Tigers", "#003087"],
  UCONN: ["UConn", "Huskies", "#000e2f"], NMSU: ["New Mexico State", "Aggies", "#8c0b42"], ARK: ["Arkansas", "Razorbacks", "#9d2235"], UVM: ["Vermont", "Catamounts", "#154734"],
  ND: ["Notre Dame", "Fighting Irish", "#0c2340"], TTU: ["Texas Tech", "Red Raiders", "#cc0000"], MTST: ["Montana State", "Bobcats", "#003875"], MSU: ["Michigan State", "Spartans", "#18453b"],
  DAV: ["Davidson", "Wildcats", "#ac1a2f"], DUKE: ["Duke", "Blue Devils", "#003087"], CSUF: ["Cal State Fullerton", "Titans", "#00274c"],
  BAY: ["Baylor", "Bears", "#154734"], NORF: ["Norfolk State", "Spartans", "#007a53"], UNC: ["North Carolina", "Tar Heels", "#2b6aa6"], MARQ: ["Marquette", "Golden Eagles", "#003366"],
  SMC: ["Saint Mary’s", "Gaels", "#06315b"], IND: ["Indiana", "Hoosiers", "#990000"], UCLA: ["UCLA", "Bruins", "#2d68c4"], AKR: ["Akron", "Zips", "#041e42"],
  TEX: ["Texas", "Longhorns", "#a84a00"], VT: ["Virginia Tech", "Hokies", "#630031"], PUR: ["Purdue", "Boilermakers", "#1a1a1a"], YALE: ["Yale", "Bulldogs", "#00356b"],
  MURR: ["Murray State", "Racers", "#002144"], USF: ["San Francisco", "Dons", "#00543c"], UK: ["Kentucky", "Wildcats", "#0033a0"], SPC: ["Saint Peter’s", "Peacocks", "#004b8d"],
  ARIZ: ["Arizona", "Wildcats", "#cc0033"], WSU: ["Wright State", "Raiders", "#046a38"], SHU: ["Seton Hall", "Pirates", "#004488"], TCU: ["TCU", "Horned Frogs", "#4d1979"],
  HOU: ["Houston", "Cougars", "#c8102e"], UAB: ["UAB", "Blazers", "#1e6b52"], ILL: ["Illinois", "Fighting Illini", "#13294b"], CHAT: ["Chattanooga", "Mocs", "#00386b"],
  CSU: ["Colorado State", "Rams", "#1e4d2b"], MICH: ["Michigan", "Wolverines", "#00274c"], TENN: ["Tennessee", "Volunteers", "#b35c00"], LONG: ["Longwood", "Lancers", "#002855"],
  OSU: ["Ohio State", "Buckeyes", "#bb0000"], LUC: ["Loyola Chicago", "Ramblers", "#7d2235"], VILL: ["Villanova", "Wildcats", "#00205b"], DEL: ["Delaware", "Blue Hens", "#00539f"],
  KU: ["Kansas", "Jayhawks", "#0051ba"], TXSO: ["Texas Southern", "Tigers", "#5a1f3d"], SDSU: ["San Diego State", "Aztecs", "#a6192e"], CREI: ["Creighton", "Bluejays", "#005ca9"],
  IOWA: ["Iowa", "Hawkeyes", "#1a1a1a"], PROV: ["Providence", "Friars", "#1a1a1a"], SDST: ["South Dakota State", "Jackrabbits", "#0033a0"], LSU: ["LSU", "Tigers", "#461d7c"],
  ISU: ["Iowa State", "Cyclones", "#c8102e"], WIS: ["Wisconsin", "Badgers", "#c5050c"], COLG: ["Colgate", "Raiders", "#821019"], USC: ["USC", "Trojans", "#990000"],
  MIA: ["Miami", "Hurricanes", "#005030"], AUB: ["Auburn", "Tigers", "#0c2340"], JVST: ["Jacksonville State", "Gamecocks", "#cc0000"],
};

window.NFL_TEAM_NAMES = {
  jaguars: "Jacksonville Jaguars", lions: "Detroit Lions", texans: "Houston Texans", jets: "New York Jets",
  giants: "New York Giants", panthers: "Carolina Panthers", falcons: "Atlanta Falcons", seahawks: "Seattle Seahawks",
  saints: "New Orleans Saints", commanders: "Washington Commanders", vikings: "Minnesota Vikings",
};

// Team logos: odds rows use the design file's logo assets; the rest are cropped from the scores-strip screenshot.
const monogram = (code, color) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="${color}"/><text x="20" y="20" dy=".35em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${code.length > 3 ? 10 : code.length > 2 ? 12 : 14}" fill="#fff">${code}</text></svg>`)}`;

window.TEAM_LOGOS = {
  BALL: "assets/ncaa/team-ball.png", WMU: "assets/ncaa/team-wmu.png",
  BUFF: "assets/ncaa/team-buff.png", KENT: "assets/ncaa/team-kent.png",
  BGSU: "assets/ncaa/team-bgsu.png", TOL: "assets/ncaa/team-tol.png",
  RICH: "assets/ncaa/team-rich.png", SBON: "assets/ncaa/team-sbon.png",
  CMY: "assets/ncaa/team-cmy.png", "M-OH": "assets/ncaa/team-moh.png",
  CHSO: "assets/ncaa/scores/chso.png", UNCA: "assets/ncaa/scores/unca.png",
  NCAT: "assets/ncaa/scores/ncat.png", RAD: "assets/ncaa/scores/rad.png",
  HAMP: "assets/ncaa/scores/hamp.png", HP: "assets/ncaa/scores/hp.png",
  XAV: "assets/ncaa/scores/xav.png", SJU: "assets/ncaa/scores/sju.png",
  TXAM: "assets/ncaa/scores/txam.png", ALA: "assets/ncaa/scores/ala.png",
  CCSU: "assets/ncaa/scores/ccsu.png", BRY: "assets/ncaa/scores/bry.png",
};
for (const [code, [, , color]] of Object.entries(window.NCAA_TEAMS)) window.TEAM_LOGOS[code] ||= monogram(code, color);
