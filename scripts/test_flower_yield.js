// Tests for flower_yield.js (A-flower estimates for bucked / on-stem stock).
// Run with:  node scripts/test_flower_yield.js

const Y = require('../flower_yield.js');

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) { failures++; console.log(`  ✗ ${name}\n      expected ${JSON.stringify(expected)}\n      got      ${JSON.stringify(actual)}`); }
  else console.log(`  ✓ ${name}`);
}
const r3 = (x) => Math.round(x * 1000) / 1000;

check('squash', Y.squash('Gelato #41 (grade noted Trozo 6)'), 'gelato41');
check('lot tail', [Y.lotTail('0392'), Y.lotTail('392'), Y.lotTail('49C1A-0392'), Y.lotTail('')], ['0392', '0392', '0392', '']);

// Paper-style records: one lot split over records, a duplicate, an input
// with no output, and an impossible yield.
const trims = [
  { strain: 'Glitter Bomb', sourceUid: '396', startingBuckedLb: 100 },
  { strain: 'Glitter Bomb', sourceUid: '0396', finishedFlowerLb: 50 },
  { strain: 'Glitter Bomb', sourceUid: '396', finishedFlowerLb: 15 },
  { strain: 'White Runtz', sourceUid: '392', startingBuckedLb: 100, finishedFlowerLb: 70 },
  { strain: 'White Runtz', sourceUid: '0392', startingBuckedLb: 100, finishedFlowerLb: 70 },
  { strain: 'Blue Taffeze', sourceUid: '1022', startingBuckedLb: 137 },
  { strain: 'Mule Fuel', sourceUid: '1001', startingBuckedLb: 678, finishedFlowerLb: 56.7 },
  { strain: 'Gelato #41', sourceUid: '1A406030005E0B2000010005', startingBuckedLb: 200, finishedFlowerLb: 120 }
];
const lots = Y.lotsOf(trims, 'trim', { strain: Y.squash });
check('lots: split lot added up, duplicate once, bad ones out',
  lots.map((l) => [l.strain, l.in, l.out]), [['glitterbomb', 100, 65], ['whiteruntz', 100, 70], ['gelato41', 200, 120]]);

const strains = [{ name: 'Gelato #41', aliases: ['G41', 'Gelato 41'] }];
// Trim yield is A flower ÷ what Bucking made (not ÷ Hand Trim's start), so the
// machine light trim between the two is inside the yield. Bucked weights for
// the Hand Trim lots above: Glitter Bomb 160 lb (Hand Trim got 100), White
// Runtz 150 (100), Gelato 41 300 (200).
const model = Y.buildModel({ bucks: [
  { strain: 'Zoap', sourceUid: '49C1A-1579', startingDryLb: 400, buckedFlowerLb: 200 },
  { strain: 'Grape Gas', sourceUid: '49C1A-1574', startingDryLb: 400 },
  { strain: 'Grape Gas', sourceUid: '49C1A-1574', buckedFlowerLb: 240 },
  { strain: 'Glitter Bomb', sourceUid: '396', startingDryLb: 320, buckedFlowerLb: 160 },
  { strain: 'White Runtz', sourceUid: '392', startingDryLb: 300, buckedFlowerLb: 150 },
  { strain: 'Gelato #41', sourceUid: '1A406030005E0B2000010005', startingDryLb: 600, buckedFlowerLb: 300 }
], trims, strains });
const T = 255 / 610;   // (65 + 70 + 120 flower) ÷ (160 + 150 + 300 bucked)
check('all-lots trim yield is flower ÷ bucked, pooled by pounds', r3(model.trim.all), r3(T));
check('all-lots buck yield', r3(model.buck.all), r3(1050 / 2020));

// A strain with no history gets the average.
const none = Y.rate(model, 'trim', 'Never Seen', '');
check('unknown strain → all lots', [none.basis, r3(none.pct)], ['all', r3(T)]);
// An alias finds the strain; 300 lb of its own history vs 100 lb of average.
const g = Y.rate(model, 'trim', 'G41', '');
check('alias → strain, weighted', [g.basis, r3(g.pct)], ['strain', r3((120 + 100 * T) / 400)]);
// The same lot's earlier records weigh in on top.
const b = Y.rate(model, 'trim', 'White Runtz', '1A4060300000000000000392');
const strainPct = (70 + 100 * T) / 250;
check('same lot → batch', [b.basis, r3(b.pct)], ['batch', r3((70 + 20 * strainPct) / 170)]);

// On-stem: buck × trim; bucked: trim, less what's already weighed.
const e1 = Y.estimate(model, { stage: 'onstem', strain: 'Zoap', uid: '9999', lb: 100 });
check('on-stem estimate = lb × buck × trim', [e1.steps.map((x) => x.stage), e1.lb],
  [['buck', 'trim'], Math.round(100 * e1.steps[0].pct * e1.steps[1].pct * 10) / 10]);
const e2 = Y.estimate(model, { stage: 'bucked', strain: 'Never Seen', lb: 80, startLb: 100, doneLb: 20 });
check('bucked estimate from the start weight less weighed', Math.abs(e2.lb - (100 * T - 20)) <= 0.05, true);
check('never below zero', Y.estimate(model, { stage: 'bucked', strain: 'x', lb: 10, doneLb: 50 }).lb, 0);

// Drying (wet lb): dry × buck × trim; Take Downs keyed by the farm UID, an
// impossible dry-down left out, the default until there's any data.
const dm = Y.buildModel({ downs: [
  { strain: 'Zoap', incomingUid: '1A40000000001111', wetIntakeLb: 1000, dryWeightLb: 220 },
  { strain: 'Zoap', incomingUid: '2222', wetIntakeLb: 500, dryWeightLb: 900 }
], bucks: [{ strain: 'Zoap', sourceUid: '1579', startingDryLb: 400, buckedFlowerLb: 200 }],
trims: [{ strain: 'Zoap', sourceUid: '1579', startingBuckedLb: 100, finishedFlowerLb: 60 }] });
check('dry-down yield', [r3(dm.dry.all), dm.dry.allLots], [0.22, 1]);
const e3 = Y.estimate(dm, { stage: 'drying', strain: 'Zoap', uid: '9999', lb: 1000 });
check('drying estimate = wet × dry × buck × trim', [e3.steps.map((x) => x.stage), e3.lb], [['dry', 'buck', 'trim'], 33]);   // 1000 × 22% × 50% × (60 ÷ 200 bucked)
check('no Take Downs → default dry-down', Y.buildModel({ bucks: [], trims: [] }).dry.all, Y.DEFAULT.dry);

// No data at all → the defaults.
const empty = Y.buildModel({ bucks: [], trims: [], strains: [] });
check('no data → defaults', [Y.rate(empty, 'buck', 'a').basis, Y.rate(empty, 'trim', 'a').pct], ['default', Y.DEFAULT.trim]);

// The machine-trim case: 100 lb bucked, only 60 reached Hand Trim, 33 lb of
// flower. The yield is 33% of bucked, not 55% of the Hand Trim start.
const mk = (bucks, trims) => Y.buildModel({ bucks, trims, strains: [] }).trim;
const mt = mk([{ strain: 'Zoap', sourceUid: '1077', startingDryLb: 200, buckedFlowerLb: 100 }],
  [{ strain: 'Zoap', sourceUid: '1077', startingBuckedLb: 60, finishedFlowerLb: 33 }]);
check('machine-trimmed lot: flower ÷ bucked', [mt.allLots, r3(mt.all)], [1, 0.33]);
// A part-trimmed lot (20 of 100 bucked reached Hand Trim) doesn't count.
check('part-trimmed lot left out', mk([{ strain: 'Zoap', sourceUid: '1077', startingDryLb: 200, buckedFlowerLb: 100 }],
  [{ strain: 'Zoap', sourceUid: '1077', startingBuckedLb: 20, finishedFlowerLb: 11 }]).allLots, 0);
// No Bucking record for the lot → can't tell, left out (no guessing).
check('no Bucking record → left out', mk([], [{ strain: 'Zoap', sourceUid: '1077', startingBuckedLb: 60, finishedFlowerLb: 33 }]).allLots, 0);
// Records with no lot number never join by position.
check('no lot number → left out', mk([{ strain: 'Zoap', startingDryLb: 200, buckedFlowerLb: 100 }],
  [{ strain: 'Zoap', startingBuckedLb: 60, finishedFlowerLb: 33 }]).allLots, 0);
// Straight to Hand Trim (since Dec 2026): 95 of 100 lb reached it, same ~33%.
check('straight-to-Hand-Trim lot: same yield basis', r3(mk([{ strain: 'Zoap', sourceUid: '1078', startingDryLb: 200, buckedFlowerLb: 100 }],
  [{ strain: 'Zoap', sourceUid: '1078', startingBuckedLb: 95, finishedFlowerLb: 36 }]).all), 0.36);

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
