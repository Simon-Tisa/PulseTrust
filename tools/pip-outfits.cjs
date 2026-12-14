/* Build compact static WebP previews for all wearables on the three other editions.
   Used in the two-player room and as fallback when WebGL is unavailable. */
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:400,height:400},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('tools/pip-render.html')).href);
  let n=0;
  for(const skin of ['berry','tide','night']) for(const item of ['glasses','bow','crown','beats','citrus','orbit']){
    const url=await page.evaluate(o=>{pip.update(o);return thepet.toDataURL('image/webp',.87)},{stage:2,skin,item,mood:'calm'});
    assert(url.startsWith('data:image/webp'));
    const buf=Buffer.from(url.split(',')[1],'base64');assert(buf.length>4000);
    fs.writeFileSync('assets/look-'+skin+'-'+item+'.webp',buf);
    n++;
  }
  await page.evaluate(()=>pip.dispose());assert.deepEqual(errors,[]);console.log('Generated '+n+' outfit combinations')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
