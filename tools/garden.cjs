const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
try{
 const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce',acceptDownloads:true,offline:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(9000);
 const file=pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href;
 await p.goto(file);await p.evaluate(()=>document.fonts.ready);
 const shot=async(name,save=true)=>{
  // Let the try-on wave finish so the wardrobe shots show the resting pose.
  if(name==='secret'||name==='phone')await p.waitForTimeout(1650);
  await p.waitForTimeout(200);const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight,innerHeight,document.querySelector('header').scrollWidth-document.querySelector('header').clientWidth]);
  if(size[0]>size[1]||size[4]>12)errors.push('overflow '+name+' '+size.join(' '));
  if(save){console.log(name,...size);await p.screenshot({path:'/private/tmp/pip-'+name+'.png',fullPage:true})}
 };
 const loc=k=>p.locator(k).first(),tap=async s=>loc(s).click(),nav=key=>tap('.per-nav a[href="#'+key+'"]'),pip=key=>tap('[data-pip="'+key+'"]');
 const money=async()=>Number(await loc('.pip-money strong').innerText());
 const submit=()=>tap('dialog[open] [type=submit]'),wait=s=>loc(s).waitFor({state:'visible'});
 await tap('.lang');await tap('[data-do="insights"]');await shot('insights');
 await tap('[data-span="28"]');await tap('[data-ir-metric="sleep"]');await tap('#ir-brief');await shot('recap');await tap('[data-do="close"]');
 await tap('#ir-claim');await wait('#ir-result:not(:empty)');assert(await loc('#ir-claim').isDisabled());
 await nav('pet');assert.equal(await money(),76);await shot('pet');
 assert(await loc('#pip-canvas').isVisible());
 await pip('book');await pip('flip');await wait('.pip-sheet');await shot('book');await tap('dialog [data-do="close"]');
 await pip('closet');await shot('wardrobe');
 await pip('apply');assert.equal(await money(),64);
 await pip('care');await pip('closet');await tap('[data-try=none]');await pip('apply');
 await tap('[data-try=glasses]');await pip('apply');assert.equal(await money(),64);
 for(const item of ['beats','citrus','orbit','crown','bow'])await tap('[data-try='+item+']');
 await pip('skins');await tap('[data-try=night]');await shot('secret');assert.equal(await loc('[data-pip=apply]').count(),0);
 await tap('[data-try=berry]');await pip('apply');assert.equal(await money(),64);
 await pip('care');await pip('feed');assert.equal(await money(),58);
 await pip('nap');assert.match(await loc('.pip-mood').innerText(),/小憩/);await pip('nap');
 const [dl]=await Promise.all([p.waitForEvent('download'),pip('photo')]);assert.match(dl.suggestedFilename(),/^Pip-berry-glasses.png/);
 await pip('quest');await loc('.pip-toast').waitFor({state:'hidden'});await shot('quest');await pip('rest');await p.waitForFunction(()=>document.querySelector('.pip-money strong').textContent==='66',null,{timeout:17000});assert(await loc('[data-pip=habit]').isDisabled());
 await pip('care');await tap('[data-do="circle"]');await shot('room');
 await tap('[data-pc=wall]');await shot('wall');
 await p.setViewportSize({width:390,height:844});await nav('pet');await pip('closet');await tap('[data-try=beats]');await shot('phone');
 for(const width of [320,390,768,1150,1280]){
   await p.setViewportSize({width,height:840});
   for(const key of ['care','quest','skins','closet']){
     await pip(key);await shot(width+'-'+key,false)
   }
 }
 await p.setViewportSize({width:1320,height:840});await tap('.lang');await pip('care');await shot('english');
 await p.reload();await wait('.pip-money');assert.equal(await money(),58);
 await pip('quest');await pip('upload');await wait('#pt-file');
 const csv='date,metric,value,source,start,end\n2026-12-14,steps,6500,Example,,\n';
 await loc('#pt-file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await submit();await wait('.pip-import');await submit();
 const key='FAKE-PASS-for-offline-QA';await loc('#pt-alias').fill('Test only');await loc('#pt-pass').fill(key);await loc('#pt-check').fill(key);await submit();await wait('#pt-rings');
 await nav('pet');assert.equal(await money(),30);await pip('closet');await pip('apply');await p.waitForFunction(()=>document.querySelector('.pip-money strong').textContent==='18');
 await pip('care');await pip('rename');await loc('#pip-name').fill('Test <3');await submit();await wait('.pip-toast:not([hidden])');await p.waitForFunction(()=>document.querySelector('.pip-copy h2').textContent.includes('Test <3'));
 await p.reload();await tap('.vault');await wait('#pt-profiles');await loc('#pt-pass').fill(key);await submit();await wait('#pt-rings');await nav('pet');assert.equal(await money(),18);assert.match(await loc('.pip-copy h2').innerText(),/Test <3/);
 await pip('closet');assert.equal(await loc('.pip-tray button[aria-pressed=true]').getAttribute('data-try'),'glasses');assert.equal(await loc('[data-pip=apply]').count(),0);
 assert.deepEqual(errors,[]);console.log('Companion: trial, outfit purchase, equip, feed, naps, goal, exports, import bonus and encrypted reload passed.')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

