/* Isolated offline Chrome. From public/, run node tools/portfolio-test.cjs [index.html|release/PulseTrust.html]. */
'use strict';
const { chromium }=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs');
const path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const base=pathToFileURL(path.resolve(process.argv[2]||'index.html')).href;
const out=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-portfolio-'));
const args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-first-run','--disable-background-networking','--disable-component-update','--mute-audio'];
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args});
 try{
  fs.mkdirSync(out,{recursive:true});
  const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,offline:true,serviceWorkers:'block',locale:'en-US',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[], q=s=>p.locator(s).first(), tap=s=>q(s).click();
  const shot=async n=>p.screenshot({path:path.join(out,n+'.png'),animations:'disabled'});
  const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(180)};
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
  const head=async(route)=>{
    await settle();
    const v=await p.evaluate(()=>{
      const r=document.querySelector('header').getBoundingClientRect();
      const a=[...document.querySelectorAll('header nav:not([hidden])>a,header nav:not([hidden]) summary')].filter(x=>x.offsetWidth>0);
      const mid=a.map(x=>{const rect=x.getBoundingClientRect();return rect.top+rect.height/2});
      return [location.hash,r.y,document.documentElement.scrollWidth-innerWidth,Math.max(...mid)-Math.min(...mid),a.length]
    });
    assert(v[1]>=0 && v[2]<=0 && v[3]<=2 && v[4]>=4,'Header '+JSON.stringify(v));
    if(route)assert.equal(v[0],'#'+route);
  };
  const step=async(n,zh=false)=>{
    const label=q('#work .wk-top .label');
    assert(await label.isVisible(),'Review step must stay visible');
    assert.equal(await label.textContent(),zh?'发布评审 · 第 '+n+' 步 / 共 3 步':'Release review · '+n+' of 3');
    const ok=await p.locator('#work select:visible').evaluateAll(list=>list.every(el=>{
      const cs=getComputedStyle(el);
      return matchMedia('(forced-colors:active)').matches||cs.appearance==='none'&&cs.backgroundImage!=='none'&&cs.backgroundRepeat==='no-repeat';
    }));
    assert(ok,'One custom chevron per menu');
  };
  // Cold links must include the masthead. A same-document navigation alone can hide automatic hash scrolling.
  for(const r of ['test','inside','lab','arena','decide','report','archive','insights','pet','quality','method']){
    await p.goto('about:blank');await p.goto(base+'#'+r);await head(r)
  }
  console.log('1280x800 header visible and on one row for 11 direct links.');
  await p.goto(base+'#lab');await tap('#bridge');await head('arena');
  await tap('#jumpAlerts');await head('decide');await tap('#jumpReview');await head('report');
  await tap('header a[href="#arena"]');await tap('#jumpReview');await head('report');
  await step(3);
  const headerHeight=()=>p.locator('header').evaluate(el=>el.getBoundingClientRect().height);
  const compact=await headerHeight();
  for(const width of [1280,1265,1141]){
    await p.setViewportSize({width,height:800});
    for(const phase of ['open','closed']){
      await tap('#editReviewRules');await head('report');
      assert.equal(await q('#editReviewRules').getAttribute('aria-expanded'),String(phase==='open'));
      assert.equal(await headerHeight(),compact,'Header height in '+phase+' report at '+width);
    }
  }
  await p.setViewportSize({width:1280,height:800});
  const count=()=>p.locator('.dot-field button[data-ep]').count();
  const text=s=>q(s).innerText();
  const dots=()=>p.locator('.dot-field button[data-ep]').evaluateAll(a=>a.map(e=>e.getAttribute('aria-label')));
  const unfiltered=await dots(),total=await text('.review-change');
  assert.equal(unfiltered.length,318);
  assert.equal(await p.locator('#mapPerson option').count(),16);
  assert.equal(await q('#mapPerson option:checked').textContent(),'Map: All participants');
  const select=id=>q('#mapPerson').selectOption(id);
  const checkPerson=async id=>{
    const articles=await dots();
    assert.deepEqual(articles,unfiltered.filter(s=>s.startsWith(id+' · ')));
    const missed=articles.filter(s=>s.endsWith('Missed')).length;
    assert.equal(await p.locator('.dot-field .miss').count(),missed);
    assert.equal(await text('.review-change'),total);
    assert.equal(await text('.dot-legend span.miss'),missed+' missed');
    assert.equal(await text('.dot-legend span.hit'),(articles.length-missed)+' matched');
  };
  await select('S7');await checkPerson('S7');await settle();await shot('rider-filter');
  await tap('[data-version-map="1"]');assert.equal(await q('#mapPerson').inputValue(),'S7');
  await tap('[data-version-map="2"]');await checkPerson('S7');
  for(let n=1;n<=15;n++){await select('S'+n); await checkPerson('S'+n)}
  await select('');assert.equal(await count(),318);
  await select('S7');await q('#scopeSelect').selectOption('4');
  assert.equal(await q('#mapPerson').inputValue(),'');assert.equal(await count(),54);
  const cohort=await text('.review-change');assert.match(cohort,/38\.8%/);
  await select('S7');assert.equal(await text('.review-change'),cohort);
  assert.equal(await q('#mapPerson option:checked').textContent(),'Map: S7');
  assert.equal(await count(),5);
  assert.equal(await text('.dot-legend span.miss'),'2 missed');
  assert.equal(await text('.dot-legend span.hit'),'3 matched');
  const trigger='[data-ep][aria-label*="S7 · Cycling · +05:30 · Missed"]';
  await q(trigger).focus();await p.keyboard.press('Enter');
  await q('#currentBpm').waitFor();assert.equal(await q('#person').inputValue(),'S7');
  assert.equal(await q('#moment').inputValue(),'165');await q('#moment').fill('166');assert.match(await text('#work'),/False/);
  console.log('Step links, 15 filters, unchanged report totals, S7 keyboard replay, 05:30 miss and 05:32 false alert passed.');
  await tap('.edition a[href="#archive"]');await head('archive');
  const capture=()=>p.evaluate(async()=>{
    const a=Array.from(await indexedDB.databases());
    const saved=[];
    for(const {name} of a){
      const db=await new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)});
      for(const key of db.objectStoreNames){
        const rows=await new Promise((yes,no)=>{const r=db.transaction(key,'readonly').objectStore(key).getAll();r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)});
        if(rows.length)saved.push([key,JSON.stringify(rows)]);
      }db.close()
    }
    return {saved,local:JSON.stringify(localStorage),coins:document.querySelector('.per-nav a[href="#pet"]').textContent}
  });
  const first=await capture(), form='dialog[open] ';
  const sample=async label=>{
    await tap('#personal [data-do="import"]');await tap('#pt-try-whoop');await q('#pt-zone').waitFor();
    assert.equal(await text('#pt-modal-title'),'Review your import');
    assert.match(await text(form+'.pt-progress [aria-current]'),/2 Preview/);
    assert.match(await text(form+'.pt-source'),/Synthetic.*WHOOP/);
    assert.match(await text(form+'.pt-choices'),/14 records without a time zone/);
    assert.equal(await text(form+'.pt-formats b'),'42');
    assert.equal(await text(form+'[type="submit"]'),'Close sample');
    assert.equal(await p.locator(form+'.pip-import').count(),0);
    assert.equal(await p.locator(form+'[data-do="unlock-import"]').count(),0);
    assert.match(await text('dialog[open]'),/465 → 430 min/);
    await settle();await shot(label);
    await q('#pt-zone').selectOption('-240');assert.equal(await q('#pt-zone').inputValue(),'-240');
    await tap(form+'.pt-peek summary');assert.equal(await p.locator(form+'.pt-reading').count(),3);
    assert.equal(await p.locator('dialog[open]').evaluate(el=>el.scrollWidth-el.clientWidth),0);
  };
  await sample('whoop-preview');await tap(form+'[type=submit]');await settle();assert.deepEqual(await capture(),first);
  await p.setViewportSize({width:390,height:844});
  await sample('whoop-mobile');await tap(form+'[data-do="import"]');await q('#pt-file').waitFor();
  await q('#pt-file').setInputFiles({name:'physiological_cycles.csv',mimeType:'text/csv',buffer:Buffer.from('Cycle start time,Resting heart rate (bpm),Blood oxygen %,Sleep onset,Wake onset,Asleep duration (min)\n2026-05-07 23:00:00,65,98,2026-05-07 23:00:00,2026-05-08 07:00:00,430\n')});
  assert(!await q('#pt-try-whoop').isVisible()); await tap(form+'[type="submit"]');
  await q(form+'.pt-formats').waitFor();assert.equal(await text(form+'.pt-formats b'),'3');
  assert.equal(await text(form+'[type="submit"]'),'Set up a new profile');
  await p.keyboard.press('Escape');assert.deepEqual(await capture(),first);
  console.log('WHOOP demo: 42 measurements, 14 dates without a zone, sleep 465 → 430, three metrics. No profile changes, save or coins. Normal chooser restored.');
  // Returning from the S7 replay should keep the map filter until explicitly cleared.
  let retained=true;
  for(const width of [390,320]){
    await p.setViewportSize({width,height:844});
    for(const zh of [false,true]){
      if(zh)await tap('.lang');
      for(const [i,v] of ['arena','decide','report'].entries()){
        await p.goto(base+'#'+v);await settle();await step(i+1,zh);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      if(retained){
        assert.equal(await q('#mapPerson option:checked').textContent(),'Map: S7');
        await select('');retained=false;
      }
      assert.equal(await q('#mapPerson option:checked').textContent(),zh?'图中：全部受试者':'Map: All participants');
      await select('S7');
      assert.equal(await q('#mapPerson option:checked').textContent(),zh?'图中：S7':'Map: S7');
      await select('');
      if(zh)await tap('.lang');
    }
  }
  console.log('Visible release steps, scoped map labels, desktop header stability and single chevrons passed.');
  await p.setViewportSize({width:320,height:720});
  await p.goto(base+'#report');await q('#mapPerson').waitFor();await select('S7');
  await q('#episodeMap').scrollIntoViewIfNeeded();await settle();await shot('map-small');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap('.lang');await p.goto(base+'#archive');await tap('#personal [data-do="import"]');await tap('#pt-try-whoop');
  await q('#pt-zone').waitFor();assert.equal(await text(form+'.pt-formats b'),'42');assert.match(await text('dialog[open]'),/仅供预览/);
  await shot('whoop-zh');await tap(form+'[type=submit]');assert.deepEqual(errors,[]);
  console.log('Mobile, Chinese preview and offline-only checks passed.');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

