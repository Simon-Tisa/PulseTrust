(function(){
const {min,max,floor,round,abs}=Math, db=window.PULSE_RECORDS;
function grid(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
 if(w===0||h===0)return null;
 if(canvas.width!==round(w*d)||canvas.height!==round(h*d)){canvas.width=round(w*d);canvas.height=round(h*d)}
 const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
 c.font='11px IBM, sans-serif';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
 return {c,w,h};
}
function line(c,x,y,u,v,color,l=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=l;c.stroke();
}
function dot(c,x,y,col,r){
 c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function trace(c,data,x,y,W,H,color,weight=1.4,stride=1){
 let hi=-Infinity,lo=Infinity;
 for(let v of data){hi=max(hi,v);lo=min(lo,v)}
 c.beginPath();
 let xx=x,yy=y;
 for(let k=0;k<data.length;k+=stride){
  let n=(data[k]-lo)/(hi-lo||1);xx=x+k*W/(data.length-1);yy=y-H*(n-.5);
  c.lineTo(xx,yy)
 }
 c.strokeStyle=color;c.lineWidth=weight;c.stroke();
 return n=>y-H*((data[min(data.length-1,floor(n*data.length))]-lo)/(hi-lo||1)-.5)
}
const segments=[0,2].map(n=>({pulse:db.clips[n].ppg.slice(640,1152),beats:db.clips[n].rPeaks.filter(t=>t>=10&&t<18).map(t=>t-10)}));
function waves(canvas,t,reveal){
 const state=grid(canvas);if(!state)return;
 const {c,w,h}=state;
 const mobile=w<340, width=w-10, x=5+t/8*width;
 for(let j=0;j<2;j++){
  const y=h*(j?.75:.25),color=j?'#167c7b':'#e7501d';
  line(c,5,y,w-5,y,'#dbdcd7',1);
  if(reveal){
   for(let s of segments[j].beats){
    let p=5+s/8*width;
    line(c,p,y-11,p,y+11,color,abs(p-x)<6?4:2);
    if(abs(p-x)<5)dot(c,p,y,color,4.5)
   }
  }else{
   c.globalAlpha=.96;
   const fn=trace(c,segments[j].pulse,5,y,width,h*.325,color,mobile?1.25:1.7);
   c.globalAlpha=1;dot(c,x,fn(t/8),'#f6f5f1',5);dot(c,x,fn(t/8),color,3.7)
  }
 }
 c.globalAlpha=.55;line(c,x,5,x,h-5,'#373a36',1.1);c.globalAlpha=1;
}
function chart(canvas,clip,t,k,words){
 const state=grid(canvas);if(!state)return;
 const {c,w,h}=state,m=w<550;
 const y0=25,bottom=h-27,area=bottom-y0,p1=y0+area*.20,p2=y0+area*.60,p3=y0+area*.928;
 const sec=s=>4+(w-8)*s/60;
 let left=sec(k-8),right=sec(k),playhead=sec(t);
 c.fillStyle='#ffffff0c';c.fillRect(left,6,right-left,bottom-3);
 for(let j=0;j<=60;j++){
   let x=sec(j);
   if(j%5===0)line(c,x,y0,x,bottom,'#ffffff12');
   line(c,x,bottom-1,x,bottom+(j%5?2:5),'#ffffff35');
   if(j%(m?15:10)===0){c.fillStyle='#a8afad';c.textAlign=j===0?'left':j===60?'right':'center';c.fillText(j+'s',x,h-9)}
 }
 c.textAlign='left';c.fillStyle='#ccd0ce';
 const marks=(y,s,u)=>{
  c.fillStyle='#d7dbda';c.fillText(s,4,y);c.textAlign='right';c.fillStyle='#b7bcb8';c.fillText(u,w-4,y);c.textAlign='left'
 };
 marks(15,words.ppgLab,'PPG   /   64 Hz');marks(y0+area*.40-2,words.motionLab,'ACC   /   32 Hz');marks(y0+area*.80-1,words.rLab,'ECG   /   R')
 const paint=()=>{
  trace(c,clip.ppg,4,p1,w-8,area*.296,'#ff8053',m?.95:1.22);
  trace(c,clip.acc,4,p2,w-8,area*.286,'#cbc6b3',m?.9:1.05);
  for(let beat of clip.rPeaks){let x=sec(beat);line(c,x,p3-area*.043,x,p3+area*.043,'#89dfd3',m?1:1.55)}
 };
 c.globalAlpha=.52;paint();c.globalAlpha=1;
 c.save();c.beginPath();c.rect(left,5,right-left,bottom);c.clip();paint();c.restore();
 line(c,left,y0,left,bottom,'#ffffff55');line(c,right,y0,right,bottom,'#ffffff55');
 line(c,playhead,y0,playhead,bottom,'#f1ebdf',1.25)
}
function benchmark(canvas,gate){
 const state=grid(canvas);if(!state)return;
 const {c,w,h}=state;
 const X=v=>31+(w-54)*v/100,Y=v=>h-25-(h-40)*v/100;
 c.fillStyle='#6c706d';
 for(let i=0;i<=5;i++){
   const y=Y(20*i);
   line(c,X(0),y,X(100),y,'#deded8');
   c.textAlign='right';c.fillText(20*i,23,y);c.textAlign='left';c.fillText(3*i,w-18,y);
   c.textAlign='center';c.fillText(i*20,X(20*i),h-9)
 }
 let row=db.benchmark[gate];
 line(c,X(gate),Y(0),X(gate),Y(100),'#484846');
 for(let [key,col,mul] of [['coverage','#e7501d',1],['mae','#167c7b',100/15]]){
   c.strokeStyle=col;c.lineWidth=2.45;c.beginPath();
   for(let item of db.benchmark)if(item[key]!==null)c.lineTo(X(item.threshold),Y(item[key]*mul));
   c.stroke();
   if(row[key]!==null){let x=X(gate),y=Y(row[key]*mul);dot(c,x,y,'#f6f5f1',7);dot(c,x,y,col,4.65)}
 }
}
window.fig={waves,chart,benchmark,segments};
})();
