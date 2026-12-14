/* UX and archive integrity regression. Disposable local context, no users' data. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-personal-'));
fs.mkdirSync(dir,{recursive:true});
const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href;
const head='date,metric,value,source,start,end,avg_hr\n';
const issue='date,metric,value,source\n2026-06-07,steps,8000,QA Watch\n2026-06-07,steps,8200,QA Watch\n2026-06-07,spo2,0.98,QA Watch\n2026-06-07,spo2,98,QA Watch';
const same=head+'2026-06-08,steps,100,QA Watch,2026-06-08T15:00:00+08:00,2026-06-08T15:02:00+08:00,\n2026-06-08,steps,100,QA Watch,2026-06-08T07:00:00Z,2026-06-08T07:02:00Z,';
const training=head+'2026-06-08,workout,30,QA Watch,2026-06-08T14:00:00,2026-06-08T14:30:00,';
const duration=head+'2026-06-07,sleep,420,QA Watch,2026-06-07T06:00:00,2026-06-07T06:20:00,';
const username='Demo test',pass='Temporary QA only 42';
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
const c=await b.newContext({viewport:{width:1440,height:900},timezoneId:'Asia/Shanghai',deviceScaleFactor:1,reducedMotion:'reduce',offline:true,serviceWorkers:'block'});
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
p.setDefaultTimeout(8500);
const el=s=>p.locator(s).first(),tap=s=>el(s).click(),wait=s=>el(s).waitFor({state:'visible'}),txt=s=>el(s).innerText(),val=s=>el(s).inputValue();
const nav=async key=>{
  const link='.per-nav a[href="#'+key+'"]';
  if(!await el(link).isVisible())await tap('.pt-more summary');
  await tap(link);await p.waitForURL('**#'+key);await wait('[data-view="'+key+'"]')
};
const snap=async label=>{
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:path.join(dir,label+'.png'),fullPage:true,animations:'disabled'});
  const widths=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...[...document.querySelectorAll('.pt-dialog[open]')].flatMap(d=>[d.clientWidth,d.scrollWidth])]);
  assert.equal(widths[0],widths[1],label+' body overflow');
  if(widths.length>2)assert.equal(widths[2],widths[3],label+' dialog overflow')
};
const dlg='.pt-dialog[open] ',button=dlg+'[type=submit]',submit=()=>tap(button),close=()=>tap(dlg+'[data-do=close]');
const pick=async (buf,name='records.csv')=>{
 await el('#pt-file').setInputFiles({name,mimeType:'text/csv',buffer:Buffer.from(buf)});
 await submit()
};
const open=async()=>{await nav('archive');await tap('#personal [data-do=import]');await wait('#pt-file')};
const csv=async (buf,name)=>{await open();await pick(buf,name);await wait('.pt-formats')};
const save=async ()=>{
 await submit();await el('.pt-dialog').waitFor({state:'hidden'});await wait('.pt-receipt')
};
const download=async fmt=>{
 await nav('export');await el('#pt-format').selectOption(fmt);
 const request=p.waitForEvent('download');await tap('#pt-save');const dl=await request;
 const dest=path.join(dir,dl.suggestedFilename());await dl.saveAs(dest);return fs.readFileSync(dest,'utf8')
};
const back=async()=>{await nav('archive');await tap('.pt-undo');await submit();await wait('.pt-reverted')};
try{
 await p.goto(file+'#archive');await wait('.pt-lead');await tap('.lang');
 await open();await tap('[data-guide=apple]');assert.equal(await txt('.pt-drop span'),'ZIP · XML');
 await pick('subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2\nAA1,8,2,88,88,90,92,94');
 await wait('.pt-error:not(:empty)');assert.match(await txt('.pt-error'),/企业版/);
 await pick('{}','summary.json');await wait('.pt-error:not(:empty)');assert.match(await txt('.pt-error'),/JSON/);
 await pick('{}','backup.ptvault');await wait('.pt-error:not(:empty)');assert.match(await txt('.pt-error'),/恢复备份/);
 await pick(await p.evaluate(()=>window.HealthImport.example),'renamed.csv');await wait('.pt-sample-warning');
 assert.equal(await p.locator(button).count(),0);await snap('personal-sample');
 await tap(dlg+'[data-do=import]');await pick(duration);await wait('.pt-caution');
 assert.match(await txt('.pt-choices + .pt-caution'),/时长/);assert.ok(await el(button).isDisabled());await close();
 console.log('Wrong workspace, summary, backup, renamed template and impossible duration are safe.');
 await csv(issue);assert.ok(await el(button).isDisabled());await snap('personal-resolve');
 await el('#pt-oxygen').selectOption('convert');assert.ok(await el(button).isDisabled());await el('#pt-policy').selectOption('last');
 assert.equal(await el(button).isEnabled(),true);assert.match(await txt('.pt-peek strong'),/8,200/);
 await p.setViewportSize({width:375,height:788});await snap('personal-resolve-phone');
 await submit();await wait('#pt-check');await el('#pt-alias').fill(username);await el('#pt-pass').fill(pass);await el('#pt-check').fill(pass);await save();
 assert.match(await txt('.pt-receipt'),/\+12/);
 await snap('personal-receipt');assert.match(await txt('.pt-latest'),/8,200/);await nav('history');assert.match(await txt('.pt-strip [data-metric=steps]'),/8,200/);
 const json=JSON.parse(await download('json'));assert.deepEqual(json.days,[{date:'2026-06-07',steps:8200,spo2:98}]);
 await back();await wait('.pt-empty');await snap('personal-undone');
 await csv(issue);await el('#pt-oxygen').selectOption('skip');await el('#pt-policy').selectOption('first');assert.match(await txt('.pt-peek strong'),/8,000/);await save();
 assert.match(await txt('.pt-receipt'),/\+12/);
 assert.deepEqual(JSON.parse(await download('json')).days,[{date:'2026-06-07',steps:8000,spo2:98}]);
 console.log('Blocking units and conflicts, both user choices, daily summary, first-save undo and reward rollback passed.');
 await csv(same);assert.equal(await txt('.pt-formats p:nth-child(2) b'),'1');
 await save();assert.doesNotMatch(await txt('.pt-receipt'),/\+12/);
 assert.equal(JSON.parse(await download('json')).days.at(-1).steps,100);await back();
 assert.deepEqual(JSON.parse(await download('json')).days,json.days.map(d=>({...d,steps:8000})));
 await csv(training);await el('#pt-zone').selectOption('345');await save();
 await csv(training+'152');await el('#pt-zone').selectOption('345');await wait('.pt-formats p:nth-child(4)');await save();
 const text=await download('csv');assert.match(text,/\+05:45/);assert.match(text,/"152"/);await snap('personal-export');
 await el('#pt-from').fill('2026-06-08');await tap('.lang');assert.equal(await el('#pt-format').inputValue(),'csv');
 assert.equal(await el('#pt-from').inputValue(),'2026-06-08');
 await el('#pt-format').selectOption('backup');assert.equal(await txt('#pt-total'),'2');await snap('personal-backup');
 await tap('.lang');assert.equal(await el('#pt-format').inputValue(),'backup');
 assert.ok(!await el('#pt-from').isVisible());await el('#pt-format').selectOption('json');assert.equal(await txt('#pt-total'),'1');
 await csv(text);assert.equal(await txt('.pt-formats p:nth-child(1) b'),'0');assert.equal(await txt('.pt-formats p:nth-child(2) b'),'3');await save();
 await nav('archive');await tap('.lang');await p.setViewportSize({width:320,height:740});await open();await pick(issue);await wait('#pt-policy');await snap('personal-narrow');await close();
 const cumulative=head+'2026-07-04,steps,3100,QA Band,2026-07-04T06:00:00+08:00,,\n2026-07-04,steps,6500,QA Band,2026-07-04T18:00:00+08:00,,';
 await csv(cumulative);assert.ok(await el(button).isDisabled());
 await el('#pt-steps').selectOption('interval');assert.match(await txt('.pt-peek strong'),/9,600/);
 await el('#pt-steps').selectOption('total');assert.ok(await el(button).isDisabled());
 await el('#pt-policy').selectOption('last');assert.match(await txt('.pt-peek strong'),/6,500/);await snap('cumulative');
 await close();await tap('#personal [data-do=lock]');await wait('.pt-returning');
 // Construct one pre-migration fixture directly in the disposable test database.
 const oldId=await p.evaluate(async pw=>{
   const store=window.ArchiveStore;
   const r={date:'2026-07-01',metric:'steps',value:2200,source:'QA Older Band',start:'2026-07-01T12:00:00',end:'2026-07-01T12:30:00'};
   return (await store.create('Old synthetic',pw,{...store.empty(),records:[r]})).box.id
 },pass);
 await tap('.pt-intro [data-do=account]');await wait('#pt-profiles');await el('#pt-profiles').selectOption(oldId);await el('#pt-pass').fill(pass);await submit();await wait('.pt-latest');
 const sameInterval=head+'2026-07-01,steps,2200,QA Older Band,2026-07-01T04:00:00Z,2026-07-01T04:30:00Z,';
 await csv(sameInterval);await wait('#pt-legacy');assert.ok(await el(button).isDisabled());await snap('legacy');
 await el('#pt-legacy').selectOption('480');assert.ok(await el(button).isEnabled());assert.match(await txt('.pt-peek strong'),/2,200/);
 assert.equal(await txt('.pt-formats p:nth-child(2) b'),'1');await save();
 assert.doesNotMatch(await txt('.pt-receipt'),/\+12/);assert.match(await txt('.pt-latest'),/2,200/);
 assert.match(await download('csv'),/12:00:00\+08:00/);await back();assert.doesNotMatch(await download('csv'),/12:00:00\+08:00/);
 await csv(sameInterval);await wait('#pt-legacy');await close();
 console.log('Cumulative vs incremental steps, legacy alignment, duplicate suppression and undo passed.');
 assert.deepEqual(errors,[]);console.log('Equivalent timestamps, no extra reward, undo, timezone, missing average HR, own CSV re-import, bilingual phone layouts and no external requests passed.');
} catch(e){await snap('personal-failure').catch(()=>{});console.error('Last view:',p.url().split('#').at(-1),await p.locator('.pt-dialog[open]').allInnerTexts());throw e}
finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
