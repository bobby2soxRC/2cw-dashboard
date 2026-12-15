// Shared PIN + access-column check for the Trim Review endpoints (same PIN
// lookup as metrc-queue.js). Columns: 'trim review' (review forms),
// 'trim review approve' (manager sign-off; also implies review).
const REVIEW_COL = 'trim review';
const APPROVE_COL = 'trim review approve';

function supaFetch(path, opts = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(opts.headers || {}) }
  });
}

async function userForPin(pin) {
  const pad = (p) => p.padStart(4, '0');
  const target = pad(pin);
  const variants = [...new Set([pin, target, target.replace(/^0+(?=.)/, '')])]
    .map((p) => `"${p.replace(/["\\]/g, '')}"`).join(',');
  const res = await supaFetch(`app_users?pin=in.(${encodeURIComponent(variants)})&active=is.true&select=name,pin,columns`);
  if (!res.ok) throw new Error(`user lookup failed: ${res.status}`);
  const u = (await res.json()).find((x) => pad(String(x.pin)) === target);
  if (!u) return null;
  const has = (c) => String((u.columns || {})[c] || '').toUpperCase() === 'TRUE';
  const approve = has(APPROVE_COL);
  return { name: u.name, canApprove: approve, canReview: approve || has(REVIEW_COL) };
}

module.exports = { supaFetch, userForPin };
