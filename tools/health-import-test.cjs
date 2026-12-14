/* Fully synthetic data. Run with Node 22+ from PulseTrust via node tools/health-import-test.cjs */
'use strict';
const zlib=require('node:zlib');
const assert=require('node:assert/strict');
global.window={};
require('../health-import.js');
require('../archive-store.js');
const {parse,example}=window.HealthImport;
const store=window.ArchiveStore;
const file=(source,name)=>new File([source],name);
const date='2026-05-08 23:46:00 +0800', end='2026-05-09 06:46:00 +0800';
const apple=(name,value,unit,start=date,stop=start)=>'<Record type="HKQuantityTypeIdentifier'+name+'" value="'+value+'" unit="'+unit+'" startDate="'+start+
  '" endDate="'+stop+'" device="&lt;HKDevice&gt;" sourceName="My Watch"/>';
const sleep=(v,a,b)=>'<Record type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysis'+v+'" startDate="'+a+'" endDate="'+b+'" sourceName="My Watch"/>';
const doc=records=>'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE HealthData [\n<!ELEMENT HealthData (Record*)>\n<!ELEMENT Record EMPTY>\n]>\n<HealthData locale="zh_CN">\n'+records+'\n</HealthData>';
const xml=doc([
  '<!--'+apple('HeartRate',0,'count/min')+'-->',
  '<![CDATA['+apple('HeartRate',99,'count/min')+']]>',
  apple('HeartRate',66,'count/min'),apple('RestingHeartRate',60,'count/min'),
  apple('StepCount',500,'count'),apple('OxygenSaturation',.98,'%'),apple('HeartRateVariabilitySDNN',53.1,'ms'),
  sleep('AsleepCore',date,end),sleep('InBed',date,end),sleep('AsleepDeep',end,date),
  apple('HeartRate',403,'count/min'),apple('StepCount',20,'ms'),
  '<Workout startDate="'+date+'" endDate="'+end+'" duration="1800" durationUnit="s"><WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="130"/></Workout>'
].join('\n'));
function pack(rows){
  const body=[],table=[];
  let offset=0;
  for(const [name,content,raw] of rows){
    const nameBytes=Buffer.from(name), value=Buffer.from(content), zipped=raw?value:zlib.deflateRawSync(value);
    const h=Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(2048,6);h.writeUInt16LE(raw?0:8,8);
    h.writeUInt32LE(zlib.crc32(value),14);h.writeUInt32LE(zipped.length,18);h.writeUInt32LE(value.length,22);h.writeUInt16LE(nameBytes.length,26);
    const entry=Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50,0);h.copy(entry,6,4);entry.writeUInt32LE(offset,42);
    body.push(h,nameBytes,zipped);table.push(entry,nameBytes);offset+=h.length+nameBytes.length+zipped.length;
  }
  const e=Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(rows.length,8);e.writeUInt16LE(rows.length,10);
  e.writeUInt32LE(Buffer.concat(table).length,12);e.writeUInt32LE(offset,16);
  return Buffer.concat([...body,...table,e]);
}
const crc=b=>{let c=0;for(const x of b){c^=x;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xa001:c>>>1}return c};
const u16=n=>[n&255,(n>>8)&255],u32=n=>[...u16(n),...u16(n>>16)];
function fit(){
  const t=(Date.UTC(2026,4,8,16,0,0)-Date.UTC(1989,11,31))/1000;
  const b=[
    64,0,0,0,0,1,0,1,0,0,4,
    65,0,0,20,0,2,253,4,134,3,1,2,1,...u32(t),120,
    66,0,0,20,0,1,3,1,2,128|64|((t+1)&31),122,
    67,0,0,18,0,4,253,4,134,2,4,134,8,4,134,16,1,2,
    3,...u32(t+1830),...u32(t),...u32(1800000),121,
    68,0,0,34,0,2,253,4,134,5,4,134,4,...u32(t+1830),...u32(t+1830+8*3600)
  ];
  const h=[14,32,0,0,...u32(b.length),46,70,73,84];
  return Buffer.from([...h,...u16(crc(h)),...b,...u16(crc(b))]);
}
(async()=>{
  const progress=[];
  const a=await parse(file(xml,'export.xml'),'en',p=>progress.push(p));
  assert.deepEqual(a.records.map(r=>[r.metric,r.value]),[['hr',66],['rest',60],['steps',500],['spo2',98],['hrv',53.1],['workout',30],['sleep',420]]);
  assert.equal(a.records[0].start,'2026-05-08T23:46:00+08:00');
  assert.equal(a.records[6].date,'2026-05-09');
  const night=doc(sleep('AsleepREM',date,end)+sleep('AsleepDeep','2026-05-08 22:30:00 +0800','2026-05-08 23:30:00 +0800')
    +sleep('Asleep','2026-05-08 13:00:00 +0800','2026-05-08 13:45:00 +0800'));
  const stages=await parse(file(night,'night.xml'),'en',null,{from:'2026-05-09'});
  assert.deepEqual(stages.records.map(r=>[r.date,r.value]),[['2026-05-09',60],['2026-05-09',420]]);
  assert.equal(stages.filtered,1);
  const saved=[window.HealthImport.header,...stages.records.map(({date,metric,value,source,start,end})=>[date,metric,value,source,start,end].join(','))].join('\n');
  assert.deepEqual((await parse(file(saved,'night.csv'))).records,stages.records);
  assert.equal(a.skipped,4);
  assert.equal(progress[0],0);assert.equal(progress.at(-1),1);
  const chip=pack([['健康数据/导出.xml',xml],['健康数据/导出_cda.xml','<ignore/>']]);
  const z=await parse(file(chip,'测试.zip'));assert.deepEqual(a.records,z.records);
  const stored=pack([['apple_health_export/export.xml',xml,true]]);
  assert.deepEqual((await parse(file(stored,'export.zip'))).records,z.records);
  const bad=Buffer.from(stored);bad[80]^=1;
  await assert.rejects(parse(file(bad,'test.zip')));
  await assert.rejects(parse(file(pack([['../export.xml',xml]]),'unknown.zip')));
  await assert.rejects(parse(file(pack([['a.xml',xml],['b.xml',xml]]),'unknown.zip')));
  await assert.rejects(parse(file(xml.replace('</HealthData>',''),'test.xml')));
  await assert.rejects(parse(file(xml.replace('<!ELEMENT Record EMPTY>','<!ENTITY x SYSTEM "file:///not-allowed">'),'test.xml')));
  const bulk=doc(apple('HeartRate',65,'count/min').repeat(11000));
  const large=await parse(file(pack([['export.xml',bulk]]),'sample.zip'));
  assert.equal(large.records.length,11000);
  const gCsv='\ufeffActivity Type,Date,Title,Time,Avg HR\r\nRunning,2026-03-15 23:59:45,"Track, ""Day 1""",00:45:30,140';
  const gcn='活动类型,日期,名称,时间,平均心率\n跑步,2026年3月15日 23:59:45,田径,00:45:30,140';
  const g=await parse(file(gCsv,'Activities.csv'));
  assert.deepEqual(g.records,(await parse(file(gcn,'活动.csv'))).records);
  assert.deepEqual(g.records[0],{date:'2026-03-15',metric:'workout',value:45.5,source:'Garmin Connect',start:'2026-03-15T23:59:45',end:'',avgHr:140});
  const activities=await parse(file(gCsv+'\r\nRunning,2026-03-15 09:00:00,"Track 2",01:00:00,141','Activities.csv'));
  const minutes=rows=>store.index(store.merge(store.empty(),rows).data).grid[0].values.workout;
  assert.equal(minutes([...activities.records,...g.records]),105.5);
  const stamp=m=>new Date(Date.UTC(2026,4,8,1,m)).toISOString();
  const session=(a,b,value)=>({date:'2026-05-08',metric:'workout',source:'Test',start:stamp(a),end:stamp(b),value});
  assert.equal(minutes([session(0,45,30),session(60,95,20)]),50);
  assert.equal(minutes([session(0,45,30),session(0,30,30)]),30);
  assert.equal(minutes([session(0,45,30),session(20,60,40)]),45);
  assert.equal(minutes([session(0,30,30),session(20,60,40),session(55,65,10)]),65);
  assert.equal(minutes([session(0,10,10),session(50,60,10),session(0,60,40)]),40);
  const daily={...session(0,60,60),start:'',end:''};
  assert.equal(minutes([daily,session(0,30,30)]),60);
  assert.equal(minutes([daily,session(0,45,45),session(60,90,30)]),75);
  const long=await parse(file(example,'sample.csv'),'en',undefined,{from:'2026-05-09'});
  assert.equal(long.records.length,6);assert.equal(long.filtered,7);
  await assert.rejects(parse(file(example,'sample.csv'),'zh',null,{from:'2026-02-29'}),/日期/);
  const csv='date,metric,value,source\n2026-05-12,hr,64, =x<>alert(1)\n2026-05-12,hr,invalid,test\n2026-04-31,steps,12,test\n2026-05-10,steps,-1,test\n2026-05-10,constructor,10,test';
  const safe=await parse(file(csv,'sample.csv'));
  assert.equal(safe.records.length,1);assert.equal(safe.skipped,4);assert.equal(safe.records[0].source,'x alert(1)');
  await assert.rejects(parse(file('date,metric,value,start\n2026-05-01,hr,65,2026-05-01','bad-start.csv')));
  await assert.rejects(parse(file(','.repeat(70000),'too-long.csv')));
  await assert.rejects(parse(file('date,metric,value\n2026-05-12,hr,"40','bad-quote.csv')));
  const f=fit(),fRecords=await parse(file(f,'test.fit'));
  assert.deepEqual((await parse(file(pack([['Activities/a.fit',f]]),'test.zip'))).records,fRecords.records);
  assert.deepEqual(fRecords.records.map(r=>[r.metric,r.value]),[['workout',30],['hr',120],['hr',122]]);
  assert.equal(fRecords.records[0].date,'2026-05-09');assert.equal(fRecords.records[2].start,'2026-05-09T00:00:01+08:00');
  const corrupt=Buffer.from(f);corrupt[35]^=1;await assert.rejects(parse(file(corrupt,'bad.fit')),/FIT/);
  const cycles='Cycle start time,Cycle timezone,Resting heart rate (bpm),Heart rate variability (ms),Blood oxygen %,Sleep onset,Wake onset,Asleep duration (min)\n'+
    '2026-05-07 23:00:00,UTC+08:00,61,58,97.2,2026-05-07 23:00:00,2026-05-08 07:00:00,430\n'+
    '2026-05-08 23:05:00,UTC+08:00,63,51,96.9,2026-05-08 23:05:00,2026-05-09 06:46:00,420';
  const sleeps='Cycle start time,Cycle timezone,Sleep onset,Wake onset,Nap,Asleep duration (min)\n'+
    '2026-05-07 23:00:00,UTC+08:00,2026-05-07 23:00:00,2026-05-08 07:00:00,false,430\n'+
    '2026-05-07 23:00:00,UTC+08:00,2026-05-08 14:00:00,2026-05-08 14:35:00,true,30';
  const workouts='Cycle timezone,Workout start time,Workout end time,Duration (min),Average HR (bpm),Activity name\n'+
    'UTC+08:00,2026-05-08 09:10:00,2026-05-08 09:55:00,40,132,Running';
  const whoop=pack([['WHOOP/physiological_cycles.csv',cycles],['WHOOP/sleeps.csv',sleeps,true],
    ['WHOOP/workouts.csv',workouts],['WHOOP/journal_entries.csv','date,metric,value\n2026-05-09,heart,78']]);
  const ouraSleep='id;day;bedtime_start;bedtime_end;total_sleep_duration;type;average_heart_rate;average_hrv;heart_rate\n'+
    '1;2026-05-08;2026-05-07T23:00:00+08:00;2026-05-08T07:00:00+08:00;25800;long_sleep;60;40;{"items":[null,60]}\n'+
    '2;2026-05-09;2026-05-08T23:00:00+08:00;2026-05-09T07:15:00+08:00;27000;long_sleep;65;49;{"items":[65,65]}\n'+
    '3;2026-05-09;2026-05-09T15:00:00+08:00;2026-05-09T15:30:00+08:00;1200;deleted;63;45;';
  const ouraActivity='day;steps;active_calories;met\n2026-05-08;8300;330;{"items":[1,2]}\n2026-05-09;0;0;{}';
  const ouraSpO2='day;spo2_percentage\n2026-05-08;{"average":96.5}\n2026-05-09;"{""average"":97.5}"';
  const oura=pack([['App Data/sleepmodel.csv',ouraSleep],['App Data/dailyactivity.csv',ouraActivity],
    ['App Data/dailyspo2.csv',ouraSpO2],['App Data/dailysleep.csv','day;score\n2026-05-08;93'],['billing/data.csv','not read']]);
  const values=records=>records.map(({metric,value})=>[metric,value]);
  const cycle=await parse(file(cycles,'physiological_cycles.csv'),'en',null,{to:'2026-05-08'});
  assert.equal(cycle.format,'WHOOP CSV');assert.equal(cycle.filtered,3);
  assert.deepEqual(values(cycle.records),[['rest',61],['spo2',97.2],['sleep',430]]);
  assert.equal(cycle.records[2].start,'2026-05-07T23:00:00+08:00');
  assert(cycle.records.every(r=>r.date==='2026-05-08'&&r.source==='WHOOP'));
  const w=await parse(file(whoop,'export.zip'));
  assert.equal(w.format,'WHOOP ZIP');assert.equal(w.records.length,8);
  assert.deepEqual(w.records.filter(r=>r.metric==='sleep').map(r=>r.value),[430,30,420]);
  assert.equal(w.records.find(r=>r.metric==='workout').avgHr,132);
  assert.deepEqual(store.index(store.merge(store.empty(),w.records).data).grid[0].values,{sleep:460,rest:61,spo2:97.2,workout:40});
  assert.equal(store.merge(store.merge(store.empty(),w.records).data,cycle.records).added,0);
  const wAlt=pack([['physiological_cycles.csv',cycles.replace(',430',',415')],['sleeps.csv',sleeps],['workouts.csv','\ufeff\r\n']]);
  assert.deepEqual((await parse(file(wAlt,'whoop.zip'))).records.filter(r=>r.metric==='sleep').map(r=>r.value),[430,30,420]);
  const o=await parse(file(oura,'Oura.zip'));
  assert.equal(o.format,'Oura ZIP');assert.equal(o.records.length,6);
  assert(o.records.every(r=>r.source==='Oura Ring'));
  assert.deepEqual(values(o.records),[['sleep',430],['sleep',450],['steps',8300],['steps',0],['spo2',96.5],['spo2',97.5]]);
  assert.deepEqual(values((await parse(file(ouraSleep,'sleepmodel.csv'))).records),[['sleep',430],['sleep',450]]);
  const oAlt=pack([['metadata.xml','<other/>'],['App Data/Daily_Activity.csv',ouraActivity]]);
  assert.deepEqual(values((await parse(file(oAlt,'other.zip'))).records),[['steps',8300],['steps',0]]);
  const legacy=await parse(file('date,Total Sleep Duration,Average Resting Heart Rate,Average HRV,Steps\n2026-05-08,25800,61,52,8300','trends.csv'));
  assert.equal(legacy.format,'Oura CSV');assert.deepEqual(values(legacy.records),[['sleep',430],['rest',61],['steps',8300]]);
  const epochNight=await parse(file('day;bedtime_start;bedtime_end;total_sleep_duration\n2026-05-08;1778180400000;1778209200000;25800','sleepmodel.csv'));
  assert.deepEqual(values(epochNight.records),[['sleep',430]]);
  await assert.rejects(parse(file('day;steps;active_calories\n2026-02-29;500;12','dailyactivity.csv')));
  await assert.rejects(parse(file('day;steps\n2026-05-08;500','generic.csv')));
  await assert.rejects(parse(file(ouraActivity+'\n2026-05-08;7333;200;{}','dailyactivity.csv')),/Conflicting/);
  await assert.rejects(parse(file(workouts.replace('09:55:00','09:00:00'),'workouts.csv')));
  await assert.rejects(parse(file(workouts.replace('UTC+08:00','UTC+24:00'),'workouts.csv')));
  const bogusZip=list=>assert.rejects(parse(file(pack(list),'malformed.zip')));
  await bogusZip([['workouts.csv',example]]);
  await bogusZip([['sleeps.csv',sleeps],['sub/sleeps.csv',sleeps]]);
  await bogusZip([['physiological_cycles.csv',cycles],['App Data/dailyactivity.csv',ouraActivity]]);
  const damaged=Buffer.from(whoop);damaged[34]^=1;
  await assert.rejects(parse(file(damaged,'bad.zip')));
  if(process.argv.includes('--examples')){
    const fs=require('node:fs'),path=require('node:path');
    const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pt-health-synthetic-'));
    console.log('Synthetic test inputs:',folder);
    for(const [name,data] of Object.entries({'Apple-export.xml':xml,'Apple-export.zip':chip,'Garmin-activity.fit':f,'Garmin-activities.csv':gCsv,'Garmin-zh.csv':gcn,'Personal.csv':example,
      'WHOOP.zip':whoop,'physiological_cycles.csv':cycles,'sleeps.csv':sleeps,'workouts.csv':workouts,'Oura.zip':oura,
      'sleepmodel.csv':ouraSleep,'dailyactivity.csv':ouraActivity,'dailyspo2.csv':ouraSpO2})){
      fs.writeFileSync(path.join(folder,name),data)
    }
  }
  console.log('Health import checks passed for synthetic Apple XML/ZIP, Garmin CSV/FIT/ZIP, WHOOP and Oura CSV/ZIP, plain CSV, date filters and invalid inputs.');
})().catch(e=>{console.error(e);process.exitCode=1});
