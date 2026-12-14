import { loadSportsData, formatLocalTime, formatLocalDate } from "./data.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const page = document.body.dataset.page || "home";
const sportsData = await loadSportsData();
const CONTACT_EMAIL = "";
const navItems = [
  ["Home", "index.html", "home"], ["Football", "football.html", "football"], ["Live Scores", "live-scores.html", "live-scores"],
  ["Fixtures", "fixtures.html", "fixtures"], ["Results", "results.html", "results"], ["News", "news.html", "news"],
  ["Leagues", "leagues.html", "leagues"], ["Transfers", "transfers.html", "transfers"], ["Basketball", "basketball.html", "basketball"],
  ["Rugby", "rugby.html", "rugby"], ["Tennis", "tennis.html", "tennis"], ["More Sports", "more-sports.html", "more-sports"], ["Advertise", "advertise.html", "advertise"]
];
const titles = {
  home: ["Global Sports Daily", "Your World of Sports, Updated Daily."], football: ["Football", "Scores, fixtures and league tables from football around the world."],
  "live-scores": ["Live Scores", "Follow live football scores and match status. Updates are shown when data is available."],
  fixtures: ["Fixtures", "Upcoming football fixtures, shown in your local timezone."], results: ["Results", "Completed football matches and final scores."],
  news: ["Sports News", "Latest sports headlines from independent publishers."], leagues: ["League Tables", "Football standings for supported competitions."],
  transfers: ["Transfers", "Football transfer news and reports from trusted publishers."], basketball: ["Basketball", "Basketball news and information, when connected data is available."],
  rugby: ["Rugby", "Rugby news, fixtures and results from supported sources."], tennis: ["Tennis", "Tennis news, fixtures and results from supported sources."],
  cricket: ["Cricket", "Cricket news and information when supported data is available."],
  "more-sports": ["More Sports", "Explore cricket, athletics, boxing, Formula 1 and volleyball."],
  athletics: ["Athletics", "Athletics news and information when supported data is available."],
  boxing: ["Boxing", "Boxing news and information when supported data is available."],
  "formula-1": ["Formula 1", "Formula 1 news and information when supported data is available."],
  volleyball: ["Volleyball", "Volleyball news and information when supported data is available."],
  search: ["Search", "Search sports headlines, teams, competitions and fixtures."],
  team: ["Team information", "Club fixtures and results supported by the connected data provider."],
  player: ["Player information", "Player information supported by connected data providers."], article: ["Sports article", "Read original sports coverage from the publisher."],
  advertise: ["Advertise With Us", "Reach a global audience of sports fans."], about: ["About Us", "Independent sports information for fans around the world."],
  contact: ["Contact", "Get in touch with the Global Sports Daily team."], "privacy-policy": ["Privacy Policy", "How Global Sports Daily handles visitor information."],
  terms: ["Terms of Use", "Terms that apply when using Global Sports Daily."], disclaimer: ["Disclaimer", "Important information about third-party sports data and content."]
};
const [title, description] = titles[page] || titles.home;
document.title = page === "home" ? title : `${title} | Global Sports Daily`;
document.querySelector('meta[name="description"]')?.setAttribute("content", description);
document.querySelector('link[rel="canonical"]')?.setAttribute("href", new URL(location.pathname, location.origin).href);
for (const [property, value] of Object.entries({
  "og:title": document.title,
  "og:description": description,
  "og:type": page === "article" ? "article" : "website",
  "og:url": location.href,
  "twitter:card": "summary"
})) {
  const isTwitter = property.startsWith("twitter:");
  let tag = document.querySelector(`meta[${isTwitter ? "name" : "property"}="${property}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(isTwitter ? "name" : "property", property);
    document.head.append(tag);
  }
  tag.content = value;
}
const content = document.querySelector("#app");
const h = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
};
const matches = sportsData.matches || [];
let articles = sportsData.news || [];
let editorialArticle = null;
let advertisements = [];
if (SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_PROJECT")
    && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) {
  try {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const adsResult = await supabase.from("advertisements").select("name,placement,image_url,target_url").eq("active", true);
    if (adsResult.error) throw adsResult.error;
    advertisements = adsResult.data || [];
    if (page === "article") {
      const slug = new URLSearchParams(location.search).get("slug");
      if (slug) {
        const { data, error } = await supabase.from("articles").select("title,slug,summary,body,source_url,published_at").eq("slug", slug).eq("status", "published").maybeSingle();
        if (error) throw error;
        editorialArticle = data;
      }
    } else {
      const { data, error } = await supabase.from("articles").select("title,slug,summary,source_url,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(50);
      if (error) throw error;
      articles = [...(data || []).map((article) => ({ ...article, local: true, publishedAt: article.published_at, url: article.source_url, source: "Global Sports Daily" })), ...articles];
    }
  } catch (error) {
    console.warn("Editorial content could not be loaded:", error);
  }
}
if (page === "article" && editorialArticle) {
  document.title = `${editorialArticle.title} | Global Sports Daily`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", editorialArticle.summary || editorialArticle.title);
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = editorialArticle.summary || editorialArticle.title;
  document.querySelector('meta[property="og:url"]').content = location.href;
  document.querySelector('link[rel="canonical"]').href = location.href;
  const structuredData = document.createElement("script");
  structuredData.type = "application/ld+json";
  structuredData.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: editorialArticle.title,
    description: editorialArticle.summary,
    datePublished: editorialArticle.published_at,
    mainEntityOfPage: location.href,
    publisher: { "@type": "Organization", name: "Global Sports Daily" }
  });
  document.head.append(structuredData);
}
const compIds = Object.keys(sportsData.standings || {});
const uniqueCompetitions = [...new Set(matches.map((m) => m.competition?.name).filter(Boolean))];
const statusLabel = (match) => match.status === "IN_PLAY" || match.status === "PAUSED" ? (match.status === "PAUSED" ? "Half-time" : "Live") : match.status === "FINISHED" ? "Full-time" : match.status === "SCHEDULED" || match.status === "TIMED" ? "Upcoming" : match.status || "Scheduled";

function matchCard(match) {
  const home = match.homeTeam || {}, away = match.awayTeam || {}, live = ["IN_PLAY", "PAUSED"].includes(match.status);
  const score = match.score?.fullTime || {};
  const homeScore = score.home ?? match.score?.halfTime?.home;
  const awayScore = score.away ?? match.score?.halfTime?.away;
  const scheduled = ["SCHEDULED","TIMED"].includes(match.status) && match.utcDate;
  const teamRow = (team) => `<div class="team-row"><a class="team" href="team.html?id=${encodeURIComponent(team.id || "")}">${team.crest ? `<img src="${h(team.crest)}" alt="" loading="lazy">` : '<span class="crest">FC</span>'}${h(team.name || "Team")}</a>${team.id ? `<button class="favorite-button" type="button" data-favorite-team="${h(team.id)}" data-team-name="${h(team.name)}" aria-label="Toggle favorite ${h(team.name)}">☆</button>` : ""}</div>`;
  return `<article class="match-card card"><div class="match-meta"><div class="competition">${h(match.competition?.name || "Football")}</div><div>${h(formatLocalDate(match.utcDate, { day: "numeric", month: "short" }))} · ${h(formatLocalTime(match.utcDate))}</div>${scheduled ? `<button class="remind-button" type="button" data-remind="${h(match.id)}" data-kickoff="${h(match.utcDate)}" data-match-name="${h(`${home.name || "Home"} vs ${away.name || "Away"}`)}">Remind me</button>` : ""}</div><div class="teams">${teamRow(home)}${teamRow(away)}</div><div class="match-score">${homeScore ?? "–"} : ${awayScore ?? "–"}<small class="status ${live ? "live" : ""}">${h(statusLabel(match))}</small></div></article>`;
}

function newsCard(article) {
  const date = article.publishedAt ? new Date(article.publishedAt) : null;
  const href = article.local ? `article.html?slug=${encodeURIComponent(article.slug)}` : article.url || "#";
  const target = article.local ? "" : ' target="_blank" rel="noopener noreferrer"';
  const source = safeHttpUrl(article.url);
  const sourceLink = source ? ` · <a href="${h(source)}" target="_blank" rel="noopener noreferrer">${article.local ? "Source ↗" : "Read original article ↗"}</a>` : "";
  return `<article class="news-card card"><div class="news-date">${date && !Number.isNaN(date.valueOf()) ? `${h(new Intl.DateTimeFormat(undefined,{day:"2-digit",month:"short"}).format(date))}` : "NEWS"}</div><div><a href="${h(href)}"${target}><h3>${h(article.title)}</h3></a><p>${h(article.source || "Original publisher")}${sourceLink}</p></div></article>`;
}

function updatedText() {
  return sportsData.updatedAt ? `Last updated ${h(new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(sportsData.updatedAt)))}` : "Live data is not connected yet.";
}

function empty(titleText, message) {
  return `<div class="empty"><strong>${h(titleText)}</strong>${h(message)}</div>`;
}

function adSlot(placement, className = "") {
  const ad = advertisements.find((item) => item.placement.toLowerCase() === placement.toLowerCase());
  if (!ad) return `<div class="ad-slot ${className}" aria-label="Advertisement">Advertisement · ${h(placement)}</div>`;
  const target = safeHttpUrl(ad.target_url);
  const image = safeHttpUrl(ad.image_url);
  const content = image ? `<img src="${h(image)}" alt="${h(ad.name)}" loading="lazy" style="max-width:100%;max-height:100%;object-fit:contain">` : h(ad.name);
  return `<div class="ad-slot ${className}" aria-label="Advertisement">${target ? `<a href="${h(target)}" target="_blank" rel="sponsored noopener noreferrer">${content}</a>` : content}</div>`;
}

function matchSection(list, emptyTitle = "No matches available", emptyMessage = "The connected provider has not returned matches for this view yet.") {
  return list.length ? `<div class="match-list">${list.map(matchCard).join("")}</div>` : empty(emptyTitle, emptyMessage);
}

function articleSection(list) {
  return list.length ? `<div class="news-list">${list.map(newsCard).join("")}</div>` : empty("No headlines available", "News feeds will appear here after a publisher feed has been configured and refreshed.");
}

function standingsTable(standings) {
  if (!standings?.length) return empty("Standings unavailable", "Table data is not available from the connected provider yet.");
  return `<div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th>Team</th><th>MP</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr></thead><tbody>${standings.map((row) => `<tr><td class="pos">${h(row.position)}</td><td>${row.team?.crest ? `<img src="${h(row.team.crest)}" alt="" width="18" height="18" style="vertical-align:middle;margin-right:6px">` : ""}${h(row.team?.name || "Team")}</td><td>${h(row.playedGames)}</td><td>${h(row.won)}</td><td>${h(row.draw)}</td><td>${h(row.lost)}</td><td>${h(row.goalsFor)}</td><td>${h(row.goalsAgainst)}</td><td>${h(row.goalDifference)}</td><td><strong>${h(row.points)}</strong></td></tr>`).join("")}</tbody></table></div>`;
}

function pageHead() {
  return `<section class="page-head"><div class="wrap"><div class="crumb">GLOBAL SPORTS DAILY / ${h(title.toUpperCase())}</div><h1>${h(title)}</h1><p>${h(description)}</p></div></section>`;
}

const localNow = new Date();
const today = `${localNow.getFullYear()}-${String(localNow.getMonth()+1).padStart(2,"0")}-${String(localNow.getDate()).padStart(2,"0")}`;
const upcoming = matches.filter((m) => !["FINISHED", "CANCELLED", "POSTPONED"].includes(m.status));
const finished = matches.filter((m) => m.status === "FINISHED");
const live = matches.filter((m) => ["IN_PLAY", "PAUSED"].includes(m.status));
const todayMatches = matches.filter((m) => {
  if (!m.utcDate) return false;
  const date = new Date(m.utcDate);
  const localDate = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  return localDate === today;
});

function renderHome() {
  return `<section class="hero"><div class="wrap hero-grid"><div><div class="eyebrow">Your World of Sports, Updated Daily.</div><h1>Every match. Every moment. <span style="color:#49d6a5">One global view.</span></h1><p>Follow football fixtures, live scores, results and trusted sports headlines in one fast, fan-first destination.</p><a class="button" href="live-scores.html">Explore live scores <span aria-hidden="true">→</span></a></div><div class="hero-panel"><h3>⚡ LIVE CENTRE</h3>${live.length ? matchSection(live) : `<div class="live-empty">No live matches reported by the provider right now.<br><small>${updatedText()}</small></div>`}<a href="live-scores.html" style="color:#7be2bc;font-weight:700;font-size:.82rem">View all scores →</a></div></div></section><main class="wrap main">${adSlot("Homepage banner","banner")}<div class="home-grid"><div><section class="section"><div class="section-heading"><div><h2>Today's Fixtures</h2><p>Kickoff times shown in your local timezone</p></div><a href="fixtures.html">All fixtures →</a></div>${matchSection(todayMatches,"No fixtures found for today","Fixtures appear here as soon as the connected sports data feed publishes them.")}</section><section class="section"><div class="section-heading"><div><h2>Latest Sports News</h2><p>Headlines link directly to their original publishers</p></div><a href="news.html">All news →</a></div>${articleSection(articles.slice(0,5))}</section></div><aside class="side-stack"><div class="card" style="padding:16px"><div class="section-heading"><h2>Explore Sports</h2></div><div class="quick-links"><a href="football.html">⚽ Football</a><a href="basketball.html">🏀 Basketball</a><a href="rugby.html">🏉 Rugby</a><a href="tennis.html">🎾 Tennis</a><a href="cricket.html">🏏 Cricket</a><a href="leagues.html">🏆 Leagues</a></div></div>${adSlot("Sidebar","sidebar")}<div class="card" style="padding:16px"><h3 style="margin-top:0">Data update</h3><p class="small-muted">${updatedText()}</p><a class="button secondary" href="fixtures.html">Browse fixtures</a></div></aside></div></main>`;
}

function renderByPage() {
  if (page === "home") return renderHome();
  if (page === "football" || page === "live-scores") return `${pageHead()}<main class="wrap main"><div class="section-heading"><div><h2>${page === "live-scores" ? "Live matches" : "Football fixtures"}</h2><p>${updatedText()}</p></div></div>${page === "live-scores" ? matchSection(live,"No live matches right now","Live matches are not reported by the connected provider at this time.") : matchSection(upcoming)}${adSlot("Football section")}<div class="section-heading"><div><h2>Recent results</h2></div><a href="results.html">All results →</a></div>${matchSection(finished.slice(0,8),"No results available","Completed results will be shown here when returned by the provider.")}</main>`;
  if (page === "fixtures") return `${pageHead()}<main class="wrap main"><div class="filters"><input id="match-search" type="search" placeholder="Filter teams…" aria-label="Filter teams"><select id="competition-filter"><option value="">All available competitions</option>${uniqueCompetitions.map((name) => `<option>${h(name)}</option>`).join("")}</select><input id="date-filter" type="date" aria-label="Filter by date"></div><p class="small-muted">${updatedText()}</p><div id="match-results">${matchSection(upcoming,"No upcoming fixtures","No upcoming fixtures have been returned by the data provider.")}</div></main>`;
  if (page === "results") return `${pageHead()}<main class="wrap main"><p class="small-muted">${updatedText()}</p>${matchSection(finished,"No completed results","Results will appear after the provider reports matches as finished.")}</main>`;
  if (page === "news" || page === "transfers") return `${pageHead()}<main class="wrap main"><div class="filters"><input id="news-search" type="search" placeholder="Search headlines…" aria-label="Search headlines"><select id="news-category"><option value="">All topics</option><option>Football</option><option>Transfers</option><option>Basketball</option><option>Other sports</option></select></div><div id="news-results">${articleSection(page === "transfers" ? articles.filter((a) => /transfer/i.test(`${a.title} ${a.category || ""}`)) : articles)}</div>${adSlot("Between news")}</main>`;
  if (page === "leagues") return `${pageHead()}<main class="wrap main"><div class="filters"><select id="league-filter"><option value="">Select a supported competition</option>${Object.entries(sportsData.standings || {}).map(([id, s]) => `<option value="${h(id)}">${h(s.competition?.name || id)}</option>`).join("")}</select></div><div id="league-table">${compIds.length ? standingsTable(sportsData.standings[compIds[0]]?.table || []) : empty("No league tables available","League standings will be displayed when the configured provider supplies them.")}</div></main>`;
  if (["basketball","rugby","tennis","cricket","athletics","boxing","formula-1","volleyball"].includes(page)) {
    const category = title.toLowerCase();
    const otherArticles = articles.filter((a) => (a.category || "").toLowerCase().includes(category));
    const paths = { Basketball:"basketball.html", Rugby:"rugby.html", Tennis:"tennis.html", Cricket:"cricket.html", Athletics:"athletics.html", Boxing:"boxing.html", "Formula 1":"formula-1.html", Volleyball:"volleyball.html" };
    return `${pageHead()}<main class="wrap main"><div class="notice">This section only displays information from connected, supported data sources. No ${h(title.toLowerCase())} data feed has been configured yet, so no fixtures, results or statistics are shown.</div><section class="section" style="margin-top:24px"><div class="section-heading"><h2>Related headlines</h2></div>${articleSection(otherArticles)}</section><div class="quick-links">${Object.entries(paths).map(([name,path]) => `<a href="${path}">${h(name)}</a>`).join("")}</div></main>`;
  }
  if (page === "more-sports") {
    const paths = { Cricket:"cricket.html", Athletics:"athletics.html", Boxing:"boxing.html", "Formula 1":"formula-1.html", Volleyball:"volleyball.html" };
    return `${pageHead()}<main class="wrap main"><div class="notice">Only sports with a configured, reliable source will show fixtures, results or statistics. These sections remain empty until their sources are connected.</div><div class="quick-links" style="margin-top:20px">${Object.entries(paths).map(([name,path])=>`<a href="${path}">${h(name)} →</a>`).join("")}</div></main>`;
  }
  if (page === "team") {
    const teamId = new URLSearchParams(location.search).get("id");
    const teamMatches = matches.filter((m) => String(m.homeTeam?.id) === teamId || String(m.awayTeam?.id) === teamId);
    const team = teamMatches[0] && (String(teamMatches[0].homeTeam.id) === teamId ? teamMatches[0].homeTeam : teamMatches[0].awayTeam);
    const tableRow = team && Object.values(sportsData.standings || {}).flatMap((standing) => standing.table || []).find((row) => String(row.team?.id) === String(team.id));
    return `${pageHead()}<main class="wrap main">${team ? `<h2>${h(team.name)}</h2>${tableRow ? `<p class="notice">League position ${h(tableRow.position)} · ${h(tableRow.points)} points · ${h(tableRow.playedGames)} matches played</p>` : ""}<p class="small-muted">Competition and match information provided where available by the sports data provider.</p>${matchSection(teamMatches,"No matches found","No team matches are available in the current data.")}` : empty("Team not found","This team is not included in the currently refreshed fixtures.")}</main>`;
  }
  if (page === "player") return `${pageHead()}<main class="wrap main">${empty("Player data unavailable","Player profiles are only displayed when supported player data is connected. No profile has been fabricated.")}</main>`;
  if (page === "article") return `${pageHead()}<main class="wrap main"><article class="article-copy">${editorialArticle ? `<h1>${h(editorialArticle.title)}</h1><p>${h(editorialArticle.summary)}</p><p class="small-muted">${editorialArticle.published_at ? h(formatLocalDate(editorialArticle.published_at, { year:"numeric", month:"long", day:"numeric" })) : ""}</p><button class="button secondary" id="share-article" type="button">Share article</button>${editorialArticle.body.split(/\n{2,}/).map((part)=>`<p>${h(part).replace(/\n/g,"<br>")}</p>`).join("")}${safeHttpUrl(editorialArticle.source_url) ? `<p><a href="${h(safeHttpUrl(editorialArticle.source_url))}" target="_blank" rel="noopener noreferrer">View original source ↗</a></p>` : ""}` : empty("Article not found","Articles remain on their original publisher websites. Choose a headline from the news feed to visit the source.")}${adSlot("Article page")}</article></main>`;
  if (page === "search") {
    const query = new URLSearchParams(location.search).get("q") || "";
    const term = query.toLowerCase();
    const matchingMatches = matches.filter((m) => `${m.homeTeam?.name} ${m.awayTeam?.name} ${m.competition?.name}`.toLowerCase().includes(term));
    const matchingNews = articles.filter((a) => `${a.title} ${a.source}`.toLowerCase().includes(term));
    const matchingTables = Object.values(sportsData.standings || {}).flatMap((standing) => (standing.table || []).filter((row) => row.team?.name?.toLowerCase().includes(term)).map((row) => ({ ...row, competition: standing.competition?.name })));
    return `${pageHead()}<main class="wrap main"><form class="filters" id="search-page-form"><input name="q" value="${h(query)}" placeholder="Search teams, players, competitions, news…" aria-label="Search"><button class="button">Search</button></form>${term ? `<section class="section"><div class="section-heading"><h2>Matches (${matchingMatches.length})</h2></div>${matchSection(matchingMatches,"No matching matches","Try another team or competition.")}</section><section class="section"><div class="section-heading"><h2>Headlines (${matchingNews.length})</h2></div>${articleSection(matchingNews)}</section><section class="section"><div class="section-heading"><h2>Teams in standings (${matchingTables.length})</h2></div>${matchingTables.map((row)=>`<p class="card" style="padding:12px">${h(row.team.name)} · ${h(row.competition || "Competition")}</p>`).join("") || empty("No teams found","No team name matched this search.")}</section>` : empty("Search sports content","Search published headlines, available fixtures and supported competition tables.")}</main>`;
  }
  if (page === "advertise") return `${pageHead()}<main class="wrap main content-grid"><div class="article-copy"><h2>Put your brand in the game</h2><p>Connect with sports fans across our global audience through clearly labelled advertising placements.</p><h3>Available placements</h3><p>Homepage banner · Header · Sidebar · Between-news · Football section · Article page · Footer.</p><p>Advertising inventory is subject to availability. We do not use deceptive placements or incentivize ad clicks.</p><form class="form-grid" id="enquiry-form"><label class="form-field">Your name<input required name="name" autocomplete="name"></label><label class="form-field">Business email<input required type="email" name="email" autocomplete="email"></label><label class="form-field">Company<input required name="company"></label><label class="form-field">Tell us about your campaign<textarea required name="message"></textarea></label><button class="button" type="submit">Prepare enquiry</button><div class="notice hidden" id="form-message"></div></form><p class="small-muted">This form opens your email app; it does not transmit or store information on this site.</p></div><aside class="ad-slot sidebar">Advertisement · Sidebar</aside></main>`;
  const staticCopy = {
    about: `<h2>Independent sports information for fans around the world</h2><p>Global Sports Daily brings together fixtures, scores, standings and sports headlines from connected data providers and original publishers.</p><p>Our goal is to make the global sports calendar easier to follow, with football at the centre and more sports added as reliable data becomes available.</p>`,
    contact: `<h2>Contact Global Sports Daily</h2><p>Send a general enquiry, correction or partnership request. The form prepares a message in your email app; add a recipient before sending if no contact address has been configured.</p><form class="form-grid" id="contact-form"><label class="form-field">Your name<input required name="name" autocomplete="name"></label><label class="form-field">Your email<input required type="email" name="email" autocomplete="email"></label><label class="form-field">Message<textarea required name="message"></textarea></label><button class="button">Prepare email</button><div class="notice hidden" id="form-message"></div></form><p>For advertising, see <a href="advertise.html">Advertise With Us</a>.</p>`,
    "privacy-policy": `<h2>Privacy at a glance</h2><p>This static website does not require an account to read its public content. Optional features such as analytics, newsletters and favourites remain disabled until their providers are configured.</p><p>When enabled, third-party services may process data according to their own privacy notices. Contact the site operator for data access or deletion requests.</p>`,
    terms: `<h2>Using this website</h2><p>Sports data and news links are provided for general information. Data availability and accuracy depend on third-party providers and publishers.</p><p>Do not misuse the website, attempt to disrupt its services or reproduce publisher content without permission. External sites are governed by their own terms.</p>`,
    disclaimer: `<h2>Data and publisher disclaimer</h2><p>Scores, schedules, standings and other sports information may be delayed, incomplete or corrected by the source provider. Always check official competition and club sources for authoritative information.</p><p>News headlines link to the original publisher; Global Sports Daily does not republish full articles.</p>`
  };
  return `${pageHead()}<main class="wrap main"><article class="article-copy">${staticCopy[page] || staticCopy.about}</article></main>`;
}

function renderShell() {
  document.querySelector("#site-header").innerHTML = `<div class="topline"><div class="wrap"><span>Your World of Sports, Updated Daily.</span><span>${h(updatedText())}</span></div></div><header class="header"><div class="wrap brandrow"><a class="brand" href="index.html"><span class="brand-mark">G</span><span><strong>GLOBAL SPORTS DAILY</strong><small>SPORTS · SCORES · STORIES</small></span></a><form class="searchbar" id="global-search" role="search"><input id="global-search-input" type="search" placeholder="Search teams, players, news…" aria-label="Search site"><button aria-label="Search">⌕</button></form><button class="theme-toggle" id="theme-toggle" type="button" aria-label="Toggle dark mode">◐ Theme</button><button class="menu-toggle" id="menu-toggle" type="button" aria-expanded="false">☰ Menu</button></div><nav class="nav" id="main-nav" aria-label="Main navigation"><div class="wrap"><ul>${navItems.map(([label, href, key]) => `<li><a href="${href}" class="${page === key ? "active" : ""}">${label}</a></li>`).join("")}</ul></div></nav></header><div class="ticker"><div class="wrap"><span class="ticker-label">SPORTS DESK</span><span>${live.length ? `${live.length} live match${live.length === 1 ? "" : "es"} · ` : ""}${h(updatedText())}</span></div></div>${adSlot("Header","header-ad")}`;
  document.querySelector("#site-footer").innerHTML = `${adSlot("Footer")}<footer class="footer"><div class="wrap"><div class="footer-grid"><div><a class="brand" href="index.html"><span class="brand-mark">G</span><span><strong>GLOBAL SPORTS DAILY</strong><small>Your World of Sports, Updated Daily.</small></span></a><p>Global sports information, football-first coverage and links to trusted original publishers.</p></div><div><h3>Explore</h3><div class="footer-links"><a href="football.html">Football</a><a href="fixtures.html">Fixtures</a><a href="results.html">Results</a><a href="leagues.html">League tables</a></div></div><div><h3>Information</h3><div class="footer-links"><a href="about.html">About</a><a href="contact.html">Contact</a><a href="advertise.html">Advertise with us</a><a href="privacy-policy.html">Privacy policy</a><a href="terms.html">Terms of use</a><a href="disclaimer.html">Disclaimer</a></div></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} Global Sports Daily</span><span>Sports data provided by connected third-party sources.</span></div></div></footer>`;
}

function addSportsEventStructuredData() {
  const events = upcoming.filter((match) => match.utcDate && match.homeTeam?.name && match.awayTeam?.name).slice(0, 20).map((match) => ({
    "@type": "SportsEvent",
    name: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
    startDate: match.utcDate,
    eventStatus: match.status === "FINISHED" ? "https://schema.org/EventCompleted" : "https://schema.org/EventScheduled",
    sport: "Football",
    homeTeam: { "@type": "SportsTeam", name: match.homeTeam.name },
    awayTeam: { "@type": "SportsTeam", name: match.awayTeam.name },
    organizer: match.competition?.name ? { "@type": "SportsOrganization", name: match.competition.name } : undefined
  }));
  if (!events.length) return;
  const structuredData = document.createElement("script");
  structuredData.type = "application/ld+json";
  structuredData.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": events });
  document.head.append(structuredData);
}

function activateControls() {
  const savedTheme = localStorage.getItem("gsd-theme");
  if (savedTheme === "dark") document.body.classList.add("dark");
  document.querySelector("#theme-toggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("gsd-theme", document.body.classList.contains("dark") ? "dark" : "light");
  });
  document.querySelectorAll("[data-favorite-team]").forEach((button) => {
    const stored = JSON.parse(localStorage.getItem("gsd-favorite-teams") || "[]");
    const isFavorite = stored.some((team) => String(team.id) === button.dataset.favoriteTeam);
    button.textContent = isFavorite ? "★" : "☆";
    button.setAttribute("aria-pressed", String(isFavorite));
    button.addEventListener("click", () => {
      const favorites = JSON.parse(localStorage.getItem("gsd-favorite-teams") || "[]");
      const exists = favorites.some((team) => String(team.id) === button.dataset.favoriteTeam);
      const updated = exists ? favorites.filter((team) => String(team.id) !== button.dataset.favoriteTeam) : [...favorites, { id: button.dataset.favoriteTeam, name: button.dataset.teamName }];
      localStorage.setItem("gsd-favorite-teams", JSON.stringify(updated));
      button.textContent = exists ? "☆" : "★";
      button.setAttribute("aria-pressed", String(!exists));
    });
  });
  document.querySelectorAll("[data-remind]").forEach((button) => button.addEventListener("click", async () => {
    if (!("Notification" in window)) return alert("This browser does not support match reminders.");
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") return alert("Enable notifications in your browser to set a match reminder.");
    const kickoff = new Date(button.dataset.kickoff);
    const delay = kickoff.valueOf() - Date.now() - 10 * 60 * 1000;
    if (delay <= 0 || delay > 2_147_000_000) return alert("A reminder can only be set for a match more than 10 minutes away and within 24 days.");
    const reminders = JSON.parse(localStorage.getItem("gsd-match-reminders") || "[]").filter((item) => item.matchId !== button.dataset.remind);
    reminders.push({ matchId: button.dataset.remind, name: button.dataset.matchName, kickoff: kickoff.toISOString() });
    localStorage.setItem("gsd-match-reminders", JSON.stringify(reminders));
    window.setTimeout(() => new Notification("Match starting soon", { body: `${button.dataset.matchName} starts in 10 minutes.` }), delay);
    button.textContent = "Reminder set";
    button.disabled = true;
  }));
  document.querySelector("#search-page-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q").trim();
    if (query) location.href = `search.html?q=${encodeURIComponent(query)}`;
  });
  const menu = document.querySelector("#menu-toggle");
  menu.addEventListener("click", () => {
    const nav = document.querySelector("#main-nav");
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
  document.querySelector("#global-search").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = document.querySelector("#global-search-input").value.trim();
    if (query) location.href = `search.html?q=${encodeURIComponent(query)}`;
  });
  const matchSearch = document.querySelector("#match-search"), competitionFilter = document.querySelector("#competition-filter"), dateFilter = document.querySelector("#date-filter");
  const showMatches = () => {
    const q = matchSearch.value.toLowerCase(), competition = competitionFilter.value, date = dateFilter.value;
    const results = upcoming.filter((m) => {
      if (!m.utcDate) return false;
      const localDate = new Date(m.utcDate);
      const dateKey = `${localDate.getFullYear()}-${String(localDate.getMonth()+1).padStart(2,"0")}-${String(localDate.getDate()).padStart(2,"0")}`;
      return `${m.homeTeam?.name} ${m.awayTeam?.name}`.toLowerCase().includes(q) && (!competition || m.competition?.name === competition) && (!date || dateKey === date);
    });
    document.querySelector("#match-results").innerHTML = matchSection(results, "No matching fixtures", "Try changing the team, competition or date filters.");
  };
  [matchSearch, competitionFilter, dateFilter].filter(Boolean).forEach((el) => el.addEventListener("input", showMatches));
  const newsSearch = document.querySelector("#news-search"), newsCategory = document.querySelector("#news-category");
  const initialNews = page === "transfers" ? articles.filter((a) => /transfer/i.test(`${a.title} ${a.category || ""}`)) : articles;
  const showNews = () => {
    const q = newsSearch.value.toLowerCase(), category = newsCategory.value.toLowerCase();
    const results = initialNews.filter((a) => `${a.title} ${a.source} ${a.category}`.toLowerCase().includes(q) && (!category || `${a.title} ${a.category}`.toLowerCase().includes(category)));
    document.querySelector("#news-results").innerHTML = articleSection(results);
  };
  if (newsSearch && new URLSearchParams(location.search).has("q")) {
    newsSearch.value = new URLSearchParams(location.search).get("q");
    showNews();
  } else {
    newsSearch?.addEventListener("input", showNews);
    newsCategory?.addEventListener("change", showNews);
  }
  document.querySelector("#league-filter")?.addEventListener("change", (e) => {
    const chosen = sportsData.standings[e.target.value];
    document.querySelector("#league-table").innerHTML = standingsTable(chosen?.table || []);
  });
  document.querySelector("#share-article")?.addEventListener("click", async () => {
    const shareData = { title: document.title, url: location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(location.href);
        messageShare("Article link copied.");
      } else {
        messageShare("Sharing is not available in this browser.");
      }
    } catch (error) {
      if (error.name !== "AbortError") messageShare(`Could not share this article: ${error.message}`);
    }
  });
  document.querySelectorAll("#enquiry-form, #contact-form").forEach((form) => form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = encodeURIComponent(form.id === "enquiry-form" ? `Advertising enquiry: ${data.get("company")}` : "Global Sports Daily enquiry");
    const bodyText = form.id === "enquiry-form"
      ? `Name: ${data.get("name")}\nEmail: ${data.get("email")}\nCompany: ${data.get("company")}\n\n${data.get("message")}`
      : `Name: ${data.get("name")}\nEmail: ${data.get("email")}\n\n${data.get("message")}`;
    const body = encodeURIComponent(bodyText);
    document.querySelector("#form-message").textContent = CONTACT_EMAIL
      ? "Your email app should open with the enquiry details. No details were sent to or stored by this site."
      : "Your email app will open with the enquiry details. Add the recipient address before sending; no details were sent to or stored by this site.";
    document.querySelector("#form-message").classList.remove("hidden");
    location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }));
}

function messageShare(text) {
  const button = document.querySelector("#share-article");
  if (!button) return;
  button.textContent = text;
}

renderShell();
content.innerHTML = renderByPage();
addSportsEventStructuredData();
activateControls();
