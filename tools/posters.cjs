const {chromium}=require('playwright'), path=require('path');
const {pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking']})
try{
for(let face of ['pair','inside','answer']){
const page=await browser.newPage({viewport:{width:900,height:737},deviceScaleFactor:1.4,reducedMotion:'reduce'});
page.on('pageerror',e=>console.error(e));
await page.goto(pathToFileURL(path.resolve('tools/posters.html')).href+'#'+face);
await page.evaluate(()=>document.fonts.ready);
await page.waitForTimeout(350);
await page.screenshot({omitBackground:true,path:'assets/'+face+'.png'});
await page.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
