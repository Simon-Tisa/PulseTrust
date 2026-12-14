/* Pip's playroom. This closure takes only a cosmetic snapshot. The room, messages
   and photos live in memory until exit. No archive access or external signalling. */
window.PipCircle = function({root,L,esc,top,pet,onWin}){
  const $=s=>root.querySelector(s);
  const B=(k,t,c='secondary')=>`<button type="button" data-pc="${k}" class="${c}">${t}</button>`;
  const skins=['vanilla','berry','tide','night'],items=['none','bow','crown','glasses','beats','citrus','orbit'];
  const safePet=p=>({
    skin:skins.includes(p?.skin)?p.skin:'vanilla',
    stage:[0,1,2].includes(p?.stage)?p.stage:0,
    item:items.includes(p?.item)?p.item:'none'
  });
  const me=safePet(pet);
  const you=L('You','我'),friend=L('Friend','好友');
  const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g,'-').replace(/\//g,'_').slice(0,22);
  const valid=s=>typeof s==='string'&&/^[\w-]{22}$/.test(s);
  let alive=true,paired=false,partner=null,host=true,mode='game',room=null,flipTimer,toastTimer;
  let game=null,rival=null,waveAt=0,posts=[],draft=null,panel='',pending=0;
  const rules=L('Find six pairs. Take turns when a friend joins.','找出六对图案。双人模式下轮流翻牌。');
  const icons=[
    ['#faab2c','<path d="M24 4L30 16L44 19L34 29L36 43L24 36L12 43L14 29L4 19L18 16Z"/>'],
    ['#117f6d','<path d="M23 40Q25 27 18 19M24 32Q26 23 34 17" fill="none" stroke="currentColor" stroke-width="4"/><path d="M22 26Q3 28 4 11Q23 8 22 26M25 23Q24 4 44 5Q44 25 25 23"/>'],
    ['#f35e50','<path d="M24 42Q-5 22 9 10Q16 5 24 14Q32 5 39 10Q53 22 24 42Z"/>'],
    ['#6961a9','<path d="M21 4A20 20 0 1 0 44 28A17 17 0 0 1 21 4"/><path d="M35 3L37 10L44 12L37 14L35 21L33 14L26 12L33 10Z"/>'],
    ['#4487bf','<path d="M12 37A10 10 0 0 1 9 18A12 12 0 0 1 33 17A10 10 0 0 1 36 37Z"/>'],
    ['#ef7eab','<path d="M24 14C23 -1 8 5 13 16C1 9 -2 26 12 26C-2 34 12 44 18 34C15 48 34 47 30 35C40 45 50 30 36 26C51 25 44 10 35 16C40 5 25 -1 24 14"/><circle cx="24" cy="24" r="6" fill="#fff8ce"/>']
  ];
  const iconLabels=L(['Star','Sprout','Heart','Moon','Cloud','Blossom'],['星星','嫩芽','爱心','月亮','云朵','小花']);
  const icon=(i,klass='')=>`<svg class="pc-icon ${klass}" style="color:${icons[i][0]}" viewBox="0 0 48 48" aria-hidden="true">${icons[i][1]}</svg>`;
  const paw='<svg class="pc-paw" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 31Q24 11 34 31Q41 43 25 39Q7 43 14 31"/><ellipse cx="9" cy="21" rx="4" ry="6"/><ellipse cx="19" cy="13" rx="4" ry="6"/><ellipse cx="30" cy="13" rx="4" ry="6"/><ellipse cx="39" cy="21" rx="4" ry="6"/></svg>';
  root.innerHTML=top(L('Playroom','好友乐园'),`<div class="pc-tabs">${B('game',L('Play','游戏'),'')}${B('wall',L('Moments','动态墙'),'')}</div><div id="pc-link"></div>`)+`
    <div id="pc">
      <div class="pc-field">
        <div class="pc-fieldtop"><span id="pc-status"></span>${B('wave',L('Wave','挥手'),'pc-wave')}</div>
        <div class="pc-scenery"><div></div><div></div><div></div></div>
        <div class="pc-sky">${icon(4)}${icon(0)}${icon(4)}${icon(5)}${icon(1)}${icon(5)}</div>
        <div id="pc-pets"></div>
        <div class="pc-notice" role="status" hidden></div>
      </div>
      <div id="pc-board"></div>
      <div id="pc-wall" hidden></div>
    </div>
    <dialog id="pc-dia" class="pt-dialog"></dialog>`;
  const dia=$('#pc-dia'),q=s=>dia.querySelector(s);
  function toast(msg){
    if(!alive||!msg)return;
    const n=$('.pc-notice');n.textContent=msg;n.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,4000)
  }
  function figure(p,i){
    const outfit={none:'',bow:L('Bow','蝴蝶结'),crown:L('Crown','皇冠'),glasses:L('Glasses','眼镜'),beats:L('Headphones','耳机'),citrus:L('Tangerine','橘子'),orbit:L('Orbit','星环')}[p.item];
    return `<div class="pc-character"><img src="${window.pipPoster(p.skin,p.item)}" alt="${i?friend:you}" style="width:${84+p.stage*8}%"><span>${i?friend:you}${outfit?' · '+outfit:''}</span></div>`
  }
  function render(){
    $('#pc-link').innerHTML=B(paired?'leave':'invite',paired?L('Leave room','退出房间'):L('Invite / join','邀请 / 加入'),paired?'secondary':'primary');
    $('#pc-status').textContent=paired?L('Two players','双人在线'):rival?L('Offline challenge','离线挑战'):L('Solo','单人模式');
    $('#pc-pets').innerHTML=figure(me,0)+(paired?figure(partner,1):rival?figure(rival.pet,1):'');
    $('#pc').classList.toggle('pc-duo',!!(paired||rival));
    view(mode)
  }
  function view(m){
    mode=m;$('#pc-board').hidden=m==='wall';$('#pc-wall').hidden=m!=='wall';
    root.querySelectorAll('.pc-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pc===m)));
    if(m==='wall')showWall();else board()
  }
  function wave(remote=false){
    const img=$('#pc-pets').querySelectorAll('img')[remote?1:0];if(!img)return;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      img.animate([{transform:'translateY(0)'},{transform:'translateY(-8%) rotate(-10deg)'},{transform:'translateY(-4%) rotate(8deg)'},{transform:'translateY(-7%) rotate(-4deg)'},{transform:'translateY(0)'}],{duration:740,easing:'ease-in-out'})
    }
    if(remote)toast(L('Your friend waved!','好友向你挥手了！'));
    else if(paired){send({k:'wave'});toast(L('Wave sent','已向好友挥手'))}
    else toast(L('Hello, little sprout!','你好呀，啵芽！'))
  }

  // Both players execute the same turn sequence. The host generates the deck.
  function shuffle(seed){
    // Room creation uses secure random IDs. This seed only reproduces a board.
    let x=parseInt(seed,16)>>>0;
    function next(){x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
    const deck=Array.from({length:12},(_,i)=>i%6);
    for(let i=11;i>0;i--){const j=Math.floor(next()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
    return deck
  }
  const canStart=()=>!game||game.done;
  function challenge(){
    if(paired)return;
    reset();
    const code=game?.done?`PIP-${game.seed}-${Math.floor(game.step/2)}-${skins.indexOf(me.skin)}${me.stage}${items.indexOf(me.item)}`:'';
    const target=L('Challenge a friend','离线挑战');
    modal(target,`<p>${L('Play the same deck on different devices. Fewer turns wins. Codes contain your pet look, the deck and turns. No profile or health data.','两台设备用同一副牌，比谁回合更少。挑战码仅含牌局、回合数和宠物外观，不含档案或健康数据。')}</p>
      ${code?output(code):B('solo',L('Play to get my code','先玩一局获取挑战码'),'primary')}
      <label>${L('Have a challenge code?','已有好友挑战码？')}<input type="text" id="pc-challenge" maxlength="40" placeholder="PIP-……" autocomplete="off"></label>
      <p role="alert" id="pc-code-error"></p>${B('race',L('Accept challenge','接受挑战'))}`,'challenge')
  }
  function race(){
    const m=/^PIP-([0-9a-f]{8})-([0-9]{1,6})-([0-3])([0-2])([0-6])$/i.exec(q('#pc-challenge').value.trim());
    if(!m||+m[2]<6){q('#pc-code-error').textContent=L('Check the challenge code.','请核对挑战码。');return}
    close();game=null;mode='game';rival={seed:m[1],turns:+m[2],pet:{skin:skins[+m[3]],stage:+m[4],item:items[+m[5]]}};
    start({id:token(),seed:rival.seed,deck:shuffle(rival.seed)});render()
  }
  function start(msg){
    if(!canStart())return;
    if(!msg){
      if(paired&&!host)return;
      const seed=crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0');
      msg={k:'start',id:token(),deck:shuffle(seed),seed};if(paired&&!send(msg))return
    }
    if(!valid(msg.id)||!Array.isArray(msg.deck)||msg.deck.length!==12||
       !msg.deck.every(v=>Number.isInteger(v)&&v>=0&&v<6)||[...msg.deck].sort().join('')!=='001122334455')return;
    game={seed:msg.seed,deck:msg.deck,id:msg.id,step:0,opened:[],found:new Set(),turn:0,score:[0,0],done:false};
    view('game')
  }
  function board(){
    const g=game,local=host?0:1,turn=g?.turn===local,total=g?g.found.size/2:0;
    const turns=Math.floor((g?.step||0)/2);
    const label=g?.done&&rival?(turns===rival.turns?L('A tie!','平局！'):turns<rival.turns?L('You won!','挑战成功！'):L('Garden complete!','配对完成！')):!g?L('Memory garden','翻牌花园'):g.done?L('Garden complete!','花园开满了！'):paired?(turn?L('Your turn','轮到你了'):L('Their turn','好友回合')):L('Find a pair','配成一对');
    const score=paired?`${you} ${g?.score[local]||0} · ${friend} ${g?.score[1-local]||0}`:rival?`${you} ${turns} · ${friend} ${rival.turns} ${L('turns','回合')}`:L('Turns ','回合 ')+turns;
    const tiles=(g?.deck||[0,1,3,5,4,2,5,0,2,3,1,4]).map((v,i)=>{
      const found=g?.found.has(i),open=!g||found||g.opened.includes(i),dis=!g||!turn||open;
      return `<button type="button" data-pc="flip" data-card="${i}" class="pc-tile ${open?'pc-open':''} ${found?'pc-found':''}" aria-label="${i+1} · ${open?iconLabels[v]:L('Hidden','未翻开')}" ${dis?'disabled':''}>${open?icon(v):paw}</button>`
    }).join('');
    $('#pc-board').innerHTML=`<div class="pc-head"><h3 aria-live="polite">${label}</h3><span>${total} / 6</span></div>
      <div class="pc-grid">${tiles}</div>
      <div class="pc-bottom"><p>${g?score:rules}</p>${!paired&&g?.done?B('challenge',L('Challenge','挑战码'),'pt-link'):''}${canStart()?(paired&&!host?`<small>${L('Host starts','等房主开始')}</small>`:B('play',g?L('Play again','再来一局'):L('Start','开始游戏'),'primary')):B('help',L('Rules','玩法'),'pt-link')}</div>`
  }
  async function flip(i,msg){
    const g=game;
    if(!g||g.done||!Number.isInteger(i)||i<0||i>11||g.found.has(i)||g.opened.includes(i))return;
    if((g.turn===(host?0:1))===!!msg)return;
    if(msg&&(msg.step!==g.step||msg.id!==g.id))return;
    if(paired&&!msg&&!send({k:'flip',id:g.id,i,step:g.step}))return;
    if(g.opened.length===2){clearTimeout(flipTimer);g.opened=[]}
    g.opened.push(i);g.step++;
    if(g.opened.length===2){
      const [a,b]=g.opened;
      if(g.deck[a]===g.deck[b]){
        g.score[g.turn]++;g.found.add(a);g.found.add(b);g.opened=[];g.done=g.found.size===12;
      }else{
        clearTimeout(flipTimer);flipTimer=setTimeout(()=>{if(alive&&g===game){g.opened=[];board()}},1450);
      }
      if(paired)g.turn=1-g.turn;
    }
    board();
    if(g.done){
      try{const reward=await onWin();if(!alive||game!==g)return;toast(reward)}
      catch{if(alive)toast(L('Game complete. Could not save the reward.','配对完成，奖励保存失败。'))}
    }else if(msg&&mode==='wall'&&g.turn===(host?0:1))toast(L('Your turn in Play','游戏轮到你了'))
  }

  // Local-only draft, explicitly sent as a small, re-encoded JPEG.
  function showWall(){
    const label=paired?L('Room moments','双人动态'):L('My moments','我的动态');
    $('#pc-wall').innerHTML=`<div class="pc-head"><h3>${label}</h3>${B('compose',L('+ Add','＋ 发布'),'secondary')}</div>
     <p class="pc-copy">${paired?L('Only you two. Leaving this page clears the room.','仅双方可见，离开页面清空房间。'):L('Private to this page. Leaving clears your posts.','仅当前页面可见，离开后清空。')}</p>
     ${posts.length?`<div class="pc-feed">${posts.map((x,i)=>`<article>${x.pic?`<button data-pc="view" data-no="${i}"><img src="${x.pic}" alt="${L('Shared photo','分享图片')}"></button>`:''}
       <div><small>${x.remote?friend:you} · ${x.shared?L('Room','房间'):L('Only me','仅自己')}</small><p>${esc(x.text)}</p></div></article>`).join('')}</div>`:
       `<div class="pc-blank">${icon(5)}<p>${L('Share a small joy from today.','记下一件今天的小确幸。')}</p>${B('compose',L('Write a post','写动态'),'pt-link')}</div>`}`
  }
  function post(x){
    posts.unshift(x);posts.length=Math.min(20,posts.length);
    if(mode==='wall')showWall();
    if(x.remote)toast(L('A new moment from your friend.','收到好友动态。'))
  }
  async function jpeg(file){
    if(!file||file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error();
    const bitmap=await createImageBitmap(file);
    try{
      const canvas=document.createElement('canvas'),w=bitmap.width,h=bitmap.height;
      const factor=Math.min(1,700/Math.max(w,h));
      canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(h*factor));
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.82,.62,.4,.2]){const value=canvas.toDataURL('image/jpeg',quality);if(value.length<147000)return value}
      throw Error()
    }finally{bitmap.close()}
  }
  function compose(){
    draft={text:'',pic:''};
    modal(L('New moment','写动态'),`<textarea id="pc-caption" maxlength="160" placeholder="${L('A little note…','说点什么…')}"></textarea>
      <label>${L('Optional photo · up to 8 MB','可选照片 · 最大 8 MB')}<input id="pc-file" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <img hidden class="pc-preview" alt="${L('Photo preview','照片预览')}">
      <p role="alert" id="pc-photo-error"></p>${B('review',L('Preview','预览'),'primary')}`,'compose');
    q('#pc-file').onchange=async e=>{
      const id=++pending,button=q('[data-pc=review]'),img=q('.pc-preview'),note=q('#pc-photo-error');
      draft.pic='';note.textContent='';img.hidden=true;button.disabled=true;
      if(!e.target.files.length){button.disabled=false;return}
      try{
        const value=await jpeg(e.target.files[0]);if(id!==pending||!alive||!draft)return;
        draft.pic=value;img.src=value;img.hidden=false
      }catch{note.textContent=L('Choose a smaller PNG, JPEG or WebP.','请使用较小的 PNG、JPEG 或 WebP。')}
      finally{button.disabled=false}
    }
  }
  function review(){
    if(!draft)return;
    draft.text=q('#pc-caption').value.trim();
    if(!draft.text&&!draft.pic){q('#pc-photo-error').textContent=L('Add a photo or a note first.','请先填写文字或选择照片。');return}
    modal(L('Preview','预览'),`${draft.pic?`<img class="pc-preview" src="${draft.pic}" alt="${L('Photo preview','照片预览')}">`:''}
      <p>${esc(draft.text)}</p><p>${paired?L('Visible to your one paired friend for this session. They could save a copy. Omit private details.','仅发送给本房间的另一位好友，离开即清空。对方可另存副本，请勿发送敏感信息。'):L('Visible only here until you leave.','仅在本页面暂存，离开后清空。')}</p>
      ${paired?B('send',L('Send to this friend','确认发送给这位好友'),'primary'):''}${B('private',L('Keep local only','仅自己可见'),paired?'secondary':'primary')}`,'preview')
  }
  function doPost(shared){
    if(panel!=='preview'||!draft)return;
    if(shared){
      if(!paired)return;
      const id=token(),n=Math.ceil(draft.pic.length/12000);
      if(!send({k:'note',id,text:draft.text,n}))return;
      for(let i=0;i<n;i++)if(!send({k:'piece',id,i,part:draft.pic.slice(i*12000,(i+1)*12000)}))return
    }
    post({...draft,shared});close()
  }


  // Transport. WebRTC host candidates only, no rendezvous or relay server.
  function modal(label,body,kind=''){
    panel=kind;
    dia.innerHTML=`<div class="pt-pophead"><h3>${label}</h3>${B('close','×','pt-step')}</div>${body}`;
    dia.setAttribute('aria-label',label);q('[data-pc=close]').setAttribute('aria-label',L('Close','关闭'));
    if(!dia.open)dia.showModal()
  }
  function close(){
    pending++;draft=null;panel='';dia.close();dia.replaceChildren();
    if(!paired&&room)reset()
  }
  function reset(){
    const r=room;room=null;
    if(r){
      clearTimeout(r.timeout);clearTimeout(r.iceTimer);clearTimeout(r.loss);
      try{r.bc?.close();r.wire?.close();r.pc?.close()}catch{}
    }
    if(paired){
      game=null;partner=null;paired=false;host=true;clearTimeout(flipTimer);
      posts=posts.filter(x=>!x.shared)
    }
  }
  function exit(tell=true,reason=''){
    if(paired&&tell)try{room.transmit(JSON.stringify({k:'bye'}))}catch{}
    reset();close();
    if(alive){render();toast(reason||L('Back to solo play.','已回到单人模式。'))}
  }
  function fail(r){
    if(r!==room||!alive)return;
    const message=r.pc?L('Check both codes. Your network must allow direct WebRTC and local discovery. Try two tabs in one browser instead.','请核对配对码。局域网需允许设备互访和本地发现，若受限可试用同浏览器双标签页模式。'):L('Connection ended. Check the codes or try a new room.','连接已结束。请检查配对码或新建房间。');
    if(paired)return exit(false,message);
    reset();modal(L('Could not connect','未能连接'),`<p>${message}</p>${B('invite',L('Try again','重试'),'primary')}`)
  }
  function send(msg){
    if(!room?.transmit)return false;
    try{room.transmit(JSON.stringify(msg));return true}catch{fail(room);return false}
  }
  function connect(r,incoming){
    if(!alive||room!==r||paired)return;
    clearTimeout(r.timeout);paired=true;host=r.host;rival=null;partner=safePet(incoming);game=null;mode='game';close();render();
    toast(L('A friend joined!','好友已加入！'))
  }
  function receive(r,raw){
    if(!alive||r!==room||typeof raw!=='string'||raw.length>12600)return;
    let m;try{m=JSON.parse(raw)}catch{return}
    if(!m||typeof m.k!=='string')return;
    if(m.k==='hello'&&m.host!==r.host&&typeof m.host==='boolean')return connect(r,m.pet);
    if(!paired)return;
    if(m.k==='bye')return exit(false);
    if(m.k==='start'&&!host)return start(m);
    if(m.k==='flip')return flip(m.i,m);
    if(m.k==='wave'&&Date.now()-(r.wave||0)>600){r.wave=Date.now();wave(true)}
    if(m.k==='note'&&valid(m.id)&&typeof m.text==='string'&&m.text.length<=160&&Number.isInteger(m.n)&&m.n>=0&&m.n<=13){
      r.note=null;
      if(!m.n&&m.text.trim())post({remote:true,text:m.text,shared:true});
      if(m.n)r.note={id:m.id,text:m.text,n:m.n,j:0,pic:''}
    }
    const n=r.note;
    if(m.k==='piece'&&n&&n.id===m.id&&m.i===n.j&&typeof m.part==='string'&&m.part.length<=12000){
      n.pic+=m.part;n.j++;
      if(n.j===n.n){
        r.note=null;
        if(n.pic.length>147000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(n.pic))return;
        post({remote:true,text:n.text,pic:n.pic,shared:true})
      }
    }
  }
  function invite(tabs=false){
    if(paired)return;
    reset();
    modal(L('Play together','邀请好友'),`
      <div class="pc-tabs">${B('tabs',L('Two tabs','同浏览器'),'')}${B('invite',L('Same Wi-Fi','同一 Wi-Fi'),'')}</div>
      <p>${tabs?L('Open this page in two tabs in the same browser. Create a room in one and join with its code in the other.','同一浏览器打开两个相同页面。一边创建房间，另一边粘贴邀请码加入。'):L('Both devices must allow local discovery and direct WebRTC. Exchange invitation and reply codes privately. Codes include network details.','同一局域网须允许设备互访和本地发现。创建邀请，发给好友，再粘贴好友回码。配对码含网络信息，请私下传递。')}</p>
      <p>${L('Joining shares your pet look and moves only. No profile, health records or automatic photo sharing. Leaving Playroom or changing language ends the session.','加入时只分享宠物外观和游戏操作，不发送档案和健康数据。照片须单独确认。离开乐园或切换语言会结束会话。')}</p>
      <div class="pc-row">${B(tabs?'bcreate':'rcreate',L('Create room','创建房间'),'primary')}${B(tabs?'bjoin':'rjoin',L('Join with code','输入邀请码'))}</div>${B('challenge',L('Different networks? Use a challenge code →','不在同一网络？试试离线挑战码 →'),'pt-link')}`,'invite');
    q('[data-pc='+(tabs?'tabs':'invite')+']').setAttribute('aria-pressed','true')
  }
  const input=()=>`<textarea id="pc-in" autocomplete="off" spellcheck="false" maxlength="16000" placeholder="${L('Paste code here','在此粘贴配对码')}"></textarea>`;
  const output=code=>`<textarea readonly spellcheck="false" id="pc-out">${esc(code)}</textarea>${B('copy',L('Copy code','复制配对码'),'pt-link')}`;
  function join(tabs){
    modal(L('Join a friend','加入好友房间'),input()+B(tabs?'baccept':'raccept',L('Join','加入'),'primary'),'invite')
  }
  function makeRoom(isHost){
    reset();
    const r=room={host:isHost};r.timeout=setTimeout(()=>fail(r),180000);return r
  }
  function twoTabs(isHost){
    const code=isHost?token():q('#pc-in').value.trim();
    const r=makeRoom(isHost);
    try{
      if(!valid(code))throw Error();
      const channel=r.bc=new BroadcastChannel('pip-room-v1-'+code),nonce=token();
      let peer='';
      r.transmit=body=>channel.postMessage({to:peer,from:nonce,body});
      const hello=()=>send({k:'hello',host:r.host,pet:me});
      channel.onmessage=e=>{
        const p=e.data;if(r!==room||!valid(p?.from))return;
        if(!peer&&isHost&&p.type==='join'){peer=p.from;hello();return}
        if(!peer&&!isHost&&p.to===nonce){peer=p.from;hello()}
        if(p.to===nonce&&p.from===peer)receive(r,p.body)
      };
      if(!isHost)channel.postMessage({type:'join',from:nonce});
      modal(L('Two tabs','同浏览器配对'),isHost?output(code)+`<p>${L('Enter this code in the other tab. Valid for 3 min.','请在另一标签页输入此码，3 分钟内有效。')}</p>`:`<p>${L('Joining… Check the room code if this takes a while.','正在加入… 若未连接请核对邀请码。')}</p>`,'invite')
    }catch{fail(r)}
  }
  function decode(code,type){
    if(!code.startsWith('PIP1:')||code.length>16000)throw Error();
    const data=atob(code.slice(5));
    if(!data.startsWith(type+'|'))throw Error();
    const sdp=data.slice(type.length+1);
    if(!sdp.startsWith('v=0')||!sdp.includes('m=application ')||/^m=(?!application )/m.test(sdp))throw Error();
    const candidates=sdp.split(/\r?\n/).filter(s=>s.startsWith('a=candidate:'));
    if(!candidates.length||!candidates.every(c=>/ typ host(?: |$)/.test(c)))throw Error();
    return {type,sdp}
  }
  async function rtc(isHost){
    const inputText=isHost?'':q('#pc-in').value.trim();
    const r=makeRoom(isHost);
    modal(L('Local network','同一局域网'),`<p>${L('Preparing the private link…','正在准备点对点连接…')}</p>`,'invite');
    try{
      const pc=r.pc=new RTCPeerConnection({iceServers:[]});
      function wire(ch){
        if(r!==room||r.wire||ch.label!=='pip-v1'){ch.close();return}
        r.wire=ch;
        r.transmit=body=>{if(ch.readyState!=='open'||ch.bufferedAmount>900000)throw Error();ch.send(body)};
        let greeted=false;
        ch.onopen=()=>{if(room===r&&!greeted){greeted=true;send({k:'hello',host:isHost,pet:me})}};
        if(ch.readyState==='open')ch.onopen();
        ch.onmessage=e=>receive(r,e.data);ch.onclose=ch.onerror=()=>fail(r)
      }
      pc.onconnectionstatechange=()=>{
        if(r!==room)return;
        if(['closed','failed'].includes(pc.connectionState))fail(r);
        if(pc.connectionState==='disconnected'){clearTimeout(r.loss);r.loss=setTimeout(()=>{if(pc.connectionState==='disconnected')fail(r)},9000)}
      };
      if(isHost)wire(pc.createDataChannel('pip-v1'));
      else{pc.ondatachannel=e=>wire(e.channel);await pc.setRemoteDescription(decode(inputText,'offer'))}
      await pc.setLocalDescription(isHost?await pc.createOffer():await pc.createAnswer());
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        r.iceTimer=setTimeout(resolve,4500);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(r.iceTimer);resolve()}}
      });
      if(room!==r||paired)return;
      const {type,sdp}=pc.localDescription;
      const code='PIP1:'+btoa(type+'|'+sdp);
      decode(code,type);
      if(isHost)modal(L('Invite a friend','邀请好友'),`<p>${L('1. Send this code privately. It expires in 3 min.','1. 私下发送此邀请码，3 分钟内有效。')}</p>${output(code)}
        <p>${L('2. Enter their reply below.','2. 把好友的回码粘贴在这里。')}</p>${input()}${B('rfinish',L('Connect','确认连接'),'primary')}`,'invite');
      else modal(L('Reply to host','发送回码'),`<p>${L('Send this reply privately to the host. Stay here until they connect.','请把此回码私下发给房主，保留当前页面等待连接。')}</p>${output(code)}`,'invite')
    }catch{fail(r)}
  }
  async function accept(){
    const r=room;
    try{
      const desc=decode(q('#pc-in').value.trim(),'answer');
      modal(L('Connecting…','正在连接…'),`<p>${L('Keep both devices on the same local network.','两台设备请保持在同一局域网。')}</p>`,'invite');
      await r.pc.setRemoteDescription(desc);
      if(room===r&&!paired){clearTimeout(r.timeout);r.timeout=setTimeout(()=>fail(r),21000)}
    }catch{fail(r)}
  }
  async function copy(){
    const n=q('#pc-out'),b=q('[data-pc=copy]');n.focus();n.select();
    try{await navigator.clipboard.writeText(n.value);b.textContent=L('Copied','已复制')}
    catch{b.textContent=L('Selected · copy manually','已选中，请手动复制')}
  }
  function click(e){
    const btn=e.target.closest('button[data-pc]');if(!btn||!alive||btn.disabled)return;
    const act=btn.dataset.pc;
    switch(act){
      case 'game':case 'wall':view(act);break;
      case 'help':modal(L('How to play','玩法'),`<p>${L('Flip two cards. A match keeps both face up. Take turns with your friend until you find all six pairs. Both players can earn the daily reward.','每次翻两张，配对成功的牌会保留。轮流操作，找齐六对通关。两人均有机会领取当日奖励。')}</p>`);break;
      case 'play':if(rival)rival=null;start();render();break;
      case 'challenge':challenge();break;
      case 'race':race();break;
      case 'solo':close();mode='game';game=null;rival=null;start();render();break;
      case 'flip':flip(+btn.dataset.card);break;
      case 'wave':if(Date.now()-waveAt>600){waveAt=Date.now();wave()}break;
      case 'compose':compose();break;
      case 'review':review();break;
      case 'private':doPost(false);break;
      case 'send':doPost(true);break;
      case 'view':{
        const x=posts[+btn.dataset.no];if(x?.pic)modal(x.remote?friend:you,`<img class="pc-preview" src="${x.pic}" alt="${L('Photo','照片')}"><p>${esc(x.text)}</p>`);
        break
      }
      case 'invite':invite(btn!==q('[data-pc=invite]'));break;
      case 'tabs':invite(true);break;
      case 'rcreate':rtc(true);break;
      case 'rjoin':join(false);break;
      case 'raccept':rtc(false);break;
      case 'rfinish':accept();break;
      case 'bcreate':twoTabs(true);break;
      case 'bjoin':join(true);break;
      case 'baccept':twoTabs(false);break;
      case 'copy':copy();break;
      case 'close':close();break;
      case 'leave':exit();break;
    }
  }
  root.addEventListener('click',click);
  dia.oncancel=e=>{e.preventDefault();close()};
  render();
  const cleanup=()=>{
    if(!alive)return;
    alive=false;exit();posts=[];game=null;root.removeEventListener('click',click);window.removeEventListener('pagehide',cleanup);
    clearTimeout(flipTimer);clearTimeout(toastTimer);
  };
  window.addEventListener('pagehide',cleanup);
  return cleanup
};

