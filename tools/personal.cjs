const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
try{
 const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(4500);
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'release/PulseTrust.html')).href);
 await p.evaluate(()=>document.fonts.ready);
 const shot=async name=>{
   await p.waitForTimeout(150);
   const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight,innerHeight]);
   if(size[0]>size[1])errors.push('overflow '+name);
   console.log(name,...size);
   if(name)await p.screenshot({path:'/private/tmp/pt-'+name+'.png',fullPage:true})
 };
 const tap=async sel=>p.locator(sel).first().click();
 const nav=async key=>{
   const link=p.locator('.per-nav a[href="#'+key+'"]');
   if(!await link.isVisible())await tap('.pt-more summary');
   await link.click()
 };
 await shot('archive');
 const ring=p.locator('#pt-rings'),box=await ring.boundingBox();
 assert(box&&box.width>200);
 await p.locator('#pt-spread').fill('0');await p.waitForTimeout(100);await p.locator('#pt-spread').fill('100');
 await p.mouse.move(box.x+box.width*.3,box.y+box.height*.5);
 await p.mouse.down();await p.mouse.move(box.x+box.width*.7,box.y+box.height*.52,{steps:5});await p.mouse.up();
 await p.locator('.pt-metric').selectOption('sleep');await p.waitForTimeout(120);
 let picked=false;
 for(let j=0;j<18;j++){
  await p.mouse.move(box.x+box.width*.46,box.y+box.height*(.1+.04*j));
  if(await p.locator('.pt-hover').innerText()){await p.mouse.click(box.x+box.width*.46,box.y+box.height*(.1+.04*j));picked=true;break}
 }
 assert(picked,'a ring day should be selectable');
 await p.waitForSelector('#pt-day');await p.locator('#pt-day').fill('2026-11-16');await p.locator('.pt-metric').selectOption('steps');
 await shot('history');
 await nav('quality');await shot('quality');
 await tap('.pt-month .blank');await p.waitForSelector('#pt-day');
 await nav('events');await shot('events');
 await nav('export');await shot('export');
 await nav('archive');await tap('.lang');await shot('personalzh');
 await tap('[data-do="import"]');await shot('import');await tap('dialog [data-do=close]');
 await p.setViewportSize({width:390,height:844});await shot('personalphone');
 for(const key of ['history','quality','events','export']){await nav(key);await shot('mobile-'+key)}
 await tap('.edition a[href="#test"]');await tap('.pro-more summary');await tap('.pro-nav [href="#inside"]');await shot('phone-inside');
 await tap('#modelSources');await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape');
 await p.setViewportSize({width:1280,height:800});await tap('.parts p:nth-child(4)');await p.waitForTimeout(650);await shot('inspect');
 await tap('.edition a[href="#archive"]');await tap('.lang');
 for(const width of [320,375,430,768,1024,1150,1440]){
   await p.setViewportSize({width,height:795});
   for(const key of ['archive','history','quality','events','export']){
     await nav(key);
     const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('header').scrollWidth,document.querySelector('header').clientWidth]);
     if(size[0]>size[1]||size[2]>size[3]+12)errors.push('overflow '+width+' '+key+' '+size.join(' '))
   }
   await tap('.edition a[href="#test"]');
   const valid=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   if(!valid)errors.push('test '+width);
   await tap('.edition a[href="#archive"]')
 }
 assert.deepEqual(errors,[]);console.log('Personal / enterprise, interaction and responsive checks passed.')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

