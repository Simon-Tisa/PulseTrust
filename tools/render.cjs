const {chromium}=require('playwright'), path=require('path');
const {pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--allow-file-access-from-files','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--disable-component-update']})
try{
const [W,H]= (process.env.SZ||'1440x900').split('x').map(Number);
const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:Number(process.env.SCALE||1),reducedMotion:'reduce'})
page.on('pageerror',e=>console.error(e));page.on('console',m=>m.type()!=='warning'&&console.log(m.text().slice(0,300)))
console.log('WebGL2:',await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2')))
if(process.argv[2]){
await page.goto(pathToFileURL(path.resolve(process.argv[2])).href+(process.env.HASH||''));
await page.waitForTimeout(550)
if(process.argv[4])await page.evaluate(process.argv[4])
await page.waitForTimeout(350)
await page.screenshot({omitBackground:!!process.env.CLEAR,path:process.argv[3]||'/private/tmp/pulse-render.png',fullPage:!!process.env.FULL})
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
