/* Local vault. The profile alias is public in this browser. Health contents are sealed.
   A read/write transaction rejects stale edits from a second tab. */
window.ArchiveStore=(()=>{
  'use strict';
  const day=86400000, keys=['steps','hr','sleep','workout','rest','hrv','spo2'];
  const iso=ms=>new Date(ms).toISOString().slice(0,10), add=(d,n)=>iso(Date.parse(d)+day*n);
  const valid=d=>typeof d==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d))===d;
  const empty=()=>({records:[],events:[],duplicates:0});
  const round=n=>Math.round(n*100)/100;
  function check(a){
    if(!a||!Array.isArray(a.records)||a.records.length>600000||!Array.isArray(a.events)||a.events.length>10000||!Number.isSafeInteger(a.duplicates)||a.duplicates<0)throw Error('shape');
    for(const r of a.records){
      if(!valid(r.date)||!keys.includes(r.metric)||!Number.isFinite(r.value)||r.value<0||r.value>1e9||
        ![r.source,r.start,r.end].every(x=>typeof x==='string'&&x.length<=1024))throw Error('shape')
    }
    for(const e of a.events)if(!valid(e.date)||typeof e.title!=='string'||!e.title.trim()||e.title.length>120)throw Error('shape');
    return a
  }
  const hasZone=t=>/(?:Z|[+-]\d{2}:\d{2})$/.test(t);
  // Treat unzoned legacy times as wall-clock values. Never let the viewer's
  // current timezone change the overlap of a saved pair of activities.
  const instant=t=>t?Date.parse(hasZone(t)?t:t+'Z'):NaN;
  const stamp=t=>!t?'':(hasZone(t)?'U':'W')+instant(t);
  function identity(r){
    const when=(r.start||r.end)?'':r.date;
    return JSON.stringify([r.source,r.metric,when,stamp(r.start),stamp(r.end),r.metric==='steps'?null:r.value]);
  }
  const daily=r=>r.metric==='steps'&&!r.start&&!r.end;
  function merge(data,batch,policy='review'){
    const records=data.records.slice(),slots=new Map(),issues=new Map(),changed=new Set();
    let duplicates=0;
    for(let i=0;i<records.length;i++)slots.set(identity(records[i]),i);
    for(const r of batch){
      if(r.metric==='spo2'&&r.value<=1)throw Error('oxygen');
      const id=identity(r),i=slots.get(id);
      if(i===undefined){slots.set(id,records.length);records.push(r);continue}
      const old=records[i],isWorkout=r.metric==='workout';
      if(isWorkout&&old.avgHr!=null&&r.avgHr==null){duplicates++;continue}
      if(isWorkout && r.avgHr!=null && old.avgHr==null){
        records[i]={...old,avgHr:r.avgHr};changed.add(i);continue
      }
      const clash=old.value!==r.value || (isWorkout && r.avgHr!=null && old.avgHr!==r.avgHr);
      if(clash||issues.has(id)){
        const prev=issues.get(id)||{first:old,existing:i<data.records.length};
        prev.last=r;issues.set(id,prev);
        if(policy==='last'){records[i]=r;changed.add(i)}
      }else duplicates++;
    }
    let updated=0;
    for(const i of changed)if(i<data.records.length&&
      (records[i].value!==data.records[i].value||records[i].avgHr!==data.records[i].avgHr))updated++;
    records.sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:0);
    return {data:check({...data,records,duplicates:data.duplicates+duplicates}),
      added:records.length-data.records.length,duplicates,updated,
      unresolved:issues.size>0&&!['first','last'].includes(policy),conflicts:[...issues.values()]};
  }
  // Sum separate sessions and count overlaps once. A paused FIT session gives
  // active minutes, not the position of each pause. Use the minimum joint time
  // consistent with the intervals. An untimed daily total is a lower bound.
  function duration(rows){
    let total=0,fallback=0;
    const timed=[],covered=[];
    for(const r of rows){
      let a=instant(r.start),b=instant(r.end);
      const active=Math.round(r.value*60000);
      if(!Number.isFinite(a))a=b-active;
      if(!Number.isFinite(b))b=a+active; // Garmin activity CSV has no end.
      if(b>a)timed.push([a,b,Math.min(active,b-a)]);
      else fallback=Math.max(fallback,r.value);
    }
    timed.sort((x,y)=>x[1]-y[1]);
    for(const [a,b,active] of timed){
      // Count already-covered time after a using the prefix on each block.
      let lo=0,hi=covered.length;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(covered[mid].end<=a)lo=mid+1;else hi=mid;
      }
      const first=covered[lo];
      const overlap=first?total-first.prefix-Math.max(0,a-first.start):0;
      if(active<=overlap)continue;
      // Place missing time as late as possible to maximise possible reuse
      // by later intervals. Without pauses this is ordinary interval union.
      let start=b-(active-overlap);
      while(covered.length&&covered.at(-1).end>=start){
        const block=covered.pop();
        start-=block.end-block.start;
        total=block.prefix;
      }
      covered.push({start,end:b,prefix:total});
      total+=b-start;
    }
    return Math.max(total/60000,fallback)
  }
  function aggregate(rows,k){
    if(k==='sleep'||k==='workout')return duration(rows);
    if(k==='steps'){
      const sources=new Map(),seen=new Set();
      let largest=0;
      for(const r of rows){
        const state=sources.get(r.source)||{daily:0,sum:0};
        if(daily(r))state.daily=Math.max(state.daily,r.value);
        else{
          const id=identity(r);
          if(!seen.has(id)){state.sum+=r.value;seen.add(id)}
        }
        sources.set(r.source,state);
        largest=Math.max(largest,state.daily,state.sum)
      }
      return largest
    }
    return rows.reduce((sum,r)=>sum+r.value,0)/rows.length
  }
  function index(a){
    const map=new Map(),sources=new Map(),metrics=new Map(),years=new Set();
    for(const r of a.records){
      if(!map.has(r.date))map.set(r.date,{date:r.date,values:{},groups:{}});
      const g=map.get(r.date).groups;(g[r.metric]??=[]).push(r);
      if(!sources.has(r.source))sources.set(r.source,{name:r.source,start:r.date,end:r.date,count:0});
      const src=sources.get(r.source);src.count++;
      if(r.date<src.start)src.start=r.date;if(r.date>src.end)src.end=r.date;
      years.add(+r.date.slice(0,4))
    }
    let overlaps=0,ambiguousSteps=0,invalidUnits=0,invalidDurations=0;
    for(const d of map.values()){
      for(const [k,rs] of Object.entries(d.groups)){
        if(k==='steps'){
          const totals=new Map();
          for(const r of rs)if(daily(r)){
            if(totals.has(r.source)&&totals.get(r.source)!==r.value){ambiguousSteps++;break}
            totals.set(r.source,r.value)
          }
        }
        let checked=rs;
        if(k==='spo2'){
          checked=rs.filter(r=>r.value>1&&r.value<=100);
          invalidUnits+=rs.length-checked.length
        }
        if(k==='sleep'||k==='workout'){
          checked=rs.filter(r=>!r.start||!r.end||instant(r.end)>instant(r.start)&&r.value<=(instant(r.end)-instant(r.start))/60000+1);
          invalidDurations+=rs.length-checked.length
        }
        if(!checked.length)continue;
        d.values[k]=round(aggregate(checked,k));metrics.set(k,(metrics.get(k)||0)+1);
        if(new Set(rs.map(r=>r.source)).size>1)overlaps++
      }
    }
    for(const [date,d] of map)if(!Object.keys(d.values).length)map.delete(date);
    const dates=[...map.keys()].sort(), start=dates[0],end=dates.at(-1),span=map.size?1+(Date.parse(end)-Date.parse(start))/day:0;
    for(const e of a.events)years.add(+e.date.slice(0,4));
    const grid=dates.map(d=>map.get(d));
    return {map,dates,start,end,span,grid,metrics,overlaps,ambiguousSteps,invalidUnits,invalidDurations,sources:[...sources.values()],years:[...years].sort((a,b)=>a-b)}
  }
  // A deterministic *synthetic* archive, isolated from the research dataset.
  function demo(){
    const out=empty();let seed=3819;
    const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
    for(let i=0;i<1079;i++){
      const date=add('2024-01-01',i);
      if((i>237&&i<250)||(i>571&&i<594)||(i>971&&i<982)||rand()<.03)continue;
      const source=i<571?'Demo · Band 01':'Demo · Watch 02', wave=Math.sin(i*.053)+.4*Math.cos(i*.22)+.68*Math.cos(i*.11);
      const put=(metric,value,src=source,start='',end='')=>out.records.push({date,metric,value,source:src,start,end});
      const step=Math.round(7900+2400*wave+3600*(rand()-.45)+3200*(i%7===6));
      put('steps',step);
      if(i%11===0)put('steps',Math.round(step*.65),'Demo · Ring 03');
      for(let j=0;j<8;j++)if(rand()>.05){
        const stamp=date+'T'+String(3*j).padStart(2,'0')+':00:00+08:00';
        put('hr',Math.round(69+7*wave+rand()*22+10*Math.sin(j*.8-2)),source,stamp,stamp)
      }
      if(rand()<.85)put('sleep',Math.round(434+52*Math.sin(i*.125)+70*(rand()-.5)));
      if(rand()<.92)put('rest',Math.round(57+3*wave+rand()*8));
      if(rand()<.42)put('workout',Math.round(24+65*rand()));
      if(i>571&&rand()<.8)put('hrv',Math.round(44+rand()*28+10*wave));
      if(i>571&&rand()<.28)put('spo2',Math.round(96+rand()*4));
    }
    out.events=[{date:'2024-04-02',title:'First 5K'},{date:'2025-08-17',title:'New watch'},{date:'2026-10-23',title:'Training break'}];
    return out
  }
  let opening;
  function db(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      if(!window.indexedDB||!window.crypto?.subtle)throw Error('unavailable');
      const q=indexedDB.open('pulsetrust.local.v1',1);
      q.onupgradeneeded=()=>q.result.createObjectStore('archives',{keyPath:'id'});
      q.onsuccess=()=>resolve(q.result);
      q.onerror=()=>reject(Error('unavailable'))
    });return opening
  }
  const makeid=()=>to64(crypto.getRandomValues(new Uint8Array(16)));
  const utf=new TextEncoder();
  function to64(x){
    const u=new Uint8Array(x);let str='';
    for(let i=0;i<u.length;i+=24576)str+=btoa(String.fromCharCode(...u.subarray(i,i+24576)));
    return str
  }
  function un64(str){const s=atob(str),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u}
  async function keyFor(secret,salt){
    const raw=await crypto.subtle.importKey('raw',utf.encode(secret),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:un64(salt)},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  }
  const spec=(box,iv)=>({name:'AES-GCM',iv,additionalData:utf.encode(JSON.stringify([box.format,box.id,box.alias,box.rev]))});
  async function seal(prev,data,key){
    const box={...prev,rev:makeid()},iv=crypto.getRandomValues(new Uint8Array(12));
    box.iv=to64(iv);
    const content=utf.encode(JSON.stringify(check(data)));
    // Never allow a new profile revision which its own restore flow would reject.
    if(content.byteLength>164999000)throw Error('vault-size');
    box.body=to64(await crypto.subtle.encrypt(spec(box,iv),key,content));
    return box
  }
  async function open(box,secret){
    if(box?.format!=='PT-1'||typeof box.alias!=='string'||box.alias.length>36||![box.salt,box.id,box.rev].every(x=>typeof x==='string'&&x.length===24)||typeof box.iv!=='string'||box.iv.length!==16||typeof box.body!=='string')throw Error('file');
    try{
      const key=await keyFor(secret,box.salt);
      const buf=await crypto.subtle.decrypt(spec(box,un64(box.iv)),key,un64(box.body));
      return {box,key,data:check(JSON.parse(new TextDecoder().decode(buf)))}
    }catch{throw Error('password')}
  }
  async function save(box,old=null,remove=false){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction('archives','readwrite'),store=tx.objectStore('archives'),q=store.get(box.id);
      q.onsuccess=()=>{
        if((q.result?.rev??null)!==old){tx.abort();reject(Error('conflict'));return}
        if(remove){store.delete(box.id);return}
        if(old!==null){store.put(box);return}
        // Two tabs may have started encrypting a new profile with the same alias.
        // Serialize the uniqueness check with the write, without changing the database schema.
        const rows=store.openCursor();
        rows.onsuccess=()=>{
          const cursor=rows.result;
          if(!cursor){store.add(box);return}
          if(cursor.value.alias===box.alias){reject(Error('exists'));tx.abort();return}
          cursor.continue()
        }
      };
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(Error('unavailable'));tx.onerror=()=>reject(Error('unavailable'))
    })
  }
  async function lookup(query){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const q=query(database.transaction('archives','readonly').objectStore('archives'));
      q.onsuccess=()=>resolve(q.result);
      q.onerror=()=>reject(Error('unavailable'))
    })
  }
  const hasProfiles=async()=>!!await lookup(store=>store.count());
  const current=async box=>(await lookup(store=>store.get(box.id)))?.rev===box.rev;
  async function list(){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const q=database.transaction('archives').objectStore('archives').openCursor(),rows=[];
      q.onsuccess=()=>{const c=q.result;if(c){const {alias,id}=c.value;rows.push({alias,id});c.continue()}else resolve(rows)};
      q.onerror=()=>reject(Error('unavailable'))
    })
  }
  async function create(alias,secret,data){
    if(!alias.trim()||alias.length>36||secret.length<10)throw Error('shape');
    const rows=await list();
    if(rows.some(x=>x.alias===alias.trim()))throw Error('exists');
    const p={format:'PT-1',id:makeid(),salt:makeid(),alias:alias.trim()},key=await keyFor(secret,p.salt);
    const box=await seal(p,data,key);await save(box);return {data,key,box}
  }
  async function load(id,password){
    const database=await db();
    const box=await new Promise((resolve,reject)=>{const q=database.transaction('archives').objectStore('archives').get(id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(Error('unavailable'))});
    return open(box,password)
  }
  async function update(session,data){
    const box=await seal(session.box,data,session.key);await save(box,session.box.rev);return {...session,data,box}
  }
  return {valid,add,iso,keys,check,empty,merge,index,demo,create,load,open,list,update,hasProfiles,current,remove:({box})=>save(box,box.rev,true)}
})();
