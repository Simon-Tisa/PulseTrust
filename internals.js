/* An exploded teaching model. Illustrative circuitry only. */
window.instrumentBoard=function(T,layout){
 const {casePart,solid,finish}=layout;
 const board=new T.Group();
 const solder=finish('d1a769',.35),ceramic=finish('433d33',.5),tin=finish('909a9e',.28), graphite=finish('131a1b',.65);
 const base=finish('17413d',.5);
 casePart(board,base,[[-.09,3.23,3.83,.84],[0,3.23,3.83,.84]],true);
 const canvas=document.createElement('canvas');canvas.width=810;canvas.height=960;
 const c=canvas.getContext('2d');c.fillStyle='#113633';c.fillRect(0,0,810,960);
 c.lineWidth=2;c.lineCap='round';
 let seed=789;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let k=0;k<155;k++){
  let x=Math.round(rand()*58)*14,y=Math.round(rand()*68)*14,s=rand()>.5?1:-1,d=rand()>.5?1:-1;
  c.strokeStyle=rand()>.27?'#29615a':'#6b805f';
  c.beginPath();c.moveTo(x,y);c.lineTo(x+s*69,y);c.lineTo(x+s*115,y+d*46);c.lineTo(x+s*115,y+d*79);c.stroke();
  c.fillStyle=rand()>.5?'#9a834d':'#608378';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill()
 }
 c.lineWidth=3;c.strokeStyle='#ba9951';c.beginPath();c.roundRect(15,15,780,930,195);c.stroke();
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const surface=new T.MeshBasicMaterial({map:tex});
 const panel=casePart(board,surface,[[.002,3.209,3.81,.83],[.005,3.209,3.81,.83]],true);
 const {position,uv}=panel.geometry.attributes;
 let u=[];for(let i=0;i<position.count;i++)u.push(position.getX(i)/3.209+.5,position.getY(i)/3.81+.5);
 panel.geometry.setAttribute('uv',new T.Float32BufferAttribute(u,2));
 function box(x,y,w,h,z,thick,m){solid(board,new T.BoxGeometry(w,h,thick),m,x,y,z)}
 function pad(x,y,r,m,z=.025){
  solid(board,new T.CylinderGeometry(r,r,.04,24),m,x,y,z).rotation.x=Math.PI/2;
 }
 function lettering(s,x,y,w,h,size){
  const label=document.createElement('canvas');label.width=360;label.height=120;const ctx=label.getContext('2d');
  ctx.fillStyle='#e2e6d7';ctx.font=size+'px IBM, monospace';ctx.textAlign='center';ctx.fillText(s,180,85);
  const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
  solid(board,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,.198)
 }
 function ic(x,y,w,h,main){
  for(let dir of [-1,1]){
   for(let a=-w/2+.07;a<w/2-.02;a+=.093)box(x+a,y+dir*h/2,.044,.13,.051,.034,solder);
   for(let a=-h/2+.07;a<h/2-.02;a+=.093)box(x+dir*w/2,y+a,.13,.044,.051,.034,solder)
  }
  box(x,y,w,h,.099,.17,graphite);
  if(main){box(x,y,w-.06,h-.06,.175,.022,new T.MeshBasicMaterial({color:0x202629}));lettering('PT   /   01',x,y+.065,1.23,.36,49);lettering('SIGNAL',x,y-.15,1.05,.25,50)}
  pad(x-w*.37,y+h*.36,.024,tin,.171);
 }
 ic(-.26,.12,1.36,1.29,true);ic(.97,-.88,.52,.66);ic(.12,-1.26,.68,.39);ic(-.4,1.34,.82,.38);
 box(.94,.72,.69,.89,.091,.163,tin);box(.94,.72,.56,.74,.18,.028,graphite);
 lettering('ACC',.94,.72,.58,.30,76);
 for(let d of [-1,1])for(let e of [-1,1]){let x=d*1.06,y=e*1.48;pad(x,y,.135,solder);pad(x,y,.091,graphite,.046)}
 for(let i=0;i<11;i++)pad(-1.34,-.66+i*.136,.043,solder);
 for(let j=0;j<4;j++)for(let i=0;i<5;i++){
  let x=[-.81,.76,-.38,.62][j]+(i%2)*.145,y=[-1.06,-.28,-.81,1.5][j]+Math.floor(i/2)*.142;
  box(x,y,.09,.133,.057,.077,tin);box(x,y,.10,.075,.066,.079,ceramic)
 }
 return board;
};

// Exploded study of a generic optical wrist module. Geometry is illustrative.
// The E4's LED / detector counts and other references are in research/teardown.md.
window.instrumentParts=function(T,{casePart,solid,finish}){
 const battery=new T.Group(),sensors=new T.Group();
 const dark=finish('131617',.72),silver=finish('acada7',.30),gold=finish('d98b22',.41),metal=finish('42494a',.26),glass=finish('121518',.07);
 const box=(g,m,x,y,z,w,h,d)=>solid(g,new T.BoxGeometry(w,h,d),m,x,y,z);
 const disk=(m,x,y,z,r,d=.012)=>{
  solid(sensors,new T.CylinderGeometry(r,r,d,64),m,x,y,z).rotation.x=Math.PI/2;
 };
 // Sealed pouch with a folded rim, an insulating strip and a short flex tail.
 casePart(battery,silver,[[-.156,2.24,2.66,.27],[-.117,2.34,2.77,.26],
  [-.020,2.397,2.8,.25],[-.015,2.44,2.84,.24],[.012,2.44,2.84,.24],
  [.024,2.396,2.8,.25],[.115,2.33,2.76,.26],[.141,2.24,2.66,.27]],true);
 casePart(battery,dark,[[.14,2.24,2.66,.27],[.152,2.21,2.63,.26]],true);
 box(battery,gold,0,1.42,0,1.85,.14,.23);
 box(battery,dark,0,1.42,0,1.44,.148,.235);
 box(battery,gold,.5,1.595,-.02,.35,.227,.03);
 box(battery,gold,.27,1.765,-.02,.81,.125,.03);
 box(battery,dark,-.08,1.765,-.02,.27,.21,.093);
 for(let j=0;j<5;j++) box(battery,gold,-.174+j*.046,1.765,.03,.024,.16,.01);
 const face=document.createElement('canvas');face.width=490;face.height=560;
 const c=face.getContext('2d');c.fillStyle=c.strokeStyle='#dfded2';
 c.lineWidth=7;c.strokeRect(72,72,124,64);c.fillRect(200,89,14,30);
 for(let i=0;i<3;i++) c.fillRect(84+37*i,84,30,39);
 c.font='600 83px InterT, Arial';c.fillText('Li-ion',62,250);
 c.font='31px IBM, monospace';c.fillText('RECHARGEABLE',65,309);
 c.fillText('−  +',319,113);
 c.fillStyle='#898e8d';c.fillRect(69,348,345,2);
 for(let i=0;i<69;i++) c.fillRect(69+5*i,399,1+(i*i%7)%4,58);
 const tex=new T.CanvasTexture(face);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 solid(battery,new T.PlaneGeometry(2.17,2.59),new T.MeshBasicMaterial({map:tex,transparent:true}),0,0,.154);

 // The optical face is local +Z. It faces out the case back when assembled.
 casePart(sensors,metal,[[-.11,2.21,2.21,1.105],[-.091,2.39,2.39,1.195],
  [.044,2.39,2.39,1.195],[.088,2.315,2.315,1.1575]],true);
 disk(silver,0,0,.087,1.125);
 disk(glass,0,0,.095,1.082);
 disk(metal,0,0,.105,1.00);
 disk(dark,0,0,.113,.986);
 const detectors=finish('272121',.23);
 for(const y of [-.46,.46]){
  const window=new T.Group();sensors.add(window);window.position.set(0,y,.118);
  casePart(window,metal,[[0,.45,.66,.13],[.018,.423,.631,.126]],true);
  casePart(window,glass,[[.018,.396,.606,.115],[.023,.359,.575,.11]],true);
  box(window,detectors,0,0,.026,.276,.445,.008);
  for(let i=-2;i<=2;i++) box(window,metal,0,.077*i,.031,.245,.012,.003);
 }
 const glow=new T.Group();sensors.add(glow);
 const halo=document.createElement('canvas');halo.width=halo.height=128;
 const h=halo.getContext('2d'),gradient=h.createRadialGradient(64,64,0,64,64,64);
 gradient.addColorStop(0,'rgba(255,255,255,.96)');gradient.addColorStop(.25,'rgba(255,255,255,.53)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 h.fillStyle=gradient;h.fillRect(0,0,128,128);
 const map=new T.CanvasTexture(halo);
 for(const dir of [-1,1]){
  const green=dir===1,emitter=new T.MeshBasicMaterial({color:green?0xa6ffce:0xff8b73});
  const shine=new T.SpriteMaterial({map,color:green?0x25ffac:0xff481d,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  for(const side of [-1,1]){
   const x=.605*side,y=.355*side*dir;
   disk(metal,x,y,.121,.225);
   disk(glass,x,y,.13,.187);
   disk(emitter,x,y,.14,.119);
   const light=new T.Sprite(shine);light.position.set(x,y,.178);light.scale.setScalar(1.22);glow.add(light);
  }
 }
 // Expose contact pads on the back of the puck during the reveal.
 disk(dark,0,0,-.111,1.08);
 for(let i=0;i<6;i++) disk(gold,(i-2.5)*.17,0,-.124,.062);
 return {battery,sensors,glow};
};
