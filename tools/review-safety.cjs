/* Regression walkthrough. Run from PulseTrust with a disposable, offline browser. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-review-'));
fs.mkdirSync(dir,{recursive:true});
const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href;
const head='subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2';
const run=(id,act,v1,v2)=>[8,10,12].map((s,i)=>[id,s,act,70,v1,98,Array.isArray(v2)?v2[i]:v2,98].join(',')).join('\n');
const pair=[head,run('QA01',4,80,80),run('QA02',7,74,[70,70,94])].join('\n');
const bad=[head,run('BAD',4,130,130)].join('\n');
const mix=[head,...Array.from({length:20},(_,i)=>run('ID'+i,4,82,70)),run('Q21',4,70,107)].join('\n');
const row=(s)=>s.replace(/^\ufeff/,'').trim().split(/\r?\n/);
const read=s=>{const [title,...lines]=row(s);return lines.map(line=>Object.fromEntries(title.split(',').map((k,i)=>[k,line.split(',')[i]])))};
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
const c=await b.newContext({viewport:{width:1440,height:900},timezoneId:'Asia/Shanghai',deviceScaleFactor:1,reducedMotion:'reduce',offline:true,serviceWorkers:'block'});
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
p.setDefaultTimeout(7000);
const el=s=>p.locator(s).first(),tap=s=>el(s).click(),wait=s=>el(s).waitFor({state:'visible'}),txt=s=>el(s).innerText(),val=s=>el(s).inputValue();
const nav=async key=>{
  const link='.pro-nav a[href="#'+key+'"]';
  if(!await el(link).isVisible())await tap('.pro-nav summary');
  await tap(link);await p.waitForURL('**#'+key)
};
const snap=async label=>{
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:path.join(dir,label+'.png'),fullPage:true,animations:'disabled'});
  const width=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
  assert.equal(width[0],width[1],label+' body overflow')
};
const save=async (s,key)=>{
  const dl=p.waitForEvent('download');await tap(s);const item=await dl,f=path.join(dir,key+'.csv');
  await item.saveAs(f);return {name:item.suggestedFilename(),raw:fs.readFileSync(f,'utf8')};
};
const upload=async(text,name='my trial.csv',replace=true)=>{
  if(!await el('#loadCsv').isVisible())await tap('#dataOpen');
  await el('#localCsv').setInputFiles({name,mimeType:'text/csv',buffer:Buffer.from(text)});
  await p.waitForFunction(()=>!document.querySelector('dialog[open] #loadCsv')||!document.querySelector('#loadCsv').disabled);
  if(await el('#ioConfirm').isVisible())await tap(replace?'#replaceReview':'#keepReview');
};
try{
  await p.goto(file+'#arena');await wait('#dataOpen');
  if(await p.locator('html').getAttribute('lang')!=='zh')await tap('.lang');
  await upload('date,metric,value\n2026-05-10,steps,100');
  assert.match(await txt('#fileError'),/个人/);
  await upload(pair);await wait('.ownData');assert.equal(await val('#person'),'QA01');await snap('work-local');
  await nav('report');await wait('#scopeSelect');
  const all=await save('#csvReport','all'),ref=read(all.raw)[0].dataset_ref;
  assert.match(all.name,/report-.*-all/);assert(ref);
  await el('#scopeSelect').selectOption('4');const focus=await save('#csvReport','focused');assert.match(focus.name,/cycling/);
  assert.equal(read(focus.raw).filter(x=>x.scope==='participant').length,2);
  await nav('decide');await el('#opt-gate').fill('71');await tap('.onward');await wait('#scopeSelect');
  assert.equal(await val('#scopeSelect'),'0');const after=read((await save('#csvReport','returned')).raw);
  assert.deepEqual([...new Set(after.map(r=>r.activity))],['Cycling','Walking']);
  assert(after.every(r=>r.scope==='activity'&&r.min_score==='71'&&r.dataset_ref===ref));
  await tap('.review-drawers [data-drill]');await wait('#person');assert.equal(await val('#person'),'QA02');
  assert.equal(await val('#moment'),'2');
  assert.equal(await txt('#timeValue'),'00:04 / 00:04');
  assert.deepEqual(await p.locator('.wk-kpi span').allTextContents(),['V1','V2','心电参考']);
  assert.equal(await txt('#endValue'),'end_s 12');
  assert.equal(after.find(r=>r.activity==='Walking'&&r.version==='V2').window_end_s,'12');
  await el('#moment').press('ArrowLeft');assert.equal(await txt('#endValue'),'end_s 10');
  assert.match(await el('#moment').getAttribute('aria-valuetext'),/00:02.*10/);
  await el('#moment').press('ArrowRight');assert.equal(await txt('#endValue'),'end_s 12');
  await nav('lab');await el('#gate').fill('10');await tap('#bridge');await wait('.ownData');
  assert.equal(await val('#person'),'QA02');await nav('decide');assert.equal(await val('#opt-gate'),'71');
  await tap('#backSample');await wait('#resumeCSV');await tap('#resumeCSV');await wait('.ownData');
  assert.equal(await val('#person'),'QA02');assert.equal(await val('#opt-gate'),'71');
  await nav('report');const preserved=read((await save('#csvReport','preserved')).raw);
  assert.deepEqual(preserved,after);await snap('work-source');
  console.log('Preserved source, rule isolation, complete scope, peak and sample round trip passed');
  await upload(all.raw);assert.match(await txt('#fileError'),/评测报告/);
  await upload(bad,'bad.csv',false);assert(await el('#loadCsv').isVisible());await tap('#closeFile');
  assert((await txt('.ownData')).includes(ref));
  await upload(bad);await wait('.ownData');await wait('#review');
  const decision=await txt('.release-summary');assert(!decision.includes('通过')&&decision.includes('全部漏报'));
  await tap('#editReviewRules');await el('#maxMae').fill('5');await el('#minHit').fill('90');
  await tap('#reviewToggle');await snap('work-guard');
  const out=read((await save('#csvReport','guarded')).raw);
  assert(out.every(r=>r.v2_flags.includes('limited')&&r.v2_flags.includes('zeroHit')&&r.v2_flags.includes('absolute')&&r.v2_flags.includes('hitRate')&&r.target_mae_max_bpm==='5'));
  await upload(mix);await el('#scopeSelect').selectOption('4');await wait('[data-person]');
  assert((await txt('[data-person="0"]')).includes('Q21'));await snap('work-decline');
  assert.equal(await p.locator('[data-person]').count(),8);
  await tap('[data-people-step="1"]');assert.equal(await p.locator('[data-person]').count(),8);
  await tap('[data-people-step="1"]');assert.equal(await p.locator('[data-person]').count(),5);
  await tap('[data-people-step="-1"]');
  await tap('[data-people-step="-1"]');await tap('[data-person="0"]');await wait('#person');assert.equal(await val('#person'),'Q21');
  console.log('Wrong input, cancellation, limits, evidence warnings, individual regression and paging passed');
  await nav('report');await p.reload();await wait('#openSample');assert(!await el('#csvReport').isVisible());
  await snap('work-reload');await upload(pair);await wait('.ownData');
  assert((await txt('.ownData')).includes(ref));await nav('arena');
  await tap('#dataOpen');const raw=await save('#allData','input-windows');assert.equal(row(raw.raw).length,7);await tap('#closeFile');
  await upload(raw.raw);await wait('.ownData');assert((await txt('.ownData')).includes(ref));
  await p.setViewportSize({width:320,height:650});await snap('work-phone');
  const long=[head,...[0,2,4].map(n=>['LONG1',1799999990+n,4,68,70,91,73,90].join(','))].join('\n');
  await upload(long);await wait('.ownData');await el('#moment').press('End');
  assert.equal(await txt('#endValue'),'end_s 1799999994');
  await nav('decide');await wait('#endValue');await el('#moment').press('Home');
  assert.equal(await txt('#endValue'),'end_s 1799999990');
  await snap('work-clock-phone');
  const cols=await el('.eventline').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length);
  assert.equal(cols,3);
  await tap('.counter[data-k="hit"][data-j="2"]');
  await p.waitForFunction(()=>{const rect=document.querySelector('.instrument').getBoundingClientRect();return rect.top>=0&&rect.bottom<=innerHeight});
  assert.equal(await txt('#endValue'),'end_s 1799999994');
  assert(await el('#moment').evaluate(n=>document.activeElement===n));
  await p.screenshot({path:path.join(dir,'work-revealed.png'),animations:'disabled'});
  console.log('Visible replay and 3-column phone layout after tapping an alert passed');
  const track=await el('#moment').boundingBox();
  assert(track.width>=60,'Mobile replay track too short '+track.width);
  console.log('Report peak, segment offset, raw CSV seconds, keyboard and 320px playback track passed',track.width);
  await nav('report');await tap('#editReviewRules');await snap('work-limits-phone');
  await tap('#dataOpen');await tap('#unloadData');await tap('#replaceReview');await wait('#scopeSelect');
  assert(!await el('.ownData').isVisible());assert.deepEqual(errors,[]);
  console.log('Reload protected, reimport, narrow width and clear-session checks passed',dir);
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

