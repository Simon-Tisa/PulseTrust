/* 2-second decision clock. The ECG is used exclusively for retrospective scoring.
   [end_s, activity, ref, v1, quality1, v2, quality2] */
(function (root) {
  'use strict';
  const defaults = {gate:50, low:110, high:135, confirm:3, minKept:80, maxGap:30, latch:false, maxMae:null, minHit:null};
  const zone = (x,p) => x<p.low ? -1 : x>p.high ? 1 : 0;
  function sessions(subjects) {
    const list=[];
    for(const {id,rows} of subjects) {
      let current, last, index=0;
      for(const r of rows) {
        if(r[1]===0){current=null;continue}
        if(!current || r[1]!==current.act || r[0]!==last+2){
          current={id,act:r[1],index:index++,rows:[]};
          list.push(current);
        }
        current.rows.push(r); last=r[0];
      }
    }
    return list;
  }
  // A reference episode requires 3 consecutive updates beyond the same bound.
  function reference(rows,p) {
    const match=new Array(rows.length).fill(-1),episodes=[];
    for(let i=0,j;i<rows.length;i=j){
      const dir=zone(rows[i][2],p);
      j=i+1;
      while(j<rows.length && zone(rows[j][2],p)===dir)j++;
      if(dir && j-i>=3) {
        match.fill(episodes.length,i,j);
        episodes.push({dir,start:i,end:j});
      }
    }
    return {match,episodes};
  }
  function blank(){
    return {n:0,kept:0,sum:0,passError:0,bad:0,gap:0,episodes:0,hit:0,false:0,repeat:0,miss:0};
  }
  function calc(session,p,v,ref=reference(session.rows,p),details=true) {
    const rows=session.rows,k=v===1?3:5, hits=new Set();
    const m=blank(),events=[],marks=[];
    let hold=0,run=0,prior=0,worst=0,peak=-1,latched=0;
    m.n=rows.length;m.episodes=ref.episodes.length;
    for(let i=0;i<rows.length;i++){
      const r=rows[i],keep=r[k+1]>=p.gate,err=Math.abs(r[k]-r[2]);
      m.sum+=err;
      if(err>peak){peak=err;worst=i}
      if(keep){
        m.kept++;m.passError+=err;if(err>10+1e-9)m.bad++;
        hold=0;
      }else{hold+=2;m.gap=Math.max(hold,m.gap)}
      const dir=keep?zone(r[k],p):0;
      run=dir?(prior===dir?run+1:1):0;
      prior=dir;
      // Dropped updates break confirmation, but cannot prove a previous alert has cleared.
      if(keep && dir!==latched)latched=0;
      let kind=keep?'quiet':'held';
      if(dir && run===p.confirm && dir!==latched) {
        if(p.latch)latched=dir;
        const id=ref.match[i];
        if(id<0 || ref.episodes[id].dir!==dir) kind='false';
        else if(hits.has(id)) kind='repeat';
        else{kind='hit';hits.add(id)}
        m[kind]++;
        if(details)events.push({i,kind,dir});
      }
      if(details)marks.push({kind,dir,run,keep});
    }
    m.miss=m.episodes-m.hit;
    if(details) {
      ref.episodes.forEach((ep,id)=>{
        if(!hits.has(id))events.push({i:ep.end-1,kind:'miss',dir:ep.dir});
      });
      events.sort((a,b)=>a.i-b.i);
    }
    return {m,events,marks,worst,peak};
  }
  function score(m){
    return {...m,mae:m.n?m.sum/m.n:null,coverage:m.n?100*m.kept/m.n:0,
      keptMAE:m.kept?m.passError/m.kept:null,extra:m.false+m.repeat};
  }
  function add(a,b){
    for(const k in a)a[k]=k==='gap'?Math.max(a[k],b[k]):a[k]+b[k];
  }
  function check(a,b,p){
    const flags=[];
    if(b.mae>a.mae+1e-9)flags.push('error');
    if(b.coverage<p.minKept)flags.push('coverage');
    if(b.gap>p.maxGap)flags.push('gap');
    if(b.extra>a.extra)flags.push('extra');
    if(b.miss>a.miss)flags.push('miss');
    if(!b.episodes || !b.kept)flags.push('insufficient');
    return flags;
  }
  // A relative improvement can coexist with poor absolute performance or
  // regression for a subgroup. Keep the two questions separate in exports.
  function reviewFlags(g,p,personRow=false){
    const f=[];
    if((!personRow&&g.people.size<2)||g.b.episodes<2)f.push('limited');
    if(g.b.episodes && !g.b.hit)f.push('zeroHit');
    if(Number.isFinite(p.maxMae)&&g.b.mae>p.maxMae+1e-9)f.push('absolute');
    if(Number.isFinite(p.minHit)&&g.b.episodes&&100*g.b.hit/g.b.episodes+1e-9<p.minHit)f.push('hitRate');
    if(!personRow&&g.regressed>0&&g.people.size>1)f.push('subgroup');
    return f;
  }
  function report(list,p,personRow=false){
    const groups=new Map(), a=blank(), b=blank(), ids=new Set();
    for(const s of list){
      const ref=reference(s.rows,p);
      const v1=calc(s,p,1,ref,false),v2=calc(s,p,2,ref,false);
      if(!groups.has(s.act))groups.set(s.act,{act:s.act,people:new Set(),byID:new Map(),a:blank(),b:blank(),peak:-1});
      const g=groups.get(s.act);
      g.people.add(s.id);ids.add(s.id);
      const part=g.byID.get(s.id)||{difference:0,n:0};
      part.difference+=v2.m.sum-v1.m.sum;part.n+=v1.m.n;
      g.byID.set(s.id,part);
      add(g.a,v1.m);add(g.b,v2.m);
      add(a,v1.m);add(b,v2.m);
      if(v2.peak>g.peak)Object.assign(g,{peak:v2.peak,s,worst:v2.worst});
    }
    const rows=Array.from(groups.values(),g=>{
      const a=score(g.a),b=score(g.b);
      const regressed=[...g.byID.values()].filter(r=>r.difference>1e-9*r.n).length;
      delete g.byID;
      const row={...g,a,b,regressed,relative:check(a,b,p)};
      row.review=reviewFlags(row,p,personRow);
      row.flags=[...row.relative,...row.review];
      return row;
    }).sort((x,y)=>y.b.mae-x.b.mae||x.act-y.act);
    const peakIndex=rows.reduce((best,g,i)=>best<0||g.peak>rows[best].peak?i:best,-1);
    return {rows,a:score(a),b:score(b),peakIndex,count:ids.size,
      limited:rows.filter(g=>g.review.includes('limited')).length,
      blocked:rows.filter(g=>g.flags.length).length};
  }
  root.PulseValidation={sessions,calc,reference,report,zone,score,defaults};
})(typeof window==='undefined'?globalThis:window);
