/* Render the four game skins and the dressing room thumbnails offline. */
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:600,height:600},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  await page.goto(pathToFileURL(path.resolve('tools/pip-render.html')).href);
  const sample=async (name,opt,size)=>{
    const url=await page.evaluate(o=>{pip.update(o);return pip.snapshot()},opt);
    const buf=Buffer.from(url.split(',')[1],'base64');
    if(errors.length)throw Error(errors.join('\n'));
    assert.equal(buf.readUInt32BE(16),size);assert(buf.length>4000);
    fs.writeFileSync(name+'.png',buf);console.log(name,buf.length)
  };
  for(const skin of ['vanilla','berry','tide','night'])await sample('assets/pip-'+skin,{skin,stage:2,mood:skin==='vanilla'?'happy':'calm',item:'none'},600);
  await sample('/private/tmp/pip-small',{skin:'vanilla',stage:0,mood:'calm'},600);
  await sample('/private/tmp/pip-sleep',{skin:'vanilla',stage:1,mood:'sleep'},600);
  await page.setViewportSize({width:360,height:360});
  await page.waitForFunction(()=>thepet.width===360);
  for(const item of ['glasses','bow','crown','beats','citrus','orbit'])await sample('assets/wear-'+item,{item,stage:2,skin:'vanilla',mood:'calm'},360);
  await page.mouse.move(130,145);await page.mouse.down();await page.mouse.move(325,180,{steps:4});await page.mouse.up();await page.mouse.click(135,145);
  await page.evaluate(()=>pip.play('celebrate'));await page.waitForTimeout(260);
  await page.evaluate(()=>pip.dispose());assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
