const USER_AGENT = require('./user-agent');

const HOUR = 60 * 60 * 1000;
let ids = { map: null, at: 0 };
let latest = { data: null, at: 0 };

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Wiki prices ${res.status}`);
  return res.json();
}

async function getIds() {
  if (ids.map && Date.now() - ids.at < 24 * HOUR) return ids.map;
  const map = {};
  for (const item of await getJson('https://prices.runescape.wiki/api/v1/osrs/mapping')) {
    map[item.name.toLowerCase()] = item.id;
  }
  ids = { map, at: Date.now() };
  return map;
}

async function getLatest() {
  if (latest.data && Date.now() - latest.at < HOUR) return latest.data;
  const { data } = await getJson('https://prices.runescape.wiki/api/v1/osrs/latest');
  latest = { data, at: Date.now() };
  return data;
}

async function getGePrice(itemName) {
  try {
    const map = await getIds();
    const name = itemName.toLowerCase();
    const id = map[name] || map[name.replace(' (uncharged)', '').replace(' (damaged)', '')];
    if (!id) return 0;
    const price = (await getLatest())[id];
    return price?.high || price?.low || 0;
  } catch (e) {
    console.error('Failed to fetch GE price:', e.message);
    return 0;
  }
}

module.exports = { getGePrice };
