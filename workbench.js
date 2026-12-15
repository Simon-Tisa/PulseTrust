/* PulseTrust / Offline replay, policy sandbox and review sheet. */
window.PulseWorkbench = function(outer) {
  'use strict';
  const $=s=>document.querySelector(s), ui=$('#work'), V=window.PulseValidation, IO=window.PulseImport;
  const built=window.PULSE_COHORT, demo=V.sessions(built.subjects), p={...V.defaults};
  let list=demo, src=built, lang='en', page='', s=demo.find(x=>x.id==='S10'&&x.act===4)||demo[0], pos=0;
  let lastLocalPage='arena',invalidTargets={};
  let scope=0, perPerson=[], peoplePage=0, savedLocal=null, savedDemo=null;
  const sessionKey='PulseTrust:local-work:'+location.pathname;
  // Only flag that a local work session existed. Never store the source or filename.
  let expired=false;
  try{expired=sessionStorage.getItem(sessionKey)==='active'}catch{}
  function flagLocal(on){
    expired=false;
    try{if(on)sessionStorage.setItem(sessionKey,'active');else sessionStorage.removeItem(sessionKey)}catch{}
  }
  const local=()=>src!==built;
  const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const dataset=()=>local()?src.ref:'PPG-DaLiA';
  const scopeID=()=>scope?actN[0][scope].toLowerCase().replace(/ /g,'-'):'all';
  const displaySource=()=>local()?t('Local CSV','本地 CSV')+' · '+src.ref:t('Sample · PPG-DaLiA','示例 · PPG-DaLiA');
  async function fileRef(subjects){
    // Stable across a windows CSV round trip. Omit private filenames in reports.
    const bytes=new TextEncoder().encode(IO.encode(subjects));
    if(window.crypto?.subtle){
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      return 'L-'+Array.from(new Uint8Array(hash,0,5),b=>b.toString(16).padStart(2,'0')).join('');
    }
    let h=2166136261;
    for(const b of bytes)h=Math.imul(h^b,16777619);
    return 'F-'+(h>>>0).toString(16).padStart(8,'0');
  }
  let results, summary, timer=0, rate=4, dialog, version=2, focusEvent=false;
  const actN=[['Transition','Reading','Stairs','Table soccer','Cycling','Driving','Lunch','Walking','Desk work'],
              ['过渡','静坐阅读','上下楼梯','桌上足球','骑行','驾车','午餐','步行','办公']];
  const aName=id=>actN[lang==='zh'?1:0][id], t=(en,cn)=>lang==='zh'?cn:en;
  const active=h=>['arena','decide','report'].includes(h);
  const num=x=>x.toLocaleString('en-US'), fmt=(v,d=1)=>v===null?'—':v.toFixed(d);
  const time=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
  const dText=n=>n<60?n+' s':time(n);
  const arrow='<svg><use href="#arr"/></svg>';
  const cog='<svg viewBox="0 0 24 24"><path d="M12 16V3M7 8l5-5 5 5M4 15v5h16v-5"/></svg>';
  const download='<svg viewBox="0 0 24 24"><path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>';
  const kind=k=>({false:t('False alert','误报'),hit:t('Matched','命中'),repeat:t('Repeat','重复提醒'),miss:t('Missed','漏报'),held:t('Withheld','暂缓显示'),quiet:t('No alert','无提醒')})[k];
  const dirText=d=>d===-1?t('Below zone','低于区间'):d===1?t('Above zone','高于区间'):t('In zone','区间内');
  const name=v=>'V'+v+(src!==built?'':' · '+(v===1?t('Spectral peak','频谱峰值'):t('Motion tracker','运动抑制追踪')));
  function sample(at=3040) {
    pos=Math.max(0,s.rows.findIndex(r=>r[0]===at));
  }
  sample();
  function snapshot(){
    return {src,list,s,pos,scope,mapPerson,version,reportAxis,reportVersion,reportPage,peoplePage,detailsOpen,rulesOpen,invalidTargets:{...invalidTargets},params:{...p}};
  }
  function activate(data){
    pause();
    ({src,list,s,pos,scope,mapPerson='',version,reportAxis,reportVersion,reportPage,peoplePage}=data);
    Object.assign(p,data.params);invalidTargets={...data.invalidTargets};
    guidedReplay=false;focusEvent=false;detailsOpen=!!data.detailsOpen;rulesOpen=!!data.rulesOpen;
    if(!local())outer.gate(p.gate);
  }
  function fromLab(at,cut){
    if(local()||expired){guidedReplay=local();return}
    scope=0;mapPerson='';reportPage=0;peoplePage=0;
    s=demo.find(d=>d.id==='S10'&&d.rows[0][0]<=at&&d.rows.at(-1)[0]>=at)||demo[0];
    sample(at);p.gate=cut;focusEvent=false;
  }
  function switchData(){
    if(local()){
      savedLocal=snapshot();activate(savedDemo);
    }else if(savedLocal){
      savedDemo=snapshot();activate(savedLocal);savedLocal=null;
    }
    render()
  }
  function unload(){
    if(local())activate(savedDemo);
    savedLocal=null;savedDemo=null;flagLocal(false);render()
  }
  function offerRecovery(){
    ui.innerHTML=`<div class="wk-recover"><div class="label">${t('Local session','本地评测')}</div>
      <h2>${t('Reopen your CSV','请重新打开评测文件')}</h2>
      <p>${t('Your previous file stayed in the tab. A refresh clears the data. Choose the file again or open the sample.','刷新后，本地评测文件已从内存清除。请重新导入，或选择打开示例。')}</p>
      <div class="ioact"><button id="dataOpen" class="secondary dark">${cog}${t('Import CSV','导入评测 CSV')}</button>
      <button id="openSample" class="secondary">${t('View sample','查看示例')}</button></div></div>`;
    $('#dataOpen').onclick=()=>dataDialog();
    $('#openSample').onclick=()=>{flagLocal(false);render()};
  }
  function run(){
    const ref=V.reference(s.rows,p);
    results=[1,2].map(v=>V.calc(s,p,v,ref));
    if(focusEvent && page==='decide'){
      const ev=results[version-1].events;
      pos=(ev.find(e=>e.kind==='false')||ev[0])?.i??pos;
    }
    focusEvent=false;
  }
  const total=()=>src.subjects.reduce((n,a)=>n+a.rows.length,0);
  const tag=()=>src===built?'PPG-DaLiA':t('Local CSV','本地 CSV');
  function title(){
    const H=page==='arena'?t('Two algorithms, <em>one wrist.</em>','同一只手腕，两种算法。'):
      page==='decide'?t('Should the watch <em>buzz?</em>','这次，手表该提醒吗？'):t('Release <em>review.</em>','版本评测报告');
    const step=page==='arena'?1:page==='decide'?2:3;
    const label=t('Release review · '+step+' of 3','发布评审 · 第 '+step+' 步 / 共 3 步');
    const people=[...new Set(list.map(x=>x.id))];
    const counts=new Array(9).fill(0);for(const a of list)if(a.id===s.id)counts[a.act]++;
    const options=list.map((a,i)=>a.id===s.id?`<option value="${i}" ${a===s?'selected':''}>${aName(a.act)}${counts[a.act]>1?' · '+time(a.rows[0][0]):''}</option>`:'').join('');
    return `<div class="wk-top"><div><p class="label">${label}</p><h2>${H}</h2></div>
    <div class="wk-ctl noprint">
      ${page==='report'?`<button class="secondary" id="csvReport">${download}${t('Report CSV','报告 CSV')}</button><button class="secondary dark" id="printReport">${t('Print / Save PDF','打印 / 存为 PDF')}</button>`:
      `<label><span>${t('Participant','受试者')}</span><select id="person" title="${s.id}" aria-label="${t('Participant','受试者')}">${people.map(id=>`<option ${s.id===id?'selected':''}>${id}</option>`).join('')}</select></label>
      <label><span>${t('Activity','活动')}</span><select id="activity" aria-label="${t('Activity','活动')}">${options}</select></label>`}
      <button id="dataOpen" class="secondary">${cog}${local()||savedLocal?t('Manage CSV','管理 CSV'):t('Import CSV','导入 CSV')}</button>
    </div></div>
    ${page!=='report'&&(s.id.length>6||counts[s.act]>1)?`<div class="wk-full-id noprint">${s.id} · ${aName(s.act)} · ${time(s.rows[0][0])} – ${time(s.rows.at(-1)[0])}</div>`:''}
    ${local()?`<div class="ownData noprint"><span><b>${esc(src.label)}</b> · ${src.ref} · ${t('Cleared on refresh','刷新后清除')}</span><button id="backSample">${t('View sample','切到示例')}</button></div>`:
      savedLocal?`<div class="demoData noprint"><span>${t('Viewing the built-in sample','正在查看内置示例')}</span><button id="resumeCSV">${t('Return to local data','返回本地评测')} · ${savedLocal.src.ref}</button></div>`:
        `<div class="wk-sample noprint"><span>${t('Sample','示例数据')} · PPG-DaLiA</span>${page!=='report'?`<div class="wk-route">${page==='arena'?`<button type="button" id="jumpAlerts">${t('Simulate alerts','模拟提醒')} →</button>`:''}<button type="button" id="jumpReview">${t('Review all 15 participants','查看全部 15 人的报告')} ↗</button></div>`:''}</div>`}`;
  }
  function downloadFile(name,str){
    const u=URL.createObjectURL(new Blob(['\ufeff',str],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),2000);
  }
  function home(l,h){
    const zh=l==='zh',review=local()||savedLocal;
    const bar=$('.work-start');
    const demo=['inside','lab','method'].includes(h);
    bar.hidden=h!=='test'&&!(demo&&review);
    if(bar.hidden)return;
    const resume=lastLocalPage==='report'?(zh?'继续评测报告':'Resume report'):
      lastLocalPage==='decide'?(zh?'继续提醒模拟':'Resume alerts'):(zh?'继续评测':'Resume review');
    $('#workGoal').textContent=demo?(zh?'示例 · PPG-DaLiA':'Demo · PPG-DaLiA'):(zh?'心率算法评测':'Heart rate evaluation');
    $('#workHint').textContent=expired?(zh?'评测已清空，请重新导入':'Reopen the file after a refresh'):review?
      (zh?'本地评测 · ':'Local review · ')+(local()?src.ref:savedLocal.src.ref):
      (zh?'对比两版估算，模拟提醒，导出报告':'Compare two estimates, test alerts and export a report');
    $('#startReview span').textContent=review?resume:(zh?'导入评测 CSV':'Import test CSV');
    $('#startReview').onclick=()=>{
      if(!review){dataDialog();return}
      if(!local()&&savedLocal){savedDemo=snapshot();activate(savedLocal);savedLocal=null}
      guidedReplay=true;outer.go(lastLocalPage)
    }
  }
  function sourceFoot(){
    if(active(page))$('footer a:last-child').textContent=local()||expired?t('Methods & sample source','评测方法与示例来源'):window.COPY[lang].source;
  }
  function dataDialog(){
    if(dialog?.open)return;
    dialog?.remove();
    pause();
    dialog=document.createElement('dialog');dialog.className='io';dialog.setAttribute('aria-labelledby','ioTitle');
    dialog.innerHTML=`<div class="iohead"><span class="label">${t('Offline workspace','离线评测')}</span><button id="closeFile" class="icon" aria-label="${t('Close','关闭')}">×</button></div>
    <h3 id="ioTitle">${t('Compare two versions','对比两版心率算法')}</h3>
    <div id="ioNormal">
    <p>${t('Use an anonymous CSV with aligned ECG, V1 and V2 readings and signal scores. Everything stays in this tab until you refresh.','选择已匿名、时间对齐的心电参考、两版估值与质量分。只在本标签页处理，刷新后清除。')}</p>
    <input type="file" id="localCsv" accept=".csv,text/csv" hidden>
    <button type="button" class="secondary dark" id="loadCsv">${cog}${t('Choose CSV or drop it here','选择或拖入评测 CSV')}</button>
    <p role="alert" id="fileError"></p>
    <details class="io-schema"><summary>${t('CSV columns & activity codes','查看表头与活动编号')}</summary>
    <code>${IO.header}</code>
    <p>${t('UTF-8 · up to 100,000 rows or 16 MiB. Use anonymous IDs. For each ID provide one 8-second window every 2 seconds. Use a nonnegative integer for the first end_s. Use BPM from 1 to 300 and integer scores from 0 to 100.','UTF-8 编码，最多 10 万行、16 MiB。每个匿名编号按 8 秒窗口、2 秒步长排列，首个 end_s 需为非负整数。心率范围 1–300，评分为 0–100 的整数。')}</p>
    <p>${actN[lang==='en'?0:1].map((v,i)=>i+' '+v).join(' · ')}<br>${t('0 separates sessions and is excluded.','0 用于划分片段，评测时排除。')}</p>
    </details>
    <div class="ioact"><button id="example" class="secondary">${download}${t('Example CSV','下载输入示例')}</button><button id="allData" class="secondary">${download}${local()?t('My input windows','我的窗口明细'):t('Sample windows','全部示例窗口')}</button></div>
    ${local()||savedLocal?`<div class="io-remove"><button id="unloadData">${t('Clear local review','清除本地评测')}</button> · ${t('Keep your original file to reload it.','请保留原文件以便重新导入。')}</div>`:''}
    </div><div id="ioConfirm" hidden></div>`;
    const modal=dialog;
    document.body.append(modal);modal.addEventListener('close',()=>modal.remove(),{once:true});
    function confirmChange(message,label,apply){
      const action=$('#ioConfirm');
      $('#ioNormal').hidden=true;action.hidden=false;
      action.innerHTML=`<p>${message}</p><div class="ioact"><button id="keepReview" class="secondary">${t('Keep current review','保留当前评测')}</button><button id="replaceReview" class="secondary dark">${label}</button></div>`;
      $('#replaceReview').onclick=apply;
      $('#keepReview').onclick=()=>{
        action.hidden=true;$('#ioNormal').hidden=false;
        $('#localCsv').value='';$('#loadCsv').focus();
      };
      $('#keepReview').focus();
    }
    if($('#unloadData'))$('#unloadData').onclick=()=>confirmChange(
      t('Your local review will close. Your original CSV stays on your device.','将关闭本地评测并返回示例，原 CSV 文件会保留在你的设备上。'),
      t('Clear review','清除评测'),()=>{modal.close();if(!active(page))outer.go('arena');unload()});
    $('#closeFile').onclick=()=>dialog.close();$('#loadCsv').onclick=()=>$('#localCsv').click();
    $('#example').onclick=()=>downloadFile('PulseTrust-example-windows-S10-cycling.csv',IO.encode([{id:'S10',rows:demo.find(x=>x.id==='S10'&&x.act===4).rows}]));
    $('#allData').onclick=()=>downloadFile('PulseTrust-input-windows-'+dataset()+'.csv',IO.encode(src.subjects,lang));
    const field=$('#localCsv'),load=$('#loadCsv');
    field.onchange=()=>readWindows(field.files[0]);
    load.ondragover=e=>{e.preventDefault();load.classList.add('is-over')};
    load.ondragleave=()=>load.classList.remove('is-over');
    load.ondrop=e=>{
      e.preventDefault();load.classList.remove('is-over');
      if(e.dataTransfer.files.length!==1){$('#fileError').textContent=t('Drop one CSV file at a time.','一次请只拖入一个 CSV 文件。');return}
      readWindows(e.dataTransfer.files[0])
    };
    async function readWindows(f){
      if(!f||load.disabled||!modal.open)return;
      const choose=$('#loadCsv');choose.disabled=true;
      $('#fileError').textContent='';
      try{
        if(f.size>IO.maxBytes)throw Error(t('File exceeds 16 MiB.','文件超过 16 MiB。'));
        const bytes=new Uint8Array(await f.arrayBuffer());
        let text;
        try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error(t('Please choose a UTF-8 CSV.','请选择 UTF-8 编码的 CSV。'))}
        const data=IO.parse(text,lang), runs=V.sessions(data.subjects);
        if(!runs.length)throw Error(t('Include a labelled activity (1 to 8).','至少需要一个有效活动（1 到 8）。'));
        data.ref=await fileRef(data.subjects);data.label=f.name;
        if(!modal.open||modal!==dialog)return;
        const apply=()=>{
          if(!local())savedDemo=snapshot();
          savedLocal=null;flagLocal(true);
          activate({src:data,list:runs,s:runs[0],pos:0,scope:0,version:2,reportAxis:'mae',reportVersion:2,reportPage:0,peoplePage:0,params:V.defaults});
          modal.close();if(!active(page))outer.go('arena');else render();
        };
        if(local()||savedLocal){
          const old=local()?src:savedLocal.src;
          confirmChange(t(`Replace <b>${esc(old.label)}</b> with <b>${esc(data.label)}</b>? (${data.subjects.length} participants). Rules and filters will reset.`,
            `将 <b>${esc(old.label)}</b> 替换为 <b>${esc(data.label)}</b>（${data.subjects.length} 人）？评测规则和筛选将重置。`),
            t('Replace and reset','替换并重置'),apply)
        }else apply();
      }catch(error){if(modal.open&&modal===dialog)$('#fileError').textContent=error.message;field.value=''}
      finally{choose.disabled=false}
    };
    dialog.showModal()
  }
  function selector(){
    $('#dataOpen').onclick=dataDialog;
    if($('#jumpAlerts'))$('#jumpAlerts').onclick=()=>outer.go('decide');
    if($('#jumpReview'))$('#jumpReview').onclick=()=>{scope=0;mapPerson='';reportPage=0;peoplePage=0;outer.go('report')};
    if($('#backSample'))$('#backSample').onclick=switchData;
    if($('#resumeCSV'))$('#resumeCSV').onclick=switchData;
    if(page==='decide')ui.querySelector('.onward').onclick=()=>{scope=0;mapPerson='';reportPage=0;peoplePage=0};
    if(page==='report')return;
    $('#person').onchange=e=>{
      const options=list.filter(x=>x.id===e.target.value);
      s=options.find(x=>x.act===s.act)||options[0];pos=0;focusEvent=true;render()
    };
    $('#activity').onchange=e=>{s=list[+e.target.value];pos=0;focusEvent=true;render()};
  }
  function controls(){
    return `<div class="wk-transport"><button id="run" class="round"><svg><use href="#play"/></svg></button>
      <button id="rate" aria-label="${t('Playback speed','回放速度')}">${rate}×</button>
      <input type="range" id="moment" aria-label="${t('Update number','回放时间')}" min="0" max="${s.rows.length-1}" value="${pos}">
      <span class="wk-clock"><span id="timeValue"></span><small id="endValue" title="${t('Window end in seconds, matching end_s in the input and window_end_s in the report.','原始窗口的结束秒数，对应输入的 end_s 与报告的 window_end_s。')}"></small></span></div>`;
  }
  const kpi=(label,id,cls='')=>`<div class="wk-kpi ${cls}"><span>${label}</span><b id="${id}"></b></div>`;
  const goLink=(h,l)=>`<a href="#${h}" class="textlink onward">${l}${arrow}</a>`;
  function revealReplay(){
    const panel=ui.querySelector('.instrument'),box=panel.getBoundingClientRect();
    if(box.top<0||box.bottom>innerHeight){
      panel.scrollIntoView({block:'center',behavior:'instant'});
      $('#moment').focus({preventScroll:true})
    }
  }
  function nextEvent(v,kind){
    const ev=results[v-1].events.filter(e=>e.kind===kind);
    if(!ev.length)return;
    pause();version=v;pos=(ev.find(e=>e.i>pos)||ev[0]).i;update();revealReplay()
  }
  function arena(){
    const m=results.map(r=>V.score(r.m));
    const n=s.rows.length,delta=m[1].mae-m[0].mae;
    const comp=Math.abs(delta)<.005?t('Both versions have the same mean error to two decimals.','两个版本的平均绝对误差保留两位小数后相同。'):
      t(`V2’s mean error is ${fmt(Math.abs(delta),2)} BPM ${delta>0?'higher':'lower'}.`,`V2 的平均绝对误差${delta>0?'增加':'降低'} ${fmt(Math.abs(delta),2)} BPM。`);
    return `<div class="workgrid">
      <div class="instrument">
        <div class="wk-stats">${kpi(name(1),'v1hr','orange')}${kpi(name(2),'v2hr','mint')}${kpi(t('ECG reference','心电参考'),'refhr')}</div>
        <div class="wplot"><canvas id="timeline" role="img" aria-label="${t('Wrist heart rate estimates and ECG reference in beats per minute','两版腕部心率估值与心电参考，每分钟心跳次数')}"></canvas></div>
        ${controls()}
      </div>
      <div class="wk-summary"><div class="micro">${t('Full activity segment','当前活动片段')} · ${num(n)} ${t('updates','个窗口')}</div>
        <h3>${comp}</h3>
        <div class="error-lines">${m.map((r,i)=>`<div><span>V${i+1}</span><div><div style="width:${100*r.mae/Math.max(.001,m[0].mae,m[1].mae)}%"></div></div><b>${fmt(r.mae,2)}</b></div>`).join('')}</div>
        <p>${t('Mean absolute error across every window, before quality filtering. Drag the cursor to inspect a single reading.','平均绝对误差涵盖该段所有窗口，尚未按质量筛选。拖动时间轴查看单次读数。')}</p>
        <div class="ab-focus"><span class="micro">${t('Gap to ECG · BPM','当前绝对误差 · BPM')}</span><div id="pointGap"></div></div>
        <button id="worst" class="textlink">${t('Jump to largest V2 error','定位 V2 最大误差')}${arrow}</button>
      </div>
    </div>
    <div class="work-caption"><p>${src===built?t('V1 picks the strongest optical rhythm. V2 discounts motion and tracks a continuous rhythm across updates. The dashed line shows the chest reference.','V1 选取最强光学节律。V2 抑制与运动重合的频率，并追踪节律的连续性。白色虚线为胸部参考。'):t('Two supplied estimates and the ECG reference (dashed). All values come from your file.','显示导入的两版估计及心电参考（白色虚线）。')} ${t('Time starts at the first update of this segment.','计时从该段首次更新开始。')}</p>
      ${goLink('decide',t('Simulate alerts','模拟区间提醒'))}</div>`;
  }
  function slider(k,label,min,max,step=1,unit=''){
    return `<div class="wk-param"><label for="opt-${k}">${label}</label><output id="out-${k}">${p[k]}${unit}</output>
    <input id="opt-${k}" data-param="${k}" data-unit="${unit}" type="range" min="${min}" max="${max}" step="${step}" value="${p[k]}"></div>`
  }
  function ruleLegend(){
    return t('The ECG must be outside the same boundary for at least three consecutive updates to define an episode. The first alert in the right direction during that episode counts as a match. Later ones are repeats. Other alerts are false. An unmatched episode is missed. A gap or return to the zone resets the count. With suppression enabled, a new alert on the same side must wait for a valid reading in the zone or beyond the opposite limit.',
    '心电参考连续至少 3 次越过同一边界，记作一次事件。事件内首次同向提醒为命中，之后同向提醒算重复。其他提醒算误报，没有命中的事件为漏报。读数被拦截或回到区间时重置连续计数。开启抑制后，同向提醒需等到有效读数回到区间或越过另一侧边界才能再次触发。')
  }
  function decide(){
    return `<div class="workgrid decisions">
      <div class="instrument">
        <div class="alarm-now"><div class="wk-current"><span id="watchv"></span><b id="currentBpm"></b></div>
         <div><div class="alarm-state"><span id="alertIcon"></span><strong id="msg"></strong></div><span id="explain"></span></div>
         <div class="modes switcher"><button data-v="1">V1</button><button data-v="2">V2</button></div></div>
        <div class="wplot"><canvas id="timeline" role="img" aria-label="${t('Target zone, estimate, ECG and alert timeline','目标区间、算法估值、心电参考和提醒时间线')}"></canvas></div>
        <div class="wk-key">${['hit','false','repeat','miss','held'].map(k=>`<span><b class="sw ${k}"></b>${kind(k)}</span>`).join('')}</div>${controls()}
      </div>
      <div class="rules">
        <div class="row-head"><h3>${t('Alert rules','提醒规则')}</h3><button class="resetRules" id="resetRules">${t('Reset','重置')}</button></div>
        <div class="band"><label>${t('Low','下限')}<input type="number" min="1" max="299" id="lower" value="${p.low}"></label>
        <span>–</span><label>${t('High','上限')}<input type="number" min="2" max="300" id="upper" value="${p.high}"></label><span>BPM</span></div>
        <div class="wk-param"><label for="confirm">${t('Consecutive updates','触发所需连续次数')}</label><select id="confirm">${[1,2,3,4,5,6].map(n=>`<option ${n===p.confirm?'selected':''}>${n}</option>`).join('')}</select></div>
        ${slider('gate',t('Minimum score','最低显示分数'),0,100)}
        <label class="latch"><input type="checkbox" id="latch" ${p.latch?'checked':''}><span>${t('Suppress same-side alerts across gaps','读数中断后抑制同向重复提醒')}</span></label>
        <p>${t('Updates every 2 seconds. For simulation only.','每 2 秒更新一次。区间仅用于模拟，不作为运动建议。')}</p>
        <button class="textlink" id="nextFalse">${t('Next false alert','下一次误报')}${arrow}</button>
      </div>
    </div><div id="counts"></div>
    <div class="work-caption"><p>${t('The shaded band is your target zone. White dashes show the ECG reference. The estimate remains visible for inspection even when withheld.','阴影为设定区间，白色虚线为心电参考。即使暂停显示，评测图仍保留估值供检查。')}</p>
    ${goLink('report',t('Review all activities','查看所有场景评测'))}</div>
    <details class="wk-help"><summary>${t('How alerts are counted','如何计算提醒次数')}</summary><p>${ruleLegend()}</p></details>`
  }
  function counts(){
    const a=results.map(r=>V.score(r.m));
    $('#counts').innerHTML=`<div class="eventline"><div>${t('Segment','片段')}</div>${['hit','false','repeat','miss'].map(k=>`<div>${kind(k)}</div>`).join('')}<div>${t('Kept','保留率')}</div><div>${t('Longest gap','最长中断')}</div>
    ${a.map((m,j)=>`<div class="vk${j}">V${j+1}</div>${['hit','false','repeat','miss'].map(k=>`<button class="counter" data-j="${j+1}" data-k="${k}" aria-label="V${j+1} ${kind(k)} ${m[k]}" ${m[k]?'':'disabled'}>${m[k]}</button>`).join('')}<div>${fmt(m.coverage)}%</div><div>${dText(m.gap)}</div>`).join('')}</div>`;
    ui.querySelectorAll('.counter').forEach(b=>b.onclick=()=>nextEvent(+b.dataset.j,b.dataset.k));
  }
  function thumb(el){
    el.style.setProperty('--pct',100*(+el.value-el.min)/Math.max(1,el.max-el.min)+'%')
  }
  function params(){
    ui.querySelectorAll('[data-param]').forEach(el=>{
      thumb(el);el.oninput=()=>{
        pause();const k=el.dataset.param;p[k]=Number(el.value);thumb(el);$('#out-'+k).textContent=p[k]+el.dataset.unit;
        if(k==='gate'&&!local())outer.gate(p.gate);
        if(page==='report')reportBody();else{run();counts();update()}
      }
    });
    $('#resetRules').onclick=()=>{invalidTargets={};Object.assign(p,V.defaults);if(!local())outer.gate(p.gate);render()};
    if(page==='report'){
      // Drafts survive language and page changes, but never feed the report calculation.
      const warning=t('MAE must be 0–300 BPM. Hit rate must be 0–100%. Correct, clear or reset the limit to see the report.','误差上限应在 0–300 BPM，命中率为 0–100%。修正、清空或重置后即可查看报告。');
      function updateTargets(){
        const invalid=Object.keys(invalidTargets).length>0;
        $('#targetError').textContent=invalid?warning:'';
        $('#csvReport').disabled=$('#printReport').disabled=invalid;
        ui.classList.toggle('invalid-targets',invalid);
        for(const key of ['maxMae','minHit'])$('#'+key).setAttribute('aria-invalid',String(Object.hasOwn(invalidTargets,key)));
      }
      for(const key of ['maxMae','minHit']){
        const input=$('#'+key);
        input.setAttribute('aria-describedby','targetError');
        if(Object.hasOwn(invalidTargets,key)){
          input.value=invalidTargets[key];
          if(input.validity.valid)input.setCustomValidity(warning)
        }
        input.oninput=()=>{
          input.setCustomValidity('');
          if(!input.validity.valid){invalidTargets[key]=input.value;updateTargets();return}
          delete invalidTargets[key];updateTargets();
          p[key]=input.value===''?null:input.valueAsNumber;reportBody()
        };
        input.onchange=()=>{if(!input.validity.valid)input.reportValidity()};
      }
      updateTargets();
      return;
    }
    for(const id of ['lower','upper']){
      $('#'+id).onchange=()=>{
        const x=Number($('#lower').value),y=Number($('#upper').value);
        if(Number.isInteger(x)&&Number.isInteger(y)&&x>=1&&y<=300&&x<y){
          p.low=x;p.high=y;pause();run();counts();update()
        }else{
          $('#lower').value=p.low;$('#upper').value=p.high;
          const el=$('#'+id);el.setCustomValidity(t('Use whole numbers from 1 to 300, low below high.','请输入 1 至 300 的整数，下限必须小于上限。'));el.reportValidity();
          setTimeout(()=>el.setCustomValidity(''),2200);
        }
      }
    }
    $('#latch').onchange=e=>{pause();p.latch=e.target.checked;run();counts();update()};
    $('#confirm').onchange=e=>{p.confirm=Number(e.target.value);pause();run();counts();update()};
    $('#nextFalse').onclick=()=>nextEvent(version,'false');
    ui.querySelectorAll('[data-v]').forEach(el=>el.onclick=()=>{version=+el.dataset.v;update()});
  }
  function status(r){
    const v=version-1,k=3+v*2,R=results[v],m=R.marks[pos];
    const missed=R.events.some(e=>e.i===pos&&e.kind==='miss');
    $('#watchv').textContent='V'+version+' · BPM';
    $('#currentBpm').textContent=m.keep?fmt(r[k],Number.isInteger(r[k])?0:1):'—';
    $('#alertIcon').className='sw '+(missed?'miss':m.kind);
    $('#msg').textContent=(['false','hit','repeat'].includes(m.kind)?dirText(m.dir)+' · ':'')+kind(m.kind)+(missed?' / '+kind('miss'):'');
    $('#explain').textContent='ECG '+fmt(r[2])+'  ·  '+t('Score ','评分 ')+r[k+1]+(m.run?'  ·  '+Math.min(m.run,p.confirm)+'/'+p.confirm:'');
    ui.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===version)));
    $('#nextFalse').disabled=!R.m.false;
  }
  function update(){
    const r=s.rows[pos];
    if(page==='arena'){
      for(const [id,k] of [['v1hr',3],['v2hr',5],['refhr',2]])$('#'+id).innerHTML=fmt(r[k],k===2||!Number.isInteger(r[k])?1:0)+'<small>BPM</small>';
      $('#pointGap').textContent='V1  '+fmt(Math.abs(r[3]-r[2]))+'     /     V2  '+fmt(Math.abs(r[5]-r[2]));
    }else status(r);
    const offset=time(pos*2),clock=offset+' / '+time((s.rows.length-1)*2);
    $('#timeValue').textContent=clock;
    $('#endValue').textContent='end_s '+r[0];
    const slider=$('#moment');
    slider.value=pos;
    slider.setAttribute('aria-valuetext',t(`Segment +${offset}, source window ends at ${r[0]} seconds`,`片段 +${offset}，原始窗口结束于第 ${r[0]} 秒`));
    thumb(slider);plot()
  }
  let view;
  function plot(){
    const canvas=$('#timeline');if(!canvas)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    }
    const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const alarm=page==='decide',v=version-1,rows=s.rows,n=rows.length;
    const left=34,right=w-8,top=13,bottom=h-(alarm?45:26),tiny=w<460;
    const columns=alarm?[3+2*v,2]:[3,5,2],colors={2:'#ecefe6',3:'#ff8053',5:'#7ad9cc'};
    let lo=alarm?p.low:Infinity,hi=alarm?p.high:0;
    for(const r of rows)for(const j of columns){lo=Math.min(lo,r[j]);hi=Math.max(hi,r[j])}
    const step=Math.max(10,Math.ceil((hi-lo)/50)*10);
    lo=Math.floor(Math.max(0,lo-4)/step)*step;hi=Math.ceil((hi+4)/step)*step;
    const X=i=>n>1?left+(right-left)*i/(n-1):(left+right)/2,Y=y=>top+(bottom-top)*(hi-y)/(hi-lo);
    view={left,right};
    ctx.lineJoin='round';ctx.lineCap='round';ctx.font='11px IBM, monospace';ctx.textBaseline='middle';
    const line=(x1,y1,x2,y2,c,l=1)=>{
      ctx.strokeStyle=c;ctx.lineWidth=l;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()
    };
    if(alarm){
      ctx.fillStyle='#91b4ac25';ctx.fillRect(left,Y(p.high),right-left,Y(p.low)-Y(p.high));
      for(const limit of [p.low,p.high])line(left,Y(limit),right,Y(limit),'#bddad677')
    }
    ctx.fillStyle='#b3bcb9';ctx.textAlign='right';
    for(let a=lo;a<=hi;a+=step){line(left,Y(a),right,Y(a),'#ffffff19');ctx.fillText(a,left-9,Y(a))}
    const marks=Math.min(n-1,tiny?3:6);
    for(let i=0;i<=marks;i++){
      const j=Math.round((n-1)*i/(marks||1)),x=X(j);
      line(x,top,x,bottom,'#ffffff13');
      ctx.textAlign=i===0?'left':i===marks?'right':'center';ctx.fillText(time(2*j),x,h-8)
    }
    const x=X(pos);
    for(const k of columns){
      ctx.strokeStyle=colors[k];ctx.lineWidth=k===2?1.7:1.9;
      ctx.setLineDash(k===2?[4,4]:[]);ctx.beginPath();
      for(let i=0;i<n;i++)ctx.lineTo(X(i),Y(rows[i][k]));
      ctx.stroke()
    }
    ctx.setLineDash([]);
    if(alarm){
      const m=results[v],y=bottom+14;
      line(left,y,right,y,'#363f40',5);
      for(let i=0;i<n;i++)if(!m.marks[i].keep)line(X(i),y,X(Math.min(n-1,i+1)),y,'#657071',5);
      const fills={hit:'#83e0ca',false:'#ff7950',repeat:'#edc571',miss:'#e4b1ff'};
      for(const e of m.events){
        ctx.fillStyle=fills[e.kind];ctx.fillRect(X(e.i)-1.8,y-7,3.6,14)
      }
    }
    line(x,top-8,x,bottom+(alarm?20:4),'#f8f7ef99');
    for(const k of [...columns].reverse()){
      ctx.fillStyle=colors[k];ctx.strokeStyle='#181e20';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,Y(rows[pos][k]),4.3,0,Math.PI*2);ctx.fill();ctx.stroke()
    }
  }
  function pause(){
    if(timer)clearInterval(timer);timer=0;const el=$('#run');if(el){el.querySelector('use').setAttribute('href','#play');el.setAttribute('aria-label',t('Play','播放'))}
  }
  function play(){
    if(pos===s.rows.length-1)pos=0;
    $('#run use').setAttribute('href','#pause');$('#run').setAttribute('aria-label',t('Pause','暂停'));
    update();timer=setInterval(()=>{pos++;update();if(pos===s.rows.length-1)pause()},2000/rate)
  }
  function bindPlot(){
    const el=$('#timeline');let key;
    const move=e=>{
      if(key!==e.pointerId)return;
      const f=(e.clientX-el.getBoundingClientRect().left-view.left)/(view.right-view.left);
      pos=Math.max(0,Math.min(s.rows.length-1,Math.round(f*(s.rows.length-1))));update();
    };
    el.onpointerdown=e=>{if(e.button!==0)return;pause();key=e.pointerId;el.setPointerCapture(key);move(e)};
    el.onpointermove=move;el.onlostpointercapture=()=>key=null;
    $('#moment').oninput=e=>{pause();pos=+e.target.value;update()};
    $('#run').onclick=()=>timer?pause():play();$('#run').disabled=s.rows.length<2;pause();
    $('#rate').onclick=()=>{rate=rate===4?16:rate===16?1:4;$('#rate').textContent=rate+'×';if(timer){pause();play()}};
    if(page==='arena')$('#worst').onclick=()=>{pause();pos=results[1].worst;update();revealReplay()};
    else {params();counts()}
    update()
  }
  function reasoning(code){
    return ({
      error:t('Higher error','误差上升'),coverage:t('Low coverage','保留率低'),gap:t('Long gap','中断太长'),
      extra:t('More nuisance alerts','多余提醒增加'),miss:t('More misses','漏报增加'),insufficient:t('No events or readings','无事件或无保留值'),
      limited:t('Single subject or <2 events','单人或事件不足 2 次'),zeroHit:t('No events matched','全部漏报'),
      absolute:t('MAE over limit','误差超限'),hitRate:t('Below hit target','命中率低'),subgroup:t('Individual decline','个体误差上升')
    })[code]
  }
  function policy(){
    const base=t(`Flag higher MAE, more false + repeat alerts or more misses per activity. Coverage ≥ ${p.minKept}%, gap ≤ ${p.maxGap} s. Check individual declines, missing readings, zero matches and single-person or <2-event samples.`,
      `逐项复核平均绝对误差、误报与重复之和或漏报增加的活动。保留率 ≥ ${p.minKept}%，中断 ≤ ${p.maxGap} 秒。单人、事件不足 2 次、无有效读数、零命中或个体退化会另行标注。`);
    return base+' '+limitText();
  }
  function limitText(){
    const labels=[];
    if(p.maxMae!=null)labels.push('MAE ≤ '+p.maxMae+' BPM');
    if(p.minHit!=null)labels.push(t('Hit rate','命中率')+' ≥ '+p.minHit+'%');
    return labels.length?labels.join(' · '):t('No absolute targets set.','未设置绝对目标。');
  }
  function statusCode(){
    const {blocked,rows,limited}=summary;
    if(rows.some(r=>r.review.includes('zeroHit')))return t('Missed all in a group','有活动全部漏报');
    if(blocked&&limited===rows.length)return t('Limited evidence','样本有限');
    if(blocked)return t('Review needed','建议复核');
    return t('Comparison only','仅作对比');
  }
  function methodText(data){
    if(data!==built)return t('User-supplied reference, estimates and scores. Training and validation history unknown.','使用本地导入的参考、估值和评分，训练及验证过程未知。');
    return built.validation==='loso'?t(
      `V2 chooses a tracking scale for each held-out participant using only the other ${built.subjects.length-1} participants’ mean errors, weighted equally. S10 informed the design. This is internal validation.`,
      `V2 每次留出一人，按其余 ${built.subjects.length-1} 人等权平均误差选择追踪参数。设计时看过 S10 的数据，结果属于内部验证。`):
      t('Fixed tracking scale. Single-participant demonstration.','使用固定追踪参数，仅演示单人记录。')
  }
  // One dot per scored ECG episode. Preserve episode order across version changes.
  let reportAxis='mae', reportVersion=2, reportPage=0, guidedReplay=false;
  let detailsOpen=false, rulesOpen=false;
  // Permalinks for the public demonstration. Resolve only two fixed, bundled samples.
  // Local imports and expired-session notices retain their original behavior.
  if (!expired && typeof location.search==='string') {
    const example=new URLSearchParams(location.search).get('sample');
    if(example==='cycling' && location.hash==='#report') scope=4;
    if(example==='late' && location.hash==='#decide') {
      const run=demo.find(q=>q.id==='S7' && q.act===4 && q.rows.some(r=>r[0]===2484));
      if(run){s=run;scope=4;sample(2484);guidedReplay=true}
    }
  }
  const dotLimit=320;
  // The participant filter only changes the episode map, never the report or export.
  let mapPerson='';
  function episodeMap(runs){
    const episodes=[];
    for(const session of runs){
      const ref=V.reference(session.rows,p);
      if(!ref.episodes.length)continue;
      const results=V.calc(session,p,reportVersion,ref);
      for(const {i,kind} of results.events){
        if(kind==='hit'||kind==='miss')episodes.push({session,i,kind})
      }
    }
    return episodes;
  }
  function dotSummary(runs,previous){
    const ids=[...new Set(runs.map(run=>run.id))];
    if(!ids.includes(mapPerson))mapPerson='';
    const data=episodeMap(mapPerson?runs.filter(run=>run.id===mapPerson):runs);
    const hit=data.reduce((n,event)=>n+(event.kind==='hit'?1:0),0);
    const m={hit,miss:data.length-hit};
    const pages=Math.ceil(data.length/dotLimit);
    reportPage=Math.min(Math.max(0,pages-1),reportPage);
    const offset=reportPage*dotLimit, dots=data.slice(offset,offset+dotLimit);
    const hint=mapPerson?t('Map only · Select a dot to replay. Report totals unchanged.','仅筛选圆点图 · 点击回放，报告总数不变。'):t('Select a dot to replay the alert decision','点击圆点，回放提醒判定');
    const detail=e=>e.session.id+' · '+aName(e.session.act)+' · +'+time(e.i*2)+' · '+kind(e.kind);
    $('#episodeMap').innerHTML=`<div class="dot-controls">
      <span aria-live="polite">${num(data.length)} ${t('ECG episodes','个心电参考事件')}</span>
      ${ids.length>1?`<select class="noprint" id="mapPerson" aria-label="${t('Filter episode map by participant','按受试者筛选事件图')}" title="${t('Filter the map only. Report totals stay the same.','仅筛选圆点图，报告总数不变。')}">
        <option value="">${t('Map: All participants','图中：全部受试者')}</option>${ids.map(id=>`<option value="${esc(id)}" ${id===mapPerson?'selected':''}>${t('Map: ','图中：')}${esc(id)}</option>`).join('')}</select>`:''}
      <div>${[1,2].map(v=>`<button data-version-map="${v}" aria-pressed="${v===reportVersion}">V${v}</button>`).join('')}</div>
      </div>
      <div class="dot-field" style="--columns:${Math.min(40,Math.max(10,Math.ceil(Math.sqrt(dots.length*5))))}" role="group" aria-label="${t('Replay episodes','回放事件')}">
        ${dots.map((e,j)=>`<button class="${e.kind}${previous&&previous[j]?.kind!==e.kind?' switched':''}" data-ep="${j}" data-activity="${e.session.act}" tabindex="${j===0?0:-1}" aria-label="${detail(e)}"></button>`).join('')}
      </div>
      <div class="dot-legend"><span class="hit">${num(m.hit)} ${t('matched','命中')}</span><span class="miss">${num(m.miss)} ${t('missed','漏报')}</span>
        ${pages>1?`<div><button id="prevDots" aria-label="${t('Previous','上一组')}" ${reportPage?'':'disabled'}>‹</button> ${reportPage+1}/${pages} <button id="nextDots" aria-label="${t('Next','下一组')}" ${reportPage+1<pages?'':'disabled'}>›</button></div>`:''}
      </div>
      <div id="dotDetail">${dots.length?hint:t('No reference episodes under this rule','当前规则下没有心电参考事件')}</div>`;
    const field=$('.dot-field');
    if($('#mapPerson'))$('#mapPerson').onchange=e=>{
      mapPerson=e.target.value;reportPage=0;dotSummary(runs);
      $('#mapPerson')?.focus({preventScroll:true})
    };
    if(pages>1){
      $('#prevDots').onclick=()=>{reportPage--;dotSummary(runs)};
      $('#nextDots').onclick=()=>{reportPage++;dotSummary(runs)}
    }
    for(const el of ui.querySelectorAll('[data-version-map]'))el.onclick=()=>{
      reportVersion=+el.dataset.versionMap;dotSummary(runs,dots);
      $('[data-version-map="'+reportVersion+'"]').focus({preventScroll:true})
    };
    field.onmouseover=field.onfocusin=e=>{
      const ep=dots[e.target.dataset.ep];
      if(!ep)return;
      $('#dotDetail').textContent=detail(ep);
      ui.querySelectorAll('[data-activity-index]').forEach(btn=>{
        btn.classList.toggle('lit',summary.rows[+btn.dataset.activityIndex].act===ep.session.act)
      })
    };
    field.onmouseleave=field.onfocusout=()=>{
      if(dots.length)$('#dotDetail').textContent=hint;
      ui.querySelectorAll('[data-activity-index].lit').forEach(btn=>btn.classList.remove('lit'))
    };
    field.onkeydown=e=>{
      const step=Math.round(field.clientWidth/field.children[0].getBoundingClientRect().width);
      const movement={ArrowRight:1,ArrowLeft:-1,ArrowDown:step,ArrowUp:-step}[e.key];
      if(!movement)return;
      e.preventDefault();
      const next=field.children[+e.target.dataset.ep+movement];
      if(next){e.target.tabIndex=-1;next.tabIndex=0;next.focus()}
    };
    field.onclick=e=>{
      const ep=dots[e.target.dataset.ep];
      if(!ep)return;
      s=ep.session;pos=ep.i;version=reportVersion;guidedReplay=true;outer.go('decide')
    }
  }
  function changeSummary(code){
    const {a,b,blocked,rows}=summary;
    const delta=(m,unit,relative)=>{
      const d=m==='mae'?2:0, x=a[m],y=b[m];
      const asPercent=relative&&x>0&&y/x<11;
      const v=+(asPercent?(y-x)/x*100:y-x).toFixed(relative?1:0);
      const signed=(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),relative?1:0)+(asPercent?'%':'');
      return `<div><span>${unit}${relative&&!asPercent?' · BPM':''}</span><strong class="${v<0?'mint':v>0?'orange':''}${signed.length>6?' compact':''}">${signed}</strong><small>${fmt(x,d)} → ${fmt(y,d)}${relative?' BPM':''}</small></div>`
    };
    return `<div class="release-summary">
      <div class="decision-head"><h3><i class="${blocked?'block':'ok'}"></i>${code}</h3>
        <span>${blocked} / ${rows.length} ${t('flagged','需复核')}</span></div>
      <div class="wk-context">${summary.rows.some(g=>g.review.includes('zeroHit'))?
        t('At least one activity has no matches.','至少一项活动未命中任何参考事件。'):
        summary.limited?t('One participant or fewer than two events in an activity.','存在单人或参考事件不足两次的活动。'):
        t('Simulation only.','仅供模拟。')} ${limitText()}</div>
      <div class="review-change">${delta('mae',t('Mean absolute error','平均绝对误差'),true)}${delta('miss',t('Missed episodes','漏报次数'),false)}</div>
      <div id="episodeMap"></div></div>`
  }
  function activityChart(){
    const axes={mae:t('Error','误差'),miss:t('Missed','漏报'),coverage:t('Coverage','保留率'),false:t('False alerts','误报')};
    const values=g=>g[reportAxis];
    const unit={mae:'BPM',miss:t('episodes','次'),coverage:'%',false:t('alerts','次')}[reportAxis];
    const rows=summary.rows, max=reportAxis==='coverage'?100:Math.max(.01,...rows.flatMap(g=>[values(g.a),values(g.b)]));
    const format=v=>fmt(v,reportAxis==='mae'?2:reportAxis==='coverage'?1:0);
    const describe=g=>aName(g.act)+'   ·   V1 '+format(values(g.a))+' → V2 '+format(values(g.b))+' '+unit;
    $('#byActivity').innerHTML=`<div class="axis-options">${Object.entries(axes).map(([key,label])=>`<button data-axis="${key}" aria-pressed="${reportAxis===key}">${label}</button>`).join('')}</div>
      <div class="activity-key"><span>${t('Activity','活动')}</span><div><i></i> V1 <i></i> V2</div><span>V2 · ${unit}</span></div>
      ${rows.map((g,i)=>{
        const x=values(g.a),y=values(g.b),better=reportAxis==='coverage'?y>x:y<x;
        return `<button class="activity-row" aria-label="${describe(g)} · ${t('Compare people','比较参与者')}" data-activity-index="${i}">
        <span>${aName(g.act)}</span>
        <span class="route" style="--before:${x/max*100}%;--after:${y/max*100}%;--tone:${x===y?'#767875':better?'var(--b)':'#df531f'}"><i></i></span>
        <b>${format(y)}</b><svg><use href="#arr"/></svg></button>`
      }).join('')}
      <div class="chart-invite">${t('Choose an activity to compare people','点击场景，比较不同参与者')}</div>`;
    const invite=$('.chart-invite'),original=invite.textContent;
    for(const btn of ui.querySelectorAll('[data-axis]'))btn.onclick=()=>{
      if(reportAxis===btn.dataset.axis)return;
      const prior=[...ui.querySelectorAll('.route')].map(el=>el.style.cssText);
      reportAxis=btn.dataset.axis;activityChart();
      const routes=[...ui.querySelectorAll('.route')],next=routes.map(el=>el.style.cssText);
      routes.forEach((el,i)=>el.style.cssText=prior[i]);
      // Re-use the previous anchors for the transition without animating the data scale.
      void $('#byActivity').offsetHeight;
      routes.forEach((el,i)=>el.style.cssText=next[i]);
      $('[data-axis="'+reportAxis+'"]').focus({preventScroll:true})
    };
    for(const btn of ui.querySelectorAll('[data-activity-index]')){
      const g=rows[+btn.dataset.activityIndex];
      btn.onmouseenter=btn.onfocus=()=>{
        invite.textContent=describe(g);
        for(const dot of ui.querySelectorAll('[data-ep]'))dot.classList.toggle('dim',+dot.dataset.activity!==g.act)
      };
      btn.onmouseleave=btn.onblur=()=>{
        invite.textContent=original;
        ui.querySelectorAll('[data-ep].dim').forEach(dot=>dot.classList.remove('dim'))
      };
      btn.onclick=()=>{$('#scopeSelect').value=g.act;$('#scopeSelect').dispatchEvent(new Event('change'));$('#scopeSelect').focus({preventScroll:true})}
    }
  }

  function release(){
    return `<div class="scopebar noprint">
      <label><select id="scopeSelect" aria-label="${t('Review scope','评测范围')}">
      <option value="0">${t('All activities','全部活动')}</option>
      ${[...new Set(list.map(x=>x.act))].sort().map(a=>`<option value="${a}" ${scope===a?'selected':''}>${aName(a)}</option>`).join('')}</select></label>
      <button class="secondary" aria-expanded="${rulesOpen}" aria-controls="reviewRules" id="editReviewRules">
      <svg viewBox="0 0 24 24"><path d="M3 8h4m5 0h9M3 16h9m5 0h4"/><circle cx="9.5" cy="8" r="2.5"/><circle cx="14.5" cy="16" r="2.5"/></svg>
      ${t('Test limits','评测条件')}</button>
      <span id="scopeNote"></span>
    </div>
    <div class="noprint review-config" id="reviewRules">
      <div><div class="micro">${t('Example review limits','示例评测条件')}</div><a class="textlink" href="#decide">${p.low}–${p.high} BPM · ${p.confirm} ${t('updates','次触发')} ${arrow}</a></div>
      ${slider('gate',t('Minimum score','最低显示分数'),0,100)}
      ${slider('minKept',t('Min. coverage','最低保留率'),0,100,1,'%')}
      ${slider('maxGap',t('Max. gap','最长允许中断'),0,360,2,' s')}
      <button id="resetRules" class="resetRules">${t('Reset','重置')}</button>
      <div class="wk-targets">
        <span>${t('Optional team targets','团队目标 · 可选')}</span>
        <label>${t('MAE up to','平均绝对误差上限')} <input type="number" id="maxMae" min="0" max="300" step="any" placeholder="—" value="${p.maxMae??''}"> BPM</label>
        <label>${t('Match at least','最低命中率')} <input type="number" id="minHit" min="0" max="100" step="any" placeholder="—" value="${p.minHit??''}"> %</label>
        <p id="targetError" role="alert"></p>
      </div>
    </div>
    <div id="review"></div>`;
  }
  function reportBody(){
    const runs=scope?list.filter(x=>x.act===scope):list;
    const {rows,a,b,count,blocked,peakIndex}=summary=V.report(runs,p),lead=rows[peakIndex];
    perPerson=[];
    if(scope){
      const groups=new Map();
      for(const run of runs){
        if(!groups.has(run.id))groups.set(run.id,[]);
        groups.get(run.id).push(run)
      }
      perPerson=[...groups.values()].map(x=>V.report(x,p,true).rows[0]).sort((g,h)=>(h.b.mae-h.a.mae)-(g.b.mae-g.a.mae));
    }
    const transitionCount=total()-list.reduce((z,x)=>z+x.rows.length,0);
    $('#scopeNote').textContent=displaySource()+'  ·  '+t(`${count} ${count===1?'participant':'participants'}  ·  ${num(a.n)} windows`,`${count} 位参与者  ·  ${num(a.n)} 个窗口`);
    const info=t(`${count} ${count===1?'participant':'participants'} · ${num(a.n)} labelled windows · ${num(transitionCount)} transition or unlabelled windows excluded across the full file`,`${count} 人 · ${num(a.n)} 个单一活动窗口 · 全文件排除 ${num(transitionCount)} 个过渡或未标记窗口`);
    const metric=(title,value)=>`<div><span>${title}</span><strong>${value}</strong></div>`;
    const ab=(x,y)=>`<span>${x}</span> <b>→</b> ${y}`;
    const code=statusCode();
    const worst=lead.s.rows[lead.worst], statement=t(
      `Peak V2 error is ${fmt(lead.peak,2)} BPM in ${aName(lead.act)}. Inspect ${lead.s.id} at +${time(lead.worst*2)} in the segment (end_s ${worst[0]}). V2 reads ${fmt(worst[5])} against ${fmt(worst[2])} BPM on ECG.`,
      `V2 最大绝对误差为 ${fmt(lead.peak,2)} BPM，发生在${aName(lead.act)}。查看 ${lead.s.id} 该片段 +${time(lead.worst*2)}（end_s ${worst[0]}），V2 估值 ${fmt(worst[5])}，心电参考 ${fmt(worst[2])} BPM。`);
    const cols=[t('Activity','活动'),t('Windows','窗口'),t('MAE · BPM','平均误差 · BPM'),t('Kept','保留率'),t('Max gap · s','中断 · 秒'),t('False','误报'),t('Repeat','重复'),t('Miss','漏报'),t('Review','复核原因')];
    $('#review').innerHTML=`<div class="report-canvas">
      <div class="noprint">${changeSummary(code)}</div>
      ${scope?peopleGraph(runs):'<div id="byActivity" class="noprint"></div>'}
    </div>
    <div class="noprint review-drawers">
      <button id="reviewToggle" aria-expanded="${detailsOpen}" aria-controls="reviewDetails">${t('Figures & method','详细数据与方法')}<span></span></button>
      <button class="textlink" data-drill="${peakIndex}">${t('Replay peak error','回放最大误差')} · ${aName(lead.act)} ${arrow}</button>
    </div>
    <div id="reviewDetails" class="${detailsOpen?'is-open':''}"><div class="report-tag">${displaySource()} · ${scope?aName(scope):t('All activities','全部活动')} · ${info}</div>
      <div class="decision-sheet"><div class="decision-head"><h3><i class="${blocked?'block':'ok'}"></i>${code}</h3>
      <span>${blocked} / ${rows.length} ${t('flagged','个场景需复核')}</span></div>
      <div class="decision-metrics">${metric(t('MAE · BPM','平均绝对误差 · BPM'),ab(fmt(a.mae,2),fmt(b.mae,2)))}
      ${metric(t('Coverage','保留率'),ab(fmt(a.coverage)+'%',fmt(b.coverage)+'%'))}
      ${metric(t('False alerts','误报'),ab(a.false,b.false))}
      ${metric(t('Missed episodes','漏报'),ab(a.miss,b.miss))}</div>
      <p class="decision-notes">${t(`Across ${a.episodes} reference episodes, V2 matched ${b.hit}. Repeat alerts changed from ${num(a.repeat)} to ${num(b.repeat)}.`,`共 ${a.episodes} 个心电参考事件，V2 命中 ${b.hit} 个。重复提醒从 ${num(a.repeat)} 次变为 ${num(b.repeat)} 次。`)} ${p.latch?t('Repeat suppression on.','同向抑制已开启。'):t('Repeat suppression off.','同向抑制已关闭。')}</p></div>
      <div class="tb-head"><strong>${t('V1 → V2 by activity','分活动对比 V1 → V2')}</strong><span class="noprint">${t('Select an activity to replay its largest V2 error.','点击活动回放 V2 误差最大的时刻。')}</span></div>
      <div class="table-rail"><table><thead><tr>${cols.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>
      ${rows.map(({act,a,b,flags},i)=>`<tr>
      <td><button class="which" data-drill="${i}">${aName(act)}<svg><use href="#out"/></svg></button></td>
      <td>${num(a.n)}</td><td>${ab(fmt(a.mae,2),fmt(b.mae,2))}</td><td>${ab(fmt(a.coverage)+'%',fmt(b.coverage)+'%')}</td><td>${ab(a.gap,b.gap)}</td><td>${ab(a.false,b.false)}</td><td>${ab(a.repeat,b.repeat)}</td><td>${ab(a.miss,b.miss)}</td>
      <td class="${flags.length?'flag':'valid'}" title="${flags.map(reasoning).join(' · ')}">${flags.map(reasoning).join(' · ')||t('No flags','未触发')}</td>
      </tr>`).join('')}</tbody></table></div>
      <div class="findings"><div><h3>${t('Where to look first','优先复核片段')}</h3><p>${statement}</p>
      <button class="textlink noprint" data-drill="${peakIndex}">${t('Replay this moment','回放该片段')}${arrow}</button></div>
      <div><h3>${t('Review rules','复核规则')}</h3><p>${policy()}</p><p>${t('Scores ≥','评分 ≥')} ${p.gate} · ${p.low}–${p.high} BPM · ${p.confirm} ${t('updates','次连续越界')} · ${p.latch?t('Suppression on','已抑制重复提醒'):t('Suppression off','未抑制重复提醒')}</p></div></div>
      <div class="review-method"><p>${t('All-window MAE uses pooled, overlapping 8 s windows, updated every 2 s. Scores affect coverage and alerts only. Gap is the longest run of withheld updates × 2 s. A single simulated zone stress-tests the selected activities.','平均绝对误差按单一活动内的全部重叠窗口汇总，每窗 8 秒、步长 2 秒。门槛仅影响读数显示与提醒。最长中断按连续拦截次数乘以 2 秒计算。各场景套用同一模拟区间。')}</p>
      <p>${ruleLegend()}</p><p>${methodText(src)} ${t('Engineering simulation only. No device certification or medical use.','工程模拟，仅供评测，不用于设备认证或医疗判断。')}</p>
      <p>PulseTrust · Zhongguo Cai ${src===built?' / Reiss et al. (2019) · <a href="https://doi.org/10.24432/C53890">PPG-DaLiA · doi.org/10.24432/C53890</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · '+t('Adapted estimates and replay','估值与回放改编'):''}</p></div></div>`;
    dotSummary(runs);
    if(!scope)activityChart();
    $('#reviewToggle').onclick=e=>{
      detailsOpen=!detailsOpen;e.currentTarget.setAttribute('aria-expanded',detailsOpen);
      $('#reviewDetails').classList.toggle('is-open',detailsOpen);
    };
    ui.querySelectorAll('[data-person]').forEach(el=>el.onclick=()=>{
      const row=perPerson[+el.dataset.person];s=row.s;pos=row.worst;outer.go('arena')
    });
    if(scope){
      $('#showLatch').onclick=()=>{p.latch=!p.latch;reportBody();$('#showLatch').focus({preventScroll:true})};
      for(const el of ui.querySelectorAll('[data-people-step]'))el.onclick=()=>{
        peoplePage+=Number(el.dataset.peopleStep);reportBody();
        ui.querySelector('.peoplePlot button')?.focus({preventScroll:true})
      };
    }
    ui.querySelectorAll('[data-drill]').forEach(el=>el.onclick=()=>{
      const row=summary.rows[+el.dataset.drill];s=row.s;pos=row.worst;outer.go('arena')
    })
  }
  function peopleGraph(runs){
    const better=perPerson.filter(g=>g.b.mae<g.a.mae-1e-9).length;
    const pageSize=8,pages=Math.ceil(perPerson.length/pageSize);
    peoplePage=Math.max(0,Math.min(peoplePage,pages-1));
    const offset=peoplePage*pageSize,shown=perPerson.slice(offset,offset+pageSize);
    const bound=perPerson.reduce((m,g)=>Math.max(m,Math.abs(g.a.mae-g.b.mae)),.01);
    const worse=perPerson.filter(g=>g.b.mae>g.a.mae+1e-9).length;
    const other=V.report(runs,{...p,latch:!p.latch}).b;
    const off=p.latch?other:summary.b,on=p.latch?summary.b:other;
    return `<div class="byPerson"><div class="tb-head"><strong>${t(`${worse} worse · ${better} better · ${perPerson.length} people`,`${worse} 人误差升高 · ${better} 人降低 · 共 ${perPerson.length} 人`)}</strong>
    <span>${t('MAE change in BPM · largest increases first','平均绝对误差变化 · BPM · 增幅最大者在前')}</span></div>
    <div class="wk-print-people">${perPerson.slice(0,16).map(g=>{
      const delta=g.b.mae-g.a.mae;
      return `<div><b>${g.s.id}</b> <strong>${delta>0?'+':''}${fmt(delta,2)}</strong></div>`
    }).join('')}${perPerson.length>16?`<p>${t('Showing the first 16 by MAE increase. For all participants use the activity report CSV.','按误差增幅展示前 16 位。全部参与者明细见该活动的报告 CSV。')}</p>`:''}</div>
    <div class="peoplePlot noprint" style="--people:${shown.length}">${shown.map((g,i)=>{
      const d=g.b.mae-g.a.mae;
      return `<button data-person="${offset+i}" aria-label="${g.s.id} · V1 ${fmt(g.a.mae,2)} → V2 ${fmt(g.b.mae,2)} BPM" title="${g.s.id} · ${fmt(g.a.mae,2)} → ${fmt(g.b.mae,2)} BPM"><span>${d>0?'+':''}${fmt(d)}</span>
      <span class="stick"><b style="height:${Math.max(1,Math.abs(d)/bound*95)}%;background:${d>0?'#c94d25':'#1c8178'}"></b></span>
      <span>${g.s.id}</span></button>`
    }).join('')}</div>
    ${pages>1?`<div class="wk-pager noprint">
      <button data-people-step="-1" ${peoplePage?'':'disabled'}>‹ ${t('Previous','上一组')}</button>
      <span>${offset+1}–${offset+shown.length} / ${perPerson.length}</span>
      <button data-people-step="1" ${peoplePage+1<pages?'':'disabled'}>${t('Next','下一组')} ›</button>
    </div>`:''}
    <div class="hyp"><div><strong>${t('Suppress repeat alerts after a gap?','中断后抑制重复提醒？')}</strong>
    <div class="noprint suppression-values">${['false','repeat','miss'].map(key=>`<div>${kind(key)}<b>${off[key]} → ${on[key]}</b></div>`).join('')}</div>
    <p>${t(`With suppression off → on, false alerts go from ${off.false} to ${on.false}, repeats from ${off.repeat} to ${on.repeat}, and misses from ${off.miss} to ${on.miss}.`,
           `关闭 → 开启同向抑制，误报 ${off.false} → ${on.false}，重复提醒 ${off.repeat} → ${on.repeat}，漏报 ${off.miss} → ${on.miss}。`)}</p></div>
    <button class="secondary noprint" id="showLatch">${p.latch?t('Turn suppression off','关闭同向抑制'):t('Try suppression','开启同向抑制')}</button></div></div>`
  }
  function checkTargets(){
    for(const el of ui.querySelectorAll('.wk-targets input')){
      if(!el.validity.valid){el.reportValidity();return false}
    }
    return true
  }
  function exportReport(){
    const header=['source','scope','activity','participants','version','windows','all_mae_bpm','kept_windows','coverage_pct','kept_mae_bpm','kept_error_gt10','max_gap_s','reference_episodes','hits','false_alerts','repeats','misses','min_score','lower_bpm','upper_bpm','consecutive','suppress_across_gaps','min_coverage_pct','max_allowed_gap_s','v2_flags','max_v2_error_id','window_end_s','dataset_ref','selected_activity','target_mae_max_bpm','target_hit_min_pct','v2_match_pct','peak_v2_error_bpm','participants_with_higher_mae'];
    const records=[header];
    for(const g of [...summary.rows,...perPerson])for(const v of [1,2]){
      const r=v===1?g.a:g.b;
      records.push([src===built?'PPG-DaLiA':'Local',summary.rows.includes(g)?'activity':'participant',actN[0][g.act],g.people.size,'V'+v,r.n,fmt(r.mae,4),r.kept,fmt(r.coverage,4),r.kept?fmt(r.keptMAE,4):'',r.bad,r.gap,r.episodes,r.hit,r.false,r.repeat,r.miss,p.gate,p.low,p.high,p.confirm,Number(p.latch),p.minKept,p.maxGap,g.flags.join('|'),g.s.id,g.s.rows[g.worst][0],dataset(),scopeID(),p.maxMae??'',p.minHit??'',r.episodes?fmt(100*g.b.hit/g.b.episodes,4):'',fmt(g.peak,4),g.regressed]);
    }
    downloadFile('PulseTrust-report-'+dataset()+'-'+scopeID()+'.csv',records.map(r=>r.join(',')).join('\r\n'))
  }
  function render(){
    pause();sourceFoot();ui.classList.remove('invalid-targets');
    if(expired){offerRecovery();return}
    if(local()&&active(page))lastLocalPage=page;
    if(page!=='report')run();
    ui.innerHTML=title()+(page==='report'?release():page==='arena'?arena():decide());
    selector();
    if(page==='report'){
      reportBody();params();
      $('#editReviewRules').onclick=e=>{if(rulesOpen&&!checkTargets())return;rulesOpen=!rulesOpen;e.currentTarget.setAttribute('aria-expanded',rulesOpen)};
      $('#scopeSelect').onchange=e=>{scope=+e.target.value;mapPerson='';reportPage=0;peoplePage=0;reportBody()};$('#csvReport').onclick=()=>{if(checkTargets())exportReport()};
      $('#printReport').onclick=()=>{if(checkTargets())window.print()};
    }else bindPlot();
  }
  function method(l){
    lang=l;
    $('#workMethod').innerHTML=`<div class="notes"><div><h3>${t('04  /  Compare','04  /  算法对比')}</h3><p>${t('V2 downweights optical peaks at motion frequencies and penalises sudden changes. Only wrist data enters the tracker. The chest reference is used for scoring and parameter selection.','V2 对与运动同频的光学峰值降权，并抑制突变。追踪仅输入腕部记录，胸部参考用于评分和选参。')} ${methodText(built)}</p></div>
      <div><h3>${t('05  /  Simulate','05  /  模拟提醒')}</h3><p>${ruleLegend()}</p></div>
      <div><h3>${t('06  /  Review','06  /  版本评测')}</h3><p>${t(`The first three screens replay S10. The review uses ${built.subjects.length} participants and excludes mixed or unlabelled windows. Quality scores are heuristic. Changing a threshold changes availability. Alert rules are hypothetical. Imported CSV data replaces only Compare, Alerts and Report.`,`前三页回放 S10。报告使用 ${built.subjects.length} 位受试者，排除混合或未标记窗口。质量分来自启发式算法。区间提醒是模拟规则。导入 CSV 仅替换算法对比、提醒模拟和评测报告的数据。`)}</p></div></div>`
  }
  function show(h,l){
    if(page===h&&lang===l){sourceFoot();if(!expired&&active(page)&&page!=='report')plot();return}
    if(h==='lab'){
      const back=local()||expired;
      $('#bridge').href=local()?'#'+lastLocalPage:'#arena';
      $('#bridge span').textContent=back?(l==='zh'?'返回本地评测':'Return to local review'):window.COPY[l].goCompare;
    }
    pause();
    if(h==='decide'&&page!==h)focusEvent=!guidedReplay;
    guidedReplay=false;
    page=h;lang=l;if(active(h))render()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  return {show,method,active,home,fromLab,dataDialog,local,gate:x=>{if(!local())p.gate=x}};
};
