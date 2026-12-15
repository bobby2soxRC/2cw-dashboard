// Trim Form Review (trim_review.html). Everything goes through here with the
// service role (the new tables have no anon access), after checking the PIN:
// 'trim review' to review, 'trim review approve' (manager) to sign off.
//
// POST {pin, action: 'list'}            -> {ok, forms:[…], me}
// POST {pin, action: 'get', id}         -> {ok, form, rows, closeout, images, review, corrections, names, me}
// POST {pin, action: 'save', id, corrections:[{key, field:'badge'|'grams', value}], note, submit}
//        writes corrected values into the form's bag rows (fields.weights[], row.corrected
//        marks them), logs each in trim_form_corrections, and with submit sets 'reviewed'.
// POST {pin, action: 'approve', id, approved: true|false}   (manager only)
// POST {pin, action: 'dismiss_rereview', id}   clears a "needs re-review" flag the bot raised in error
// POST {pin, action: 'import_images', rows:[{form_id, drive_file_id, page_label, page_order}]}
// Only hand_trim forms (never smalls_trim, never bucking).
const { supaFetch, userForPin } = require('../lib/trim_auth.js');
const { STATION_BY_KEY } = require('../../operations_stations.js');
const { badgeKey } = require('../../ops_analytics.js');

const STATION = 'hand_trim';
const G_PER_LB = 454;
const json = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(String(s || ''));

// Live bag rows (deleted ones dropped), each with a stable key.
function bagRows(fields) {
  const gone = new Set(fields._deleted || []);
  return (fields.weights || []).map((r, i) => ({ r, i, key: r._id || `idx:${i}` })).filter((x) => !(x.r._id && gone.has(x.r._id)));
}
// Pay periods are two weeks, starting Monday 2026-12-14 (same as trim_review.html).
const ANCHOR = Date.UTC(2026, 11, 14, 12);
function periodStart(d) {
  const t = Date.parse(String(d || '').slice(0, 10) + 'T12:00:00Z'); if (isNaN(t)) return '';
  return new Date(ANCHOR + Math.floor((t - ANCHOR) / (14 * 864e5)) * 14 * 864e5).toISOString().slice(0, 10);
}
const woFrom = (f) => { const m = String(f.notes || '').match(/\bWO\s*#?\s*(\d{3,6})/i); return m ? m[1] : (f.wo || f.workOrder || ''); };

async function loadNames() {
  const res = await supaFetch('employee_badges?select=badge_no,employee_name');
  const names = {};
  if (res.ok) (await res.json()).forEach((r) => { if (r.employee_name) names[badgeKey(r.badge_no)] = r.employee_name; });
  return names;
}

async function getJson(path) {
  const r = await supaFetch(path);
  if (!r.ok) throw new Error(`${path.split('?')[0]} read failed: ${r.status} ${await r.text()}`);
  return r.json();
}

async function loadForm(id) {
  const f = (await getJson(`operations_forms?id=eq.${id}&station_key=eq.${STATION}&select=id,status,work_date,strain,fields,updated_by`))[0];
  return f || null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return json(500, { ok: false, error: 'Server missing Supabase configuration' });
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { ok: false, error: 'Invalid JSON body' }); }
  if (typeof body.pin !== 'string' || !body.pin.trim()) return json(401, { ok: false, error: 'Not logged in' });
  const action = body.action;

  try {
    const user = await userForPin(body.pin.trim());
    if (!user) return json(401, { ok: false, error: 'PIN not recognized — log in again.' });
    if (!user.canReview) return json(403, { ok: false, error: 'You don’t have access to Trim Review.' });
    const me = { name: user.name, canApprove: user.canApprove };

    if (action === 'list') {
      const [forms, reviews, corr, imgs] = await Promise.all([
        getJson(`operations_forms?station_key=eq.${STATION}&select=id,status,work_date,strain,fields&order=work_date.desc,created_at.desc`),
        getJson('trim_form_reviews?select=form_id,review_status,reviewed_by,reviewed_at,approved_by,approved_at,needs_rereview'),
        getJson('trim_form_corrections?select=form_id,bag_row_key,field'),
        getJson('trim_form_images?select=form_id')
      ]);
      const rv = new Map(reviews.map((r) => [r.form_id, r]));
      const cc = new Map(); corr.forEach((c) => { (cc.get(c.form_id) || cc.set(c.form_id, new Set()).get(c.form_id)).add(c.bag_row_key + '|' + c.field); });
      const ic = new Map(); imgs.forEach((i) => ic.set(i.form_id, (ic.get(i.form_id) || 0) + 1));
      const out = forms.filter((f) => !(f.fields && f.fields._deleted === true)).map((f) => {
        const rows = bagRows(f.fields || {});
        const grams = rows.reduce((a, x) => a + num(x.r.grams), 0);
        const r = rv.get(f.id);
        // A batch can run across pay periods: totals per period, by each bag's own day.
        const periods = {};
        rows.forEach((x) => { const k = periodStart(x.r.day || f.work_date) || periodStart(f.work_date); const o = periods[k] || (periods[k] = { bags: 0, lb: 0 }); o.bags++; o.lb += num(x.r.grams) / G_PER_LB; });
        if (!rows.length) periods[periodStart(f.work_date)] = { bags: 0, lb: 0 };
        return { id: f.id, periods, date: f.work_date, strain: f.strain || f.fields.strain || '', wo: woFrom(f.fields || {}),
          uid6: String((f.fields || {}).sourceUid || '').slice(-6), pages: ic.get(f.id) || 0, bags: rows.length,
          lb: grams / G_PER_LB, corrections: (cc.get(f.id) || new Set()).size, formStatus: f.status,
          review: r ? r.review_status : 'not_reviewed', rereview: !!(r && r.needs_rereview), reviewedBy: r && r.reviewed_by, approvedBy: r && r.approved_by };
      });
      return json(200, { ok: true, forms: out, me });
    }

    if (action === 'import_images') {
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (!rows.length || rows.length > 2000) return json(400, { ok: false, error: 'Send between 1 and 2000 rows.' });
      const ids = [...new Set(rows.map((r) => String(r.form_id || '').trim()))];
      if (!ids.every(isUuid)) return json(400, { ok: false, error: 'Every row needs a valid form_id (uuid).' });
      const valid = new Set((await getJson(`operations_forms?station_key=eq.${STATION}&id=in.(${ids.join(',')})&select=id`)).map((x) => x.id));
      const good = [], bad = [];
      rows.forEach((r, i) => {
        const drive = String(r.drive_file_id || '').trim();
        if (!valid.has(String(r.form_id).trim().toLowerCase()) && !valid.has(String(r.form_id).trim())) bad.push(`row ${i + 1}: form_id is not a hand trim form`);
        else if (!/^[A-Za-z0-9_-]{10,}$/.test(drive)) bad.push(`row ${i + 1}: bad drive_file_id`);
        else good.push({ form_id: String(r.form_id).trim().toLowerCase(), drive_file_id: drive,
          page_label: String(r.page_label || '').trim().slice(0, 60) || null, page_order: Math.max(1, parseInt(r.page_order, 10) || 1) });
      });
      if (good.length) {
        const up = await supaFetch('trim_form_images?on_conflict=form_id,drive_file_id', { method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(good) });
        if (!up.ok) throw new Error(`import failed: ${up.status} ${await up.text()}`);
      }
      return json(200, { ok: true, imported: good.length, errors: bad });
    }

    if (!isUuid(body.id)) return json(400, { ok: false, error: 'Invalid form id' });
    const id = body.id.toLowerCase();
    const form = await loadForm(id);
    if (!form) return json(404, { ok: false, error: 'That trim form isn’t there (only hand trim forms can be reviewed).' });
    const f = form.fields || {};
    const review = (await getJson(`trim_form_reviews?form_id=eq.${id}&select=*`))[0] || { form_id: id, review_status: 'not_reviewed' };

    if (action === 'get') {
      const [images, corrections, names] = await Promise.all([
        getJson(`trim_form_images?form_id=eq.${id}&select=id,page_label,page_order&order=page_order.asc,created_at.asc`),
        getJson(`trim_form_corrections?form_id=eq.${id}&select=*&order=id.asc`),
        loadNames()
      ]);
      const rows = bagRows(f).map((x) => ({ key: x.key, n: x.i + 1, badge: x.r.employeeNo == null ? '' : String(x.r.employeeNo),
        grams: x.r.grams, day: x.r.day || '', at: x.r.at || null, corrected: x.r.corrected || null }));
      const closeout = {};
      ['startingBuckedLb', 'smallsLb', 'normTrimLb', 'aPlusTrimLb', 'kiefLb', 'sugarTrimLb', 'wasteLb'].forEach((k) => { closeout[k] = f[k] == null ? null : f[k]; });
      return json(200, { ok: true, me, review, images, corrections, names, rows, closeout,
        form: { id, status: form.status, date: form.work_date, strain: form.strain || f.strain || '', wo: woFrom(f), uid: f.sourceUid || '', notes: f.notes || '' } });
    }

    if (action === 'save') {
      if (review.review_status === 'approved') return json(409, { ok: false, error: 'This form is approved — a manager has to un-approve it first.' });
      const incoming = Array.isArray(body.corrections) ? body.corrections : [];
      const now = new Date().toISOString();
      const live = new Map(bagRows(f).map((x) => [x.key, x]));
      const prior = await getJson(`trim_form_corrections?form_id=eq.${id}&select=bag_row_key,field,original_value&order=id.asc`);
      const firstOrig = new Map(); prior.forEach((c) => { const k = c.bag_row_key + '|' + c.field; if (!firstOrig.has(k)) firstOrig.set(k, c.original_value); });
      const weights = (f.weights || []).map((r) => ({ ...r }));
      const log = [];
      for (const c of incoming) {
        const x = live.get(String(c.key));
        if (!x || !['badge', 'grams'].includes(c.field)) return json(400, { ok: false, error: 'Unknown bag row or field.' });
        const raw = String(c.value == null ? '' : c.value).trim();
        if (!raw) continue; // an empty Corrected cell means "no correction"
        const row = weights[x.i];
        const col = c.field === 'badge' ? 'employeeNo' : 'grams';
        let val;
        if (c.field === 'grams') { val = Number(raw); if (!Number.isFinite(val) || val < 0 || val > 100000) return json(400, { ok: false, error: `Bad grams value: ${raw}` }); }
        else { if (!/^[A-Za-z0-9-]{1,12}$/.test(raw)) return json(400, { ok: false, error: `Bad badge: ${raw}` }); val = raw; }
        const cur = row[col] == null ? '' : String(row[col]);
        if (cur === String(val)) continue;
        const k = x.key + '|' + c.field;
        const original = firstOrig.has(k) ? firstOrig.get(k) : cur;
        log.push({ form_id: id, bag_row_key: x.key, field: c.field, original_value: original, corrected_value: String(val), corrected_by: user.name, corrected_at: now });
        row[col] = val;
        row.corrected = { ...(row.corrected || {}), [c.field]: original, by: user.name, at: now };
      }
      if (log.length) {
        const nf = { ...f, weights };
        const station = STATION_BY_KEY[STATION];
        const v = { ...nf, weights: bagRows(nf).map((x) => x.r) }; // totals ignore deleted bags
        station.fields.filter((fl) => fl.t === 'calc').forEach((fl) => { try { nf[fl.k] = fl.calc(v); } catch (_) { /* keep old */ } });
        const pr = await supaFetch(`operations_forms?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ fields: nf, updated_by: user.name }) });
        if (!pr.ok) throw new Error(`form save failed: ${pr.status} ${await pr.text()}`);
        const lr = await supaFetch('trim_form_corrections', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(log) });
        if (!lr.ok) throw new Error(`correction log failed: ${lr.status} ${await lr.text()}`);
      }
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : review.note;
      const next = { form_id: id, review_status: body.submit ? 'reviewed' : review.review_status, note: note || null,
        reviewed_by: body.submit ? user.name : review.reviewed_by || null, reviewed_at: body.submit ? now : review.reviewed_at || null,
        approved_by: null, approved_at: null,
        ...(body.submit ? { needs_rereview: false, rereview_reason: null, rereview_at: null } : {}) };
      const up = await supaFetch('trim_form_reviews?on_conflict=form_id', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(next) });
      if (!up.ok) throw new Error(`review save failed: ${up.status} ${await up.text()}`);
      return json(200, { ok: true, saved: log.length, review: (await up.json())[0] });
    }

    if (action === 'approve') {
      if (!user.canApprove) return json(403, { ok: false, error: 'Only a manager can approve.' });
      const now = new Date().toISOString();
      let next;
      if (body.approved && form.status === 'draft') return json(409, { ok: false, error: 'This form is still a draft (more pages may arrive). Approve it after it is submitted.' });
      if (body.approved && review.needs_rereview) return json(409, { ok: false, error: 'This form needs a new review first (a page was added). Submit the review, then approve.' });
      if (body.approved) next = { ...review, review_status: 'approved', approved_by: user.name, approved_at: now };
      else { if (review.review_status !== 'approved') return json(200, { ok: true, review }); next = { ...review, review_status: 'reviewed', approved_by: null, approved_at: null }; }
      const up = await supaFetch('trim_form_reviews?on_conflict=form_id', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(next) });
      if (!up.ok) throw new Error(`approve failed: ${up.status} ${await up.text()}`);
      return json(200, { ok: true, review: (await up.json())[0] });
    }
    if (action === 'dismiss_rereview') {
      const up = await supaFetch('trim_form_reviews?on_conflict=form_id', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({ ...review, needs_rereview: false, rereview_reason: null, rereview_at: null }) });
      if (!up.ok) throw new Error(`dismiss failed: ${up.status} ${await up.text()}`);
      return json(200, { ok: true, review: (await up.json())[0] });
    }
    return json(400, { ok: false, error: 'Unknown action' });
  } catch (err) {
    console.error('trim-review', err);
    return json(500, { ok: false, error: err.message });
  }
};
