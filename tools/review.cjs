/* Offline browser smoke test + review sheets for the source and the standalone artefact. */
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const {resolve}=require('path'),{pathToFileURL}=require('url'),fs=require('fs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
  try{
    let errors=[];
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Remote: '+r.url())});
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
    const file=pathToFileURL(resolve('release/PulseTrust.html')).href;
    const p=s=>page.locator(s).first(), tap=s=>p(s).click(), tx=s=>p(s).textContent(), nav=id=>tap('nav a[href="#'+id+'"]');
    const shot=async name=>{
      await page.waitForTimeout(120);
      const data=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.body.scrollHeight,document.querySelector('#work h2')?.textContent]);
      if(data[1]>data[0])errors.push('overflow '+name);console.log(name,data.join(' '));
      if(name)await page.screenshot({path:'/private/tmp/pr-'+name+'.png',fullPage:true});
    };
    const save=async (button,file)=>{
      const dl=page.waitForEvent('download');await tap(button);await(await dl).saveAs(file)
    };
    const pdf=async lang=>page.pdf({path:'release/PulseTrust-Review-'+lang+'.pdf',preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
    await page.goto(file+'#arena');await page.evaluate(()=>document.fonts.ready);
    await shot('arena');assert.equal(await p('#person').inputValue(),'S10');assert.equal(await tx('#v1hr'),'61BPM');
    assert.equal(await tx('#refhr'),'125.3BPM');await tap('#worst');assert.notEqual(await p('#moment').inputValue(),'111');
    await tap('#rate');await tap('#run');await page.waitForTimeout(325);await tap('#run');
    await tap('.onward');await shot('alerts');
    assert.deepEqual(await p('#counts').locator('button').allTextContents(),['3','7','2','0','3','8','0','0']);
    await tap('#latch');assert.deepEqual(await p('#counts').locator('button').allTextContents(),['2','1','0','1','2','0','0','1']);
    await tap('[data-k="miss"][data-j="2"]');await tap('#resetRules');await tap('#nextFalse');await p('#opt-gate').fill('100');
    assert.equal(await tx('#currentBpm'),'—');await tap('#resetRules');await tap('.onward');
    await shot('report');await pdf('EN');
    assert((await tx('#review')).includes('46,763'));
    await save('#csvReport','release/PulseTrust-report-all.csv');
    assert.equal(await p('#reviewDetails').isVisible(),false);
    assert.equal(await p('#reviewRules').isVisible(),false);
    await tap('#editReviewRules');assert(await p('#reviewRules').isVisible());await tap('#editReviewRules');
    await tap('#reviewToggle');assert(await p('#reviewDetails').isVisible());await tap('#reviewToggle');
    assert.equal(await page.locator('[data-ep]').count(),318);
    assert.equal(await page.locator('.dot-field .miss').count(),196);
    await tap('[data-version-map="1"]');assert.equal(await page.locator('.dot-field .miss').count(),183);
    await tap('[data-version-map="2"]');
    const ep=p('.dot-field .miss'),[id,activity,clock]= (await ep.getAttribute('aria-label')).split(' · ');
    await ep.click();assert.equal(await p('#person').inputValue(),id);
    assert.equal(await tx('#activity option:checked'),activity);
    assert((await tx('#work')).includes(clock.slice(1)));
    await nav('report');
    await tap('[data-axis="miss"]');assert.equal(await tx('.activity-row b'),'51');
    await tap('[data-axis="mae"]');
    await tap('.activity-row:has-text("Cycling")');await shot('focus');
    const persons=()=>page.locator('[data-person]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label').split(' · ')[0]));
    const first=await persons();assert.equal(first.length,8);
    await tap('[data-people-step="1"]');const next=await persons();assert.equal(next.length,7);
    assert.equal(new Set([...first,...next]).size,15);
    await tap('[data-people-step="-1"]');
    assert.deepEqual(await persons(),first);
    assert.equal(await page.locator('.wk-print-people>div').count(),15);
    await pdf('Cycling');await save('#csvReport','release/PulseTrust-report-cycling.csv');
    await tap('#showLatch');assert((await tx('#review')).includes('Repeat suppression on.'));
    await tap('#showLatch');await p('#scopeSelect').selectOption('0');
    await tap('.lang');await shot('reportzh');await pdf('ZH');
    await tap('[data-drill]');assert((await tx('#work')).includes('同一只手腕'));await nav('decide');await shot('alertzh');
    await nav('arena');await p('#person').selectOption('S6');assert.equal(await p('#activity').locator('option').count(),5);
    await tap('#dataOpen');await save('#example','release/PulseTrust-input-windows-S10.csv');
    await p('#localCsv').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('a,b,c\\n1,2,3')});await p('#fileError').waitFor({state:'visible'});
    await p('#localCsv').setInputFiles('release/PulseTrust-input-windows-S10.csv');await p('.ownData').waitFor({state:'visible'});
    await nav('report');assert.equal(await page.locator('#review tbody tr').count(),1);
    await tap('#backSample');assert.equal(await page.locator('#review tbody tr').count(),8);
    await nav('lab');await tap('#bridge');assert.equal(await tx('#v1hr'),'61BPM');
    for(let [w,h] of [[390,844],[320,650],[820,1030],[1024,768],[1280,720]]){
      await page.setViewportSize({width:w,height:h});
      for(let l of ['zh','en']){
        for(let id of ['arena','decide','report']){
          await nav(id);await shot(w===390||w===1024?w+l+id:'')
        }
        await tap('.lang')
      }
    }
    console.log(errors);assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
