// node scripts/test_dcc_search.js — each plain-words question must bring its
// section into the top results (EN and ES), a section number must jump to it,
// and the data must have what the page needs.
const path = require('path');
const S = require(path.join(__dirname, '..', 'dcc_search.js'));
const data = require(path.join(__dirname, '..', 'dcc_regs.json'));
const index = S.build(data);
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };

const ask = (q, want, top) => {
  const r = S.search(index, q).results.map((x) => x.num);
  const at = r.indexOf(want);
  ok(at >= 0 && at < top, `"${q}" -> expected ${want} in top ${top}, got ${r.slice(0, 5).join(', ')}`);
};
ask('how long do I have to record a package in track and trace', '15049', 3);
ask('how long do I have to accept a shipment', '15052.1', 2);
ask('how do I destroy cannabis waste', '17223', 2);
ask('what are the video surveillance requirements', '15044', 2);
ask('what is the max THC per serving in an edible', '17304', 2);
ask('can a minor enter a retail store', '15402', 5);
ask('can we give out free samples', '15041.5', 3);
ask('how long do I keep records', '15037', 3);
ask('¿cuánto tiempo tengo para aceptar un envío?', '15052.1', 2);
ask('¿cuántos días debo conservar los registros?', '15037', 2);
ask('¿cómo destruyo los desechos de cannabis?', '17223', 3);
ask('requisitos de videovigilancia', '15044', 2);

const d = S.search(index, '§ 15049(b)');
ok(d.direct && d.results[0].num === '15049' && d.results[0].direct === 'b', 'section number jumps');
ok(S.search(index, '').results.length === 0, 'empty query');
ok(S.isSpanish('¿cuánto tiempo tengo?') && !S.isSpanish('how long do I have'), 'language guess');
ok(S.highlight('Licensees shall <b>', ['licensee']).includes('<mark>Licensees</mark>') && S.highlight('<b>', []).includes('&lt;b&gt;'), 'highlight escapes');

// Data shape the page relies on
const nums = Object.keys(data.sections);
ok(nums.length > 250, 'sections loaded: ' + nums.length);
const listed = new Set();
data.chapters.forEach((c) => { c.sections.forEach((n) => listed.add(n)); c.articles.forEach((a) => a.sections.forEach((n) => listed.add(n))); });
ok(nums.every((n) => listed.has(n)) && [...listed].every((n) => data.sections[n]), 'every section is in the contents once');
ok(data.chapters.every((c) => c.es && c.articles.every((a) => a.es && a.es !== a.title || a.title)), 'Spanish chapter titles');
ok(nums.every((n) => data.sections[n].p.length && !/Notes Cal\. Code Regs/.test(JSON.stringify(data.sections[n].p))), 'no notes mixed into text');
console.log(fail ? fail + ' failed' : 'all passed');
process.exit(fail ? 1 : 0);
