/* Run with node tools/policy-test.cjs. No browser, network or build step. */
'use strict';
const {strict: assert} = require('node:assert');
global.window = {};
require('../validation.js');
require('../data/cohort.js');
const {sessions, calc, defaults, score, zone, reference, report} = window.PulseValidation;
const test = (values, ecg = values, q = [], options = {}) => {
  const rows = values.map((x,i) => [8+2*i, 4, ecg[i], x, q[i] ?? 50, 120, 100]);
  return calc({rows}, {...defaults, ...options}, 1);
};
const events = r => r.events.map(e => [e.i, e.kind, e.dir]);
const total = (n,x) => Array(n).fill(x);
const close = (x,y) => assert(Math.abs(x-y)<1e-8, x + ' vs ' + y);
const {low, high} = defaults;
assert.deepEqual([low-.01, low, high, high+.01].map(x => zone(x,defaults)), [-1,0,0,1]);

// Runs and episodes are independent. Entering another zone interrupts either run.
assert.deepEqual(events(test([99,99,150,150,150,99,99,99,99,99,110,99,99])), [[4,'hit',1],[7,'hit',-1]]);
assert.deepEqual(events(test([90,90,110,90,90,135,150,150])), []);
assert.deepEqual(events(test([90,90,120],[90,90,120],[],{confirm:1})), [[0,'false',-1]]);
assert.deepEqual(events(test([90,90,90],[90,90,90],[],{confirm:1})), [[0,'hit',-1]]);
assert.deepEqual(events(test([90,90,90],[90,90,90],[],{confirm:4})), [[2,'miss',-1]]);
assert.deepEqual(events(test([90,90,90],[150,150,150])), [[2,'false',-1],[2,'miss',1]]);
assert.deepEqual(events(test([90,90,90,90,90,90],[120,120,120,90,90,90])),
                 [[2,'false',-1],[5,'miss',-1]]);
const repeated=test(total(8,90),total(8,90),[50,50,50,50,49,50,50,50]);
assert.deepEqual(events(repeated), [[2,'hit',-1],[7,'repeat',-1]]);
assert.deepEqual(repeated.marks.map(m=>m.run),[1,2,3,4,0,1,2,3]);
assert.equal(score(repeated.m).extra,1);
assert.deepEqual(events(test([90,90,90,120,90,90,90],total(7,90))), [[2,'hit',-1],[6,'repeat',-1]]);

// A latch persists through rejected updates, including low-quality readings
// that appear to switch zones. A single valid zone change releases the latch.
assert.equal(defaults.latch,false);
const on={latch:true};
for (const x of [90,120,160]){
  const trace=[90,90,90,x,90,90,90];
  const withheld=test(trace,total(7,90),[50,50,50,49,50,50,50],on);
  assert.deepEqual(events(withheld),[[2,'hit',-1]]);
  if(x!==90) assert.deepEqual(events(test(trace,total(7,90),[],on)),[[2,'hit',-1],[6,'repeat',-1]]);
  // Even a false alert latches and can suppress a later genuine alert.
  const onset=test(trace,[120,120,120,120,90,90,90],[50,50,50,49,50,50,50],on);
  assert.deepEqual(events(onset),[[2,'false',-1],[6,'miss',-1]]);
}
assert.deepEqual(events(test([90,90,90,150,150,150],undefined,[],on)),[[2,'hit',-1],[5,'hit',1]]);
assert.deepEqual(events(test(total(6,150),undefined,[50,50,49,50,50,50],on)),[[5,'hit',1]]);

// A withheld update breaks a streak. 100 passes a threshold of 100. Gap duration
// is the number of unavailable 2-second slots, including the final such slot.
const strict=test(total(6,80), total(6,90), [99,100,100,100,98,99], {gate:100});
assert.deepEqual(events(strict),[[3,'hit',-1]]);
assert.equal(strict.m.kept,3);
assert.equal(strict.m.gap,4);
assert.equal(strict.m.bad,0);
assert.equal(score(strict.m).coverage,50);
assert.equal(score(strict.m).keptMAE,10);
const allHeld=test(total(6,80),total(6,97),[],{gate:100});
assert.deepEqual(events(allHeld),[[5,'miss',-1]]);
assert.equal(allHeld.m.gap,12);
assert.equal(score(allHeld.m).keptMAE,null);
assert.equal(score(allHeld.m).mae,17);
assert.equal(score(allHeld.m).coverage,0);
assert.equal(test([80,79.9],[90,90]).m.bad,1);

// Replacing every ECG reference changes the labels, never whether or when the
// wrist would have signalled. No reference is used in this independent trigger test.
const wrist=[90,90,90,120,90,90,90,160,160,160,160,160,160];
const q=[50,50,50,50,50,49,50,50,50,50,50,50,50];
for(const ecg of [wrist,total(wrist.length,120),total(wrist.length,150)]) {
  const r=test(wrist,ecg,q);
  const alerts=r.events.filter(e=>e.kind!=='miss').map(e=>[e.i,e.dir]);
  assert.deepEqual(alerts,[[2,-1],[9,1]]);
  assert.deepEqual(r.marks.map(m=>m.keep),q.map(v=>v>=50));
}

// A transition, activity change, discontinuous clock, or subject change all
// start separate sessions. No confirmation state should cross the boundary.
const rows = (codes, times) => codes.map((a,i)=>[times?.[i]??8+2*i,a,99,98,100,120,100]);
const segments=sessions([{id:'A',rows:rows([4,4,7,7,0,7,7,7],[8,10,12,14,16,18,20,30])},
                         {id:'B',rows:rows([7,7])}]);
assert.deepEqual(segments.map(s=>[s.id,s.act,s.rows.length]),
                 [['A',4,2],['A',7,2],['A',7,2],['A',7,1],['B',7,2]]);
const empty=report(segments,defaults);
assert.equal(empty.a.n,9);
assert.equal(empty.count,2);
assert.equal(empty.b.episodes,0);
assert.equal(empty.a.hit,0);
assert.equal(empty.blocked,2);
assert(empty.rows.every(g=>g.flags.includes('insufficient')));
assert.deepEqual(sessions([{id:'empty',rows:rows([0,0])}]),[]);

// Verify candidate flags, totals weighted by windows, and worst-gap aggregation.
const flagged=sessions([{id:'A',rows:rows([4,4,4])},{id:'B',rows:rows([4,4,4,4,4])}]);
for(const r of flagged[1].rows) r[6]=49;
const review=report(flagged,{...defaults,maxGap:9});
const g=review.rows[0];
assert.equal(review.b.coverage,37.5);
assert.equal(review.b.gap,10);
assert.equal(review.b.miss,2);
assert.equal(review.a.hit,2);
assert.deepEqual([...g.relative].sort(), ['coverage','error','gap','miss']);
assert.deepEqual([...g.flags].sort(), ['coverage','error','gap','miss','subgroup','zeroHit']);
assert.equal(report(flagged,{...defaults,maxGap:10}).rows[0].flags.includes('gap'),false);
assert.equal(review.b.mae,21);
const weighted=report(sessions([{id:'A',rows:rows([4,4,4])},
  {id:'B',rows:[[8,4,120,120,100,120,100]]}]),defaults);
assert.equal(weighted.b.mae,15.75);
assert.equal(weighted.a.mae,.75);

// Anchor the fixed V1 pipeline against independently checked S10 recordings.
const all=sessions(window.PULSE_COHORT.subjects);
for(const [activity, expected] of [
  [4, [241,107,83,84,3,3,7,2,0,14524.13,5292.08]],
  [7, [538,202,3,96,1,1,0,17,0,4361.49,311.77]]
]){
  const s=all.find(s=>s.id==='S10'&&s.act===activity);
  const m=calc(s,defaults,1).m;
  ['n','kept','bad','gap','episodes','hit','false','repeat','miss','sum','passError']
    .forEach((k,i)=>close(m[k],expected[i]));
}

// A second implementation enumerates maximal runs, then pairs alert timestamps
// with the reference intervals. It never consults validation.js's counters.
function runs(values) {
  const indices = values.flatMap((v,i)=>v!==values[i-1]?[i]:[]);
  return indices.map((a,i)=>({a,b:indices[i+1]??values.length,x:values[a]}));
}
for (const p of [defaults,{...defaults,latch:true},{...defaults,confirm:1,gate:0},
                 {...defaults,confirm:1,gate:70,latch:true},{...defaults,confirm:6,gate:100}]) {
  for(const s of all) {
    const sign=x=>x<110?-1:x>135?1:0;
    const truth=runs(s.rows.map(r=>sign(r[2]))).filter(t=>t.x && t.b-t.a>=3);
    const ref=reference(s.rows,p);
    for(const v of [1,2]) {
      const k=v*2+1, matched=new Set();
      const directions = s.rows.map(r=>r[k+1]<p.gate ? 0 : sign(r[k]));
      const candidates=runs(directions).filter(t=>t.x && t.b-t.a>=p.confirm);
      // A subsequent candidate can fire only if a valid change occurred since
      // its predecessor, regardless of whether that predecessor fired.
      const triggers=candidates.filter((t,i)=> !p.latch || !i || candidates[i-1].x!==t.x ||
        s.rows.slice(candidates[i-1].b,t.a).some(r=>r[k+1]>=p.gate && sign(r[k])!==t.x));
      const list=triggers.map(t=>{
        const i=t.a+p.confirm-1;
        const ep=truth.find(e=>e.a<=i && i<e.b && e.x===t.x);
        const type=!ep?'false':matched.has(ep)?'repeat':'hit';
        if(ep)matched.add(ep);
        return [i,type,t.x];
      });
      for (const ep of truth) if(!matched.has(ep))list.push([ep.b-1,'miss',ep.x]);
      list.sort((a,b)=>a[0]-b[0]);
      const result=calc(s,p,v,ref);
      assert.deepEqual(events(result),list);
      assert.deepEqual(result.m, calc(s,p,v,ref,false).m);
      assert.equal(result.m.hit+result.m.miss, truth.length);
      assert.equal(result.m.hit+result.m.repeat+result.m.false,triggers.length);
    }
  }
}
assert.equal(test([73.9],[63.9]).m.bad,0,'CSV decimal difference of exactly 10 BPM');
console.log('Policy checks passed across '+all.length+' recorded sessions and synthetic boundary cases.');

{
  // Adversarial cohorts with fixed ground truth. Neither identical failure nor
  // a reduction averaged across people should conceal a harmful case.
  const sample=(id,act,val1,val2)=>({id,rows:[8,10,12].map((x,i)=>[x,act,70,val1,98,Array.isArray(val2)?val2[i]:val2,98])});
  const terrible=report(sessions([sample('A',4,130,130)]),defaults);
  assert.equal(terrible.blocked,1);assert.equal(terrible.b.mae,60);
  assert.deepEqual(terrible.rows[0].review,['limited','zeroHit']);
  const multi=report(sessions([sample('A',4,80,80),sample('B',7,74,[70,70,94])]),defaults);
  assert.equal(multi.rows[0].act,4);assert.equal(multi.rows[multi.peakIndex].act,7);
  assert.equal(multi.rows[multi.peakIndex].peak,24);
  const cohort=sessions([...Array.from({length:20},(_,i)=>sample('A'+i,4,82,70)),sample('B',4,70,107)]);
  const group=report(cohort,defaults).rows[0];
  assert.equal(group.regressed,1);assert.deepEqual(group.flags,['subgroup']);
  const users=sessions([sample('A',4,130,120),sample('B',4,130,90)]);
  const strict=report(users,{...defaults,maxMae:34,minHit:51}).rows[0];
  assert.deepEqual(strict.review,['absolute','hitRate']);
  const equal=report(users,{...defaults,maxMae:35,minHit:50}).rows[0];
  assert.deepEqual(equal.review,[]);
  assert.equal(report([],defaults).peakIndex,-1);
  console.log('Evidence, absolute targets, hidden regression and global peak tests passed.');
}
