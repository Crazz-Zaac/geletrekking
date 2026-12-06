/**
 * IndexNow: tells participating search engines (Bing, Yandex, Seznam, Naver…)
 * that a page was published, changed or removed, so they recrawl it soon.
 *
 * The key is public by design. It lives in INDEXNOW_KEY and must match the
 * file served at https://<host>/<key>.txt (frontend/public/<key>.txt).
 *
 * Pings are batched for a few seconds and sent in the background; a failure
 * is only logged and never affects the admin request that triggered it.
 */
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH_DELAY_MS = 5000;

const pending = new Set();
let timer = null;

function config() {
  const key = (process.env.INDEXNOW_KEY || '').trim();
  const site = (process.env.INDEXNOW_SITE_URL || 'https://geletrekking.com').replace(/\/+$/, '');
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) return null;
  return { key, site, host: new URL(site).host };
}

async function flush() {
  timer = null;
  const cfg = config();
  const urlList = [...pending];
  pending.clear();
  if (!cfg || urlList.length === 0) return;

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: cfg.host, key: cfg.key, keyLocation: `${cfg.site}/${cfg.key}.txt`, urlList }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) console.log(`IndexNow: submitted ${urlList.length} URL(s)`);
    else console.warn(`IndexNow: ${res.status} for ${urlList.join(', ')}`);
  } catch (err) {
    console.warn('IndexNow: ping failed:', err.message);
  }
}

/** Queue site paths (e.g. '/blog/my-post') for an IndexNow ping. Safe to call anywhere. */
function notifyIndexNow(...paths) {
  const cfg = config();
  if (!cfg) return;
  for (const path of paths.flat()) {
    if (typeof path !== 'string' || !path.startsWith('/')) continue;
    const parts = path.split('/').map((part) => encodeURIComponent(decodeURIComponentSafe(part)));
    pending.add(`${cfg.site}${parts.join('/')}`.replace(/(.)\/$/, '$1'));
  }
  if (pending.size && !timer) {
    timer = setTimeout(flush, BATCH_DELAY_MS);
    timer.unref?.();
  }
}

function decodeURIComponentSafe(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

/** Paths for a slugged page: its current address, any old ones, and the listing page. */
function pagePaths(prefix, doc, listing) {
  if (!doc) return [listing];
  const slugs = [doc.slug, ...(doc.previousSlugs || [])].filter(Boolean);
  if (prefix === '/trek' && !doc.slug && doc._id) slugs.push(String(doc._id));
  return [...slugs.map((slug) => `${prefix}/${slug}`), listing];
}

module.exports = { notifyIndexNow, pagePaths, _flush: flush, _pending: pending };
