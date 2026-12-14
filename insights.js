/* Date-aligned personal review. It never reads a profile name, notes or raw files. */
(function(){
  'use strict';
  const S=window.ArchiveStore;
  const mean=vs=>vs.length?vs.reduce((s,v)=>s+v,0)/vs.length:null;
  function summary(ix,days=7){
    const end=ix.end,span=days===28?28:7,minimum=Math.ceil(span/2);
    if(!end)return {from:null,end:null,span,minimum,logged:0,metrics:[]};
    const from=S.add(end,1-span);
    const timeline=Array.from({length:span},(_,i)=>{
      const date=S.add(from,i),prior=S.add(date,-span);
      return {date,prior,current:ix.map.get(date)?.values,previous:ix.map.get(prior)?.values}
    });
    const metrics=S.keys.filter(k=>ix.metrics.has(k)).map(key=>{
      const series=timeline.map(d=>({
        date:d.date,prior:d.prior,value:d.current?.[key]??null,base:d.previous?.[key]??null
      }));
      const observed=series.filter(d=>d.value!=null),paired=observed.filter(d=>d.base!=null);
      const count=observed.length,priorCount=series.filter(d=>d.base!=null).length;
      const pairs=paired.length,canCompare=pairs>=minimum;
      const m=mean((canCompare?paired:observed).map(d=>d.value));
      const priorMean=canCompare?mean(paired.map(d=>d.base)):null,delta=canCompare?m-priorMean:null;
      return {key,count,priorCount,pairs,canCompare,mean:m,priorMean,delta,series}
    });
    return {from,end,span,minimum,logged:timeline.filter(d=>d.current).length,metrics}
  }
  // The archive and exports store sleep in minutes. Round once, before splitting into units.
  function duration(v,L,markup=false){
    if(v==null)return '—';
    const total=Math.round(v),h=Math.floor(total/60),m=total%60;
    const part=(n,u)=>markup?`${n} <small>${u}</small>`:n+' '+u;
    if(v>0&&total===0)return L('Under 1 min','不足 1 分钟');
    const hour=h?part(h,L('h','小时')):'';
    const minute=m||!h?part(m,L('min',h?'分':'分钟')):'';
    return [hour,minute].filter(Boolean).join(' ')
  }
  function sleepScale(v){
    const total=Math.max(0,Math.round(v));
    return Math.floor(total/60)+':'+String(total%60).padStart(2,'0')
  }
  const DEFAULT_METRIC='steps';
  function render({root,ix,L,esc,num,go,top,action,summaryPanel,game,analyse,selected=DEFAULT_METRIC,span=7,onSelection}){
    const read=k=>L({steps:'Steps',sleep:'Sleep',hr:'Heart rate',workout:'Exercise',hrv:'HRV',spo2:'SpO₂',rest:'Resting HR'},
      {steps:'步数',sleep:'睡眠',hr:'平均心率',workout:'运动',hrv:'心率变异性',spo2:'血氧',rest:'静息心率'})[k];
    const unit=k=>({steps:L('steps','步'),sleep:L('h','小时'),workout:L('min','分钟'),hr:'bpm',rest:'bpm',hrv:'ms',spo2:'%',})[k];
    const value=(v,k)=>v==null?'—':k==='sleep'?sleepScale(v):num(k==='steps'?Math.round(v):v);
    const exact=(v,k)=>v==null?L('No record','无记录'):k==='sleep'?duration(v,L):value(v,k)+' '+unit(k);
    const labelDelta=(v,k,signed=true)=>{
      const abs=Math.abs(v),n=k==='steps'||k==='sleep'?Math.round(abs):Math.round(abs*10)/10;
      if(k==='sleep'&&!n&&abs>1e-8)return L('<1 min','不到 1 分钟');
      const sign=signed&&n?(v>0?'+':'−'):'';
      return sign+num(n)+' '+(k==='sleep'?L('min','分钟'):k==='spo2'?L('pp','个百分点'):unit(k))
    };
    const heading=L('Health review','健康回顾');
    const q=s=>root.querySelector(s);
    if(!ix.end){
      root.innerHTML=top(heading)+`<div class="pt-empty"><p>${L('Import your first record to start a review.','导入第一条记录后，就能回顾自己的变化。')}</p><div class="pt-row">${action('import',L('Import data','导入数据'),'primary')}${action('pet',L('Visit pet','看看宠物'))}</div></div>`;
      return
    }
    let report=summary(ix,span),dead=false;
    const best=report.metrics.slice().sort((a,b)=>b.count-a.count||b.pairs-a.pairs);
    let key=best.find(m=>m.key===selected)?.key||best[0].key;
    root.innerHTML=top(heading,`<button id="ir-brief" class="secondary">${L('Full recap','综合小结')} ↗</button><div class="ir-period" role="group" aria-label="${L('Review period','回顾周期')}">
      <button type="button" data-span="7">${L('7 days','7 天')}</button><button type="button" data-span="28">${L('28 days','28 天')}</button></div>`)+`
      <div class="ir-meta"><span>${L('Latest record','最近记录')} · ${report.end}</span><span id="ir-count"></span></div>
      <div class="ir-panel"></div>
      <div class="ir-strip" role="group" aria-label="${L('Compare metrics','切换指标')}"></div>
      <div class="ir-actions">
        <div><button type="button" id="ir-claim" class="primary"></button><span role="status" id="ir-result"></span>${action('pet',L('Visit Pip','去看啵芽')+' →','pt-link ir-visit')}</div>
        <details class="ir-notes"><summary>${L('How this works','如何计算')}</summary><p>${L(
          'Periods end on the last date in your archive. Each daily value is compared with the same weekday 7 or 28 days earlier. Gaps stay empty. With fewer than 4 of 7 or 14 of 28 pairs, only the mean of recorded days is shown.',
          '周期截止到档案中最近的记录日。每日数值与 7 天或 28 天前的同一星期几对照，缺失不计为零。两期均有记录的日期不足 4 对或 14 对时，只展示本期有记录日的均值。')}</p>
          <p>${L('Changes use unrounded averages. Sleep is displayed to the nearest minute. Different sensors or wear times may affect comparisons. Review runs on this device. Weekly rewards are for checking in, regardless of readings.',
          '变化按未舍入的均值计算。睡眠时长显示到分钟。设备和佩戴时间的变化会影响对比。分析在本机完成。每自然周可领一次回顾奖励，不看指标高低。')}</p>${action('quality',L('View data quality','查看完整度'),'pt-link')}</details>
        <p>${L('On-device trends only. No diagnosis.','仅供回顾个人趋势，不能用于诊断。')}</p>
      </div>`;
    const claim=q('#ir-claim'),result=q('#ir-result');
    const reward=game(),portrait=document.createElement('img');
    portrait.src=window.pipPoster(reward.skin,reward.item);
    portrait.alt='';portrait.width=40;portrait.height=40;
    q('.ir-actions>div').prepend(portrait);
    const month=d=>d.slice(5).replace('-','/');
    const spanLabel=(a,b)=>month(a)+' – '+month(b);
    function earned(){
      if(!game)return false;
      return !window.PipGarden.available(game(),'review')
    }
    function brief(){
      if(!summaryPanel)return;
      const p=game();
      const habit=report.metrics.find(m=>m.key===p.goal);
      const n=habit?.series.filter(d=>d.value!=null&&d.value>=p.target).length||0;
      const chart=habit?.series.map(d=>`<span title="${d.date} · ${exact(d.value,p.goal)}" class="${d.value==null?'empty':d.value>=p.target?'hit':'below'}"></span>`).join('');
      const compact=s=>L(s,s.replace(/ +/g,''));
      const lines=report.metrics.filter(m=>m.count).map(m=>`<div class="ir-line"><b>${read(m.key)}</b><span>${compact(exact(m.mean,m.key))}</span><span>${m.canCompare?compact(labelDelta(m.delta,m.key)):'—'}</span></div>`).join('');
      const note=L('Only dates recorded in both periods count toward a change. No change is shown for sparse data.','变化仅比较两期都有记录的日期。配对不足时显示横线。');
      summaryPanel(L('Your '+report.span+'-day recap',report.span+' 天综合回顾'),`<div class="ir-letter">
        <p class="ir-dates"><span>${report.from} — ${report.end}</span><span>${L(report.logged+' days recorded','记录 '+report.logged+' 天')}</span></p>
        ${habit?.count?`<div class="ir-stamp">${L('Days meeting your goal','达到个人目标')}<strong>${n} / ${habit.count}</strong></div>
         <div class="ir-stamps">${chart}</div><p>${L('Current goal · ','当前目标 · ')}${exact(p.target,p.goal)}　${L('Teal marks a goal met.','绿色表示达标。')}</p>`:''}
        <div class="ir-line ir-caps"><span>${L('Measure','指标')}</span><span>${L('Mean','均值')}</span><span>${L('Change','较上期')}</span></div>${lines}
        <p>${note} ${L('Device or wear-time changes can affect trends.','更换设备或改变佩戴时间都可能影响趋势。')}</p></div>`)
    }
    q('#ir-brief').onclick=brief;
    function insight(m){
      if(!m.count)return L('No recent values for this metric. Check the source file or choose a different metric.','本期没有该指标。可核对原始文件，或切换其他指标。');
      if(!m.canCompare)return L(
        `Only ${m.pairs} days also have a reading ${report.span} days earlier. We need ${report.minimum} to compare.`,
        `有 ${m.pairs} 天能找到 ${report.span} 天前的记录，至少需要 ${report.minimum} 天才能看出两期差异。`);
      const pairs=m.series.filter(d=>d.value!=null&&d.base!=null);
      const biggest=pairs.reduce((a,d)=>Math.abs(a.value-a.base)>=Math.abs(d.value-d.base)?a:d);
      const diff=biggest.value-biggest.base;
      if(Math.abs(diff)<(key==='steps'?.5:key==='sleep'?1e-8:.05))return L('Matched days are alike at this precision.','在当前显示精度下，各对日期的读数相近。');
      return L(`Largest change on ${month(biggest.date)} · ${labelDelta(diff,key)} vs ${month(biggest.prior)}.`,
        `${month(biggest.date)} 变化最大，比 ${month(biggest.prior)} ${key==='sleep'?(diff>0?'长':'短'):(diff>0?'高':'低')} ${labelDelta(diff,key,false)}。`)
    }
    function plot(m){
      const {series}=m,vals=series.flatMap(d=>[d.value,d.base]).filter(v=>v!=null);
      const low=Math.min(...vals),high=Math.max(...vals);
      const pad=Math.max((high-low)*.12,high*.025,1);
      const min=vals.length?Math.max(0,low-pad):0,max=vals.length?high+pad:1;
      const point=(d,i)=>[100*i/(series.length-1),100*(max-d)/(max-min)];
      function path(field){
        return series.map((d,i)=>d[field]==null?'':((i&&series[i-1][field]!=null?'L':'M')+point(d[field],i).join(','))).join(' ')
      }
      const ticks=series.length===7?series.map((d,i)=>i):[0,6,13,20,27];
      return `<div class="ir-key"><span>${spanLabel(report.from,report.end)}</span><span>${spanLabel(series[0].prior,series.at(-1).prior)}</span></div>
      <div class="ir-frame">
        <div class="ir-scale" aria-hidden="true">${vals.length?[0,.5,1].map(x=>`<span>${value(max-(max-min)*x,key)}</span>`).join(''):''}</div>
        <div class="ir-plane">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="${path('base')}" class="ir-base" vector-effect="non-scaling-stroke" />
            <path d="${path('value')}" class="ir-now" vector-effect="non-scaling-stroke" />
          </svg>
          ${series.map((d,i)=>{
            const label=`${d.date} · ${exact(d.value,key)}   /   ${d.prior} · ${exact(d.base,key)}`;
            return `<button type="button" data-idx="${i}" style="left:${point(0,i)[0]}%;width:${100/(series.length-1)}%" aria-label="${esc(label)}" aria-pressed="false">${d.base!=null?`<span class="ir-dot ir-base" style="top:${point(d.base,i)[1]}%"></span>`:''}${d.value!=null?`<span class="ir-dot ir-now" style="top:${point(d.value,i)[1]}%"></span>`:''}${ticks.includes(i)?`<small>${month(d.date)}</small>`:''}</button>`
          }).join('')}
        </div>
      </div>
      <div class="ir-pick" aria-live="polite"></div>`
    }
    function paint(){
      const m=report.metrics.find(a=>a.key===key);
      onSelection?.(key,report.span);
      root.querySelectorAll('[data-span]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.span===report.span));
      q('#ir-count').textContent=L(`${report.logged} of ${report.span} days recorded`,`${report.span} 天内有 ${report.logged} 天记录`);
      claim.disabled=earned();claim.textContent=earned()?L('Claimed this week ✓','本周已领取 ✓'):L('Claim 18 coins for Pip','领取 18 枚啵芽金币');
      q('.ir-visit').hidden=!earned();
      const diff=m.canCompare?m.delta:null;
      const avgLabel=m.canCompare?L('Average on comparable days','可对比日均值'):L('Average on recorded days','有记录日的均值');
      q('.ir-panel').innerHTML=`<div class="ir-hero">
        <div>${read(key)} · ${avgLabel}</div>
        <h3>${key==='sleep'?duration(m.mean,L,true):`${value(m.mean,key)} <small>${unit(key)}</small>`}</h3>
        <p class="ir-delta">${diff!=null?`<strong>${labelDelta(diff,key)}</strong> ${L('vs','上期')} ${exact(m.priorMean,key)}`:L('Not enough history yet','历史记录还不够')}</p>
        <p class="ir-insight">${insight(m)}</p>
        <div class="ir-breadth">${L('Recorded days','记录天数')} <b>${m.count}/${report.span}</b> · ${L('Comparable','可对比')} <b>${m.pairs}/${report.span}</b></div>
      </div><div class="ir-graph ${report.span===28?'ir-long':''}">${plot(m)}</div>`;
      q('.ir-strip').innerHTML=report.metrics.map(a=>`<button type="button" data-ir-metric="${a.key}" aria-pressed="${a.key===key}"><span>${read(a.key)}</span><strong>${a.canCompare?labelDelta(a.delta,a.key):L('Not enough data','暂不比较')}</strong></button>`).join('');
      root.querySelectorAll('[data-ir-metric]').forEach(b=>b.onclick=()=>{
        key=b.dataset.irMetric;paint();q('[data-ir-metric="'+key+'"]').focus({preventScroll:true})
      });
      const nodes=root.querySelectorAll('[data-idx]');
      function focus(idx){
        nodes.forEach((n,i)=>n.setAttribute('aria-pressed',i===idx));
        const row=m.series[idx];
        q('.ir-pick').innerHTML=`<span>${month(row.date)} <b>${exact(row.value,key)}</b></span><span>${month(row.prior)} <b>${exact(row.base,key)}</b></span>`;
      }
      nodes.forEach((el,i)=>{
        el.onpointerenter=()=>focus(i);
        el.onclick=el.onfocus=()=>focus(i);
        el.onkeydown=e=>{
          if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();nodes[Math.min(nodes.length-1,Math.max(0,i+(e.key==='ArrowRight'?1:-1)))].focus()}
        }
      });
      const last=m.series.findLastIndex(d=>d.value!=null);focus(last<0?m.series.length-1:last)
    }
    root.querySelectorAll('[data-span]').forEach(b=>b.onclick=()=>{report=summary(ix,+b.dataset.span);paint()});
    claim.hidden=typeof analyse!=='function';
    claim.onclick=async()=>{
      if(claim.disabled)return;
      claim.disabled=true;
      try{const msg=await analyse();if(!dead)result.textContent=msg||L('Review complete.','已完成回顾。')}
      catch{if(!dead)result.textContent=L('Unable to save. Please try again.','保存失败，请重试。')}
      finally{if(!dead){claim.disabled=earned();if(earned()){claim.textContent=L('Claimed this week ✓','本周已领取 ✓');q('.ir-visit').hidden=false}}}
    };
    paint();
    return ()=>{dead=true}
  }
  render.summary=summary;
  render.duration=duration;
  window.PulseInsights=render
})();

