// A paper-era short code mustn't mark a later Metrc tag as bucked.
// Run with:  node scripts/test_lot_match.js

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ops_common.js'), 'utf8'), ctx);

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) { failures++; console.log(`  ✗ ${name}\n      expected ${JSON.stringify(expected)}\n      got      ${JSON.stringify(actual)}`); }
  else console.log(`  ✓ ${name}`);
}
const tag = '1A406030005E0B2000011021';
const down = { id: 'd', sourceUid: tag, result: 'pass', dryWeightLb: 371.5, date: '2026-12-13', submittedAt: '2026-12-14' };
const left = (bucks) => ctx.buckablePackages([down], bucks).map((p) => p.sourceUid);

check('old "1021" record leaves the package ready', left([{ sourceUid: '1021' }]), [tag]);
check('its own full tag takes it off', left([{ sourceUid: tag }]), []);
check('six digits still count', left([{ sourceUid: '011021' }]), []);
check('short codes still match each other', ctx.lotUidMatch('0392', '0392'), true);

process.exit(failures ? 1 : 0);
