/* Personal transfer boundary. This code has no storage, rendering or network side effects.
   Never write to an archive until the user has reviewed units and source conflicts. */
window.PulseTransfer=(()=>{
 'use strict';
 const zoned=t=>/(Z|[+-]\d\d:\d\d)$/.test(t);
 const wall=t=>!!t&&!zoned(t);
 const offset=mins=>(mins<0?'-':'+')+String(Math.floor(Math.abs(mins)/60)).padStart(2,'0')+':'+String(Math.abs(mins)%60).padStart(2,'0');
 function freeze(t,zone){
   if(!wall(t))return t;
   if(zone!=='local'){
     const m=Number(zone);
     if(!Number.isInteger(m)||m>840||m< -720||m%15!==0)throw Error('zone');
     return t+offset(m);
   }
   const d=new Date(t),explicit=t+offset(-d.getTimezoneOffset());
   // When a local time did not exist (spring forward), never silently shift the record.
   return Number.isFinite(+d)&&Date.parse(explicit)===+d?explicit:null
 }
 function prepare(batch,settings={}){
   const zone=settings.zone||'local',records=[],reasons={...batch.reasons};
   let ratios=0,floating=0,skipped=batch.skipped||0,timedSteps=0,totals=0,needsStepType=false;
   const timed=new Map();
   const skip=k=>{skipped++;reasons[k]=(reasons[k]||0)+1};
   for(const item of batch.records){
     let r=item;
     if(wall(r.start)||wall(r.end)){
       floating++;
       const start=freeze(r.start,zone),end=freeze(r.end,zone);
       if(start===null||end===null){skip('time');continue}
       r={...r,start,end}
     }
     if(r.start&&r.end){
       const span=(Date.parse(r.end)-Date.parse(r.start))/60000;
       if((r.metric==='workout'||r.metric==='sleep')&&(!(span>0)||r.value>span+1)){skip('duration');continue}
       if(span<0){skip('time');continue}
     }
     if(r.metric==='spo2'&&r.value<=1){
       ratios++;
       if(settings.oxygen!=='convert'||r.value<=0.01){skip('oxygen');continue}
       r={...r,value:Math.round(r.value*1e8)/1e6}
     }
     if(r.metric==='steps'){
       if(r.start||r.end){
         timedSteps++;
         if(batch.implicitSteps?.has(item)){
           const group=r.date+'|'+r.source,key=Date.parse(r.start)+'|'+Date.parse(r.end);
           if(timed.has(group)&&timed.get(group)!==key)needsStepType=true;
           timed.set(group,key);
           if(settings.steps==='total')r={...r,start:'',end:''}
         }
       }else totals++;
     }
     records.push(r)
   }
   return {records,reasons,skipped,floating,ratios,totals,timedSteps,needsStepType,
     blocked:needsStepType&&!['total','interval'].includes(settings.steps)||!!batch.synthetic||!records.length||ratios>0&&!['skip','convert'].includes(settings.oxygen)}
 }
 // Old profiles may contain floating timestamps. Ask before aligning only older
 // entries for the same source and metric on potentially overlapping dates.
 // All changes stay in a copy for preview and undo. The current profile is never mutated.
 function align(prior,incoming,zone){
   const base={data:prior,count:0,blocked:false};
   if(!prior.records.length||!incoming.length||!prior.records.some(r=>wall(r.start)||wall(r.end)))return base;
   const days=new Map();
   for(const r of incoming){
     if(!r.start&&!r.end)continue;
     const key=r.metric+'|'+r.source;
     let set=days.get(key);if(!set)days.set(key,set=new Set());
     set.add(Date.parse(r.date)/86400000);
   }
   const positions=[];
   for(let i=0;i<prior.records.length;i++){
     const r=prior.records[i];
     if(!wall(r.start)&&!wall(r.end))continue;
     const set=days.get(r.metric+'|'+r.source);if(!set)continue;
     const d=Date.parse(r.date)/86400000;
     if(set.has(d)||set.has(d-1)||set.has(d+1)||set.has(d-2)||set.has(d+2))positions.push(i);
   }
   if(!positions.length)return base;
   const pending={...base,blocked:true,count:positions.length,example:prior.records[positions[0]]};
   if(!zone)return pending;
   const records=prior.records.slice();
   for(const i of positions){
     const old=records[i],start=freeze(old.start,zone),end=freeze(old.end,zone);
     if(start===null||end===null||start&&end&&(Date.parse(end)<Date.parse(start)||
         ['sleep','workout'].includes(old.metric)&&old.value>(Date.parse(end)-Date.parse(start))/60000+1))return {...pending,invalid:true};
     records[i]={...old,start,end}
   }
   return {...pending,blocked:false,data:{...prior,records}}
 }
 // Every part has its own header and always fits both limits, even when source names use CJK.
 const field=x=>'"'+String(x).replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"';
 function csv(rows,{synthetic=false,maxRows=window.HealthImport.maxRows,maxBytes=32*1048576}={}){
   const head='\uFEFFdate,metric,value,source,start,end,avg_hr,step_kind'+(synthetic?',is_demo':'')+'\r\n';
   const enc=new TextEncoder(),headerSize=enc.encode(head).length,parts=[],buf=new Uint8Array(4096);
   let count=0,size=headerSize,lines=[head],chunks=[];
   const finish=()=>{
     if(!count)return;
     const blob=new Blob([...chunks,lines.join('')],{type:'text/csv;charset=utf-8'});
     parts.push({blob,count});
     count=0;lines=[head];chunks=[];size=headerSize
   };
   for(const r of rows){
     const kind=r.metric==='steps'?(r.start||r.end?'interval':'total'):'';
     const line=[r.date,r.metric,r.value,r.source,r.start,r.end,r.avgHr??'',kind].map(field).join(',')+(synthetic?',1':'')+'\r\n';
     const n=line.length<1300&&enc.encodeInto?enc.encodeInto(line,buf).written:enc.encode(line).length;
     if(n+headerSize>maxBytes||maxRows<1)throw Error('size');
     if(count>=maxRows||size+n>maxBytes)finish();
     lines.push(line);count++;size+=n;
     if(lines.length>=2048){chunks.push(lines.join(''));lines=[]}
   }
   finish();
   return parts
 }
 return Object.freeze({offset,prepare,align,csv})
})();
