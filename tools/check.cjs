const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert');
(async()=>{
const errors=[];
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
try{
const p=await b.newPage({viewport:{width:1320,height:810},deviceScaleFactor:1,reducedMotion:'reduce'});
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
const file=pathToFileURL(path.resolve(process.argv[2]||'index.html')).href;
if(process.env.FLAT)await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:orig.call(this,type,...args)}});
await p.goto(file+'#test');await p.evaluate(()=>document.fonts.ready);
const shot=async k=>{
await p.waitForTimeout(270);
const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight,innerHeight]);
console.log(k,size);
await p.screenshot({path:'/private/tmp/pt-'+(process.env.FLAT?'flat-':'')+k+'.png',fullPage:true});
if(size[0]>size[1])errors.push('overflow '+k)
};
const tap=async s=>{const target=p.locator(s).first();if(s.startsWith('nav ')&&!await target.isVisible())await p.locator('.pro-more summary').click();await target.click({timeout:4000})};
await shot("desktop");
assert.equal(await p.locator('#poster').isVisible(),!!process.env.FLAT);
if(process.env.FLAT)assert(await p.locator('#poster').evaluate(img=>img.naturalWidth>0));
await tap('nav a[href="#inside"]');await shot("inside");if(!process.env.FLAT){await tap('#collapse');await shot('closed');}await tap('nav a[href="#test"]');await tap('[data-choose="1"]');await shot("answer");await tap('#result .explore');await shot("lab");
assert.equal(await p.textContent('#valEst'),'61');assert.equal(await p.textContent('#valHR'),'125.3');
await p.locator('#gate').fill('75');assert((await p.textContent('#status')).includes('Withhold'));
await tap('[data-clip="0"]');assert.equal(await p.textContent('#valHR'),'60.3');
await tap('[data-clip="1"]');assert.equal(await p.textContent('#valEst'),'41');
await tap('nav [data-t="method"]');await p.locator('#testGate').fill('50');await shot("method");
assert.equal(await p.textContent('#benchMean'),'3.83');await p.locator('#testGate').fill('100');assert.equal(await p.textContent('#benchMean'),'—');
await p.locator('#testGate').fill('50');await tap('nav a[href="#test"]');await tap('#reset');await tap('.lang');await shot("cn");
await p.setViewportSize({width:390,height:844});await shot("cnphone");await tap('.lang');await shot("phone");await tap('nav a[href="#inside"]');await shot('innerm');await tap('nav a[href="#test"]');await tap('[data-choose="0"]');await shot("phoneanswer");await tap('#result .explore');await shot("phonelab");await tap('nav a[href="#method"]');await shot("phonemethod");
await tap('nav a[href="#test"]');await tap('#reset');
for(let [width,height] of [[320,680],[768,1024],[820,900],[1024,768],[1440,900]]){
 await p.setViewportSize({width,height});await shot('width-'+width)
}
console.log('Issues:',errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
