/* End-to-end personal archive checks. Only synthetic fixtures and a temporary
   Chromium profile are used. node tools/vault.cjs index.html (or release/PulseTrust.html). */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'), {pathToFileURL}=require('node:url'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,
  path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')]}));
const app=path.resolve(process.argv[2]||'index.html');
const sampleText=execFileSync(process.execPath,[path.join(__dirname,'health-import-test.cjs'),'--examples'],{encoding:'utf8'});
const scratch=sampleText.match(/^Synthetic test inputs: (.+)$/m)[1];
assert.equal(path.dirname(scratch),path.resolve(os.tmpdir()));
assert.match(path.basename(scratch),/^pt-health-synthetic-\w{6}$/);
const passwords=['synthetic!0473','entirely-wrong-15793'];
const alias='Test profile',copy='Restored profile',event='Test <b>5K</b> & friends';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist',
    '--disable-background-networking','--disable-component-update','--no-first-run']});
  const errors=[],requests=[];
  let page;
  try{
    const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',
      acceptDownloads:true,timezoneId:'Asia/Shanghai',offline:true,serviceWorkers:'block'});
    context.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url().split('?')[0])});
    await context.route(/^https?:\/\//i,r=>r.abort('blockedbyclient'));
    page=await context.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const p=s=>page.locator(s).first(),tap=async s=>p(s).click(),fill=async(s,v)=>p(s).fill(v);
    const act=k=>'[data-do="'+k+'"]', nav=async h=>{
      const link=p('.per-nav [href="#'+h+'"]');
      if(!await link.isVisible())await tap('.pt-more summary');
      await link.click()
    };
    const dialog='dialog.pt-dialog[open]',submit=()=>tap(dialog+' [type="submit"]');
    const text=async s=>p(s).textContent(),wait=async s=>p(s).waitFor({state:'visible'});
    const settled=async()=>page.locator(dialog).waitFor({state:'hidden'});
    async function download(selector){
      const [dl]=await Promise.all([page.waitForEvent('download'),tap(selector)]);
      const pieces=[];for await(const b of await dl.createReadStream())pieces.push(b);
      return {buffer:Buffer.concat(pieces),name:dl.suggestedFilename(),mimeType:'application/octet-stream'};
    }
    async function preview(file,counts,from=''){
      await tap('#personal '+act('import'));
      await p('#pt-file').setInputFiles(typeof file==='string'?path.join(scratch,file):file);
      if(from){await tap(dialog+' summary');await fill('#pt-since',from)}
      await submit();await wait(dialog+' '+act('import'));
      assert.deepEqual(await page.locator(dialog+' .pt-formats b').allTextContents(),counts);
      await submit();
    }
    async function unlock(){
      await tap('.vault');await wait('#pt-profiles');
      assert.equal(await text('#pt-profiles option:checked'),alias);
      await fill('#pt-pass',passwords[1]);await submit();
      await wait('.pt-error:not(:empty)');assert.match(await text('.pt-error'),/password/i);
      await fill('#pt-pass',passwords[0]);await submit();await settled();
      assert.match(await text('.pt-status'),/Test profile/);
    }
    await page.goto(pathToFileURL(app).href+'#archive');
    await wait('.pt-status');assert.match(await text('.pt-status'),/synthetic/i);
    assert.equal(await page.evaluate(async()=> (await window.ArchiveStore.list()).length),0);
    await preview('Apple-export.zip',['7','0','4 / 0']);
    await fill('#pt-alias',alias);await fill('#pt-pass',passwords[0]);await fill('#pt-check',passwords[1]);
    await submit();await wait('.pt-error:not(:empty)');assert.match(await text('.pt-error'),/match/i);
    await fill('#pt-check',passwords[0]);await submit();await settled();
    assert.match(await text('.pt-status'),/Test profile/);
    assert.deepEqual(await page.locator('.pt-counts b').allTextContents(),['2','7','0']);
    assert.match(await text('.pt-lead h2'),/^2\s*days/);
    console.log('Apple Health ZIP preview and profile creation passed');
    await page.reload();await wait('.pt-status');assert.match(await text('.pt-status'),/synthetic/i);
    await unlock();
    await preview('Apple-export.xml',['0','7','4 / 0']);await settled();
    await nav('quality');
    assert.equal(await text('.pt-tally p:nth-child(2) b'),'7');
    assert.match(await text('.pt-read h3'),/^100/);
    await tap('.pt-map [data-date="2026-05-09"]');
    await tap('[data-metric="sleep"]');assert.match(await text('.pt-read h3'),/^7\s*h/);
    await tap('#personal '+act('event'));await fill('#pt-title',event);
    assert.equal(await p('#pt-when').inputValue(),'2026-05-09');
    await submit();await settled();
    assert.match(await text('#pt-ev option:checked'),/Test <b>5K<\/b> & friends/);
    assert.equal(await page.locator('.pt-bars button').count(),29);
    console.log('Reload, bad password, unlock, XML duplicate, sleep and event passed');
    await nav('export');
    assert.equal(await text('#pt-total'),'2');
    const summary=JSON.parse((await download('#pt-save')).buffer.toString());
    assert.equal(summary.synthetic,false);assert.equal(summary.events,undefined);
    assert.deepEqual(summary.days,[
      {date:'2026-05-08',hr:66,rest:60,steps:500,spo2:98,hrv:53.1,workout:30},
      {date:'2026-05-09',sleep:420}
    ]);
    await p('#pt-titles').check();
    const detailed=JSON.parse((await download('#pt-save')).buffer.toString());
    assert.deepEqual(detailed.events,[{date:'2026-05-09',title:event}]);
    await fill('#pt-from','2026-05-09');assert.equal(await text('#pt-total'),'1');
    assert.equal(JSON.parse((await download('#pt-save')).buffer.toString()).days.length,1);
    await fill('#pt-from','2026-05-08');await p('#pt-format').selectOption('csv');
    const csv=await download('#pt-save');
    assert.equal(csv.buffer.toString().trim().split('\n').length,8);
    const backup=await download('#personal '+act('backup'));
    await fill('#pt-from','2026-05-09');await p('#pt-format').selectOption('backup');
    assert.equal(await text('#pt-total'),'2');assert.ok(!(await p('#pt-from').isVisible()));
    assert.ok(!(await p('#pt-titles').isVisible()));assert.match(await text('#pt-format-purpose'),/Restore backup/);
    const fromSelector=await download('#pt-save');assert.deepEqual(fromSelector.buffer,backup.buffer);
    await p('#pt-format').selectOption('csv');assert.equal(await text('#pt-total'),'1');
    const sealed=JSON.parse(backup.buffer.toString());assert.equal(sealed.format,'PT-1');
    assert.ok(sealed.body&&sealed.iv&&sealed.salt);
    for(const s of ['2026-05-08','My Watch',passwords[0],event])assert.ok(!backup.buffer.includes(s));
    await tap('.vault');await tap('dialog[open] '+act('lock'));await settled();
    assert.match(await text('.pt-status'),/synthetic/i);
    await tap('.vault');await tap(act('restore'));
    await p('#pt-box').setInputFiles(backup);await fill('#pt-alias',copy);await fill('#pt-pass',passwords[1]);
    await submit();await wait('.pt-error:not(:empty)');assert.match(await text('.pt-error'),/password/i);
    await fill('#pt-pass',passwords[0]);await submit();await settled();
    assert.match(await text('.pt-status'),/Restored profile/);
    await nav('export');await p('#pt-titles').check();
    assert.deepEqual(JSON.parse((await download('#pt-save')).buffer.toString()),detailed);
    console.log('Date filter, event opt-in, JSON, CSV, lock and encrypted backup round trip passed');
    await nav('archive');await preview(csv,['0','7','0 / 0']);await settled();
    await preview('Garmin-activity.fit',['3','0','0 / 0']);await settled();
    await preview('Garmin-activities.csv',['1','0','0 / 0']);await settled();
    await preview('Garmin-zh.csv',['0','1','0 / 0']);await settled();
    await preview({name:'Personal.csv',mimeType:'text/csv',buffer:Buffer.from(fs.readFileSync(path.join(scratch,'Personal.csv'),'utf8').replaceAll('Example watch','Test fitness watch'))},['6','0','0 / 7'],'2026-05-09');await settled();
    await nav('export');
    const all=JSON.parse((await download('#pt-save')).buffer.toString());
    assert.equal(all.days.length,4);
    assert.equal(all.days[0].workout,45.5);
    assert.equal(all.days[2].workout,30);assert.equal(all.days[2].hr,121);
    assert.equal(all.days[3].steps,10201);
    await nav('archive');
    await preview('WHOOP.zip',['8','0','0 / 0']);await settled();
    // The synthetic export includes a deleted sleep entry, which must be skipped.
    await preview('Oura.zip',['6','0','1 / 0']);await settled();
    await preview('Oura.zip',['0','6','1 / 0']);await settled();
    console.log('WHOOP and Oura ZIP import and re-import passed');
    await tap('.lang');await nav('archive');assert.match(await text('.pt-status'),/本机档案/);
    await tap('.vault');await tap('dialog[open] '+act('lock'));await settled();
    assert.doesNotMatch(await text('#personal'),/My Watch|5K<|Restored profile/);
    await page.setViewportSize({width:390,height:844});
    await tap('.vault');await tap(act('new'));await fill('#pt-alias','独立临时测试');
    await fill('#pt-pass',passwords[0]);await fill('#pt-check',passwords[0]);await submit();await settled();
    await wait('#personal .pt-empty');assert.match(await text('.pt-status'),/独立临时测试/);
    await tap('#personal '+act('events'));await tap('#personal '+act('event'));
    await fill('#pt-title','运动计划');await fill('#pt-when','2026-05-08');
    await submit();await settled();assert.match(await text('#pt-ev option:checked'),/运动计划/);
    await tap('#personal '+act('forget'));await submit();await settled();await wait('#personal .pt-empty');
    await tap('.vault');await tap(act('erase'));await fill('#pt-pass',passwords[1]);
    await submit();await wait('.pt-error:not(:empty)');
    await fill('#pt-pass',passwords[0]);await submit();await settled();
    assert.deepEqual(await page.evaluate(async()=> (await window.ArchiveStore.list()).map(x=>x.alias).sort()),[copy,alias]);
    console.log('Mobile empty profile, event removal and password-guarded test-profile deletion passed');
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log('CSV round trip, FIT, both Garmin CSVs, filtered CSV, Chinese UI and offline checks passed');
  }catch(error){
    if(page)console.error('Last screen:',page.url().split('#').at(-1),await page.locator('.pt-error').first().textContent({timeout:100}).catch(()=>''),errors,requests);
    throw error;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  // Only remove synthetic files just created by the companion fixture generator.
  for(const file of ['Apple-export.xml','Apple-export.zip','Garmin-activity.fit','Garmin-activities.csv','Garmin-zh.csv','Personal.csv',
     'WHOOP.zip','physiological_cycles.csv','sleeps.csv','workouts.csv','Oura.zip','sleepmodel.csv','dailyactivity.csv','dailyspo2.csv']){
    fs.unlinkSync(path.join(scratch,file));
  }
  fs.rmdirSync(scratch);
});
