// GET /api/trim-image/:imageId  (netlify.toml redirect -> ?id=)
// Streams a trim form's page photo from Google Drive (private folder, read
// with the service account in GOOGLE_SERVICE_ACCOUNT_JSON) to logged-in app
// users only: the PIN comes in the x-2cw-pin header (an <img> tag can't send
// it, so the page fetches the bytes and shows a blob URL).
const { supaFetch, userForPin } = require('../lib/trim_auth.js');
const { downloadFile } = require('../lib/gdrive.js');

const text = (statusCode, msg) => ({ statusCode, headers: { 'Content-Type': 'text/plain' }, body: msg });

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') return text(405, 'Method not allowed');
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return text(500, 'Server missing Supabase configuration');
  const pin = String((event.headers || {})['x-2cw-pin'] || '').trim();
  // ?id= (direct call, or the /api/trim-image/:id redirect); falls back to the last path segment.
  let id = String((event.queryStringParameters || {}).id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) id = String(event.path || '').split('/').filter(Boolean).pop() || id;
  if (!pin) return text(401, 'Not logged in');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return text(400, 'Invalid image id');
  try {
    const user = await userForPin(pin);
    if (!user) return text(401, 'PIN not recognized');
    if (!user.canReview) return text(403, 'No access to Trim Review');
    const r = await supaFetch(`trim_form_images?id=eq.${id}&select=drive_file_id`);
    if (!r.ok) throw new Error('image lookup failed');
    const row = (await r.json())[0];
    if (!row) return text(404, 'No such image');
    const { buffer, contentType } = await downloadFile(row.drive_file_id);
    return { statusCode: 200, isBase64Encoded: true, body: buffer.toString('base64'),
      headers: { 'Content-Type': contentType, 'Cache-Control': 'private, max-age=3600' } };
  } catch (err) {
    console.error('trim-image', err.message);
    if (err.code === 'no_creds') return text(503, 'Google service account is not set up yet (see docs/TRIM_REVIEW.md)');
    if (err.code === 'not_shared') return text(404, err.message);
    return text(502, 'Could not load the image');
  }
};
