/* Two isolated synthetic pages on this computer. No external service or user data. */
const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update']});
try{
  const ctx=await b.newContext({viewport:{width:1400,height:860},reducedMotion:'reduce'});
  const A=await ctx.newPage(),B=await ctx.newPage(),errors=[];
  const click=(p,k)=>p.locator('[data-pc='+k+']').first().click();
  const snap=async(p,name)=>p.screenshot({path:'/private/tmp/pc-'+name+'.png',fullPage:true});
  const paired=p=>p.waitForSelector('#pc.pc-duo',{timeout:12000});
  const untilSolo=p=>p.waitForSelector('#pc:not(.pc-duo)');
  for(const p of [A,B]){
    p.setDefaultTimeout(3500);
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await p.goto(pathToFileURL(path.resolve(process.argv[2]||'index.html')).href+'#circle');
    await p.waitForSelector('#pc');
    await p.evaluate(()=>document.fonts.ready)
  }
  await snap(A,'home');
  await B.setViewportSize({width:375,height:810});
  await B.locator('.lang').click();
  await snap(B,'phone');
  
  await click(A,'invite');await click(A,'tabs');await click(A,'bcreate');
  const code=await A.locator('#pc-out').inputValue();
  await click(B,'invite');await click(B,'tabs');await click(B,'bjoin');await B.fill('#pc-in',code);await click(B,'baccept');
  await paired(A);await paired(B);await snap(B,'duo');
  await click(A,'play');
  await A.waitForSelector('.pc-tile:enabled');
  await B.waitForSelector('.pc-tile:not(.pc-open)');
  await A.locator('.pc-tile').nth(0).click();await A.locator('.pc-tile').nth(1).click();
  await B.waitForSelector('.pc-tile:enabled');
  await click(B,'wave');
  await click(A,'wall');await click(B,'wall');await click(A,'compose');
  await A.fill('#pc-caption','Only a test <b>note</b>');
  await click(A,'review');await click(A,'private');assert.equal(await B.locator('.pc-feed').count(),0);
  await click(A,'compose');await A.fill('#pc-caption','Tiny <b>Pip</b>');
  const png=await A.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=600;const ctx=c.getContext('2d');for(let i=0;i<600;i++)for(let j=0;j<600;j++){ctx.fillStyle=Math.random()<.5?'red':'blue';ctx.fillRect(i,j,1,1)}return c.toDataURL()});
  await A.setInputFiles('#pc-file',{name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')});
  await A.waitForSelector('.pc-preview:visible');
  await click(A,'review');assert.equal(await B.locator('.pc-feed').count(),0);await click(A,'send');
  await B.waitForSelector('.pc-feed img');assert.equal(await B.locator('.pc-feed p').textContent(),'Tiny <b>Pip</b>');
  assert.equal(await B.locator('.pc-feed img').evaluate(im=>im.naturalWidth),600);
  await snap(B,'wall');
  await click(A,'leave');await untilSolo(B);
  console.log('Tab pairing, shared turns, photo opt-in, private drafts, sender/recipient and disconnect passed.');
  if(process.env.WIFI){
  await click(A,'invite');await A.locator('#pc-dia [data-pc=invite]').click();await click(A,'rcreate');
  const offer=await A.locator('#pc-out').inputValue({timeout:6500});
  await click(B,'invite');await B.locator('#pc-dia [data-pc=invite]').click();await click(B,'rjoin');await B.fill('#pc-in',offer);await click(B,'raccept');
  const answer=await B.locator('#pc-out').inputValue({timeout:6500});
  await A.fill('#pc-in',answer);await click(A,'rfinish');
  await paired(A);await paired(B);await snap(A,'rtc');
  }else{
    await click(A,'invite');await click(A,'tabs');await click(A,'bcreate');
    const second=await A.locator('#pc-out').inputValue();assert.notEqual(code,second);
    await click(B,'invite');await click(B,'tabs');await click(B,'bjoin');await B.fill('#pc-in',second);await click(B,'baccept');
    await paired(A);await paired(B)
  }
  await click(A,'play');
  await A.waitForSelector('.pc-tile:enabled');await B.waitForSelector('.pc-tile:not(.pc-open)');
  const cards=Array(12).fill('');let active=A;
  for(let t=0;t<15;t++){
    const unm=await active.locator('.pc-tile').evaluateAll(ns=>ns.map(n=>!n.classList.contains('pc-found')));
    if(!unm.includes(true))break;
    const choose=(first=null)=>{
      const idx=unm.map((u,i)=>u&&i!==first?i:-1).filter(i=>i>=0);
      return idx.find(i=>cards[i]&&(first===null?idx.some(j=>j!==i&&cards[i]===cards[j]):cards[i]===cards[first]))??idx.find(i=>!cards[i])??idx[0]
    };
    const pick=async i=>{
      const tile=active.locator('.pc-tile').nth(i);await tile.click();
      cards[i]=await tile.locator('svg').getAttribute('style');
    };
    // A failed pair remains visible briefly before the next turn.
    await active.waitForSelector('.pc-tile.pc-open:not(.pc-found)',{state:'detached'});
    const first=choose();await pick(first);await pick(choose(first));
    active=active===A?B:A;
    await active.waitForSelector('.pc-tile:enabled,.pc-grid:has(.pc-found:nth-child(12)):not(:has(.pc-tile:not(.pc-found)))')
  }
  for(const p of [A,B]){
    await p.waitForFunction(()=>document.querySelectorAll('.pc-found').length===12);
    assert.equal(await p.evaluate(()=>document.body.scrollWidth>innerWidth),false)
  }
  await A.waitForSelector('.pc-notice:not([hidden])');await snap(A,'complete');await click(A,'leave');await untilSolo(B);
  console.log(process.env.WIFI?'WebRTC host candidates':'BroadcastChannel','pair, complete game and disconnect passed.');
  await click(A,'invite');await click(A,'challenge');
  await A.fill('#pc-challenge','PIP-12345678-12-226');await click(A,'race');await snap(A,'challenge');
  const cardsByIndex=Array(12).fill('');
  for(let i=0;i<12;i+=2){
    for(const idx of [i,i+1]){
      const tile=A.locator('.pc-tile').nth(idx);await tile.click();
      cardsByIndex[idx]=await tile.locator('svg').getAttribute('style');
    }
  }
  for(const symbol of new Set(cardsByIndex)){
    const pair=cardsByIndex.map((s,i)=>s===symbol?i:-1).filter(i=>i!==-1);
    assert.equal(pair.length,2);
    if(await A.locator('.pc-tile').nth(pair[0]).evaluate(el=>el.classList.contains('pc-found')))continue;
    await A.waitForSelector('.pc-tile.pc-open:not(.pc-found)',{state:'detached'});
    for(const idx of pair)await A.locator('.pc-tile').nth(idx).click()
  }
  await click(A,'challenge');
  const shared=await A.locator('#pc-out').inputValue();assert.match(shared,/^PIP-12345678-/);
  await click(B,'invite');await click(B,'challenge');await B.fill('#pc-challenge',shared);await click(B,'race');
  await B.locator('.pc-tile').first().click();
  assert.equal(await B.locator('.pc-tile svg').first().getAttribute('style'),cardsByIndex[0]);
  console.log('Offline challenge, score code, same deck replay passed.');
  assert.deepEqual(errors,[])
} finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

