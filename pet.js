/* Interactive 3D companion and dressing room. */
window.PipRoom=function({root,lang,L,esc,num,go,action,status,game,save,reduce,demo,ix,panel,close,download,message}){
 const G=PipGarden,q=s=>root.querySelector(s);
 const pict={
  edit:'<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
  camera:'<path d="M3 7H7L9 4h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  moon:'<path d="M20.6 14.6A9 9 0 0 1 9.4 3.4a9 9 0 1 0 11.2 11.2Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  seed:'<circle cx="12" cy="12" r="10" fill="#f8cf76" stroke="#d6a040"/><path d="M5 12h4l2-5 3 10 1-5h4" stroke="#8f5605"/>',
  fruit:'<path d="M12 8c6-4 10 0 8 6-1 3-4 7-8 7S5 17 4 14c-2-6 2-10 8-6Zm0-1c-4 0-5-2-5-5 4 0 5 2 5 5Zm0 1 3-5"/>',
  play:'<path d="M5 8c1-3 4-2 7-2s6-1 7 2c2 6 3 11 1 11-2 1-4-3-6-3h-4c-2 0-4 4-6 3-2 0-1-5 1-11Zm3 1v5m-2.5-2.5h5m4 .5h.1m2.1-2.5h.1"/>',
  book:'<path d="M12 6C8 4 5 4 2 4v14c3 0 6 0 10 2 4-2 7-2 10-2V4c-3 0-6 0-10 2Zm0 0v14"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  gift:'<path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 6-3 12 8c6-11 11 0 0 0"/>',
  tick:'<path d="m5 12 4 4 10-10"/>',
  leaf:'<path d="M11 20C6 20 3 17 3 12 3 6 10 5 21 3c0 11-3 17-10 17ZM3 22l12-12"/>',
  arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>'
 };
 const ic=id=>`<svg aria-hidden="true" viewBox="0 0 24 24">${pict[id]}</svg>`;
 const bt=(key,text,cls='',lab='')=>`<button type="button" class="${cls}" data-pip="${key}" ${lab?'title="'+esc(lab)+'" aria-label="'+esc(lab)+'"':''}>${text}</button>`;
 const labels={care:L('Care','陪伴'),closet:L('Wardrobe','衣橱'),skins:L('Collection','图鉴'),quest:L('Earn coins','赚金币')};
 const title=obj=>L(obj.en,obj.cn),coin=ic('seed'),useSkin=k=>title(G.colours[k]);
 let view='care',chosen='',model=null,dead=false,pending=false,timer=0,restTimer=0,countdown=0,art=0;
 const name=p=>p.name||L('Pip','啵芽');
 const growth=p=>L(['Baby','Growing','Grown'],['幼年期','成长期','成年期'])[G.stage(p.xp)];
 const names=Object.keys(G.colours),wear=Object.keys(G.items);
 const png=(id,s)=>`<img alt="" src="${s||G.assets[id]}" draggable="false">`;
 const strip=`<div class="pip-toolbar"><div class="pip-tabs">${Object.keys(labels).map(k=>bt(k,labels[k])).join('')}</div>
   <div class="pip-wallet">${bt('book',ic('book')+`<span>${L('Artbook','设定集')}</span>`,'pip-icon',L('Character artbook','角色设定集'))}${bt('quest',coin+'<strong></strong>','pip-money',L('Reward balance · earn coins','金币余额 · 赚金币'))}</div></div>`;
 root.innerHTML=`<div class="pip-room">${strip}
  <div class="pip-body">
    <div class="pip-copy"></div>
    <div class="pip-stage">
      <div class="pip-spot"></div><div class="pip-orbit"></div>
      <div class="pip-object"><canvas id="pip-canvas" tabindex="0" role="button" aria-label="${L('Pet Pip, or drag to turn','轻触啵芽，拖动旋转')}"></canvas>
      <div class="pip-flat" hidden></div><div class="pip-fx" aria-hidden="true"></div></div>
      <div class="pip-lens">${bt('photo',ic('camera'),'pip-round',L('Save portrait','保存形象照'))}</div>
      <p class="pip-rotation"></p>
      <div class="pip-toast" role="status" aria-live="polite" hidden></div>
    </div>
  </div><div class="pip-shelf"></div></div>`;
 const room=q('.pip-room'),copy=q('.pip-copy'),shelf=q('.pip-shelf'),toast=q('.pip-toast'),flat=q('.pip-flat'),canvas=q('#pip-canvas');
 function notify(text){
   if(dead)return;
   clearTimeout(timer);toast.hidden=false;toast.textContent=text;
   timer=setTimeout(()=>{toast.hidden=true},3000)
 }
 function fx(symbol='♥'){
   if(reduce||dead)return;
   const host=q('.pip-fx');host.replaceChildren();
   for(let i=0;i<7;i++){
     const el=document.createElement('span');el.textContent=i%3===0?'✦':symbol;
     el.style.setProperty('--px',((i%2?-1:1)*(43+i*16))+'px');el.style.setProperty('--py',-(80+(i*83)%140)+'px');
     el.style.setProperty('--delay',i*55+'ms');el.onanimationend=()=>el.remove();host.append(el)
   }
 }
 function tap(){if(model)model.play('jump');fx()}
 try{model=window.PipModel(canvas,{...G.modelSpec(game()),reduce,onTap:tap})}catch{model=null}
 canvas.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tap()}};
 function fallback(){canvas.hidden=true;flat.hidden=false;flat.onclick=tap;model?.dispose();model=null;paint()}
 canvas.addEventListener('webglcontextlost',fallback);
 if(!model){canvas.hidden=true;flat.hidden=false;flat.onclick=tap}
 function spec(){
   const p=game(),shown=G.modelSpec(p);
   if(view==='closet'){shown.item=chosen;shown.mood='happy'}
   if(view==='skins'){shown.skin=chosen;shown.stage=2;shown.mood='happy'}
   if(countdown)shown.mood='sleep';
   return shown
 }
 function progress(p){
   const a=G.stage(p.xp),limit=[30,75,145][a],next=[L('Blossom','樱花'),L('Tide','潮汐'),L('Moonbeam','流月')][a];
   return `<div class="pip-level"><div><b>${growth(p)}</b><span>${p.xp}${p.xp<limit?' / '+limit:''} XP</span></div>
    <div class="pip-meter"><span style="width:${Math.min(100,p.xp/limit*100)}%"></span></div>
    <p>${p.xp>=145?L('All four editions discovered.','四款形态已全部解锁。'):L('Earn '+(limit-p.xp)+' XP to unlock '+next+'.','再获得 '+(limit-p.xp)+' 点成长值，解锁「'+next+'」。')}</p></div>`
 }
 function headline(a,extra=''){return `<h2 class="${Array.from(a).length>10?'pip-long':''}">${esc(a)}${extra}</h2>`}
 function care(p){
   copy.innerHTML=`<div class="pip-kicker">${status()}</div>${headline(name(p),bt('rename',ic('edit'),'pip-edit',L('Rename','改名字')))}
    <div class="pip-mood">${useSkin(p.skin)} <span>·</span> ${p.sleep?L('Napping','小憩中'):p.xp<30?L('Curious','好奇'):L('Happy','开心')}</div>
    ${progress(p)}
    <div class="pip-buttons">${bt('feed',ic('fruit')+L('Feed','喂一颗莓果')+' <small>−6</small>'+coin,'primary',L('Feed a berry · 6 coins for 10 XP','喂莓果 · 6 金币换 10 点成长值'))}
    ${bt('nap',ic(p.sleep?'sun':'moon')+(p.sleep?L('Wake up','叫醒'):L('Nap','小睡')),'secondary')}</div>`;
   shelf.innerHTML=`<div class="pip-foot">${bt('closet',png('glasses')+`<div>${L('Try on','试戴')} <b>${title(G.items.glasses)}</b></div>`+ic('arrow'),'pip-suggest')}
   ${action('circle',ic('play')+L('Enter playroom','去好友乐园')+ic('arrow'),'pt-link')}</div>`
 }
 function catalog(p){
   const clothes=view==='closet',set=clothes?G.items:G.colours,sel=set[chosen],list=Object.keys(set);
   const owned=clothes?p.closet.includes(chosen):p.xp>=sel.xp;
   const applied=(clothes?p.item:p.skin)===chosen;
   const order=list.indexOf(chosen);
   const kind=clothes?L('Accessory','配件'):L(['Classic','Rare','Rare','Secret'],['普通款','稀有款','稀有款','隐藏款'])[order];
   const price=clothes?sel.cost:0,enough=price<=p.coins;
   const mark=(k,obj)=>clothes?(p.closet.includes(k)?ic('tick'):coin+obj.cost):(p.xp>=obj.xp?ic('tick'):ic('lock')+obj.xp+' XP');
   const hint=owned?(applied?L('Currently worn','已穿戴'):L('In your collection','已拥有')):clothes?L('Preview · no coins spent','试戴中 · 确认后再扣金币'):L((sel.xp-p.xp)+' more XP to unlock.','再获得 '+(sel.xp-p.xp)+' 点成长值即可解锁。');
   copy.innerHTML=`<div class="pip-kicker">${kind}　${String(order+1).padStart(2,'0')} / ${String(list.length).padStart(2,'0')}</div>
   ${headline(title(sel))}<p class="pip-mood">${hint}</p>
   <div class="pip-buttons">${applied?bt('care',L('Done','完成')+ic('tick'),'primary'):!owned&&(!clothes||!enough)?bt('quest',L('Earn coins & XP','赚金币和成长值')+ic('arrow'),'primary'):bt('apply',owned?L('Wear','穿戴'):L('Buy & wear','购买并穿戴')+' '+coin+' '+price,'primary')}
   ${bt('care',L('Back','返回'),'secondary')}</div>`;
   shelf.innerHTML=`<div class="pip-tray" style="--slots:${list.length}">${list.map(k=>`<button data-try="${k}" aria-pressed="${k===chosen}" title="${title(set[k])}"><span class="pip-thumb">${png(k==='none'?'vanilla':k)}</span><span class="pip-thinfo"><b>${title(set[k])}</b><small>${mark(k,set[k])}</small></span></button>`).join('')}</div>`;
   if(shelf.contains(q('[data-try][aria-pressed=true]'))){
     const b=q('[data-try][aria-pressed=true]'),tray=b.parentElement;
     tray.scrollLeft=Math.max(0,b.offsetLeft-tray.clientWidth/2+b.clientWidth/2)
   }
 }
 function goal(p){
   const d=demo?ix.end:G.today(),actual=ix.map.get(d)?.values[p.goal],units=p.goal==='steps'?L('steps','步'):L('min','分钟');
   return {d,actual,units,hit:actual!=null&&actual>=p.target}
 }
 function quest(p){
   const habit=goal(p);
   const available=k=>G.available(p,k);
   const row=(k,cmd,text,detail)=>`<button data-pip="${cmd}" class="pip-mission" ${!available(k)?'disabled':''}><span>${ic(({import:'leaf',review:'book',play:'play',habit:'sun'})[k])}</span><span><b>${text}</b><small>${detail}</small></span><strong>${available(k)?'+'+G.gains[k][0]+coin:ic('tick')}</strong></button>`;
   copy.innerHTML=`<div class="pip-kicker">${status()}</div>
    ${headline(L('Today','今天'))}<div class="pip-quests">
    ${row('import','upload',L('Import new records','导入新记录'),L('First new file of the day','每日首次新增记录'))}
    ${row('review','insights',L('Weekly review','每周回顾'),L('Once per week','每自然周一次'))}
    ${row('play','circle',L('Finish a game','完成一局游戏'),L('Solo or with a friend','每日首局 · 单人或双人'))}
    ${row('habit','habit',L('My daily goal','完成今日目标'),num(habit.actual)+' / '+num(p.target)+' '+habit.units+' · '+L('or rest','或休息'))}
    </div><div class="pip-links">${bt('goal',L('Set a goal','设置目标'),'pt-link')}${bt('rules',L('How it works','奖励规则'),'pt-link')}</div>`;
   shelf.innerHTML=`<div class="pip-foot"><div class="pip-tip">${countdown?L('Rest with Pip · '+countdown+' s','陪啵芽小憩 · '+countdown+' 秒'):demo?L('Demo · changes reset on reload','模拟体验 · 刷新后重置'):L('Your progress stays in this profile.','进度保存在当前档案中。')}</div>
   ${!available('habit')?bt('care',L('Back to Pip','回到啵芽身边'),'secondary'):countdown?bt('stop',L('Cancel','取消'),'secondary'):bt('rest',ic('moon')+L('Take an 8s break','一起小憩 8 秒'),'secondary')}</div>`
 }
 function paint(){
   if(dead)return;
   const p=game(),state=spec();
   room.style.setProperty('--pip-wash',G.colours[state.skin].bg);
   room.style.setProperty('--pip-tone',G.colours[state.skin].tone);
   room.dataset.tab=view;
   q('.pip-money strong').textContent=num(p.coins);
   root.querySelectorAll('.pip-tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pip===view));
   if(view==='care')care(p);else if(view==='quest')quest(p);else catalog(p);
   if(model)model.update(state);
   else flat.innerHTML=png(state.skin,window.pipPoster(state.skin,state.item));
   q('.pip-rotation').textContent=model?L('Drag to turn  /  tap to play','拖动旋转　/　轻触互动'):L('2D preview · standard pose','静态预览 · 标准姿势');
   q('.pip-lens').hidden=!model
 }
 function stop(){clearInterval(restTimer);countdown=0}
 function tab(k){
   stop();view=k;chosen=k==='closet'?(game().item==='none'?'glasses':game().item):game().skin;paint()
 }
 async function commit(next,info,anim){
   if(pending||dead)return;
   const old=game();pending=true;
   try{
     await save(next);if(dead)return;
     const unlock=names.find(k=>old.xp<G.colours[k].xp&&G.colours[k].xp<=next.xp);
     if(unlock){info=L('Unlocked '+useSkin(unlock)+'!','已解锁「'+useSkin(unlock)+'」！');anim='celebrate'}
     paint();if(anim)model?.play(anim);if(info)notify(info);if(anim==='eat'||anim==='celebrate')fx('✦')
   }catch(e){notify(message(e))}
   finally{pending=false}
 }
 async function daily(){
   const p=game();if(!G.available(p,'habit'))return;
   stop();await commit({...G.reward(p,'habit'),sleep:false},L('+8 coins · +5 XP','+8 金币 · +5 成长值'),'celebrate')
 }
 function rest(){
   if(countdown||!G.available(game(),'habit'))return;
   countdown=8;paint();
   restTimer=setInterval(()=>{
    if(document.hidden)return;
    if(--countdown<=0){daily();return}
    q('.pip-tip').textContent=L('Rest with Pip · '+countdown+' s','陪啵芽小憩 · '+countdown+' 秒')
   },1000)
 }
 function settings(){
   const p=game(),select=`<label>${L('Daily goal','每日目标')}<select id="pip-kind"><option value="steps">${L('Steps','步数')}</option><option value="workout">${L('Exercise minutes','运动分钟数')}</option></select></label>`;
   panel(L('Your own pace','按自己的节奏'),select+`<label>${L('Personal target','自定目标')}<input id="pip-limit" required type="number" min="1" step="1" value="${p.target}"></label>
    <p>${L('Today’s records count. Taking a break earns the same reward.','按当天的记录计算。选择休息也能获得同样的奖励。')}</p>`,L('Save','保存'),async()=>{
      const g=document.querySelector('#pip-kind').value,target=Number(document.querySelector('#pip-limit').value);
      close();await commit({...game(),goal:g,target},L('Goal saved','目标已保存'))
    });
   const k=document.querySelector('#pip-kind'),t=document.querySelector('#pip-limit');
   k.value=p.goal;k.onchange=()=>{t.max=k.value==='steps'?100000:1440;t.value=k.value===p.goal?p.target:k.value==='steps'?4000:20};k.onchange()
 }
 function artbook(){
   panel(L('Pip’s sketchbook','啵芽的设定集'),`<img class="pip-sheet" alt="${L('Character studies','角色设定图')}" src="${G.assets[art?'outfits':'family']}"><div class="pt-row">${bt('flip',art?L('View family','形态图册'):L('View outfits','穿搭图册'),'secondary')}${bt('keep',L('Save image ↓','保存原图 ↓'),'pt-link')}</div>`);
   const dlg=document.querySelector('.pt-dialog');
   dlg.querySelector('[data-pip=flip]').onclick=()=>{art=1-art;artbook()};
   dlg.querySelector('[data-pip=keep]').onclick=()=>portrait(G.assets[art?'outfits':'family'],art?'Pip-Outfits':'Pip-Family')
 }
 function portrait(src,label){
   const a=document.createElement('a');a.href=src;a.download=label+'.png';a.click()
 }
 room.onclick=e=>{
   const b=e.target.closest('button');if(!b||pending||dead)return;
   const p=game(),k=b.dataset.pip;
   if(b.dataset.try){chosen=b.dataset.try;paint();model?.play('wave');return}
   if(Object.hasOwn(labels,k)){tab(k);return}
   switch(k){
    case 'feed':if(p.coins<6){tab('quest');notify(L('Earn 6 coins for a berry.','攒满 6 枚金币就能喂莓果。'));return}
      return commit(G.transact(p,'feed'),L('+10 XP · delicious!','好吃！成长值 +10'),'eat');
    case 'apply':{
      const next=G.transact(p,chosen);
      return commit(next,L('Saved to your collection','已穿戴并保存'),'celebrate')
    }
    case 'nap':return commit({...p,sleep:!p.sleep},'',p.sleep?'wave':null);
    case 'rename':
      panel(L('Name your companion','给小伙伴起名'),`<label>${L('Nickname','昵称')}<input id="pip-name" type="text" maxlength="12" placeholder="${L('Pip','啵芽')}" value="${esc(p.name)}"></label>`,L('Save','保存'),async()=>{
        const name=document.querySelector('#pip-name').value.trim();close();await commit({...p,name},'','wave')
      });break;
    case 'book':return artbook();
    case 'photo':if(model){portrait(model.snapshot(),'Pip-'+spec().skin+'-'+spec().item);notify(L('Portrait ready','形象照已生成'))}break;
    case 'upload':return room.querySelector('.pip-import-button').click();
    case 'insights':case 'circle':return go(k);
    case 'goal':return settings();
    case 'habit':
      if(goal(p).hit)return daily();
      if(countdown)return;
      panel(L('Your daily goal','今日目标'),`<p>${goal(p).d||'—'}　${num(goal(p).actual)} / ${num(p.target)} ${goal(p).units}</p><p>${L('You can import more data, or rest with Pip to earn the same coins.','可以补充今天的记录，也可以陪啵芽小憩，领取同样的金币。')}</p>`,L('Rest for 8 seconds','小憩 8 秒'),async()=>{close();rest()});break;
    case 'rest':return rest();
    case 'stop':stop();paint();break;
    case 'rules':panel(L('Coin guide','金币怎么用'),`<p>${L('Your first import with new records earns 12 coins each day. Duplicate rows do not count. Earn 6 for a completed game, 8 for a personal goal or a short rest, and 18 for the weekly review. Each pays once per period.','每天首次导入新记录得 12 金币，重复记录不计。每天首次通关得 6 金币，达成目标或休息得 8 金币，两者选一。每周回顾一次得 18 金币。')}</p><p>${L('Spend 6 coins on a berry for 10 XP. Outfits unlock at 30, 75 and 145 XP. No lost progress on missed days. Coins have no cash value.','6 枚金币能换一颗莓果，喂食增加 10 点成长值。累计 30、75、145 点分别解锁新形态。中断记录不会掉级，金币没有现金价值。')}</p>`);break
   }
 };
 room.insertAdjacentHTML('beforeend','<button hidden type="button" class="pip-import-button" data-do="import"></button>');
 paint();
 return ()=>{dead=true;stop();clearTimeout(timer);canvas.removeEventListener('webglcontextlost',fallback);model?.dispose();room.onclick=null}
};

