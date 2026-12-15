// Read-only Google Drive access with a service account (no dependencies).
// Env: GOOGLE_SERVICE_ACCOUNT_JSON — the service account's JSON key, whole
// (or base64 of it). The Drive folder stays private: Robert shares
// "Processing Payroll Reports" with the account's email as Viewer.
const crypto = require('crypto');

let cached = null; // {token, exp}

function credentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set'), { code: 'no_creds' });
  let txt = raw.trim();
  if (!txt.startsWith('{')) txt = Buffer.from(txt, 'base64').toString('utf8');
  const c = JSON.parse(txt);
  if (!c.client_email || !c.private_key) throw Object.assign(new Error('Service account JSON is missing client_email / private_key'), { code: 'no_creds' });
  return c;
}

const b64u = (b) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const c = credentials();
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claim}`).sign(c.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64u(sig)}` })
  });
  if (!res.ok) throw new Error(`Google token request failed: ${res.status}`);
  const j = await res.json();
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600) };
  return cached.token;
}

// Fetches a Drive file's bytes. Returns {buffer, contentType}.
async function downloadFile(fileId) {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) throw Object.assign(new Error('Bad Drive file id'), { code: 'bad_id' });
  const token = await accessToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404 || res.status === 403) throw Object.assign(new Error('Drive file not found or not shared with the service account'), { code: 'not_shared' });
  if (!res.ok) throw new Error(`Drive download failed: ${res.status}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get('content-type') || 'image/jpeg' };
}

module.exports = { downloadFile };
