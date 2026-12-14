/* Local duplicate-tab and returning-user test, with temporary storage and fictitious events only. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=process.env.PT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'pt-tabs-'));
fs.mkdirSync(dir,{recursive:true});
const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href+'#archive';
const pass='Private test only 4242',alias='Sample profile 91';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
 const c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai',deviceScaleFactor:1,reducedMotion:'reduce',offline:true,serviceWorkers:'block'});
 const errors=[];c.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
 const tab=async()=>{
   const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));await p.goto(file);
   const el=s=>p.locator(s).first(),tap=s=>el(s).click(),wait=s=>el(s).waitFor({state:'visible'}),txt=s=>el(s).innerText(),fill=(s,v)=>el(s).fill(v);
   const submit=()=>tap('dialog[open] [type=submit]'),settled=()=>el('.pt-dialog').waitFor({state:'hidden'});
   const nav=async key=>{
     const link='.per-nav a[href="#'+key+'"]';if(!await el(link).isVisible())await tap('.pt-more summary');
     await tap(link);await wait('[data-view="'+key+'"]')
   };
   const snap=async label=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(dir,label+'.png'),fullPage:true,animations:'disabled'})};
   const unlock=async()=>{
     const a='.pt-intro [data-do=account]';await wait(a);await tap(a);await wait('#pt-profiles');await fill('#pt-pass',pass);await submit();await settled();await wait('.pt-latest')
   };
   await wait('.pt-status');return {p,el,tap,wait,txt,fill,submit,settled,nav,snap,unlock}
 };
 try{
   const a=await tab();await a.tap('#personal [data-do=import]');await a.wait('#pt-file');
   const csv='date,metric,value,source\n2026-06-07,steps,8602,Synthetic A\n2026-06-08,steps,7002,Synthetic A';
   await a.el('#pt-file').setInputFiles({name:'wear.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
   await a.submit();await a.wait('.pt-formats');await a.submit();await a.wait('#pt-check');await a.fill('#pt-alias',alias);await a.fill('#pt-pass',pass);await a.fill('#pt-check',pass);await a.submit();await a.settled();await a.wait('.pt-latest');
   const b=await tab();await b.wait('.pt-intro [data-do=account]');
   if(!process.env.PT_OBSERVE)await b.wait('.pt-intro.pt-returning');
   await b.snap('returning');assert.ok(!(await b.txt('#personal')).includes(alias));
   await b.unlock();await b.nav('export');await b.el('#pt-titles').check();
   await a.nav('history');await a.tap('#personal [data-do=event]');await a.fill('#pt-title','Only first tab saved this');await a.submit();await a.settled();await a.wait('#pt-ev');
   const output=b.p.waitForEvent('download',{timeout:2000}).catch(()=>null);
   await b.tap('#pt-save');const saved=await output;
   if(saved){
     const object=JSON.parse(fs.readFileSync(await saved.path(),'utf-8'));
     console.log('Stale tab exported event count',object.events?.length||0);
   }
   assert.equal(!!saved,false,'Stale exports must not silently omit newer entries');
   await b.wait('.pt-stale');await b.snap('stale');
   await b.tap('dialog [data-do=reopen]');await b.wait('#pt-pass');await b.fill('#pt-pass',pass);await b.submit();await b.settled();
   await b.nav('events');assert.match(await b.txt('#pt-ev option:checked'),/Only first tab/);
   await b.nav('archive');await b.tap('[data-do=lock]');await b.wait('.pt-returning');await b.wait('.pt-intro .primary[data-do=account]');
   await b.p.reload();await b.wait('.pt-returning');await b.snap('locked');assert.ok(!(await b.txt('#personal')).includes('7,002'));
   await b.unlock();await b.nav('history');await b.tap('#personal [data-do=event]');await b.fill('#pt-title','Unsaved test draft');
   await a.nav('history');await a.tap('#personal [data-do=event]');await a.fill('#pt-title','Latest value A');await a.submit();await a.settled();
   await b.submit();await b.wait('.pt-error:not(:empty)');assert.match(await b.txt('.pt-error'),/changed/);
   assert.equal(await b.el('#pt-title').inputValue(),'Unsaved test draft');await b.snap('stale-write');
   await b.p.reload();await b.wait('.pt-returning');await b.unlock();await b.nav('events');
   assert.match(await b.txt('#pt-ev option:checked'),/Latest value A/);
   assert.deepEqual(errors,[]);console.log('Locked returning profile, stale export prevention and recovery, stale draft preserved, newer version retained, no remote requests passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
