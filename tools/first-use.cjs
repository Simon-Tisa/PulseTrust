/* Simulated first visit. Starts at the actual front door and uses the UI for all actions.
   For a dev build, pass index.html. All local imports are generated synthetic fixtures. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-first-use-'));
fs.mkdirSync(dir,{recursive:true});
const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href;
const id='WATCH_PROTOTYPE_REFERENCE_202612';
const rows=['subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2',...[8,10,12,14,16,18,20,22].map((s,i)=>[id,s,[3,3,3,0,3,3,3,3][i],67,70,90,76+i,80].join(','))].join('\n');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
 const context=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Asia/Shanghai',deviceScaleFactor:1,reducedMotion:'reduce',offline:true,serviceWorkers:'block'});
 const p=await context.newPage(),errors=[],report=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(10000);
 const el=s=>p.locator(s).first(),tap=s=>el(s).click(),wait=s=>el(s).waitFor({state:'visible'}),txt=s=>el(s).innerText(),val=s=>el(s).inputValue();
 const nav=async key=>{
   const link='nav a[href="#'+key+'"]';
   if(!await el(link).isVisible())await tap('header nav:not([hidden]) summary');
   await tap(link);await p.waitForURL('**#'+key)
 };
 const lang=async l=>{if(await el('html').getAttribute('lang')!==l)await tap('.lang')};
 const resize=async(width,height)=>{await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))};
 async function inspect(label,screenshot=true){
   await p.evaluate(()=>document.fonts.ready);
   const state=await p.evaluate(()=>{
     const visible=n=>n.getBoundingClientRect().width&&n.getBoundingClientRect().height;
     const nav=document.querySelector('nav:not([hidden])'),dialog=document.querySelector('dialog[open]');
     const sel='header .edition, header nav, .pt-pophead, .pt-choices, .pt-source, .pt-dialog[open], .pt-flow .pt-scroll, .io[open], .wk-top, .scopebar, .wk-ctl, .work-start,.wk-recover,.ownData,.demoData,.pt-home,.pt-rail,.pt-formats,.pt-latest, .byPerson,.peoplePlot, .pt-home-tools, .pt-dialog[open] button,.io[open] button, .pt-export, .pt-intro, .wk-print-people';
     const offenders=[...document.querySelectorAll(sel)].filter(n=>visible(n)&&n.scrollWidth>n.clientWidth+3).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]);
     const taps=[...document.querySelectorAll('.work-start button,.pt-intro .primary,.pt-dialog .primary,#loadCsv,#dataOpen,.pt-lead>.pt-row .primary')].filter(visible).map(n=>[n.id||n.textContent.trim(),Math.round(n.getBoundingClientRect().bottom)]);
     const below=taps.filter(t=>t[1]>innerHeight+1);
     const outside=[...nav.querySelectorAll('a, summary')].filter(n=>visible(n)&&!n.closest('details:not([open]) div')).filter(n=>{const x=n.getBoundingClientRect();return x.left<0||x.right>innerWidth+1}).map(n=>n.innerText);
     return {width:innerWidth,height:innerHeight,body:document.documentElement.scrollWidth,nav:nav.scrollWidth-nav.clientWidth,outside,dialog:dialog?[dialog.clientHeight,dialog.scrollHeight]:null,offenders,below}
   });
   report.push({label,...state});
   if(state.body>state.width||state.outside.length||state.offenders.length||state.below.length)console.log(label,JSON.stringify(state));
   if(state.body>state.width||state.outside.length||state.offenders.length||state.below.length)errors.push(label+' overflow or hidden main action');
   if(screenshot)await p.screenshot({path:path.join(dir,label+'.png'),animations:'disabled',fullPage:true})
 }
 try{
 await p.goto(file);await wait('.pt-intro');await lang('en');await inspect('first-personal');
 await tap('.edition [href="#test"]');await wait('#startReview');await inspect('first-work');
 await tap('#startReview');await wait('#loadCsv');await inspect('first-import');await p.keyboard.press('Escape');
 await wait('#startReview');
 for(const [w,h] of [[320,650],[375,812],[390,844],[700,834],[701,900],[768,1024],[820,1180],[1024,768],[1140,800],[1141,800],[1280,720],[1366,768],[1440,900]]){
   await resize(w,h);
   for(const l of ['en','zh']){
     await lang(l);await inspect('start-'+w+'-'+l,[320,390,768,1366].includes(w));
     assert.ok(await el('#startReview').isVisible());
     assert.ok(await el('.pro-nav [href="#report"]').isVisible());
     await tap('.edition [href="#archive"]');await wait('.pt-intro');await inspect('archive-'+w+'-'+l,[320,390,768,1366].includes(w));await tap('.edition [href="#test"]')
   }
 }
 await resize(320,650);await lang('en');await tap('.pro-more summary');await inspect('nav-small');
 await p.keyboard.press('Escape');assert.equal(await el('.pro-more').getAttribute('open'),null);
 await tap('#startReview');await wait('#loadCsv');await inspect('io-small');
 await el('#localCsv').setInputFiles({name:'long file name 📈 2026-12-14 — QA sample & versions.csv',mimeType:'text/csv',buffer:Buffer.from(rows)});
 await wait('.ownData');assert.equal(await val('#person'),id);assert.match(await txt('.wk-full-id'),new RegExp(id));await inspect('loaded-small');
 await tap('.onward');await wait('#counts');await inspect('alerts-small');await tap('.onward');await wait('#review');await inspect('report-small');
 await tap('#editReviewRules');await el('#maxMae').fill('401');await wait('#targetError');assert.ok(await el('#csvReport').isDisabled());
 await tap('#editReviewRules');assert.ok(await el('#reviewRules').isVisible());
 await el('#maxMae').fill('2.5');assert.ok(await el('#csvReport').isEnabled());await el('#minHit').fill('85');await inspect('threshold-small');
 await el('#scopeSelect').selectOption('3');await wait('.peoplePlot');await inspect('people-small');
 const ref=(await txt('.ownData')).match(/L-[0-9a-f]+/i)[0];
 await nav('test');assert.match(await txt('#startReview'),/Resume report/);await tap('#startReview');await wait('#scopeSelect');
 assert.equal(await val('#scopeSelect'),'3');assert.equal(await val('#maxMae'),'2.5');
 for(const place of ['inside','method','lab']){
   await nav(place);assert.match(await txt('#workGoal'),/Demo/);await inspect('review-return-'+place);
   await tap(place==='lab'?'#bridge':'#startReview');await wait('#scopeSelect');
   assert.equal(await val('#scopeSelect'),'3');assert.equal(await val('#maxMae'),'2.5');assert.ok((await txt('.ownData')).includes(ref));
 }
 await nav('arena');assert.equal(await val('#person'),id);await nav('decide');await el('#moment').fill('1');
 await tap('.edition [href="#archive"]');await wait('.pt-intro');await tap('.edition [href="#test"]');await tap('#startReview');
 await wait('.ownData');assert.ok((await txt('.ownData')).includes(ref));assert.equal(await val('#moment'),'1');await wait('#counts');
 await tap('#backSample');await wait('#resumeCSV');await nav('test');await tap('#startReview');await wait('.ownData');assert.ok((await txt('.ownData')).includes(ref));
 await nav('report');await tap('#dataOpen');await tap('#unloadData');await tap('#keepReview');await tap('#closeFile');
 assert.ok((await txt('.ownData')).includes(ref));await tap('#dataOpen');await tap('#unloadData');await tap('#replaceReview');await wait('.wk-sample');
 await nav('test');assert.match(await txt('#startReview'),/Import/);
 await tap('.edition [href="#archive"]');await tap('.pt-intro [data-do=import]');await wait('#pt-file');await inspect('personal-guide-small');
 await tap('[data-guide=other]');await inspect('personal-template-small');await p.keyboard.press('Escape');
 await nav('export');await inspect('personal-export-small');await lang('zh');await inspect('personal-export-small-zh');
 await resize(1366,768);await nav('archive');await tap('[data-do=import]');await tap('[data-guide=whoop]');await inspect('personal-instructions');
 await p.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log('Entry points, keyboard menu, 13 viewport sizes × 2 languages, cross-workspace return, demo switch, resume, rules and safe clear passed.');
 }catch(e){await p.screenshot({path:path.join(dir,'first-failure.png'),fullPage:true}).catch(()=>{});throw e}
 finally{fs.writeFileSync(path.join(dir,'first-use.json'),JSON.stringify({report,errors},null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
