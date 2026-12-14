/* Orthographic projection of an annular data sculpture. Every sector has four
   vertices per face. One calendar day per sector, with empty days cut away. */
window.RecordRings=function(canvas,{layers,visible,onPoint,onYear,reduce,initial=82}){
  const ctx=canvas.getContext('2d'), TAU=2*Math.PI,{cos,sin,abs,min,max,pow}=Math;
  let W,H,d,r,spin=-.43,lift=.42,roll=-.105,old=0,request,alive=true,dirty=true,drag,hot=null,points=[],depth=0;
  let target=initial/100,spread=reduce?target:0,entry=reduce?1:0,autorotate=!reduce,until=0;
  const palette=[[236,74,22],[23,133,126],[54,60,64],[161,121,81]];
  const col=(base,v,s=0)=>'rgb('+base.map(x=>Math.round(min(255,max(0,x*v+s)))).join(',')+')';
  function poly(pts,fill,stroke=null,width=.45){
    ctx.beginPath();for(const a of pts)ctx.lineTo(a[0],a[1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function ln(a,b,stroke,width=1){
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()
  }
  function resize(){
    W=canvas.clientWidth;H=canvas.clientHeight;if(!W||!H)return;
    d=min(2,devicePixelRatio||1);canvas.width=Math.round(d*W);canvas.height=Math.round(d*H);dirty=true;wake()
  }
  function draw(){
    if(!W||!H)return;
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
    points=[];const n=layers.length;
    const stride=.32+spread*(n>3?.14:.207),co=Math.sqrt(1-lift*lift);
    r=min(W*(W<400?.404:.393),H/(2*lift+stride*(n-1)*co+.65));
    const y0=H*.565+(n-1)*stride*r*co/2,x0=W*.466;
    const Y=(i,z=0)=>(-i*stride-z)*co*r;
    function proj(x,y){return [x0+x*cos(roll)-y*sin(roll),y0+y*cos(roll)+x*sin(roll)]}
    function pt(a,rad,y){return proj(cos(a)*r*rad,sin(a)*r*rad*lift+y)}
    // Soft contact shadow projected below the lowest rim.
    ctx.save();ctx.translate(x0+6,y0+lift*r*.80);ctx.scale(r*1.23,r*.26);
    const shade=ctx.createRadialGradient(0,0,.02,0,0,1);
    shade.addColorStop(0,'#1d211f46');shade.addColorStop(.53,'#26272621');shade.addColorStop(1,'#171c1900');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    for(let i=0;i<n;i++){
      const sector=layers[i],base=palette[(n-1-i)%4],N=sector.values.length,da=TAU/N,offset=spin-.03*i+(1-entry)*.4*(i+1);
      const y=Y(i),top=y-r*.042*co;
      const ring=(rad,cy,clr,lw)=>{ctx.beginPath();const c=proj(0,cy);ctx.ellipse(c[0],c[1],r*rad,r*rad*lift,roll,0,TAU);ctx.strokeStyle=clr;ctx.lineWidth=lw;ctx.stroke()};
      // Thin machined carrier, scale marks and a dark groove on the inner edge.
      const light=ctx.createLinearGradient(x0-r,y0,x0+r,y0);
      ['#535653','#ece9e0','#96938a','#f4f2ed','#676862','#babbb5','#4b4c47'].forEach((v,j)=>light.addColorStop(j/6,v));
      for(let j=0;j<120;j++){
        const a=j*TAU/120,b=(j+1)*TAU/120;
        const q=j<60?.985:.693;
        poly([pt(a,q,y),pt(b,q,y),pt(b,q,top),pt(a,q,top)],light,light)
      }
      const center=proj(0,top);
      ctx.beginPath();ctx.ellipse(...center,r*.988,r*.988*lift,roll,0,TAU);
      ctx.ellipse(...center,r*.69,r*.69*lift,roll,0,TAU);
      ctx.fillStyle=i===n-1?'#e4e1d8':'#c2c4bb';ctx.fill('evenodd');
      ring(.69,top,'#85847f',.75);ring(.705,top,'#fffcf6',1.1);ring(.769,top,'#858988',.55);
      ring(.99,top,'#fffef6',.7);ring(.985,y,'#3e403d',.65);
      for(let b=0;b<120;b++){
        const a=offset+b*TAU/120;
        ln(pt(a,b%10===0?.707:.735,top),pt(a,.762,top),b%10===0?'#282b28':'#555855aa',b%10===0?1.4:.6)
      }
      const order=Array.from({length:N},(_,j)=>j).sort((j,k)=>sin(offset+(j+.5)*da)-sin(offset+(k+.5)*da));
      for(const j of order){
        const row=sector.values[j],a=offset+j*da,b=a+da*.865,mid=(a+b)/2,front=sin(mid),edge=cos(mid);
        if(!row)continue;
        const selected=hot&&hot.date===row.date;
        const h=(.031+.275*pow(row.norm,.85))*entry*(.65+.35*spread)+(selected?.096:0);
        const z=top-r*h*co,outer=selected?1.045:1,inner=.782;
        const side=.67+.16*front-.26*edge,glint=pow(max(0,cos(mid-2.18)),15)*43+pow(max(0,cos(mid+.82)),24)*36;
        const c=selected?[246,164,35]:base;
        const a1=pt(a,outer,z),b1=pt(b,outer,z),a0=pt(a,inner,z),b0=pt(b,inner,z);
        if(edge>0)poly([pt(a,inner,top),pt(a,outer,top),a1,a0],col(c,.45,7));
        else poly([pt(b,inner,top),pt(b,outer,top),b1,b0],col(c,.7,8));
        if(front<0)poly([pt(a,inner,top),pt(b,inner,top),b0,a0],col(c,.58+edge*.15,glint*.45));
        else{
          poly([pt(a,outer,top),pt(b,outer,top),b1,a1],col(c,side,glint));
          ln(a1,pt(a,outer,top),'#fff9e534',.42)
        }
        poly([a0,b0,b1,a1],col(c,1.08-.18*edge,15+glint*.5));
        ln(a1,b1,'#fffcdf80',.62);
        const [x,y1]=pt(mid,.902,z);points.push({x,y:y1,row,i})
      }
      // Engraved leader outside each layer.
      const start=pt(0,1.012,top-.03*r),end=W-8,ty=start[1]-12;
      if(W>210){
        const sz=W<440?10:12;
        ctx.font=sz+'px IBM, monospace';ctx.textAlign='right';ctx.textBaseline='middle';
        onYear?.(i,ty);
        const right=end-sz*2.9;
        if(right>start[0]+8){
          ln(start,[start[0]+8,ty],'#6e716b',.75);ln([start[0]+8,ty],[right,ty],'#6e716b',.75)
        }
        ctx.fillStyle=col(base,.92);ctx.beginPath();ctx.arc(start[0],start[1],2.4,0,TAU);ctx.fill()
      }
    }
  }
  function frame(tm){
    request=0;if(!alive||!visible()||document.hidden)return;
    const dt=min(.06,(tm-(old||tm-15))/1000);old=tm;
    if(autorotate&&!drag&&!hot&&tm>until&&tm>depth){spin+=dt*.082;dirty=true;depth=tm+39}
    if(abs(spread-target)>.0005||entry<.999){
      spread+=min(1,dt*7.7)*(target-spread);entry+=min(1,dt*5.5)*(1-entry);dirty=true;
    }
    if(dirty){draw();dirty=false}
    if((autorotate&&!hot)||abs(spread-target)>.0005||entry<.999)wake()
  }
  function wake(){if(!request&&alive)request=requestAnimationFrame(frame)}
  const find=e=>{
    const box=canvas.getBoundingClientRect(),mx=e.clientX-box.left,my=e.clientY-box.top;
    let id,dist=max(13,.115*r)**2;
    for(const p of points){const v=(p.x-mx)**2+((p.y-my)*1.15)**2;if(v<dist){id=p;dist=v}}
    return id
  };
  function hover(row){hot=row;onPoint(row,false);dirty=true;wake()}
  canvas.onpointerdown=e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,spin,lift,moved:false};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!drag){if(e.pointerType==='mouse')hover(find(e)?.row);return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(abs(dx)+abs(dy)>5)drag.moved=true;
    if(!drag.moved)return;
    spin=drag.spin+dx/max(80,r);lift=min(.64,max(.24,drag.lift+dy/(r*1.8)));until=performance.now()+2400;hover(null)
  };
  canvas.onpointerup=e=>{
    const clicked=drag&&!drag.moved;drag=null;
    if(clicked){const p=find(e);if(p)onPoint(p.row,true)}
  };
  canvas.onlostpointercapture=()=>drag=null;canvas.onpointerleave=()=>hover(null);
  const obs=new ResizeObserver(resize);obs.observe(canvas);resize();
  document.addEventListener('visibilitychange',wake);
  return {set(v){target=v/100;if(reduce)spread=target;dirty=true;wake()},
    pause(play){autorotate=play;old=0;wake()},
    dispose(){alive=false;cancelAnimationFrame(request);obs.disconnect();document.removeEventListener('visibilitychange',wake)}}
}
