/* Run locally with node tools/import-test.cjs */
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../import.js');
const { parse, encode, header, maxBytes, maxRows } = window.PulseImport;
const a = [8, 1, 60.31, 61, 82, 60.8, 90];
const b = [10, 4, 125.27, 61, 74, 126, 49];
const c = [1, 0, 90.94, 88, 100, 87, 0];
const subjects = [{ id: 'S10', rows: [a, b] }, { id: 'S-11_a', rows: [c] }];
const csv = [header, 'S10,' + a, 'S-11_a,' + c, 'S10,' + b];
for (const eol of ['\n', '\r', '\r\n']) {
  const input = '\uFEFF' + csv.map(line => '"' + line.split(',').join('","') + '"').join(eol);
  assert.deepEqual(parse(input), { subjects });
}
assert.deepEqual(parse(encode(subjects)).subjects, subjects);
assert.equal(encode(subjects), [header, 'S10,' + a, 'S10,' + b, 'S-11_a,' + c, ''].join('\r\n'));
assert.throws(() => parse(''), /at least one/);
assert.throws(() => parse(header.replace('q1', 'q2')), /header/);
assert.throws(() => parse('a'.repeat(maxBytes + 1)), /16 MiB/);
assert.throws(() => parse(header + '\n' + 'x'.repeat(513)), /512/);
assert.throws(() => parse(header + '\n"' + 'S10,' + a), /quotation/);
assert.throws(() => parse(csv.join('\n') + '\nS10,' + b), /Line 5.*12/);
assert.throws(() => parse(csv.join('\n') + '\nS10,14,1,1,1,1,1,1', 'zh'), /第 5 行.*12/);
assert.throws(() => parse(header + '\nS1,3'), /8 comma/);
for (const id of ['-1+1', '=', '+1', ' =X', '\t@', 'a,b', 'A'.repeat(33), '<img>', '__proto__', 'constructor', 'prototype', '']) {
  assert.throws(() => parse(header + '\n' + id + ',' + a));
  assert.throws(() => encode([{ id, rows: [a] }]));
}
for (const [idx, value] of [[0, -1], [0, 1.5], [1, 9], [1, 0.2], [2, 0], [3, 301], [4, -1], [5, 301], [6, 100.1],
  [3, '1e2'], [3, ''], [3, '0x0F'], [3, '=1+1'], [3, 'NaN'], [3, 'Infinity']]) {
  const row = a.slice();
  row[idx] = value;
  assert.throws(() => parse(header + '\nS1,' + row), new RegExp(header.split(',')[idx + 1]));
  assert.throws(() => encode([{ id: 'S1', rows: [row] }]));
}
assert.throws(() => encode([subjects[0], subjects[0]]), /distinct/);
const big = [{ id: 'S', rows: Array.from({ length: maxRows }, (_, i) => [i * 2, 8, 91.41, 90, 55, 91, 70]) }];
const full = encode(big);
assert.equal(parse('\n' + full).subjects[0].rows.length, maxRows);
assert.throws(() => parse(full + 'S,200000,8,91,90,55,91,70'), /100,000/);
assert.equal(parse(header + '\nS,8,7,98,89,88,93,92').subjects.length, 1);
console.log('Offline import checks passed, including the 100,000-row round trip.');
