const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update']});
try{
const p=await b.newPage({viewport:{width:1360,height:860},deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
await p.goto(pathToFileURL(path.resolve('release/PulseTrust.html')).href+'#test');
const tap=async id=>p.locator(id).first().click({timeout:4000});
const clock=async()=>p.inputValue('#heroSeek');
await p.waitForTimeout(850);let t0=await clock();await p.waitForTimeout(460);assert.notEqual(t0,await clock());
await tap('#heroPlay');t0=await clock();await p.waitForTimeout(200);assert.equal(t0,await clock());
await tap('.sound');assert.equal(await p.locator('.sound').getAttribute('aria-pressed'),'true');
let r=await p.locator('#stage').boundingBox();let x=r.x+r.width*.31,y=r.y+r.height*.47;
await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+130,y+40,{steps:8});await p.mouse.up();
assert(await p.locator('#ask').isVisible());
await p.mouse.click(x,y);await p.waitForTimeout(350);assert(await p.locator('#result').isVisible());
await tap('nav a[href="#inside"]');await p.waitForTimeout(1650);await p.screenshot({path:'/private/tmp/pt-animation.png'});
await p.locator('#separate').fill('40');await tap('.unfold #mechanism .explore');await tap('#labPlay');await p.waitForTimeout(500);assert(Number(await p.inputValue('#labSeek'))>18);
await tap('#labPlay');await tap('nav a[href="#method"]');await p.locator('#plot').click({position:{x:32,y:140}});
assert(Number(await p.inputValue('#testGate'))<2);await p.goBack();assert(await p.locator('#lab').isVisible());
console.log('Playback, audio, pause, 3D picking and drag, cross sections, signal lab, gate and history passed.');
console.log('Issues:',errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
