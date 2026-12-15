/* Personal archives are entirely separate from the research player. */
window.Personal=function({go,reduce}){
const S=window.ArchiveStore,$=s=>document.querySelector(s),root=$('#personal');
const dialog=document.body.appendChild(document.createElement('dialog'));
dialog.className='pt-dialog';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=x=>x==null?'—':x.toLocaleString('en-US',{maximumFractionDigits:1});
const G=window.PipGarden,T=window.PulseTransfer;
let undo=null,knownProfile=false;
let endView=null,changing=false,reviewSpan=7,receipt=null;
const game=()=>G.read(data.companion,!account);
const pages=['archive','history','quality','events','export','insights','pet','circle'],active=h=>pages.includes(h);
let lang='en',page='',last='',account=null,data=S.demo(),ix=S.index(data),scene,metric='steps',date=ix.end,expand=88,running=!reduce,eventIdx=2,year=0;
const L=(en,cn)=>lang==='zh'?cn:en;
const title=h=>L(['Archive','Timeline','Coverage','Events','Export','Review','Pip','Playroom'],['个人档案','时间线','完整度','生活事件','导出','健康回顾','啵芽','好友乐园'])[pages.indexOf(h)];
const more=$('.pt-more');
document.addEventListener('click',e=>{
  if(!e.target.closest('.pt-more summary'))more.open=false
});
document.addEventListener('focusin',e=>{if(!more.contains(e.target))more.open=false});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&more.open){more.open=false;more.querySelector('summary').focus()}
});
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const name=k=>L({steps:'Steps',hr:'Heart rate',rest:'Resting HR',sleep:'Sleep',hrv:'HRV',workout:'Exercise',spo2:'SpO₂'},{steps:'步数',hr:'平均心率',rest:'静息心率',sleep:'睡眠',hrv:'心率变异性',workout:'运动',spo2:'血氧'})[k];
const unit=k=>({steps:L('steps','步'),hr:'bpm',rest:'bpm',hrv:'ms',workout:L('min','分钟'),sleep:L('h','小时'),spo2:'%'})[k];
const reading=(v,k=metric,markup=false)=>k==='sleep'?window.PulseInsights.duration(v,L,markup):num(v)+' '+(markup?'<small>'+unit(k)+'</small>':unit(k));
const metrics=()=>S.keys.filter(k=>ix.metrics.has(k));
const status=()=>account?`<button class="pt-status" data-do="account"><span></span>${esc(account.box.alias)} · ${L('Local profile','本机档案')}</button>`:
  `<div class="pt-status"><span></span>${L('Synthetic demo','模拟数据')}${page==='archive'?' · '+num(ix.dates.length)+L(' days',' 天'):page==='insights'?action('import',L('Import my data','导入我的记录')+' ↗','pt-quick'):''}</div>`;
const options=(rows,cur)=>rows.map(([id,lab])=>`<option value="${esc(id)}" ${id==cur?'selected':''}>${esc(lab)}</option>`).join('');
const picker=()=>`<select class="pt-metric" aria-label="${L('Metric','指标')}">${options(metrics().map(k=>[k,name(k)]),metric)}</select>`;
const action=(key,label,cls='secondary')=>`<button type="button" data-do="${key}" class="${cls}">${label}</button>`;
const imp=()=>action('import',`<svg viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4M4 15v4h16v-4"/></svg> ${L('Import data','导入数据')}`,'primary');
const dateInput=(id,v='',req=true)=>`<input type="date" id="${id}" min="1900-01-01" max="2199-12-31" value="${v}" ${req?'required':''}>`;
function header(h,l){
  lang=l;const p=active(h);
  document.body.classList.toggle('privateView',p);
  $('.per-nav').hidden=!p;$('.pro-nav').hidden=p;
  $('.sound').hidden=p;$('.vault').hidden=!p;
  $('.vault').title=L('Local profiles','本机档案管理');$('.vault').setAttribute('aria-label',$('.vault').title);
  $('.vault').classList.toggle('unlocked',!!account);
  $('.logo').href=p?'#archive':'#test';
  document.querySelectorAll('.edition a').forEach((a,i)=>{
    a.textContent=i?L('Enterprise','企业版'):L('Personal','个人版');a.classList.toggle('is-on',i?!p:p)
  });
  document.querySelectorAll('.per-nav a').forEach(a=>a.textContent=title(a.hash.slice(1)));
  more.open=false;
  const extra=!!more.querySelector('[href="#'+h+'"]');
  more.classList.toggle('current',extra);
  more.querySelector('summary span').textContent=extra?title(h):L('More','更多');
  more.querySelector('summary').setAttribute('aria-label',L('More','更多')+(extra?' · '+title(h):''));
  updatePocket();
  $('#modelSources').textContent=L('Hardware references ↗','结构依据与示意范围 ↗');
  const foot=$('footer a:last-child');
  foot.href=p?'#quality':'#method';
  foot.textContent=p?(account?L('This browser · encrypted at rest','当前浏览器 · 加密存储'):L('Synthetic demo · Data quality','模拟数据 · 查看完整度')):COPY[l].source
}
const top=(label,tools='')=>`<div class="pt-top"><div>${status()}<h2>${label}</h2></div><div class="pt-row">${tools}</div></div>`;
function updatePocket(){
  const p=game(),tab=$('.per-nav [href="#pet"]');
  tab.dataset.amount=p.coins;
  tab.title=p.coins+L(' coins',' 金币');
  $('.per-nav [href="#insights"]').classList.toggle('pt-ready',!!ix.span&&G.available(p,'review'));
}
async function putGame(next){
  if(changing)throw Error('conflict');
  changing=true;
  const before=data,prev=account,payload={...data,companion:next};
  try{
    const saved=prev?await S.update(prev,payload):null;
    if(data!==before||account!==prev)throw Error('conflict');
    data=payload;account=saved;undo=null;updatePocket()
  }finally{changing=false}
}
async function collect(k){
  if(k==='review'&&!ix.span)return L('Import a record first.','请先导入记录。');
  const p=game(),n=G.reward(p,k);
  if(p===n)return k==='review'?L('Collected this week.','本周已领取。'):L('Collected today.','今日已领取。');
  try{await putGame(n);return '+'+(n.coins-p.coins)+L(' coins for Pip',' 金币，已存入啵芽的小金库')}
  catch(e){return message(e)}
}
function insights(){
  endView=window.PulseInsights({root,ix,lang,L,esc,num,go,top,action,summaryPanel:panel,game,analyse:()=>collect('review'),
    selected:metric,span:reviewSpan,onSelection:(key,span)=>{metric=key;reviewSpan=span}})
}
function pet(){
  endView=window.PipRoom({root,lang,L,esc,num,go,action,status,game,save:putGame,reduce,demo:!account,ix,panel,close,download,message})
}
function circle(){
  endView=window.PipCircle({root,lang,L,esc,num,go,top,pet:G.transfer(game()),onWin:()=>collect('play')})
}
function render(){
  if(typeof endView==='function')endView();endView=null;
  root.classList.toggle('pip-view',page==='pet');
  root.dataset.view=page;
  scene?.dispose();scene=null;root.replaceChildren();if(!active(page))return;
  if(!ix.metrics.has(metric))metric=metrics()[0]||'steps';
  if(!date||!S.valid(date))date=ix.end||S.iso(Date.now());
  if(!ix.years.includes(year))year=+date.slice(0,4);
  last=page+lang;
  if(!ix.span&&!['events','export','pet','circle','insights'].includes(page)){
    root.innerHTML=`<div class="pt-empty">${status()}${qualityNotes()}<h2>${L('Add your first wearable.','导入第一份穿戴记录')}</h2><p>${L('Choose an export from your watch, band or ring. You can review it before saving on this device.','选择手表、手环或智能戒指导出的文件，预览后保存在本机。')}</p><div class="pt-row">${imp()}${action('events',L('My events','生活事件'))}</div></div>`;return
  }
  ({archive,history:timeline,quality,events,export:exportsPage,insights,pet,circle})[page]();
  root.querySelectorAll('.pt-metric').forEach(el=>el.onchange=()=>{metric=el.value;render()})
}
function checkReturning(){
 const intro=root.querySelector('.pt-intro');
 if(!intro||account)return;
 S.hasProfiles().then(found=>{
   if(account||!intro.isConnected||knownProfile===found)return;
   knownProfile=found;
   const key=intro.querySelector(':focus')?.dataset.do;
   intro.outerHTML=welcome();
   if(key)root.querySelector('.pt-intro [data-do="'+key+'"]')?.focus({preventScroll:true})
 }).catch(()=>{})
}
function welcome(){
 if(knownProfile)return `<div class="pt-lead pt-intro pt-returning">${status()}
   <h2>${L('Your archive<br><em>is locked.</em>','个人档案<br><em>已锁定。</em>')}</h2>
   <p class="pt-explain">${L('Unlock your saved data in this browser. The rings here are a sample.','你的记录保存在这个浏览器里。解锁后即可查看，当前年轮是模拟数据。')}</p>
   <div class="pt-row">${action('account',L('Unlock profile','解锁本机档案')+icon('arr'),'primary')}${action('import',L('Import a file','导入文件'),'pt-link')}</div>
   <div class="pt-local">${lockIcon()}${L('Local only','仅在本机处理')}${action('insights',L('Try a sample review','查看示例回顾'),'pt-quick')}</div>
 </div>`;
 return `<div class="pt-lead pt-intro">${status()}
   <h2>${L('Your wearables,<br><em>one timeline.</em>','看懂你的<br><em>穿戴数据。</em>')}</h2>
   <p class="pt-explain">${L('Import data from a watch, band or smart ring. Compare sleep, heart rate and activity across weeks.','导入手表、手环或智能戒指的记录，按周对比睡眠、心率和活动量。')}</p>
   <div class="pt-row">${action('import',L('Import wearable data','导入设备数据')+icon('arr'),'primary')}${action('insights',L('Try a sample review','先看示例回顾'),'pt-link')}</div>
   <div class="pt-local">${lockIcon()}${L('Files stay on this device','文件仅在本机处理')}${action('account',L('Open a profile','打开本机档案'),'pt-quick')}</div>
 </div>`
}
function lockIcon(){
 return '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>'
}
function imported(){
 if(!receipt)return '';
 const {added,bonus,first,end,updated,aligned}=receipt;
 const saved=added||updated||aligned?[aligned?L(num(aligned)+' time zones saved',num(aligned)+' 条已补时区'):'',added?L(num(added)+' new',num(added)+' 条新增'):'',updated?L(num(updated)+' updated',num(updated)+' 条更新'):''].filter(Boolean).join(' · '):L('Already in your archive','这些记录已收录');
 return `<div class="pt-receipt" role="status"><div><b>✓ ${saved}${bonus?' · +'+bonus+L(' coins for Pip',' 啵芽金币'):''}</b>
   <button data-date="${end}">${L('View','查看')} ${first===end?end:first+' — '+end} ↗</button>${undo&&account?.box.rev===undo.rev?action('undo',L('Undo import','撤销导入'),'pt-quick pt-undo'):''}</div>
   <button type="button" class="pt-dismiss" aria-label="${L('Dismiss import summary and end undo','关闭导入回执并结束撤销')}" data-do="dismiss">×</button></div>`
}
function archive(){
 const years=[...new Set(ix.dates.map(d=>+d.slice(0,4)))],end=years.indexOf(year),ys=years.slice(Math.max(0,(end<0?years.length:end+1)-3),end<0?years.length:end+1);
 const rows=ix.grid.filter(d=>ys.includes(+d.date.slice(0,4))&&metric in d.values);
 const sorted=rows.map(r=>r.values[metric]).sort((a,b)=>a-b),cap=sorted[Math.floor(sorted.length*.95)]||1;
 const singleMonth=ix.start.slice(0,7)===ix.end.slice(0,7);
 const layers=ys.map(y=>{
    const values=[];
    const prefix=singleMonth?ix.start.slice(0,7):String(y);
    for(let d=prefix+(singleMonth?'-01':'-01-01');d.startsWith(prefix);d=S.add(d,1)){
      const value=ix.map.get(d)?.values[metric];values.push(value==null?null:{date:d,value,norm:Math.min(1,value/cap)})
    }
    return {year:y,values}
 });
 const mostRecent=rows.at(-1);
 const labels=ys.slice().reverse().map(y=>`<button data-year="${y}">${y}</button>`).join('');
 root.innerHTML=`<div class="pt-home">
   ${!account?welcome():`
   <div class="pt-lead">${status()}
     ${imported()}
     <h2>${num(ix.dates.length)} <em>${L(ix.dates.length===1?'day.':'days.','天。')}</em></h2>
     <p class="pt-deck">${L('Your wearable archive','我的穿戴档案')}</p>
     <div class="pt-range">${ix.start} <span>—</span> ${ix.end}</div>
     <div class="pt-counts">${[[ix.sources.length,L('Sources','数据源')],[metrics().length,L('Metrics','指标')],[data.events.length,L('Milestones','事件')]].map(([n,t],i)=>`<button data-do="${['quality','history','events'][i]}"><b>${n}</b>${t}</button>`).join('')}</div>
     ${mostRecent?`<button class="pt-latest" type="button" data-date="${mostRecent.date}"><span>${mostRecent.date} · ${name(metric)}</span><strong>${reading(mostRecent.values[metric])}</strong> ${icon('arr')}</button>`:''}
     <div class="pt-row">${action('insights',L('Review trends','查看健康回顾')+icon('arr'),'primary')}${action('import',L('Import more','继续导入'),'pt-link')}</div>
     <div class="pt-home-tools">${action('export',L('Export & backup','导出与备份')+' ↗','pt-quick')}${action('lock',L('Lock','锁定档案'),'pt-quick')}</div>
   </div>`}
   <div class="pt-sculpt"><canvas id="pt-rings" aria-label="${L('Daily records. Drag to rotate. Open Timeline for details.','每日记录年轮，拖动旋转。时间线可查每日详情。')}"></canvas>
    <div class="pt-legend">${labels}</div><div class="pt-hover"></div>
    ${rows.length?'':`<div class="pt-missing">${L('No values in these years','所选年份暂无记录')}</div>`}</div>
   </div>
   <div class="pt-rail">
    <div class="pt-row">${picker()}${years.length>3?`<select id="pt-year" aria-label="${L('Through year','截至年份')}">${options(years.map(y=>[y,L('To ','至 ')+y]),ys.at(-1))}</select>`:''}
     <span class="pt-hint">${singleMonth?ix.start.slice(0,7)+' · ':''}${L('One bar per day · tap to inspect, drag to rotate','每柱一天 · 点击看详情，拖动旋转')}</span></div>
    <div class="pt-split">${ys.length>1?`<span>${L('Stack','合拢')}</span><input type="range" min="0" max="100" id="pt-spread" aria-label="${L('Ring spacing','年轮间距')}" style="--pct:${expand}%" value="${expand}"><span>${L('Separate','分层')}</span>`:''}
     <button class="pt-play"></button></div>
   </div>`;
 if(!account)checkReturning();
 const info=$('.pt-hover'),btn=$('.pt-play'),slider=$('#pt-spread');
 const dismiss=root.querySelector('.pt-dismiss');
 if(dismiss)dismiss.setAttribute('aria-label',L('Dismiss import confirmation','关闭导入提示'));
 function onPoint(row,click){
   if(row&&click){date=row.date;go('history');return}
   info.textContent=row?row.date+'   /   '+reading(row.value):''
 }
 const yearBtns=[...root.querySelectorAll('[data-year]')].reverse();
 scene=window.RecordRings($('#pt-rings'),{layers,onPoint,onYear:(i,y)=>{yearBtns[i].style.top=Math.round(y)+'px'},visible:()=>page==='archive',reduce,initial:expand});
 function play(){btn.innerHTML=icon(running?'pause':'play');btn.setAttribute('aria-label',running?L('Pause rotation','暂停旋转'):L('Rotate','旋转'));scene.pause(running)}
 btn.onclick=()=>{running=!running;play()};play();
 if(slider)slider.oninput=()=>{expand=+slider.value;slider.style.setProperty('--pct',expand+'%');scene.set(expand)};
 if($('#pt-year'))$('#pt-year').onchange=e=>{year=+e.target.value;render()};
 root.querySelectorAll('[data-year]').forEach(el=>el.onclick=()=>{date=ix.dates.filter(d=>d.startsWith(el.dataset.year)).at(-1);go('history')})
}


const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const eventName=e=>!account&&lang==='zh'?({'First 5K':'第一次跑完 5 公里','New watch':'换了新手表','Training break':'暂停训练'})[e.title]||e.title:e.title;
function bars(dates,selected,split=false){
 const vals=dates.map(d=>ix.map.get(d)?.values[metric]),mx=Math.max(...vals.filter(v=>v!=null),1);
 return `<div class="pt-bars ${split?'pt-before':''}">${dates.map((d,i)=>{
   const ev=data.events.find(e=>e.date===d),v=vals[i],label=d+' · '+(v==null?L('No record','无记录'):reading(v))+(ev?' · '+eventName(ev):'');
   return `<button data-date="${d}" class="${selected===d?'chosen ':''}${v==null?'gap ':''}${ev?'ev':''}" title="${esc(label)}" aria-label="${esc(label)}"><span style="height:${v==null?0:Math.max(1,v/mx*95)}%"></span></button>`
 }).join('')}</div>`
}
const daysIn=t=>new Date(Date.UTC(+t.slice(0,4),+t.slice(5,7),0)).getUTCDate();
function timeline(){
 const d=ix.map.get(date),start=date.slice(0,7)+'-01',n=daysIn(start);
 const month=seq(n,i=>S.add(start,i)),eventsHere=data.events.filter(e=>e.date===date);
 root.innerHTML=top(title(page),`<button class="pt-step" data-shift="-1" aria-label="${L('Previous month','上月')}">‹</button>${dateInput('pt-day',date)}<button class="pt-step" data-shift="1" aria-label="${L('Next month','下月')}">›</button>`)+`
 <div class="pt-columns"><div class="pt-read"><div class="pt-row">${picker()}</div><h3>${reading(d?.values[metric],metric,true)}</h3>
 <p>${d?.groups[metric]?esc([...new Set(d.groups[metric].map(r=>r.source))].join(' · ')):L('No record on this day','当天暂无此项记录')}</p>
 ${eventsHere.map(e=>`<p class="pt-eventname">● ${esc(eventName(e))}</p>`).join('')}
 ${action('event',L('+ Add event','＋ 记一件事'),'pt-link')}</div>
 <div class="pt-plot"><div class="pt-axis"><b>${date.slice(0,7)}</b><span>${L('Select a day','点击查看当天')} ↓</span></div>${bars(month,date)}
 <div class="pt-axis"><span>01</span><span>${n}</span></div></div></div>
 <div class="pt-strip">${metrics().map(k=>`<button data-metric="${k}" class="${metric===k?'selected':''}">${name(k)}<b>${reading(d?.values[k],k,true)}</b></button>`).join('')}</div>`;
 $('#pt-day').onchange=e=>{if(S.valid(e.target.value)){date=e.target.value;year=+date.slice(0,4);render()}};
 root.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{let next=S.add(start,b.dataset.shift==='1'?n:-1).slice(0,7);if(S.valid(next+'-01')){date=ix.dates.find(d=>d.startsWith(next))||next+'-01';year=+next.slice(0,4);render()}});
}
function qualityNotes(){
 const notes=[
  ix.ambiguousSteps&&L('Conflicting daily step totals on '+num(ix.ambiguousSteps)+' days. Using the highest total. Check the source CSV.',num(ix.ambiguousSteps)+' 天的步数总计有冲突，暂取较高值。请核对来源文件。'),
  ix.invalidUnits&&L(num(ix.invalidUnits)+' ambiguous SpO₂ values excluded. Check the units.',num(ix.invalidUnits)+' 条血氧单位不明确，未参与汇总。'),
  ix.invalidDurations&&L(num(ix.invalidDurations)+' inconsistent durations excluded. Check start and end times.',num(ix.invalidDurations)+' 条时长与起止时间不符，未参与汇总。')
 ].filter(Boolean);
 return notes.length?`<div class="pt-caution" role="status">${notes.map(n=>`<p>${n}</p>`).join('')}</div>`:''
}
function quality(){
 const months=seq(12,m=>year+'-'+String(m+1).padStart(2,'0'));
 const cells=months.map(m=>{
   const days=seq(daysIn(m),i=>S.add(m+'-01',i));
   return `<div class="pt-month"><small>${m.slice(-2)}</small>${days.map(d=>{
      const r=ix.map.get(d),out=d<ix.start||d>ix.end;
      const count=r?Object.keys(r.values).length:0,label=d+' · '+count+' '+L('metrics','项指标');
      return `<button data-date="${d}" aria-label="${label}" title="${label}" class="${out?'outside':!count?'blank':''}" style="--alpha:${.27+.73*count/metrics().length}"></button>`
    }).join('')}</div>`
 }).join('');
 root.innerHTML=top(title(page),`<select aria-label="${L('Year','年份')}" id="pt-year">${options(ix.years.map(y=>[y,y]),year)}</select>${imp()}`)+qualityNotes()+`
 <div class="pt-columns"><div class="pt-read"><span class="pt-dim">${L('Days with any data · all years','有记录的天数 · 全部年份')}</span><h3>${num(100*ix.map.size/ix.span)}<small>%</small></h3>
 <p>${ix.start} — ${ix.end}</p><div class="pt-tally">${[[ix.span-ix.map.size,L('Missing days','缺失天数')],[data.duplicates,L('Duplicates skipped','已排除重复记录')],[ix.overlaps,L('Multi-source metric days','同日多源指标数')]].map(([n,l])=>`<p><span>${l}</span><b>${num(n)}</b></p>`).join('')}</div></div>
 <div class="pt-map">${cells}<div class="pt-axis"><span>${L('Month / day','月 / 日')}</span><span>${L('Darker = more metrics · orange = gap','颜色越深，指标越多 · 橙色为缺失日')}</span></div></div></div>
 <details class="pt-detail"><summary>${ix.sources.length} ${L('data sources · how days are counted','个数据源 · 统计方式')}</summary>${ix.sources.map(s=>`<p>${esc(s.name)} · ${num(s.count)} · ${s.start} — ${s.end}</p>`).join('')}
 <p>${L('Coverage counts days with records between the first and last dates. It does not measure sensor accuracy. Steps use the larger of each source’s daily total or summed intervals, then the highest source. Totals and intervals are never added together. Sleep and exercise merge overlapping timed intervals. Other readings use sample means.','完整度指首末记录之间有数据的天数占比，无法反映传感器精度。每个来源的步数在当日总计与分时增量之和中取较大值，多个来源再次取最大值。睡眠和运动对计时间隔去重，其他读数取样本均值。')}</p></details>`;
 $('#pt-year').onchange=e=>{year=+e.target.value;render()}
}
function events(){
 const ev=data.events[eventIdx],a=data.events.map((e,i)=>[i,e.date+'   '+eventName(e)]).sort((a,b)=>b[1].localeCompare(a[1]));
 root.innerHTML=top(title(page),action('event',L('+ Add event','＋ 添加事件'),'primary'));
 if(!ev){root.insertAdjacentHTML('beforeend',`<div class="pt-empty"><p>${L('Record a change and compare the 14 days before and after it.','记下变化，对照前后各 14 天的记录。')}</p></div>`);return}
 const dates=seq(29,i=>S.add(ev.date,i-14));
 const summary=(ds,label)=>{
   const v=ds.map(d=>ix.map.get(d)?.values[metric]).filter(x=>x!=null);
   return `<div><span>${label} · ${v.length}/14 ${L('days','天')}</span><h3>${reading(v.length?v.reduce((a,b)=>a+b,0)/v.length:null,metric,true)}</h3></div>`
 };
 root.insertAdjacentHTML('beforeend',`<div class="pt-columns"><div class="pt-read"><select id="pt-ev" aria-label="${L('Milestone','事件')}">${options(a,eventIdx)}</select><div class="pt-averages">${summary(dates.slice(0,14),L('Before','此前均值'))}${summary(dates.slice(15),L('After','此后均值'))}</div>
 ${action('forget',L('Remove event','移除事件'),'pt-link')}</div>
 <div class="pt-plot"><div class="pt-axis">${ix.span?picker():''}<span>${L('Before & after · recorded days only','前后对比 · 均值仅计有记录的天数')}</span></div>
 ${bars(dates,ev.date,true)}<div class="pt-axis"><span>−14</span><b>${ev.date}</b><span>+14</span></div></div></div>
 <p class="pt-note">${L('A change in the chart does not establish what caused it.','前后变化仅供回顾，无法据此判断因果关系。')}</p>`);
 $('#pt-ev').onchange=e=>{eventIdx=+e.target.value;render()}
}
function download(filename,contents,type='application/octet-stream'){
 const a=document.createElement('a'),url=URL.createObjectURL(contents instanceof Blob?contents:new Blob([contents],{type}));a.download=filename;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function exportsPage(){
 const dates=[ix.start,ix.end,...data.events.map(e=>e.date)].filter(Boolean).sort();
 root.innerHTML=top(title(page),account?action('backup',L('Encrypted backup ↓','加密备份 ↓')):action('account',L('Local profiles','本机档案')))+`
 <form class="pt-columns pt-export"><div class="pt-read"><div class="pt-dim">${L('Selected days with records','选中有数据的天数')}</div><h3 id="pt-total"></h3><p id="pt-span"></p><div id="pt-sample"></div><p class="pt-sample-label"></p></div><div class="pt-fields">
 <label>${L('What do you need?','导出用途与格式')}<select id="pt-format">
 <option value="json">${L('Analyse daily summaries · JSON','分析每日汇总 · JSON')}</option>
 <option value="csv">${L('Re-import records · CSV','复用逐条记录 · CSV')}</option>
 ${account?`<option value="backup">${L('Move entire profile · .ptvault','迁移完整档案 · .ptvault')}</option>`:''}</select></label>
 <div id="pt-export-dates" class="pt-row"><label>${L('From','从')}${dateInput('pt-from',dates[0])}</label><label>${L('To','至')}${dateInput('pt-to',dates.at(-1))}</label></div>
 <label id="pt-opt"><input type="checkbox" id="pt-titles"> ${L('Include event dates and titles','包含事件日期与标题')}</label>
 <div id="pt-format-purpose" role="status"></div>
 <p class="pt-note">${L('Plaintext files contain sensitive dates and values. Store them privately.','明文文件中含有敏感日期与读数，请妥善保管。')}</p>
 <button class="primary" id="pt-save">${L('Download','下载文件')} ↓</button></div></form>`;
 const form=$('.pt-export');
 function collect(){
   const fmt=$('#pt-format').value,vault=fmt==='backup',csv=fmt==='csv';
   $('#pt-export-dates').hidden=vault;$('#pt-from').disabled=$('#pt-to').disabled=vault;
   const from=vault?dates[0]:$('#pt-from').value,to=vault?dates.at(-1):$('#pt-to').value,inRange=d=>vault||d.date>=from&&d.date<=to;
   form.querySelector('.pt-dim').textContent=vault?L('All days with wearable data','全部穿戴记录天数'):L('Selected days with records','选中有数据的天数');
   const grid=ix.grid.filter(inRange),ev=$('#pt-titles').checked&&!csv?data.events.filter(inRange):[];
   $('#pt-total').textContent=num(grid.length);
   $('#pt-span').textContent=vault&&!from?L('Entire local profile','完整本机档案'):from>to?L('Check the date range','请检查日期顺序'):from+' — '+to;
   $('#pt-format-purpose').innerHTML=vault?`<p>${L('All dates, events and Pip progress. Your nickname is visible in the file.','包含所有日期、生活事件和啵芽进度。文件中的档案昵称可见。')}</p><p>${L('On the new device, open Local profiles → Restore backup. Use your original password and a new nickname.','换设备后打开「本机档案 → 恢复备份」，用原密码和新昵称恢复。')}</p>`:`<p>${csv?L('Re-import records into PulseTrust. Events and rewards are excluded.','可重新导入 PulseTrust。仅含穿戴记录，不含生活事件和宠物。'):L('A daily summary for analysis. It cannot restore a profile.','供分析的每日汇总，无法恢复档案。')}</p><p>${account?L('Use an encrypted .ptvault backup for your full profile.','完整档案请用上方的 .ptvault 加密备份。'):L('Sample files are marked as synthetic.','导出的示例文件会标明为模拟数据。')}</p>`;
   $('#pt-opt').hidden=csv||vault;$('#pt-save').disabled=!vault&&(!from||!to||from>to||!grid.length&&!ev.length);
   form.querySelector('.pt-note').hidden=vault;
   $('#pt-save').textContent=(vault?L('Download encrypted backup','下载加密备份'):L('Download','下载文件'))+' ↓';
   const days=grid.slice(-50);
   $('.pt-sample-label').textContent=days.length?L('Metrics per day · last '+days.length+' recorded days','每日指标数 · 最近 '+days.length+' 个记录日'):'';
   $('#pt-sample').innerHTML=days.map(d=>`<span title="${d.date} · ${Object.keys(d.values).length}" style="height:${100*Object.keys(d.values).length/metrics().length}%"></span>`).join('');
   return {grid,ev,csv,inRange,from,to,vault}
 }
 form.oninput=collect;collect();
 form.onsubmit=async e=>{
   e.preventDefault();const owner=account;
   if(!await currentForExport(owner)||!form.isConnected)return;const {grid,ev,csv,inRange,from,to,vault}=collect();
   if(vault){download('PulseTrust.ptvault',JSON.stringify(owner.box));return}
   if(!grid.length&&!ev.length)return;
   const fname='PulseTrust-'+(account?'':'DEMO-')+from+'-'+to;
   if(csv){
     const parts=T.csv(data.records.filter(inRange),{synthetic:!account});
     if(parts.length===1)download(fname+'.csv',parts[0].blob);
     else{
       const tag=i=>String(i+1).padStart(2,'0')+'-of-'+String(parts.length).padStart(2,'0');
       panel(L('Download in parts','分卷下载'),`<p>${L('Each file can be imported on its own. Download all parts to keep this date range.','每卷可独立导入。请逐个下载，保留全部记录。')}</p>
         <div class="pt-parts">${parts.map((part,i)=>`<button type="button" class="secondary" data-part="${i}">${i+1} / ${parts.length} · ${num(part.count)} ${L('records','条记录')} <span>↓</span></button>`).join('')}</div>`);
       dialog.querySelectorAll('[data-part]').forEach(btn=>btn.onclick=async()=>{
         if(!await currentForExport(owner)||!btn.isConnected)return;
         const i=+btn.dataset.part;
         download(fname+'-'+tag(i)+'.csv',parts[i].blob);
         btn.querySelector('span').textContent='✓'
       })
     }
   }else{
     download(fname+'.json',JSON.stringify({format:'PulseTrust Daily 1',synthetic:!account,from,to,units:{steps:'steps',rest:'bpm',hr:'bpm',sleep:'min',workout:'min',hrv:'ms',spo2:'%'},missing:'omitted',aggregation:'steps max over source totals and interval sums, durations merged, readings sample mean',days:grid.map(d=>({date:d.date,...d.values})),...(ev.length?{events:ev.map(({date,title})=>({date,title}))}:{})},null,2),'application/json')
   }
 }
}


// A single modal for intentional file operations and explicit profile actions.
let token=0,busy=false;
function close(){
 token++;busy=false;dialog.close();dialog.replaceChildren();dialog.onsubmit=null;dialog.onclick=null
}
dialog.oncancel=e=>{e.preventDefault();if(!busy)close()};
function message(err){
 const dict={
    exists:L('Choose a different profile name.','档案名已被使用。'),
    conflict:L('This profile changed. Lock and open it again.','档案已变化，请锁定后重新打开。'),
    password:L('Incorrect password or damaged backup.','密码不正确或备份损坏。'),
    file:L('Choose a PulseTrust encrypted backup.','请选择 PulseTrust 加密备份。'),
    'vault-size':L('This archive would exceed the encrypted backup limit. Choose fewer dates or a new profile.','档案将超过加密备份的大小限制。请缩小日期范围，或另建档案。'),
    shape:L('Invalid archive or more than 600,000 records.','档案内容异常或已超出 60 万条上限。'),
    mismatch:L('Passwords do not match.','两次输入的密码不一致。'),
    unavailable:L('Local storage unavailable. Try a regular Chrome window.','本地存储不可用。请尝试普通 Chrome 窗口。')
 };
 return err.healthInput?err.message:dict[err.message]||dict.unavailable
}
function panel(heading,body,submit,fn){
 const id=++token;busy=false;
 const flow=body.includes('class="pt-progress"');
 dialog.classList.toggle('pt-flow',flow);
 dialog.innerHTML=`<form><div class="pt-pophead"><h3 id="pt-modal-title">${heading}</h3>${action('close','×','pt-step')}</div>${flow?'<div class="pt-scroll">':''}${body}<p class="pt-error" role="alert"></p>${flow?'</div>':''}${submit?`<button class="primary" type="submit">${submit}</button>`:''}</form>`;
 dialog.setAttribute('aria-labelledby','pt-modal-title');
 dialog.querySelector('[data-do=close]').setAttribute('aria-label',L('Close','关闭'));
 dialog.onclick=e=>{if(busy)return;const action=e.target.closest('[data-do]')?.dataset.do;if(action==='close')close();else if(action)act(action)};
 dialog.onsubmit=async e=>{
   e.preventDefault();if(!fn||busy)return;
   const form=e.target;busy=true;form.classList.add('pt-busy');form.querySelector('.pt-error').textContent='';
   try{await fn()}catch(err){if(id===token){const alert=form.querySelector('.pt-error');alert.textContent=message(err);alert.scrollIntoView({block:'nearest'})}}
   finally{if(id===token){busy=false;form.classList.remove('pt-busy')}}
 };
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 return id
}
const pwd=(label,id='pt-pass',current=false)=>`<label>${label}<input type="password" id="${id}" minlength="10" maxlength="256" required autocomplete="${current?'current-password':'new-password'}"></label>`;
const alias=()=>`<label>${L('Profile nickname · visible on this device','档案昵称 · 本机可见')}<input type="text" id="pt-alias" required maxlength="36" pattern=".*\\S.*" autocomplete="off"></label>`;
function switchTo(session,imported=null,prior=null){
 undo=session&&prior?{data:prior,rev:session.box.rev}:null;
 receipt=imported;reviewSpan=7;
 if(session)knownProfile=true;
 close();account=session;data=session?session.data:S.demo();ix=S.index(data);date=imported?.end||ix.end;year=0;metric=imported?.latest||metrics()[0]||'steps';eventIdx=data.events.length-1;last='';go('archive')
}
async function currentForExport(owner){
 if(!owner)return !account;
 try{
   const current=await S.current(owner.box);
   if(owner!==account)return false;
   if(current)return true;
   panel(L('Reopen your profile','需要重新解锁'),`<p class="pt-stale" role="alert">${L('This profile changed or was removed in another tab. No file was downloaded. Reopen the latest saved version first.','其他页面已修改或删除了这个档案。此次未下载文件，请先重新打开最新档案。')}</p>
     ${action('reopen',L('Open local profiles','打开本机档案'),'primary')}`)
 }catch(err){panel(L('Export paused','导出暂停'),esc(message(err)))}
 return false
}
async function backup(){
 const owner=account;
 if(owner&&await currentForExport(owner))download('PulseTrust.ptvault',JSON.stringify(owner.box))
}
async function profiles(preferred){
 if(account){
  panel(esc(account.box.alias),`<p>${L('Only in this browser. Back up before clearing browser data or moving to another device.','仅存于当前浏览器。清理浏览器或更换设备前，请先下载加密备份。')}</p>
  ${action('lock',L('Lock & return to demo','锁定并返回演示'),'primary')}${action('backup',L('Download encrypted backup','下载加密备份'))}${action('erase',L('Delete local profile','删除本机档案'),'pt-link')}`);return
 }
 const id=panel(L('Local profiles','本机档案'),`<p>${L('Checking this browser…','正在读取本地档案…')}</p>`);
 try{
   const list=await S.list();if(id!==token)return;
   panel(L('Local profiles','本机档案'),`${list.length?`<label>${L('Profile','选择档案')}<select id="pt-profiles">${options(list.map(r=>[r.id,r.alias]),preferred)}</select></label>${pwd(L('Password','密码'),'pt-pass',true)}`:`<p>${L('Create a private archive in this browser, or restore an encrypted backup.','在当前浏览器创建个人档案，或从加密备份恢复。')}</p>`}
   <div class="pt-row">${action('new',L('New profile','新建档案'),list.length?'secondary':'primary')}${action('restore',L('Restore backup','恢复备份'))}</div>`,list.length?L('Unlock','解锁'):'',async()=>switchTo(await S.load($('#pt-profiles').value,$('#pt-pass').value)))
 }catch(e){if(id===token)panel(L('Local profiles','本机档案'),esc(message(e)))}
}
function create(next=S.empty(),restore=false,imported=null){
 panel(restore?L('Restore a copy','恢复为新档案'):L('New local profile','新建本机档案'),`
 ${imported?indicator(2):''}${restore?`<input id="pt-box" type="file" accept=".ptvault" required>`:''}${alias()}
 ${pwd(restore?L('Backup password','备份密码'):L('Password · 10+ characters','密码 · 至少 10 个字符'),'pt-pass',restore)}
 ${restore?'':pwd(L('Repeat password','再次输入密码'),'pt-check')}
 <p>${L('Local only. Lost passwords cannot be recovered. Download an encrypted backup before clearing browser data.','只在当前浏览器保存，密码无法找回。清理浏览器前请下载加密备份。')}</p>`,restore?L('Restore','恢复'):L('Create & save','创建并保存'),async()=>{
  const p=$('#pt-pass').value;
  if(restore){
   const f=$('#pt-box').files[0];if(f.size>220000000)throw Error('file');
   let box;try{box=JSON.parse(await f.text())}catch{throw Error('file')}
   next=(await S.open(box,p)).data
  }else if(p!==$('#pt-check').value)throw Error('mismatch');
  switchTo(await S.create($('#pt-alias').value,p,next),imported,imported?S.empty():null)
 })
}
async function persist(next,step){
 if(changing)throw Error('conflict');
 if(account){account=await S.update(account,next);data=account.data}
 else data=next;
 undo=null;ix=S.index(data);close();last='';header(step,lang);if(page!==step)go(step);else render()
}
function offerUnlock(resume){
 if(account)return;
 const button=dialog.querySelector('[data-do=unlock-import]');
 if(!button)return;
 const id=token;
 S.list().then(list=>{
   if(!list.length||id!==token)return;
   button.hidden=false;
   button.onclick=()=>{
     if(busy)return;
     panel(L('Add to an existing profile','追加至本机档案'),
       `<label>${L('Profile','选择档案')}<select id="pt-profiles">${options(list.map(r=>[r.id,r.alias]))}</select></label>${pwd(L('Password','密码'),'pt-pass',true)}`,
       L('Unlock & continue','解锁并继续'),async()=>{
         const next=await S.load($('#pt-profiles').value,$('#pt-pass').value);
         switchTo(next);resume()
       })
   }
 }).catch(()=>{})
}
const unlockBtn=()=>account?'':`<button type="button" class="pt-quick" data-do="unlock-import" hidden>${L('Unlock an existing profile','解锁已有档案并追加')} ↗</button>`;
const indicator=step=>`<div class="pt-progress" aria-label="${L('Import steps','导入进度')}">${[L('Select file','选文件'),L('Preview','预览'),L('Save','保存')].map((s,i)=>`<span ${i===step?'aria-current="step"':''} class="${i<=step?'reached':''}">${i<step?'✓':i+1} ${s}</span>`).join('')}</div>`;
// Same 14 synthetic nights as the film. Parse from CSV in memory, never persist.
function practiceFile(){
 const rows=['Cycle start time,Resting heart rate (bpm),Blood oxygen %,Sleep onset,Wake onset,Asleep duration (min)'];
 const day=n=>'2026-05-'+String(n).padStart(2,'0');
 for(let i=0;i<14;i++){
   const start=day(i+7)+' 23:00:00';
   rows.push([start,61+i%5,97+i%3,start,day(i+8)+' 07:00:00',430+i%6*7].join(','))
 }
 return new File([rows.join('\n')+'\n'],'physiological_cycles.csv',{type:'text/csv'})
}
function imports(chosen=''){
 const guide=WearableGuide(L);
 const importToken=panel(L('Import wearable data','导入设备数据'),`${indicator(0)}
 <button type="button" id="pt-try-whoop">${L('Try synthetic WHOOP sample','试用 WHOOP 合成示例')}${icon('arr')}</button>
 ${guide.markup}
 <label class="pt-drop">
   <input required id="pt-file" type="file" accept=".zip,.xml,.fit,.csv" aria-label="${L('Choose a wearable file','选择穿戴设备文件')}">
   <b>${L('Drop a file or tap to browse','将文件拖到这里，或点击选择')}</b>
   <span>ZIP · XML · FIT · CSV</span>
 </label>
 <details class="pt-dates"><summary>${L('Filter dates · optional','限定日期范围 · 可选')}</summary><div class="pt-row"><label>${L('From','起始')}${dateInput('pt-since','',false)}</label><label>${L('To','结束')}${dateInput('pt-until','',false)}</label></div></details>
 <div class="pt-local">${lockIcon()}${account?esc(account.box.alias)+' · '+L('Local only','仅在本机保存'):L('Processed locally','仅在本机处理')}${unlockBtn()}${!account&&page==='archive'?action('insights',L('Sample weekly review','查看示例周报'),'pt-quick pt-demo-shortcut'):''}</div>
 <progress hidden id="pt-progress" max="1"></progress>`,L('Preview records','预览记录')+icon('arr'),async()=>{
   const progress=$('#pt-progress');progress.hidden=false;
   const file=$('#pt-file').files[0];
   let batch;
   try{batch=await HealthImport.parse(file,lang,v=>progress.value=v,{from:$('#pt-since').value,to:$('#pt-until').value,preview:true})}finally{progress.hidden=true}
   batch.label=file.name;preview(batch,chosen)
 });
 const input=$('#pt-file'),label=input.parentElement,submit=dialog.querySelector('[type=submit]');
 const extensions={apple:'ZIP · XML',garmin:'CSV · FIT · ZIP',whoop:'ZIP · CSV',oura:'ZIP · CSV',other:'CSV'};
 const hints=()=>extensions[chosen]||'ZIP · XML · FIT · CSV';
 guide.bind(dialog,chosen,id=>{chosen=id;if(!input.files.length)label.querySelector('span').textContent=hints()});
 const practice=$('#pt-try-whoop');
 practice.onclick=async()=>{
   if(busy||input.files.length)return;
   const form=input.form;busy=true;form.classList.add('pt-busy');
   try{
     const file=practiceFile(),batch=await HealthImport.parse(file,lang,()=>{},{preview:true});
     if(importToken===token){
       batch.label=file.name;
       preview(batch,'whoop',{},'',true)
     }
   }catch(err){
     if(importToken===token)form.querySelector('.pt-error').textContent=message(err)
   }finally{
     if(importToken===token){busy=false;form.classList.remove('pt-busy')}
   }
 };
 const idle=L('Choose device file','选择设备文件')+icon('arr');
 const activeLabel=submit.innerHTML;
 submit.innerHTML=idle;
 submit.onclick=e=>{if(!input.files.length){e.preventDefault();if(!busy)input.click()}};
 input.onchange=()=>{
   const file=input.files[0];
   label.querySelector('b').textContent=file?.name||L('Drop a file or tap to browse','将文件拖到这里，或点击选择');
   label.querySelector('span').textContent=file?L('Choose another file','点击更换文件'):hints();
   label.classList.toggle('picked',!!file);practice.hidden=!!file;
   if(file)label.scrollIntoView({block:'nearest'});
   dialog.querySelector('.pt-error').textContent='';submit.innerHTML=file?activeLabel:idle;
   const demo=dialog.querySelector('.pt-demo-shortcut');if(demo)demo.hidden=!!file
 };
 input.ondragenter=()=>label.classList.add('over');input.ondragleave=input.ondrop=()=>label.classList.remove('over');
 offerUnlock(()=>{
   if(input.files.length){
     const from=input.form.querySelector('#pt-since').value,to=input.form.querySelector('#pt-until').value;
     imports(chosen);
     $('#pt-file').files=input.files;$('#pt-file').onchange();
     $('#pt-since').value=from;$('#pt-until').value=to;
   }else imports(chosen)
 })
}
function preview(batch,chosen,settings={},focus='',practice=false){
 const position=focus?dialog.querySelector('.pt-scroll')?.scrollTop||0:0;
 const another=action('import',L('Choose another file','重新选文件'),'pt-link');
 const retry=()=>{dialog.querySelector('[data-do=import]').onclick=e=>{e.stopPropagation();if(!busy)imports(chosen)}};
 if(batch.synthetic){
   panel(L('Sample file detected','这是示例文件'),`${indicator(1)}<p class="pt-sample-warning">${L('These records are for practice. They will stay out of your personal archive and earn no coins. Replace the example rows with your own data to import.','演示记录不会写入个人档案，也不会获得金币。导入前请把模板中的示例行换成自己的数据。')}</p>
     <div class="pt-row">${another}${!account?action('insights',L('View sample review','看示例回顾'),'primary'):''}</div>`);
   retry();return
 }
 const prepared=T.prepare(batch,settings),{records,reasons,skipped,floating,ratios}=prepared;
 const prior=account&&!practice?data:S.empty(),owner=account;
 const legacy=T.align(prior,records,settings.legacy);
 const result=S.merge(legacy.data,legacy.blocked?[]:records,settings.policy);
 const ready=!legacy.blocked&&!prepared.blocked&&!result.unresolved;
 const target=records.length?records:batch.records;
 let first=target[0].date,end=first,latest=target[0].metric;
 const sample=new Map();
 for(const r of target){
   if(first>r.date)first=r.date;
   if(end<r.date){end=r.date;latest=r.metric}
   if(!sample.has(r.metric)||sample.get(r.metric).date<r.date)sample.set(r.metric,r);
 }
 const {added,updated,duplicates,conflicts}=result,aligned=legacy.blocked?0:legacy.count,changed=added+updated+aligned>0;
 const bonus=ready&&!practice?G.addImport(result):0;
 const summary={added,updated,first,end,bonus,latest,aligned};
 const counts=[[L('New records','新增记录'),added],[L('Duplicates','重复记录'),duplicates],[L('Skipped / outside dates','跳过 / 日期范围外'),skipped+' / '+batch.filtered]];
 const reasonLabels={metric:L('Unsupported metric','未支持的指标'),time:L('Invalid time or date','日期或时间无效'),duration:L('Minutes exceed the time interval. Check start and end times.','时长与起止时间不符，请检查分钟数和时间。'),value:L('Invalid value or unit','数值或单位错误'),columns:L('Column mismatch','列数不符'),other:L('Unsupported or incomplete entry','不支持或内容不完整'),oxygen:L('SpO₂ values at or below 1 excluded','未计入的血氧小数'),steps:L('Invalid step interval or type','步数类型或时段无效')};
 const why=Object.entries(reasons).map(([k,n])=>`<p>${num(n)} · ${reasonLabels[k]||reasonLabels.other}</p>`).join('');
 const prompt=(key,label,values,choice)=>`<label>${label}<select id="pt-${key}" data-setting="${key}">${options(values,choice)}</select></label>`;
 const zones=()=>[['local',L('This device','本机时区')+' · '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'')],...Array.from({length:105},(_,i)=>{const m=-720+i*15;return [String(m),'UTC'+T.offset(m)]})];
 const stepTypes=[['interval',L('Intervals · add each increase','分时增量 · 按时段累加')],['total',L('Daily totals · keep one per day','累计总数 · 每天保留一个值')]];
 if(prepared.needsStepType)stepTypes.unshift(['',L('Choose how to count steps','请选择步数计法')]);
 const choices=[
   floating?prompt('zone',L(num(floating)+' records without a time zone',num(floating)+(practice?' 条记录缺少时区，按以下时区预览':' 条记录缺少时区，按以下时区保存')),zones(),settings.zone||'local'):'',
   legacy.count?`<div class="pt-clashes"><p>${esc(legacy.example.source)} · ${legacy.example.date}${legacy.count>1?' …':''}</p>
     ${prompt('legacy',L('Check for duplicates. Choose the original time zone for '+num(legacy.count)+(legacy.count===1?' older record.':' older records.'),num(legacy.count)+' 条旧记录可能重叠。请选择它们原来的时区以核对重复项。'),[['',L('Choose original time zone','选择旧记录所在时区')],...zones()],settings.legacy||'')}
     ${legacy.invalid?`<p role="alert">${L('That zone does not fit these times. Check the original offset.','该时区与旧记录的时间不符，请核对当时的时差。')}</p>`:''}</div>`:'',
   batch.implicitSteps?prompt('steps',L('Timed step entries without a type','带时间的步数未标明类型'),stepTypes,settings.steps||(prepared.needsStepType?'':'interval')):'',
   ratios?prompt('oxygen',L(num(ratios)+' SpO₂ values ≤ 1. Check their units.',num(ratios)+' 条血氧读数 ≤ 1，请确认单位'),[['',L('Choose how to handle','请选择处理方式')],['convert',L('Convert fractions · 0.98 → 98%','比例换算 · 0.98 → 98%')],['skip',L('Skip these entries','跳过这些读数')]],settings.oxygen||''):'',
   conflicts.length?`<div class="pt-clashes"><p>${L(num(conflicts.length)+(conflicts.length===1?' conflict':' conflicts'),num(conflicts.length)+' 组记录数值不一致')}</p>${conflicts.slice(0,3).map(c=>`<p>${esc(c.first.source)} · ${c.first.date} · ${c.first.metric==='steps'?name('steps'):L('Avg. HR','平均心率')} <strong>${num(c.first.avgHr??c.first.value)} / ${num(c.last.avgHr??c.last.value)}</strong></p>`).join('')}${conflicts.length>3?`<p>${L('Showing the first 3. Your choice applies to all conflicts.','仅列前三组。选择将应用于本批全部冲突。')}</p>`:''}
     ${prompt('policy',L('Which values should be kept?','冲突时保留哪一条？'),[['',L('Choose before saving','保存前请选择')],['first',L('Existing or first in file','原记录或文件首条')],['last',L('Last in this file','此次文件最后一条')]],settings.policy||'')}</div>`:''
 ].join('');
 const title=!ready?L('Check these records','有记录需要核对'):changed?L('Review your import','核对导入记录'):L('Already saved','记录已收录');
 const expected={apple:'Apple',garmin:'Garmin',oura:'Oura',whoop:'WHOOP',other:'CSV'}[chosen];
 const warn=expected&&!batch.format.startsWith(expected);
 const format=(practice?L('Synthetic · ','合成示例 · '):'')+esc(batch.format);
 const units=r=>r.metric==='sleep'?L('min','分钟'):unit(r.metric);
 // Use the actual merged days, including any existing values and the selected policy.
 const previewRows=ready?result.data.records.filter(r=>sample.get(r.metric)?.date===r.date):[];
 const days=S.index({...S.empty(),records:previewRows});
 const sampleRows=[];
 for(const [metric,r] of sample){
   const d=days.map.get(r.date),value=d?.values[metric];
   if(value==null)continue;
   const names=[...new Set(d.groups[metric].map(x=>x.source))];
   sampleRows.push({...r,value,source:names.length===1?names[0]:num(names.length)+L(' sources',' 个来源')})
 }
 const row=r=>`<div class="pt-reading"><span>${name(r.metric)} · ${r.date}<small>${esc(r.source)}</small></span><strong>${num(r.value)} ${units(r)}</strong></div>`;
 const sampleNote=()=>{
   const map=S.index(result.data).map;
   const a=map.get('2026-05-13')?.values.sleep,b=map.get('2026-05-20')?.values.sleep;
   const diff=Number.isFinite(a)&&Number.isFinite(b)?L(`May 13 → 20: ${a} → ${b} min of sleep. `,`5 月 13 日 → 20 日，睡眠从 ${a} 分钟变为 ${b} 分钟。`):'';
   return diff+L('Preview only. No records saved or coins earned.','仅供预览，不写入档案或发放金币。')
 };
 panel(title,`${indicator(1)}
   <div class="pt-source"><b title="${esc(batch.label)}">${format}</b><span>${first===end?end:first+' — '+end}</span></div>
   ${warn?`<p class="pt-caution">${L('You selected '+expected+'. File contents match '+batch.format+'.','你选择了 '+expected+'，文件内容识别为 '+batch.format+'。')}</p>`:''}
   ${choices?`<div class="pt-choices">${choices}</div>`:''}
   ${skipped?`<div class="pt-caution" role="status">${why}</div>`:''}
   <div class="pt-formats">${legacy.blocked?`<p>${L('Check times first','等待时区确认')}<b>—</b></p>`:counts.map(([l,v])=>`<p>${l}<b>${typeof v==='number'?num(v):v}</b></p>`).join('')}${updated?`<p>${L('Existing records updated','将更新已有记录')}<b>${num(updated)}</b></p>`:''}</div>
   ${sampleRows.length?`<div class="pt-peek"><small>${L('After import · latest day per metric','导入后 · 各指标最近一天的汇总')}</small>${row(sampleRows[0])}${sampleRows.length>1?`<details><summary>${L('Preview all ','预览全部 ')}${num(sampleRows.length)} ${L('metrics','项指标')}</summary>${sampleRows.slice(1).map(row).join('')}</details>`:''}</div>`:''}
   ${bonus?`<p class="pip-import">+${bonus} ${L('coins for Pip after saving · once per day','啵芽金币 · 保存后领取，每天一次')}</p>`:''}
   <p>${practice?sampleNote():!ready?(records.length||ratios&&!settings.oxygen?L('Resolve the choices above before saving.','请先确认上面的选项，再保存。'):L('No usable records. Check the file or choose another.','没有可保存的记录，请核对数据或更换文件。')):account?(changed?L('Save to ','将保存至 ')+esc(account.box.alias):L('No new records. Duplicates will be skipped.','没有新数据，重复记录将自动跳过。')):L('Save to a private profile. Demo data stays separate.','将记录保存在本机加密档案，演示数据不会混入。')}</p>
   <div class="pt-row">${another}${practice?'':unlockBtn()}</div>`,practice?L('Close sample','关闭示例'):account?(changed||!ready?L('Confirm & save','确认保存'):L('View archive','查看档案')):L('Set up a new profile','新建档案并导入'),async()=>{
     if(practice)return close();
     if(!ready)return;
     if(owner!==account||changing)throw Error('conflict');
     if(!account)return create(result.data,false,summary);
     const saved=changed||duplicates?await S.update(account,result.data):account;
     switchTo(saved,summary,changed?prior:null)
   });
 dialog.querySelector('[type=submit]').disabled=!practice&&!ready;
 retry();
 dialog.querySelectorAll('[data-setting]').forEach(el=>el.onchange=()=>{
   if(busy)return;
   const key=el.dataset.setting,opts={...settings,[key]:el.value};
   if(key!=='policy')delete opts.policy;
   preview(batch,chosen,opts,key,practice)
 });
 if(focus){
   dialog.querySelector('.pt-scroll').scrollTop=position;
   dialog.querySelector('#pt-'+focus)?.focus({preventScroll:true});
 }
 if(!practice)offerUnlock(()=>{const opts={...settings};delete opts.policy;preview(batch,chosen,opts)})
}
function act(key){
 if(active(key)){go(key);return}
 switch(key){
   case 'undo':{
     if(!undo||undo.rev!==account?.box.rev)return;
     const old=undo,owner=account;
     return panel(L('Undo this import?','撤销本次导入？'),`<p>${L('Return this profile to the point before your last import, including its coins. The profile stays on this device.','档案内容和金币将恢复至本次导入前。本机档案会保留。')}</p>`,L('Undo import','确认撤销'),async()=>{
       if(changing||old!==undo||owner!==account)throw Error('conflict');
       const saved=await S.update(owner,old.data);
       switchTo(saved);
       const anchor=root.querySelector('.pt-status');
       if(anchor)anchor.insertAdjacentHTML('afterend',`<p class="pt-reverted" role="status">✓ ${L('Import undone.','已撤销本次导入。')}</p>`)
     })
   }
   case 'dismiss':undo=null;receipt=null;root.querySelector('.pt-receipt')?.remove();return;
   case 'account':return profiles();
   case 'reopen':{const id=account?.box.id;switchTo(null);return profiles(id)}
   case 'import':return imports();
   case 'new':return create();
   case 'restore':return create(S.empty(),true);
   case 'lock':return switchTo(null);
   case 'erase':return panel(L('Delete local profile?','删除本机档案？'),`<p>${esc(account.box.alias)} · ${L('Permanent. Save a backup first.','删除后无法撤销，请先备份。')}</p>${pwd(L('Enter password to confirm','输入密码确认'),'pt-pass',true)}`,L('Delete permanently','确认删除'),async()=>{await S.open(account.box,$('#pt-pass').value);await S.remove(account);switchTo(null)});
   case 'backup':return backup();
   case 'sample':return download('PulseTrust-Synthetic.csv',HealthImport.example,'text/csv');
   case 'event':return panel(L('New event','记一件事'),`<label>${L('Event','事件')}<input id="pt-title" required type="text" maxlength="120" pattern=".*\\S.*" placeholder="${L('New watch, travel, first race…','换了手表、旅行、第一次比赛…')}"></label><label>${L('Date','日期')}${dateInput('pt-when',date)}</label>${account?'':`<p>${L('Temporary demo. Use a local profile to keep personal events.','仅在本次演示中保留，记录私人事件请先创建本机档案。')}</p>`}`,L('Add event','添加事件'),async()=>{
     const ev={title:$('#pt-title').value.trim(),date:$('#pt-when').value};
     if(!S.valid(ev.date)||!ev.title)throw Error('shape');
     eventIdx=data.events.length;await persist({...data,events:[...data.events,ev]},'events')
   });
   case 'forget':return panel(L('Remove this event?','移除这条事件？'),`<p>${esc(eventName(data.events[eventIdx]))}</p>`,L('Remove','移除'),async()=>{
     const events=data.events.filter((e,i)=>i!==eventIdx);eventIdx=Math.max(0,eventIdx-1);await persist({...data,events},'events')
   })
 }
}
$('.vault').onclick=()=>profiles();
$('#modelSources').onclick=()=>panel(L('Inside the model','拆解依据'),`
<p>${L('The display, battery and board illustrate a typical smartwatch. The layout, markings, traces and unfolding motion are illustrative.','屏幕、电池和主板参考智能手表实物。部件位置、标识、走线和展开动作均为教学示意。')}</p>
<p>${L('The skin-facing module uses the Empatica E4 specification: two green LEDs, two red LEDs and two photodiodes. It flips for inspection.','贴肤光学面按 Empatica E4 规格展示两颗绿光 LED、两颗红光 LED 和两枚光电二极管，展开时翻面便于观察。')}</p>
<p>${L('The pulse waveform is a research recording. The heart icon follows the estimated 8-second rate. The reference beat marks come from a chest ECG.','脉搏波取自公开研究记录。心形图标按 8 秒估算心率匀速跳动，揭晓页的参考心搏标线来自胸部心电。')}</p>
<div class="pt-row"><a class="pt-link" href="https://box.empatica.com/documentation/20141119_E4_TechSpecs.pdf" target="_blank" rel="noreferrer">Empatica E4 ↗</a><a class="pt-link" href="https://www.ifixit.com/Teardown/Apple+Watch+Series+4+Teardown/113044" target="_blank" rel="noreferrer">iFixit ↗</a></div>`);
root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.date&&S.valid(b.dataset.date)){date=b.dataset.date;year=+date.slice(0,4);if(page==='history')render();else go('history')}
 else if(b.dataset.metric){metric=b.dataset.metric;render()}
 else act(b.dataset.do)
};
addEventListener('pagehide',()=>{if(typeof endView==='function')endView();endView=null;close();undo=null;if(account){account=null;receipt=null;reviewSpan=7;metric='steps';data=S.demo();ix=S.index(data);date=ix.end;year=0;eventIdx=2;last='';header(page,lang);root.replaceChildren()}});
addEventListener('pageshow',e=>{if(e.persisted){header(page,lang);render()}});
// Do not show demo readings at the URL of a private page after a reload or lock.
// A boolean on the history entry is sufficient. No profile names or values go into the URL.
function route(h){
 if(!active(h))return h;
 const previous=!!history.state?.ptPersonal;
 if(previous&&!account){
   history.replaceState(null,'','#archive');
   return 'archive'
 }
 if(account&&!previous)history.replaceState({ptPersonal:true},'');
 return h
}
return {header,title,active,route,show(h,l){
 const keep=h==='export'&&last.startsWith('export')&&last!==h+l&&root.querySelector('.pt-export');
 const choices=keep?['pt-format','pt-from','pt-to','pt-titles'].map(id=>[id,$('#'+id).value,$('#'+id).checked]):null;
 page=h;lang=l;
 if(last!==h+l){
   if(dialog.open&&!busy)close();
   render();last=h+l;
   if(choices&&root.querySelector('.pt-export')){
     for(const [id,value,tick] of choices){
       const el=$('#'+id);
       if(el.type==='checkbox')el.checked=tick;else el.value=value
     }
     root.querySelector('.pt-export').dispatchEvent(new Event('input'))
   }
 }
}}
};

