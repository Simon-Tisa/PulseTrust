(function(){
"use strict";
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
// Use sibling previews when opening the complete local folder. The standalone file keeps its public links.
if(location.protocol==='file:' && document.querySelector('script[src="app.js"], script[src^="app.js?"]')){
 for(const link of all('footer .showcase')){
   const page=new URL(link.href).pathname.split('/').filter(Boolean).pop();
   if(page==='case'||page==='film')link.href='./'+page+'/index.html'
 }
}
const db=window.PULSE_RECORDS, fig=window.fig, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let page='', lang='en',copy=COPY.en, pick=-1, hover=-1,scene, t=2.12, playing=!reduce, clip=2, sec=18, labPlaying=false, gate=50;
let yaw=reduce?0:.17,pitch=reduce?0:-.12,tx=0,ty=0,drag=null,zoom=0,split=1,splitTo=1,dirty=true,hoverCount=0, elapsed=0,sound=false,audio;
const stamp=n=>'00:'+String(Math.floor(n)).padStart(2,'0');
const text=(sel,value)=>{const node=$(sel);if(node.textContent!==String(value))node.textContent=value};
const hint=(sel,a)=>{let b=$(sel);b.title=a;b.setAttribute('aria-label',a)};
const thumb=(input,x)=>{let el=$(input);el.value=x;el.style.setProperty('--pct',100*(x-Number(el.min))/(Number(el.max)-Number(el.min))+'%')};
function tick(freq=530,volume=.035,tone=.085){
 if(!sound||!audio)return;
 try{const osc=audio.createOscillator(),g=audio.createGain(),tm=audio.currentTime;
 osc.type='sine';osc.frequency.value=freq;osc.frequency.exponentialRampToValueAtTime(freq*.60,tm+tone);
 g.gain.setValueAtTime(.0001,tm);g.gain.exponentialRampToValueAtTime(volume,tm+.008);g.gain.exponentialRampToValueAtTime(.0001,tm+tone);
 osc.connect(g);g.connect(audio.destination);osc.start(tm);osc.stop(tm+tone+.02)}catch{}
}
function playUI(){
 for(const [id,active] of [['#heroPlay',playing],['#labPlay',labPlaying]]){
  $(id+' use').setAttribute('href',active?'#pause':'#play');hint(id,active?copy.pause:copy.play)
 }
 $('.sound use').setAttribute('href',sound?'#sound':'#mute');$('.sound').setAttribute('aria-pressed',String(sound));hint('.sound',sound?copy.mute:copy.sound);
}
$('.sound').onclick=()=>{
 if(!audio)try{audio=new (window.AudioContext||window.webkitAudioContext)()}catch{$('.sound').hidden=true;return}
 if(audio.state==='suspended')audio.resume();
 sound=!sound;playUI();tick(610,.05,.18)
};
const personal=window.Personal({go:hash=>{history.pushState(null,'','#'+hash);go()},reduce});
function locale(){
 document.documentElement.lang=lang;copy=COPY[lang];
 all('[data-t]').forEach(n=>n.innerHTML=copy[n.dataset.t]);
 hint('#reset',copy.reset);hint('#separate',copy.dragPart);document.title='PulseTrust · '+(copy[page]||personal.title(page)||copy.test);
 hint('#labSeek',copy.replay);hint('#heroSeek',copy.replay);hint('#gate',copy.threshold);hint('#testGate',copy.threshold);
 $('.lang').title=lang==='en'?'切换为中文':'Switch to English';
 text('#playTitle',pick<0?copy.wave:copy.beats);text('#choice',pick===0?copy.correct:copy.other);
 playUI();personal.header(page,lang);syncNav();redraw()
}
$('.lang').onclick=()=>{lang=lang==='en'?'zh':'en';locale();tick()};
const work=window.PulseWorkbench({
    go:hash=>{history.pushState(null,'','#'+hash);go()},
    gate:x=>{gate=x}
 });
 $('#bridge').addEventListener('click',()=>work.fromLab(db.clips[clip].origin+Math.floor(sec/2)*2,gate));
 // Keep the three evaluation steps visible on phones. Reuse each original link and listener.
 const pro=$('.pro-nav'),more=pro.querySelector('.pro-more'),extra=$('#pro-extra');
 const media=matchMedia('(max-width:700px)');
 const navLinks=all('.pro-nav>a');
 function menuMode(){
   more.open=false;more.hidden=!media.matches;
   for(const link of navLinks){
     if(media.matches&&['#test','#inside','#lab','#method'].includes(link.hash))extra.append(link);
     else pro.insertBefore(link,more)
   }
   syncNav()
 }
 function syncNav(){
   const zh=lang==='zh',active=personal.active(page);
   $('.edition').setAttribute('aria-label',zh?'选择版本':'Workspace');
   all('.edition a').forEach((a,i)=>{if(active===(i===0))a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
   pro.setAttribute('aria-label',zh?'企业版导航':'Enterprise');
   $('.per-nav').setAttribute('aria-label',zh?'个人版导航':'Personal');
   more.open=false;
   more.classList.toggle('current',!!extra.querySelector('[aria-current]'));
   text('.pro-more summary span',zh?'更多':'More');
   more.querySelector('summary').setAttribute('aria-label',zh?'更多 · 演示与方法':'More · Demo and methods');
   work.home(lang,page)
 }
 media.addEventListener('change',menuMode);menuMode();
 document.addEventListener('click',e=>{if(!e.target.closest('.pro-more summary'))more.open=false});
 document.addEventListener('focusin',e=>{if(!more.contains(e.target))more.open=false});
 document.addEventListener('keydown',e=>{if(more.open&&e.key==='Escape'){more.open=false;more.querySelector('summary').focus()}});
 const posters={inside:'assets/inside.png',test:'assets/pair.png',answer:'assets/answer.png'};
function fallbackImage(){if(!scene)$('#poster').src=posters[page==='inside'?'inside':pick<0?'test':'answer']}
// Deep links remain stable. The public exhibit starts with the watch test.
const exhibit=location.hostname==='simon-tisa.github.io' && location.pathname.startsWith('/PulseTrust/');
if(location.protocol==='file:') document.body.classList.add('standalone');
function go(){
 const prev=page;
 page=['#test','#inside','#method','#lab','#arena','#decide','#report'].includes(location.hash)||personal.active(location.hash.slice(1))?location.hash.slice(1):(exhibit?'test':'archive');
 page=personal.route(page);
 personal.header(page,lang);
 all('main>section').forEach(el=>el.hidden=el.id!==(personal.active(page)?'personal':page==='inside'?'test':work.active(page)?'work':page));
 const inside=page==='inside';
 $('#internals').hidden=!inside;$('#ask').hidden=inside||pick>=0;$('#result').hidden=inside||pick<0;
 $('#mechanism').hidden=!inside;$('.player').hidden=inside;
 $('#test').classList.toggle('unfold',inside);
 if(reduce||!['test','inside'].includes(prev))zoom=inside?1:0;
 if(scene&&['test','inside'].includes(page)){hoverCount=32}
 
 if(inside){setHover(-1);splitTo=1;split=reduce?1:0;thumb('#separate',100);hoverCount=28}
 fallbackImage();

 all('nav a').forEach(a=>{if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 syncNav();
 if(page!==prev){labPlaying=false;playUI();if(prev)tick(400)}
 document.title='PulseTrust · '+(copy[page]||personal.title(page));window.scrollTo(0,0);
 redraw();requestAnimationFrame(()=>{window.scrollTo(0,0);redraw()})
}
addEventListener('hashchange',go);
addEventListener('pageshow',e=>{if(e.persisted&&history.state?.ptPersonal)go()});
all('header a, a[href^="#"], footer a[href^="#"]').forEach(a=>{if(a.hash)a.addEventListener('click',e=>{e.preventDefault();if(location.hash===a.hash){window.scrollTo(0,0);return}
history.pushState(null,'',a.hash);go()})});
window.addEventListener('popstate',go);
function redraw(){
 if(page==='test'||page==='inside'){if(scene)scene.resize();dirty=true;if(page==='test')heroUI()}
 if(page==='lab')labUI();
 if(page==='method'){benchUI();work.method(lang)}
 work.show(page,lang);personal.show(page,lang)
}
function heroUI(){
 text('#heroStamp',stamp(t));$('#heroSeek').value=t;
 fig.waves($('#waves'),t,pick>=0)
}
function choose(i){
 if(page!=='test')return;
 if(i===pick&&pick>=0)return;
 pick=i;fallbackImage();t=0;playing=!reduce;setHover(-1);dirty=true;hoverCount=14;
 $('#ask').hidden=i>=0;$('#result').hidden=i<0;
 text('#choice',i===0?copy.correct:copy.other);text('#playTitle',i<0?copy.wave:copy.beats);
 playUI();tick(i===0?725:420,.065,.19);heroUI();
 if(scene)scene.resize();
 if(i>=0&&document.activeElement?.matches('.pick'))$('#result .explore').focus({preventScroll:true});
 if(i<0)$('.pick').focus({preventScroll:true})
}
function setHover(i){
 if(page==='inside')i=-1;
 if(i===hover)return;hover=i;hoverCount=16;dirty=true;
 all('.pick').forEach(el=>el.classList.toggle('active',Number(el.dataset.choose)===i))
}
all('.pick').forEach((el,i)=>{el.onclick=()=>choose(i);el.onpointerenter=()=>setHover(i);el.onpointerleave=()=>setHover(-1)});
$('#reset').onclick=()=>choose(-1);
all('.explore').forEach(el=>el.onclick=()=>{clip=2;sec=18;history.pushState(null,'','#lab');go()});
$('#heroPlay').onclick=()=>{playing=!playing;playUI();tick(530)};
$('#heroSeek').oninput=e=>{playing=false;t=Number(e.target.value);playUI();heroUI();dirty=true};
function parts(x){splitTo=x/100;thumb('#separate',x);dirty=true}
$('#separate').oninput=e=>parts(+e.target.value);$('#expand').onclick=()=>parts(100);$('#collapse').onclick=()=>parts(0);
function setup(){
 const el=$('#stage');
 function fallback(){
   scene=null;$('#poster').hidden=false;$('#stage canvas').hidden=true;$('.rotation').hidden=true;el.style.cursor='pointer';
   document.body.classList.add('flat');
   fallbackImage()
 }
 try{scene=window.PulseScene(el);scene.render(t,0,0,0,pick,false,-1,zoom,split);$('#poster').hidden=true}
 catch(err){console.warn('Static mode',err.message);fallback()}
 $('#stage canvas').addEventListener('webglcontextlost',fallback);
 const hit=e=>{
  const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  if(scene)return scene.hit(x,y);
  return x<.5?0:1;
 };
 el.onpointerdown=e=>{
   if(e.button!==0||drag)return;
   const id=hit(e);el.setPointerCapture(e.pointerId);
   drag={x:e.clientX,y:e.clientY,id,pid:e.pointerId,moved:false}
 };
 el.onpointermove=e=>{
  if(!drag){if(e.pointerType==='mouse')setHover(hit(e));return}
  if(e.pointerId!==drag.pid)return;
  let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>5)drag.moved=true;
  if(drag.moved){setHover(-1);tx=.36*Math.tanh(dx/155);ty=.19*Math.tanh(dy/95);dirty=true}
 };
 function stop(e){
  if(!drag||drag.pid!==e.pointerId)return;
  if(e.type==='pointerup'&&!drag.moved&&drag.id>=0)choose(drag.id);
  drag=null;tx=0;ty=0;setHover(-1);dirty=true
 }
 el.onpointerup=stop;el.onpointercancel=stop;el.onlostpointercapture=stop;
 el.onpointerleave=()=>{if(!drag)setHover(-1)};
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(page==='test'||page==='inside')redraw()}).observe(el)
}
function labUI(){
 let d=db.clips[clip],k=Math.min(58,Math.floor(sec/2)*2),est=d.estimates[k],hr=d.hr[k],q=d.quality[k];
 all('[data-clip]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===clip)));
 text('#valEst',est);text('#valHR',hr.toFixed(1));text('#valError',Math.abs(hr-est).toFixed(1));
 text('#qScore',q);text('#gateVal',gate);
 text('#status',q>=gate?copy.show+'  ·  '+est+' BPM':copy.hold+'  ·  —');
 $('#status').classList.toggle('hold',q<gate);
 text('#gateInfo',clip===2&&k===18&&q>=gate?copy.special:copy.gateNote);
 thumb('#gate',gate);thumb('#labSeek',sec);text('#labStamp',stamp(sec));
 fig.chart($('#scope'),d,sec,k,copy)
}
function benchUI(){
 const row=db.benchmark[gate];
 text('#testVal',gate);thumb('#testGate',gate);
 text('#benchKeep',row.coverage.toFixed(row.coverage>0&&row.coverage<1?2:1)+'%');text('#benchMean',row.mae===null?'—':row.mae.toFixed(2));
 const n=row.kept.toLocaleString('en-US'),s=lang==='zh'?'在 5,321 个窗口中保留 '+n+' 个，误差只按保留的窗口计算。':'Of 5,321 windows, '+n+' pass. Mean absolute error includes only the readings that pass.';
 text('#benchDetail',row.mae===null?copy.unavailable:s);
 fig.benchmark($('#plot'),gate)
}
all('[data-clip]').forEach((n,i)=>n.onclick=()=>{clip=i;labUI();tick()});
$('#labPlay').onclick=()=>{labPlaying=!labPlaying;playUI();tick()};
$('#labSeek').oninput=e=>{sec=Number(e.target.value);labPlaying=false;playUI();labUI()};
for(let key of ['#gate','#testGate'])$(key).oninput=e=>{gate=Number(e.target.value);work.gate(gate);if(page==='lab')labUI();else benchUI()};
let last=0;
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden)return;
 let gap=now-last;
 if(gap<31&&!dirty)return;
 let dt=Math.min(gap/1000,.25);last=now;
 if(page==='lab'&&labPlaying){
  const prev=sec;sec+=dt;if(sec>=60)sec-=52;
  if(sound&&db.clips[clip].rPeaks.some(x=>sec<prev ? (x>prev||(x>=8&&x<=sec)) : x>prev&&x<=sec))tick(170,.1,.105);
  labUI()
 }
 if(page!=='test'&&page!=='inside'){dirty=false;return}
 const expanded=page==='inside';
 const goal=expanded?1:0;
 zoom=reduce?goal:zoom+(goal-zoom)*(1-Math.exp(-6.3*dt));
 if(Math.abs(goal-zoom)<.001)zoom=goal;
 split=reduce?splitTo:split+(splitTo-split)*(1-Math.exp(-9*dt));
 if(Math.abs(split-splitTo)<.001)split=splitTo;
 const changing=zoom!==goal||split!==splitTo;
 const moving=Math.abs(tx-yaw)+Math.abs(ty-pitch)>.0003;
 yaw+=(tx-yaw)*.185;pitch+=(ty-pitch)*.185;
 if(playing&&!expanded){
  const prev=t;t=(t+dt)%8;elapsed+=dt;
  if(sound&&pick>=0){
   for(let j=0;j<2;j++)if(fig.segments[j].beats.some(x=>t<prev ? (x>prev||x<=t) : x>prev&&x<=t))tick(j?308:170,.075,.09);
  }
  heroUI()
 }
 if(expanded&&!reduce)elapsed+=dt;
 if(scene&&(dirty||changing||(expanded?!reduce:playing)||moving||hoverCount>0)){
  scene.render(t,elapsed,pitch,yaw,pick,!expanded&&pick>=0,hover,zoom,split);
  hoverCount--;dirty=false;
 }
 if(!scene)dirty=false
}
window.addEventListener('resize',redraw);
document.addEventListener('visibilitychange',()=>{last=performance.now()});
locale();go();setup();document.fonts.ready.then(()=>{redraw()});requestAnimationFrame(frame);
// Inspect a layer with the pointer, keyboard or a persistent tap. Static poster
// mode keeps the explanatory text and does not expose inactive controls.
if(scene?.setFocus){
 const rows=all('#internals .parts p');
 let pinned=-1,preview=-1;
 function highlight(){
  const target=preview>=0?preview:pinned;
  rows.forEach((row,i)=>{
   row.setAttribute('aria-pressed',String(pinned===i));
   row.dataset.active=String(target===i)
  });
  scene?.setFocus(target,reduce);dirty=true;hoverCount=26;
 }
 function clearLayer(){pinned=preview=-1;highlight()}
 rows.forEach((row,i)=>{
  row.setAttribute('role','button');row.tabIndex=0;row.style.pointerEvents='auto';
  row.setAttribute('aria-pressed','false');
  row.addEventListener('pointerenter',e=>{
   if(e.pointerType==='mouse'&&splitTo===1){preview=i;highlight()}
  });
  row.addEventListener('pointerleave',()=>{preview=-1;highlight()});
  row.addEventListener('click',()=>{
   pinned=pinned===i?-1:i;preview=-1;
   if(pinned>=0&&splitTo!==1)parts(100);
   highlight();tick(420+i*65)
  });
  row.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)row.click()}
   if(e.key==='Escape')clearLayer()
  });
 });
 $('#separate').addEventListener('input',clearLayer);
 $('#collapse').addEventListener('click',clearLayer);
 $('#expand').addEventListener('click',clearLayer);
 new MutationObserver(()=>{if($('#internals').hidden)clearLayer()})
    .observe($('#internals'),{attributes:true,attributeFilter:['hidden']});
 $('#stage canvas').addEventListener('webglcontextlost',()=>{
  for(const row of rows){
   for(const attribute of ['role','aria-pressed','tabindex','data-active'])row.removeAttribute(attribute)
   row.style.removeProperty("pointer-events");row.replaceWith(row.cloneNode(true))
  }
 });
}
})();
// The figures and their native sliders share the same controls.
for(const [figure,input,min,max,left,right] of [['#scope','#labSeek',8,59.99,4,4],['#plot','#testGate',0,100,31,23]]){
 const canvas=document.querySelector(figure),range=document.querySelector(input);
 let uid;
 function move(e){
  if(e.pointerId!==uid)return;
  const box=canvas.getBoundingClientRect(),rel=(e.clientX-box.left-left)/(box.width-left-right);
  const value=Math.min(max,Math.max(min,rel*(min===8?60:100)));
  range.value=min===8?value.toFixed(2):Math.round(value);
  range.dispatchEvent(new Event('input'))
 }
 canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);uid=e.pointerId;move(e)};
 canvas.onpointermove=move;canvas.onlostpointercapture=()=>uid=null;
}
