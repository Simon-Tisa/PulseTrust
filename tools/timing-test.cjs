// Reproduce the numbers and decisions in the case study. Run with Node.js.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../data/cohort.js');
require('../validation.js');
const { sessions, report, defaults, calc, reference } = window.PulseValidation;
const cycling = sessions(window.PULSE_COHORT.subjects).filter(s => s.act === 4);
const rider = cycling.find(s => s.id === 'S7' && s.rows.some(row => row[0] === 2484));
assert(rider);
const last = rider.rows.findIndex(row => row[0] === 2484);
assert.equal(last * 2, 330);
const fixed = reference(rider.rows, defaults);
const baseline = calc(rider, defaults, 1, fixed);
assert.equal(baseline.marks[last].kind, 'hit');
const basic = report(cycling, defaults);
assert.equal(new Set(cycling.map(s => s.id)).size, 15);
assert.equal(basic.a.n, 3424);
assert.equal(basic.b.episodes, 54);
assert.equal(basic.a.mae.toFixed(2), '28.70');
assert.equal(basic.b.mae.toFixed(2), '17.56');
assert.equal(((1 - basic.b.mae/basic.a.mae) * 100).toFixed(1), '38.8');
assert.deepEqual([basic.a.miss, basic.a.false, basic.a.repeat], [25, 19, 49]);
const newlyMissed = [];
for (const block of cycling) {
  const truth = reference(block.rows, defaults);
  const a = calc(block, defaults, 1, truth);
  const b = calc(block, defaults, 2, truth);
  const previous = new Set(a.events.filter(e => e.kind === 'miss').map(e => e.i));
  for (const {i,kind} of b.events) {
    if (kind === 'miss' && !previous.has(i)) newlyMissed.push(block.id);
  }
}
assert.deepEqual(newlyMissed, ['S7', 'S14']);
for (let gate = 40; gate <= 60; gate++) {
  const p = {...defaults, gate};
  const {b} = report(cycling, p);
  const {marks, events} = calc(rider, p, 2, fixed);
  assert.equal(b.episodes, 54);
  assert.equal(b.hit + b.miss, 54);
  assert.equal(b.mae, basic.b.mae);
  assert.equal(marks[last - 2].keep, gate <= 46);
  const check = events.filter(e => e.i === last || e.i === last + 1).map(e => e.kind);
  assert.deepEqual(check, gate <= 46 ? ['hit'] : ['miss', 'false']);
  if (gate === 50) assert.deepEqual([b.miss, b.false, b.repeat, b.coverage.toFixed(1)], [27, 21, 46, '34.5']);
  if (gate === 46) assert.deepEqual([b.miss, b.false, b.coverage.toFixed(1)], [22, 27, '40.7']);
}
console.log('Verified two new misses, all 21 cutoffs and the two-second alert delay.');
