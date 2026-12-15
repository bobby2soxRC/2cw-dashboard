// Offline test of netlify/functions/trim-review.js against an in-memory fake of
// the Supabase REST API — touches no real data. Run: node scripts/test_trim_review.js
const assert = require('assert');
process.env.SUPABASE_URL = 'http://fake'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
const F1 = '11111111-1111-1111-1111-111111111111', F2 = '22222222-2222-2222-2222-222222222222';
const db = {
  app_users: [{ name: 'Lupita', pin: '1111', active: true, columns: { 'trim review': 'TRUE' } },
              { name: 'Mgr', pin: '2222', active: true, columns: { 'trim review approve': 'TRUE' } },
              { name: 'Nobody', pin: '3333', active: true, columns: {} }],
  employee_badges: [{ badge_no: '119', employee_name: 'Ana' }, { badge_no: '241', employee_name: 'Beto' }],
  operations_forms: [
    { id: F1, station_key: 'hand_trim', status: 'submitted', work_date: '2026-12-14', strain: 'Key Lime Jack', fields: {
      sourceUid: '1A406030005E0B2000010613', notes: 'WO 1226 test', startingBuckedLb: 10,
      weights: [{ _id: 'a', employeeNo: '119', grams: 402, day: '2026-12-14' }, { _id: 'b', employeeNo: '285', grams: 454, day: '2026-12-14' }, { _id: 'c', employeeNo: '241', grams: 100, day: '2026-12-14' }],
      _deleted: ['c'] } },
    { id: F2, station_key: 'smalls_trim', status: 'submitted', work_date: '2026-12-14', strain: 'x', fields: {} }],
  trim_form_images: [], trim_form_reviews: [], trim_form_corrections: []
};
let seq = 0;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url); const t = u.pathname.split('/rest/v1/')[1]; const m = (opts.method || 'GET');
  const q = Object.fromEntries(u.searchParams); let rows = db[t];
  const ok = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => b, text: async () => JSON.stringify(b) });
  const filt = (r) => Object.entries(q).every(([k, v]) => {
    if (['select', 'order', 'on_conflict'].includes(k)) return true;
    if (v.startsWith('eq.')) return String(r[k]) === v.slice(3);
    if (v.startsWith('in.(')) return v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')).includes(String(r[k]));
    if (v === 'is.true') return r[k] === true; return true; });
  if (m === 'GET') return ok(JSON.parse(JSON.stringify(rows.filter(filt))));
  const body = JSON.parse(opts.body);
  if (m === 'PATCH') { rows.filter(filt).forEach((r) => Object.assign(r, body)); return ok([]); }
  if (m === 'POST') { const arr = Array.isArray(body) ? body : [body]; const out = [];
    arr.forEach((b) => { const key = q.on_conflict; const ex = key && rows.find((r) => key.split(',').every((k) => r[k] === b[k]));
      if (ex) { Object.assign(ex, b); out.push(ex); } else { const r = { id: ++seq, ...b }; rows.push(r); out.push(r); } });
    return ok(out, 201); }
  return ok({}, 400);
};
const { handler } = require('../netlify/functions/trim-review.js');
const call = async (pin, b) => { const r = await handler({ httpMethod: 'POST', body: JSON.stringify({ pin, ...b }) }); return { s: r.statusCode, ...JSON.parse(r.body) }; };
(async () => {
  assert.strictEqual((await call('3333', { action: 'list' })).s, 403);
  assert.strictEqual((await call('9999', { action: 'list' })).s, 401);
  let l = await call('1111', { action: 'list' });
  assert.strictEqual(l.forms.length, 1, 'smalls_trim excluded');
  assert.deepStrictEqual([l.forms[0].bags, l.forms[0].wo, l.forms[0].uid6, l.forms[0].review], [2, '1226', '010613', 'not_reviewed']);
  let g = await call('1111', { action: 'get', id: F1 });
  assert.strictEqual(g.rows.length, 2, 'deleted bag hidden');
  assert.strictEqual((await call('1111', { action: 'get', id: F2 })).s, 404, 'smalls_trim not reviewable');
  // correct badge 285 -> 241 and grams 402 -> 420
  let s = await call('1111', { action: 'save', id: F1, submit: true, note: 'ok', corrections: [{ key: 'b', field: 'badge', value: '241' }, { key: 'a', field: 'grams', value: '420' }] });
  assert.strictEqual(s.saved, 2); assert.strictEqual(s.review.review_status, 'reviewed');
  const w = db.operations_forms[0].fields.weights;
  assert.deepStrictEqual([w[1].employeeNo, w[0].grams, w[1].corrected.badge, w[0].corrected.grams], ['241', 420, '285', '402']);
  assert.strictEqual(db.operations_forms[0].fields.totalGrams, 420 + 454, 'calc fields recomputed, deleted bag ignored');
  // re-correct keeps FIRST original
  await call('1111', { action: 'save', id: F1, submit: true, corrections: [{ key: 'a', field: 'grams', value: '430' }] });
  const last = db.trim_form_corrections.filter((c) => c.bag_row_key === 'a' && c.field === 'grams').pop();
  assert.deepStrictEqual([last.original_value, last.corrected_value], ['402', '430']);
  assert.strictEqual(db.trim_form_corrections.length, 3);
  // approval
  assert.strictEqual((await call('1111', { action: 'approve', id: F1, approved: true })).s, 403);
  assert.strictEqual((await call('2222', { action: 'approve', id: F1, approved: true })).review.review_status, 'approved');
  assert.strictEqual((await call('1111', { action: 'save', id: F1, corrections: [] })).s, 409, 'read-only once approved');
  assert.strictEqual((await call('2222', { action: 'approve', id: F1, approved: false })).review.review_status, 'reviewed');
  db.operations_forms[0].fields.weights.push({ _id: 'd', employeeNo: '119', grams: 454, day: '2026-12-13', at: '2026-12-13T10:00:00Z' });
  // pay periods: bag 'd' (12-13) is in the previous period, 'a'/'b' (12-14) in the next
  l = await call('1111', { action: 'list' });
  assert.deepStrictEqual(Object.keys(l.forms[0].periods).sort(), ['2026-11-30', '2026-12-14'], 'bags counted per pay period');
  assert.strictEqual(l.forms[0].periods['2026-11-30'].bags, 1);
  // a draft cannot be approved
  db.operations_forms[0].status = 'draft';
  await call('1111', { action: 'save', id: F1, submit: true, corrections: [] });
  assert.strictEqual((await call('2222', { action: 'approve', id: F1, approved: true })).s, 409, 'draft cannot be approved');
  db.operations_forms[0].status = 'submitted';
  // bot raises the re-review flag (direct upsert, as the bot does)
  db.trim_form_reviews.find((r) => r.form_id === F1).needs_rereview = true;
  db.trim_form_reviews.find((r) => r.form_id === F1).rereview_reason = 'page 3 added';
  l = await call('1111', { action: 'list' }); assert.strictEqual(l.forms[0].rereview, true);
  assert.strictEqual((await call('2222', { action: 'approve', id: F1, approved: true })).s, 409, 'flagged form cannot be approved');
  await call('1111', { action: 'save', id: F1, submit: true, corrections: [] });
  assert.strictEqual(db.trim_form_reviews[0].needs_rereview, false, 'new review clears the flag');
  db.trim_form_reviews[0].needs_rereview = true;
  assert.strictEqual((await call('1111', { action: 'dismiss_rereview', id: F1 })).review.needs_rereview, false);
  // csv import
  const imp = await call('2222', { action: 'import_images', rows: [{ form_id: F1, drive_file_id: 'abcdefghijklmnop', page_label: 'TR-1214-35-p1', page_order: '1' }, { form_id: F2, drive_file_id: 'abcdefghijklmnop' }] });
  assert.strictEqual(imp.imported, 1); assert.strictEqual(imp.errors.length, 1);
  l = await call('1111', { action: 'list' }); assert.strictEqual(l.forms[0].pages, 1); assert.strictEqual(l.forms[0].corrections, 2);
  console.log('trim-review: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
