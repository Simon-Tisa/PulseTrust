/* Synthetic overlap, foreign formats, timezone, actual UTF-8 limits and round trips. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};require('../health-import.js');require('../archive-store.js');require('../transfer.js');
const {HealthImport:H,ArchiveStore:S,PulseTransfer:T}=window;
const file=(s,n='test.csv')=>new File([s],n);
const parse=(s,n)=>H.parse(file(s,n),'en',null,{preview:true});
const load=async(s,opts={})=>T.prepare(await parse(s),opts);
const head='date,metric,value,source,start,end,avg_hr\n';
const day='2026-06-07',dt=day+'T';
(async()=>{
 const rows=await load(head+[
   '2026-06-07,steps,100,Band A,2026-06-07T15:00:00+08:00,2026-06-07T15:02:00+08:00,',
   '2026-06-07,steps,100,Band A,2026-06-07T07:00:00Z,2026-06-07T07:02:00Z,',
   '2026-06-07,workout,30,Band A,2026-06-07T14:00:00,2026-06-07T14:30:00,',
   '2026-06-07,workout,30,Band A,2026-06-07T14:00:00,2026-06-07T14:30:00,152',
   '2026-06-07,sleep,420,Band A,2026-06-07T06:00:00,2026-06-07T06:20:00,'
 ].join('\n'),{zone:'480'});
 assert.equal(rows.reasons.duration,1);assert.equal(rows.floating,3);
 const a=S.merge(S.empty(),rows.records);
 assert.equal(a.duplicates,1);assert.equal(a.added,2);
 assert.deepEqual(S.index(a.data).grid[0].values,{steps:100,workout:30});
 assert.equal(a.data.records[1].avgHr,152);assert.ok(a.data.records[1].start.endsWith('+08:00'));
 const newer=S.merge(S.empty(),[rows.records[2]]);
 const enriched=S.merge(newer.data,[rows.records[3]]);
 assert.equal(enriched.updated,1);assert.equal(enriched.data.records[0].avgHr,152);
 const clash=S.merge(enriched.data,[{...rows.records[3],avgHr:111}]);
 assert.ok(clash.unresolved);assert.equal(clash.conflicts.length,1);
 const raw='date,metric,value,source\n2026-06-07,steps,8000,QA Watch\n2026-06-07,steps,8200,QA Watch\n2026-06-07,spo2,0.98,QA Watch\n2026-06-07,spo2,98,QA Watch';
 await assert.rejects(H.parse(file(raw)),/SpO/);
 assert.equal((await load(raw)).blocked,true);
 assert.equal((await load(raw,{oxygen:'skip'})).skipped,1);
 const ack=await load(raw,{oxygen:'convert'});assert.equal(ack.ratios,1);assert.ok(!ack.blocked);
 const x=S.merge(S.empty(),ack.records);
 assert.ok(x.unresolved);assert.equal(x.conflicts.length,1);
 assert.deepEqual(S.index(x.data).grid[0].values,{steps:8000,spo2:98});
 const last=S.merge(S.empty(),ack.records,'last');
 assert.deepEqual(S.index(last.data).grid[0].values,{steps:8200,spo2:98});
 assert.ok(!last.unresolved);
 const q=await load(head+'2026-06-07,steps,735,QA Watch,2026-06-07T07:00:00Z,2026-06-07T07:02:00Z,\n2026-06-07,steps,800,QA Watch,2026-06-07T12:00:00Z,2026-06-07T12:02:00Z,');
 assert.equal(S.index(S.merge(last.data,q.records).data).grid[0].values.steps,8200);
 assert.equal(S.index(S.merge(S.empty(),q.records).data).grid[0].values.steps,1535);
 assert.equal(S.merge(S.empty(),(await load(head+'2026-06-07,steps,735,QA Watch,2026-06-07T07:00:00Z,2026-06-07T07:02:00Z,\n2026-06-07,steps,800,QA Watch,2026-06-07T12:00:00Z,2026-06-07T12:02:00Z,',{steps:'total'})).records).unresolved,true);
 // Timed legacy CSVs can represent running totals OR increments. Force an explicit choice.
 assert.ok(q.needsStepType&&q.blocked);
 const original={date:day,source:'Old watch',metric:'steps',value:2200,start:dt+'12:00:00',end:dt+'12:30:00'};
 const prior={...S.empty(),records:[original,{...original,source:'Watch B'}]};
 const local=T.prepare({records:[original]},{zone:'480'}).records;
 assert.equal(T.align(prior,local).blocked,true);
 assert.equal(T.align(prior,local).count,1);
 const aligned=T.align(prior,local,'480');assert.ok(!aligned.blocked);
 assert.equal(aligned.data.records[0].start,original.start+'+08:00');
 assert.equal(aligned.data.records[1].start,original.start);assert.equal(prior.records[0].start,original.start);
 const savings=S.merge(aligned.data,local);
 assert.equal(savings.duplicates,1);assert.equal(savings.added,0);assert.equal(S.index(savings.data).grid[0].values.steps,2200);
 assert.equal(T.align(prior,[{...local[0],date:'2026-07-12'}]).count,0);
 console.log('Legacy zone confirmation and single 2,200-step interval passed.');
 const legacy=S.index({...S.empty(),records:(await parse(raw)).records});
 assert.equal(legacy.ambiguousSteps,1);assert.equal(legacy.invalidUnits,1);assert.equal(legacy.grid[0].values.spo2,98);
 assert.equal((await parse(H.example,'changed-name.csv')).synthetic,true);
 assert.equal((await parse(H.example.replaceAll('Example watch','QA'))).synthetic,false);
 const demo=T.csv(S.demo().records.slice(0,10),{synthetic:true})[0];
 assert.ok((await parse(demo.blob,'elsewhere.csv')).synthetic);
 await assert.rejects(parse('date,metric,value,value\n2026-06-07,steps,200,1000'),/Duplicate/);
 await assert.rejects(parse('subject,ecg_bpm\nAA1,61'),/enterprise/);
 await assert.rejects(parse('{}','old.json'),/analysis/);
 await assert.rejects(parse('{}','my.ptvault'),/backup/);
 await assert.rejects(H.parse(file(head+'2026-06-07,sleep,420,Band A,2026-06-07T06:00:00,2026-06-07T06:20:00,')),/Duration/);
 const multi=Array.from({length:23},(_,i)=>({date:day,metric:'hr',source:'深圳,手环甲'.repeat(10),value:65+i,start:dt+'14:00:00+05:45',end:''}));
 const parts=T.csv(multi,{maxRows:9,maxBytes:590});
 assert.ok(parts.length>4);const again=[];
 for(const part of parts){
   assert.ok(part.blob.size<=590&&part.count<=9);
   again.push(...(await parse(part.blob)).records)
 }
 assert.deepEqual(again,multi);
 const limitRows=T.csv(Array(250001).fill({...multi[0],source:'Test'}));
 assert.deepEqual(limitRows.map(p=>p.count),[250000,1]);
 const limitBytes=T.csv(Array(160000).fill(multi[0]));
 assert.ok(limitBytes.length>=2&&limitBytes.every(p=>p.blob.size<=32*1048576));
 assert.equal(limitBytes.reduce((n,p)=>n+p.count,0),160000);
 console.log('Transfer safeguards, 250,001 rows, 32 MiB UTF-8 splits, demo isolation and time alignment passed.');
 const rawFiles=require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'health-import-test.cjs'),'--examples'],{encoding:'utf8'});
 const tests=rawFiles.match(/^Synthetic test inputs: (.+)$/m)[1];assert.match(path.basename(tests),/^pt-health-synthetic-\w{6}$/);
 let n=0;
 for(const entry of fs.readdirSync(tests)){
   const batch=await parse(fs.readFileSync(path.join(tests,entry)),entry);
   const prepared=T.prepare(batch,{zone:'480'});
   const base=S.merge(S.empty(),prepared.records);assert.equal(base.unresolved,false,entry);
   const csv=T.csv(base.data.records,{synthetic:batch.synthetic})[0];
   const back=await parse(csv.blob,'round-trip.csv');
   assert.equal(back.synthetic,batch.synthetic,entry);
   const round=T.prepare(back,{zone:'-360'});
   assert.deepEqual(round.records,base.data.records,entry);
   assert.equal(S.merge(base.data,round.records).added,0,entry);
   n++;fs.unlinkSync(path.join(tests,entry))
 }
 fs.rmdirSync(tests);assert.equal(n,14);console.log(n+' synthetic device/CSV inputs retained all supported fields after CSV re-import.');
})().catch(e=>{console.error(e);process.exitCode=1});
