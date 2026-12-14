/* Node-only checks of the local, date-paired review. */
const assert=require('node:assert/strict');
global.window={};
require('../archive-store.js');
require('../insights.js');
const S=window.ArchiveStore,summary=window.PulseInsights.summary;
const rows=(arr,k='steps',date='2024-02-28')=>arr.flatMap((v,i)=>v==null?[]:[{
  date:S.add(date,i),source:'Test band',metric:k,value:v,start:'',end:''
}]);
const make=(...segments)=>S.index({...S.empty(),records:segments.flat()});
// A day exported from the ring twice must not contribute two totals.
const revised=[8200,9100].map(value=>({...rows([value])[0],source:'Oura Ring'}));
assert.equal(make(revised).grid[0].values.steps,9100);
// Ambiguous un-timed values in legacy archives are daily totals. Only disjoint increments add.
const legacy=make(rows([12]),rows([24]));
assert.equal(legacy.grid[0].values.steps,24);
assert.equal(legacy.ambiguousSteps,1);
const intervals=[12,24].map((v,i)=>({...rows([v])[0],start:'2024-02-28T0'+i+':00:00Z',end:'2024-02-28T0'+(i+1)+':00:00Z'}));
assert.equal(make(intervals).grid[0].values.steps,36);
assert.equal(make(intervals,intervals).grid[0].values.steps,36);
const empty=summary(make());
assert.equal(empty.end,null);
assert.equal(empty.logged,0);
assert.deepEqual(empty.metrics,[]);
const partial=summary(make(rows([0,30,45,null,50,1000,null,15,45,60,null,65,null,999])));
assert.equal(partial.from,'2024-03-06');
assert.equal(partial.logged,5);
const paired=partial.metrics[0];
assert.deepEqual([paired.pairs,paired.count,paired.priorCount],[4,5,5]);
assert.equal(paired.delta,15);
assert.equal(paired.mean,(15+45+60+65)/4);
assert.equal(paired.series[1].prior,'2024-02-29');
assert.equal(paired.series[0].base,0);
assert.equal(paired.series[3].value,null);
assert.equal(paired.series[3].base,null);
const sparse=summary(make(rows([10,10,10,null,null,null,null,4,5,6,7,8,9,10],'sleep')));
assert.equal(sparse.metrics[0].mean,7);
assert.equal(sparse.metrics[0].priorMean,null);
assert.equal(sparse.metrics[0].delta,null);
const mixed=summary(make(rows([1,2]),rows([45],'hrv','2026-01-01')));
assert.equal(mixed.logged,1);
assert.equal(mixed.metrics.find(m=>m.key==='steps').mean,null);
assert.equal(mixed.metrics.find(m=>m.key==='hrv').mean,45);
const list=Array.from({length:56},(_,i)=>i<14?null:i<28?81:73);
const month=summary(make(rows(list,'rest','2023-12-11')),28);
assert.equal(month.end,'2024-02-04');assert.equal(month.from,'2024-01-08');
assert.equal(month.metrics[0].pairs,14);
assert.equal(month.metrics[0].delta,-8);
const duration=window.PulseInsights.duration,en=(a,b)=>a,zh=(a,b)=>b;
assert.equal(duration(445,en),'7 h 25 min');
assert.equal(duration(446,zh),'7 小时 26 分');
assert.equal(duration(59.99,en),'1 h');
assert.equal(duration(0,zh),'0 分钟');
assert.equal(duration(null,en),'—');
assert.equal(duration(0.3,en),'Under 1 min');
const twoWeeks=summary(make(rows(Array.from({length:14},(_,i)=>430+7*(i%6)),'sleep')),7).metrics[0];
assert.deepEqual([twoWeeks.priorMean,twoWeeks.mean,twoWeeks.delta],[445,446,1]);
const demo=S.index(S.demo());
for(const span of [7,28]){
 const a=summary(demo,span);
 assert.equal(a.end,demo.end);
 assert.equal(a.metrics.length,7);
 for(const m of a.metrics){
   assert(m.series.every(d=>S.add(d.prior,span)===d.date));
   assert.equal(m.canCompare,m.pairs>=a.minimum);
   if(!m.canCompare)assert.equal(m.delta,null)
 }
}
console.log('Personal review checks passed for calendar gaps, zeros, leap dates, sparse data, both periods and all seven metrics.');

