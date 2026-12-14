import { readFile, writeFile } from "node:fs/promises";

const output = new URL("../data/sports.json", import.meta.url);
const apiKey = process.env.FOOTBALL_DATA_API_KEY;
const competitions = ["PL", "PD", "SA", "BL1", "FL1", "CL", "EL"];
const data = { updatedAt: new Date().toISOString(), provider: "football-data.org", matches: [], standings: {}, news: [] };
const previous = JSON.parse(await readFile(output, "utf8").catch(() => "{}"));

if (!apiKey) {
  console.log("FOOTBALL_DATA_API_KEY is not configured; leaving the existing cache unchanged.");
  process.exit(0);
}

async function get(path) {
  const response = await fetch(`https://api.football-data.org/v4${path}`, {
    headers: { "X-Auth-Token": apiKey, "User-Agent": "GlobalSportsDaily/1.0" }
  });
  if (!response.ok) throw new Error(`football-data.org returned ${response.status} for ${path}`);
  return response.json();
}

try {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 3);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() + 7);
  const day = (date) => date.toISOString().slice(0, 10);
  const matches = await get(`/matches?dateFrom=${day(start)}&dateTo=${day(end)}`);
  data.matches = matches.matches || [];
  for (const id of competitions) {
    try {
      const standings = await get(`/competitions/${id}/standings`);
      data.standings[id] = {
        competition: standings.competition,
        season: standings.season,
        table: standings.standings?.find((item) => item.type === "TOTAL")?.table || []
      };
    } catch (error) {
      console.warn(`Standings refresh failed for ${id}: ${error.message}`);
      if (previous.standings?.[id]) data.standings[id] = previous.standings[id];
    }
    await new Promise((resolve) => setTimeout(resolve, 6500));
  }
  const rssFeeds = [
    { url: "https://feeds.bbci.co.uk/sport/football/rss.xml", source: "BBC Sport", category: "Football" },
    { url: "https://www.theguardian.com/football/rss", source: "The Guardian", category: "Football" }
  ];
  const refreshedFeeds = new Set();
  for (const feed of rssFeeds) {
    try {
      const response = await fetch(feed.url, { headers: { "User-Agent": "GlobalSportsDaily/1.0 (+https://github.com)" } });
      if (!response.ok) throw new Error(`RSS returned ${response.status}`);
      const xml = await response.text();
      const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, 12);
      const feedArticles = [];
      for (const [, item] of items) {
        const getTag = (tag) => item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1]
          ?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();
        const title = getTag("title"), url = getTag("link"), published = getTag("pubDate");
        if (title && url && /^https?:\/\//i.test(url)) feedArticles.push({ title, url, publishedAt: published && !Number.isNaN(new Date(published).valueOf()) ? new Date(published).toISOString() : null, source: feed.source, category: feed.category });
      }
      if (feedArticles.length) {
        data.news.push(...feedArticles);
        refreshedFeeds.add(feed.source);
      }
    } catch (error) {
      console.warn(`News refresh failed for ${feed.source}: ${error.message}`);
    }
  }
  const retainedNews = (previous.news || []).filter((article) => !refreshedFeeds.has(article.source));
  data.news = [...data.news, ...retainedNews].slice(0, 40);
  await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Refreshed ${data.matches.length} matches, ${Object.keys(data.standings).length} standings and ${data.news.length} headlines.`);
} catch (error) {
  console.error(`Sports refresh failed; cached data was not overwritten: ${error.message}`);
  process.exit(1);
}
