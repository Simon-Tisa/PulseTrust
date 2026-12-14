/* Offline walkthrough, using two fictional device exports in one disposable profile.
   Run node tools/wearable-flow.cjs [release/PulseTrust.html] from PulseTrust. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,
  path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')]}));
const app=pathToFileURL(path.resolve(process.argv[2]||'index.html')).href+'#archive';
const csv=(name,rows)=>({name,mimeType:'text/csv',buffer:Buffer.from(rows.join('\n')+'\n')});
const iso=n=>'2026-05-'+String(n).padStart(2,'0');
const days=Array.from({length:14},(_,i)=>i+8);
const whoop=csv('physiological_cycles.csv',[
  'Cycle start time,Resting heart rate (bpm),Blood oxygen %,Sleep onset,Wake onset,Asleep duration (min)',
  ...days.map((d,i)=>[iso(d-1)+' 23:00:00',61+i%5,97+i%3,iso(d-1)+' 23:00:00',iso(d)+' 07:00:00',430+i%6*7].join(','))
]);
const oura=csv('dailyactivity.csv',['day;steps;active_calories',...days.map((d,i)=>[iso(d),8300+113*i,330+i].join(';'))]);
const alias='Demo · Wearables',pass='synthetic-only-4826';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist',
    '--disable-background-networking','--disable-component-update','--no-first-run']});
  const issues=[];
  try{
    const ctx=await browser.newContext({viewport:{width:1440,height:900},offline:true,serviceWorkers:'block',
      reducedMotion:'reduce',timezoneId:'Asia/Shanghai',deviceScaleFactor:1});
    ctx.on('request',r=>{if(/^https?:/i.test(r.url()))issues.push('Unexpected '+r.method()+' request')});
    await ctx.route(/^https?:/i,r=>r.abort('blockedbyclient'));
    const page=await ctx.newPage();
    page.on('pageerror',e=>issues.push(e.message));
    page.on('websocket',()=>issues.push('Unexpected WebSocket'));
    page.setDefaultTimeout(9000);
    const el=s=>page.locator(s).first(),click=s=>el(s).click(),wait=s=>el(s).waitFor({state:'visible'});
    const form='dialog[open] ',submit=()=>click(form+'[type=submit]');
    const preview=async(device,count)=>{
      await wait(form+'.pt-formats b');
      assert.match(await el(form+'form').innerText(),device);
      const fields=await page.locator(form+'.pt-formats b').allTextContents();
      assert.equal(Number(fields[0]),count,'New record count');
      assert.equal(Number(fields[1]),0,'Duplicates');
    };
    const shot=async label=>{
      await page.evaluate(()=>document.fonts.ready);
      const ok=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1));
      assert(ok,'Horizontal overflow at '+label);
      await page.screenshot({path:'/private/tmp/wear-'+label+'.png',fullPage:true,animations:'disabled'});
    };
    async function guide(key,text,label){
      await click('#personal [data-do="import"]');
      await click(form+'[data-guide="'+key+'"]');
      await page.locator(form+'form').getByText(text).first().waitFor({state:'visible'});
      await shot(label);
    }
    const attach=async file=>{await el('#pt-file').setInputFiles(file);await submit()};
    const balance=async n=>{
      await wait('.pip-money strong');
      assert.equal(Number(await el('.pip-money strong').innerText()),n);
    };
    await page.goto(app);
    await wait('#pt-rings');
    await page.locator('.pt-metric').selectOption('sleep');
    await click('#personal [data-do="import"]');
    await click(form+'.pt-demo-shortcut');
    await wait('.ir-panel');
    await wait('[data-ir-metric="sleep"][aria-pressed=true]');
    await click('[data-span="28"]');
    await click('.per-nav [href="#archive"]');
    await click('.pt-intro [data-do=insights]');
    await wait('[data-span="28"][aria-pressed=true]');
    await wait('[data-ir-metric="sleep"][aria-pressed=true]');
    await click('.per-nav [href="#archive"]');
    console.log('Sample review from the import screen and return with sleep and 28 days selected passed.');
    if(await page.locator('html').getAttribute('lang')!=='zh')await click('.lang');
    await guide('whoop',/Data Export/i,'guide');
    await attach(whoop);
    await preview(/WHOOP/i,days.length*3);
    await wait(form+'.pip-import');
    assert.match(await el(form+'.pip-import').innerText(),/12/);
    await shot('preview');
    await submit();
    await el('#pt-alias').fill(alias);await el('#pt-pass').fill(pass);await el('#pt-check').fill(pass);
    await submit();await wait('.pt-receipt');
    await shot('receipt');
    await click('#personal [data-do="insights"]');
    await click('[data-span="7"]');
    await click('[data-ir-metric="sleep"]');
    for(const lang of ['zh','en']){
      if((await page.locator('html').getAttribute('lang')).startsWith('zh')!==(lang==='zh'))await click('.lang');
      assert.match(await el('.ir-hero h3').innerText(),lang==='zh'?/7\s*小时\s*26\s*分/:/7\s*h\s*26\s*min/);
      assert.match(await el('.ir-delta').innerText(),lang==='zh'?/\+1\s*分钟.*7\s*小时\s*25\s*分/:/\+1\s*min.*7\s*h\s*25\s*min/);
      assert.match(await el('.ir-pick').innerText(),/7\s*(小时|h)\s*17/);
      assert.match(await el('.ir-scale').innerText(),/\d+:\d\d/);
      await page.setViewportSize({width:320,height:690});
      await shot('sleep-'+lang);
      await click('#ir-brief');
      assert.match(await el('.ir-letter').innerText(),/\+1\s*(分钟|min)/);
      assert(await page.locator('.ir-line:not(.ir-caps) span').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height<25)),'Units must stay with their readings');
      await shot('sleep-recap-'+lang);
      await click(form+'[data-do="close"]');
      await page.setViewportSize({width:1440,height:900});
    }
    await click('.lang');
    console.log('445 to 446 minutes in both languages, chart, recap and 320px screen passed.');
    await click('#ir-claim');
    await wait('#ir-claim:disabled');
    await click('.ir-actions [data-do="pet"]');
    await balance(18+12+18);
    console.log('WHOOP guide, preview, encrypted import, review reward and Pip passed.');

    await page.goto(app);await page.reload();await wait('#pt-rings');
    if(await page.locator('html').getAttribute('lang')!=='zh')await click('.lang');
    await page.setViewportSize({width:390,height:844});
    await guide('oura',/Membership Hub/i,'oura');
    await attach(oura);
    await preview(/Oura/i,days.length);
    await click(form+'[data-do="unlock-import"]');
    await wait('#pt-profiles');
    assert.equal(await el('#pt-profiles option:checked').textContent(),alias);
    await el('#pt-pass').fill(pass);await submit();
    // The original file must still be there, without setting the file input again.
    await preview(/Oura/i,days.length);
    assert.equal(await el(form+'.pip-import').isVisible(),false,'No second daily import reward');
    await submit();await wait('.pt-receipt');
    await click('#personal [data-do="insights"]');
    for(const metric of ['steps','sleep','rest','spo2'])await wait('[data-ir-metric="'+metric+'"]');
    assert(await el('#ir-claim').isDisabled(),'Weekly review can only be rewarded once');
    await click('.per-nav a[href="#pet"]');await balance(18+12+18);
    assert.deepEqual(issues,[]);
    console.log('Oura mobile guide, retained preview after unlock, merged metrics, reward limits and offline check passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
