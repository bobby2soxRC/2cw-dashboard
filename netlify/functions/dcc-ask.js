// "Ask" on the DCC Regulations page (dcc_regs.html): writes a short answer to
// a plain question from the regulation sections the page's search found, with
// section numbers. The page works without this — search alone ranks the
// sections; this only adds the written answer.
//
// POST {pin, question, lang: 'en'|'es', excerpts: [{num, title, text}]}
//   -> {ok, answer}
// The answer may use only the excerpts sent (the page sends the top search
// hits, capped here). Access: the person must have 'dcc regs' (Admin →
// Special access), checked against app_users from the PIN, like
// flow-requests.js.
//
// Required env vars (Netlify site config):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   (same as admin.js)
//   ANTHROPIC_API_KEY                         (console.anthropic.com)
// Optional: DCC_ASK_MODEL (default claude-sonnet-5-5)

const MAX_EXCERPTS = 8;
const MAX_EXCERPT = 4500;
const MAX_TOTAL = 30000;

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

async function userForPin(supaUrl, serviceKey, pin) {
  const pad = (p) => p.padStart(4, '0');
  const target = pad(pin);
  const variants = [...new Set([pin, target, target.replace(/^0+(?=.)/, '')])]
    .map((p) => `"${p.replace(/["\\]/g, '')}"`).join(',');
  const res = await fetch(`${supaUrl}/rest/v1/app_users?pin=in.(${encodeURIComponent(variants)})&active=is.true&select=name,pin,columns`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
  });
  if (!res.ok) throw new Error(`user lookup failed: ${res.status}`);
  return (await res.json()).find((u) => pad(String(u.pin)) === target) || null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const supaUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!apiKey) return json(501, { ok: false, error: 'Written answers are not set up yet — ask an admin to add ANTHROPIC_API_KEY in Netlify. The ranked sections below still work.' });
  if (!supaUrl || !serviceKey) return json(500, { ok: false, error: 'Server is not configured' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { ok: false, error: 'Invalid JSON body' }); }
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
  if (!pin) return json(401, { ok: false, error: 'Not logged in' });
  let user;
  try { user = await userForPin(supaUrl, serviceKey, pin); } catch (e) { return json(500, { ok: false, error: e.message }); }
  if (!user) return json(401, { ok: false, error: 'Not logged in' });
  if (String((user.columns || {})['dcc regs'] || '').toUpperCase() !== 'TRUE') return json(403, { ok: false, error: 'No access to DCC Regulations' });

  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
  if (!question) return json(400, { ok: false, error: 'Ask a question first' });
  const es = body.lang === 'es';
  let total = 0;
  const excerpts = (Array.isArray(body.excerpts) ? body.excerpts : []).slice(0, MAX_EXCERPTS).map((x) => ({
    num: String(x.num || '').replace(/[^0-9.]/g, '').slice(0, 12),
    title: String(x.title || '').slice(0, 200),
    text: String(x.text || '').slice(0, MAX_EXCERPT)
  })).filter((x) => x.num && x.text).filter((x) => (total += x.text.length) <= MAX_TOTAL);
  if (!excerpts.length) return json(400, { ok: false, error: 'No sections to answer from' });

  const system = [
    'You answer questions about the California Department of Cannabis Control regulations (Cal. Code Regs. Tit. 4, Division 19) for employees of a licensed cannabis processor.',
    'Use ONLY the excerpts in the user message. Never add rules, numbers or deadlines that are not in them.',
    'Be brief: a direct answer first (1-4 sentences or a short list), then the conditions or exceptions that matter.',
    'Cite the section after each claim like [§ 15049(b)]. Use the exact numbers, deadlines and wording of the text.',
    'If the excerpts do not answer the question, say so plainly and name the sections that come closest. Do not guess.',
    'Do not give legal advice; the last line should be a short reminder to confirm with the official text or the compliance lead for anything that matters.',
    es ? 'Write the answer in Spanish (keep section numbers and quoted defined terms recognizable).' : 'Write the answer in English.'
  ].join('\n');
  const userMsg = excerpts.map((x) => `§ ${x.num} — ${x.title}\n${x.text}`).join('\n\n---\n\n') + `\n\n=====\nQuestion: ${question}`;

  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.DCC_ASK_MODEL || 'claude-sonnet-5-5',
        max_tokens: 900,
        system,
        messages: [{ role: 'user', content: userMsg }]
      })
    });
  } catch (e) { return json(502, { ok: false, error: 'Could not reach the answer service' }); }
  if (!res.ok) return json(502, { ok: false, error: `Answer service error (${res.status})` });
  const out = await res.json();
  const answer = (out.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
  if (!answer) return json(502, { ok: false, error: 'No answer came back' });
  return json(200, { ok: true, answer });
};
