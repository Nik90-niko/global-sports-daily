const DATA_URL = new URL("../data/sports.json", import.meta.url);
const EMPTY_DATA = { updatedAt: null, matches: [], standings: {}, news: [] };

export async function loadSportsData() {
  try {
    const response = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Sports data unavailable (${response.status})`);
    const data = await response.json();
    return { ...EMPTY_DATA, ...data };
  } catch (error) {
    console.warn("Could not load the latest sports data:", error);
    return EMPTY_DATA;
  }
}

export function formatLocalTime(value) {
  if (!value) return "Time TBC";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Time TBC" : new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function formatLocalDate(value, options = { weekday: "short", day: "numeric", month: "short" }) {
  if (!value) return "Date TBC";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Date TBC" : new Intl.DateTimeFormat(undefined, options).format(date);
}
