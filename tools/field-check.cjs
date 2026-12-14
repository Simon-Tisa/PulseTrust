/* Real file chooser, drag/drop, bilingual drafts, full export and private print checks.
 * Temporary browser storage and generated fixtures only. Run offline after tools/package.py. */
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-hand-off-'));
fs.mkdirSync(dir,{recursive:true});
const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href;
const input=['subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2'];
for(let n=1;n<=21;n++){
  const id='QA_LONG_PARTICIPANT_0000000000'+String(n).padStart(2,'0');
  let end=8;
  for(let a=1;a<=8;a++){
    for(let i=0;i<8;i++,end+=2)input.push([id,end,a,i<4?83:160,110,92,n<21?(i<4?83:160):130,93].join(','));
  }
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
 try{
 const c=await browser.newContext({offline:true,timezoneId:'Asia/Shanghai',reducedMotion:'reduce',viewport:{width:1366,height:768},serviceWorkers:'block',deviceScaleFactor:1});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});p.setDefaultTimeout(7500);
 const el=s=>p.locator(s).first(),tap=s=>el(s).click(),press=s=>el(s).press('Enter'),wait=s=>el(s).waitFor({state:'visible'});
 const save=async(key)=>{const dl=p.waitForEvent('download');await tap('#csvReport');const f=await dl;await f.saveAs(path.join(dir,key+'.csv'));return (await fs.promises.readFile(await f.path(),'utf-8')).trim().split(/\r?\n/)};
 const print=async key=>p.pdf({path:path.join(dir,key+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
 const snap=async key=>p.screenshot({path:path.join(dir,key+'.png'),animations:'disabled',fullPage:true});
 const fill=async(val)=>el('#maxMae').fill(val);
 await p.goto(file);await wait('.pt-intro');
 await press('.pt-intro [data-do=import]');await wait('#pt-file');
 const chosen=p.waitForEvent('filechooser');await press('.pt-dialog[open] [type=submit]');
 await (await chosen).setFiles({name:'fictitious.csv',mimeType:'text/csv',buffer:Buffer.from('date,metric,value,source\n2026-04-01,steps,8500,Test watch')});
 await press('.pt-dialog[open] [type=submit]');await wait('.pt-peek');assert.match(await el('.pt-peek').innerText(),/8,500/);
 await p.keyboard.press('Escape');assert.ok(!await el('.pt-dialog').isVisible());
 await press('.edition [href="#test"]');await press('#startReview');await wait('#loadCsv');
 const drag=async count=>{
   const dataTransfer=await p.evaluateHandle(({count,s})=>{
      const dt=new DataTransfer();for(let i=0;i<count;i++)dt.items.add(new File([s],'NEVER_PRINT_THIS_'+i+'.csv',{type:'text/csv'}));return dt
   },{count,s:input.join('\r\n')});
   await el('#loadCsv').dispatchEvent('dragover',{dataTransfer});await el('#loadCsv').dispatchEvent('drop',{dataTransfer});await dataTransfer.dispose();
 };
 await drag(2);assert.match(await el('#fileError').innerText(),/one CSV/i);
 await drag(1);await wait('.ownData');assert.match(await el('.ownData').innerText(),/NEVER_PRINT_THIS/);await press('.pro-nav a[href="#report"]');await wait('#review');
 await press('#editReviewRules');await fill('3.1');await el('#minHit').fill('99.5');
 assert.equal((await save('team-8')).length,17);await print('team-8');await el('#scopeSelect').selectOption('4');
 assert.equal((await save('team-21')).length,45);await print('team-21');await snap('team-21');
 console.log('Keyboard file chooser and preview, multi-file refusal, single CSV drop, 8 activities and 21 participants passed.');
 await fill('401');assert.ok(await el('#csvReport').isDisabled());await tap('.lang');await snap('invalid-target');
 assert.ok(await el('#csvReport').isDisabled(),'Changing the UI language should not silently discard a bad limit and allow export');
 assert.equal(await el('#maxMae').inputValue(),'401');assert.ok(!await el('#review').isVisible());await print('invalid');
 await tap('#backSample');await wait('#resumeCSV');assert.ok(await el('#csvReport').isEnabled());
 await tap('#resumeCSV');await wait('#maxMae');assert.equal(await el('#maxMae').inputValue(),'401');assert.ok(await el('#printReport').isDisabled());
 await tap('.pro-nav a[href="#arena"]');await tap('.pro-nav a[href="#report"]');
 assert.ok(await el('#csvReport').isDisabled(),'Switching pages must keep invalid limits blocked');
 await fill('0');assert.ok(await el('#csvReport').isEnabled());
 const out=await save('team-zero');assert.ok(out.slice(1).some(r=>r.includes('absolute')));
 await fill('');await el('#minHit').fill('');assert.ok(await el('#csvReport').isEnabled());
 await tap('#resetRules');assert.equal(await el('#maxMae').inputValue(),'');assert.deepEqual(errors,[]);
 console.log('Invalid threshold preserved and blocked across language and route changes, explicit zero, clear and reset passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
