/* PulseTrust | Original parametric study. Units are centimetres in model space. */
(function(){
'use strict';
const T=window.THREE, TAU=Math.PI*2, {sin,cos,pow,max,min}=Math;
const vertex=`
varying vec3 N,V,P;
varying vec2 st;
void main(){
 vec4 pos=modelViewMatrix*vec4(position,1.);
 N=normalize(normalMatrix*normal);
 V=-pos.xyz; P=position; st=uv;
 gl_Position=projectionMatrix*pos;
}`;
const common=`
varying vec3 N,V,P;
varying vec2 st;
float grain(vec2 v){vec3 p=fract(v.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float band(float q,float a,float b,float feather){return smoothstep(a-feather,a+feather,q)*(1.-smoothstep(b-feather,b+feather,q));}
`;
// Long studio lights, flags and fine satin grain, all evaluated in view space.
const studio=common+`
uniform vec3 metal;
uniform float rough;
void main(){
 vec3 n=normalize(N),v=normalize(V), r=reflect(-v,n);
 float t=rough, x=r.x,y=r.y,z=r.z;
 float k=0.14+0.45*smoothstep(-.55,.76,y)+.13*z;
 float u=x+y*.28, w=y-.15*x;
 float strip= .52*band(u,-.91,-.47,.06+t*.37) + .7*band(u,.46,.72,.023+t*.22);
 strip += .64*band(w,.71,.9,.02+t*.23)+.31*band(w,-.92,-.7,.02+t*.21);
 strip +=.19*band(u,-.08,.24,.05+t*.19);
 k+=strip;
 k*=1.-.79*band(w,-.54,-.31,.015+t*.16);
 k*=1.-.66*band(u,.75,.92,.026+t*.13);
 float fres=pow(1.-max(dot(v,n),0.),3.);
 vec3 c=metal*max(.08,k)+vec3(.027+.16*strip+.13*fres);
 c+=vec3(.17,.185,.20)*max(0.,n.y)*t;
 c+=vec3((grain(gl_FragCoord.xy)-.5)*(.010+.072*t));
 gl_FragColor=vec4(c,1.);
}`;
const fabric=common+`
uniform vec3 dye;
uniform float side;
void main(){
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 float u=st.x, t=st.y, edge=abs(u-.5)*2.;
 float warp=t*11., weft=u*97.;
 float grain1=grain(gl_FragCoord.xy);
 float aa=1.-smoothstep(.30,.90,fwidth(weft));
 float groove=sin(warp*6.283185);
 float fibre=.5+.5*sin((weft+sin(3.14159*warp)*.18)*6.283185);
 float basket=sin(weft*3.14159)*sin(2.*warp*6.283185);
 float alb=(.965+aa*(.10*basket+.16*fibre)+.135*groove);
 float binding=smoothstep(.81,.88,edge);
 alb=mix(alb,.79+.13*sin(2.*warp*6.283185)+.13*fibre*aa,binding);
 alb+=.24*band(edge,.805,.837,.01)*smoothstep(-.5,.1,sin(t*31.));
 float lam=.54+.45*dot(n,normalize(vec3(-.54,.81,.5)));
 float occlusion=(.40+.60*smoothstep(2.0,2.91,abs(P.y)))*(.74+.26*smoothstep(-5.,-1.,P.z));
 float rim=pow(1.-abs(dot(n,normalize(V))),2.);
 vec3 c=(dye*alb*(.58+.53*lam)+.065*lam+.08*rim)*occlusion;
 c+=vec3((grain1-.5)*(.074+.032*lam));
 if(side>.5)c*=.64;
 gl_FragColor=vec4(c,1.);
}`;
const display=common+`
uniform sampler2D panel;
void main(){
 vec2 uv=vec2(P.x/3.42+.5,P.y/4.06+.5);
 vec3 n=normalize(N);
 vec3 r=reflect(-normalize(V),n);
 vec3 tex=texture2D(panel,uv).rgb;
 float u=P.x*.22+P.y*.31+r.x*.45;
 float s=.07*smoothstep(.27,1.,u)+.04*band(u,.57,1.8,.03)+.02*band(u,-1.3,-.5,.09);
 gl_FragColor=vec4(tex+vec3(.87,.95,1.)*s,1.);
}`;
function rgb(hex){return new T.Vector3(...hex.match(/../g).map(n=>parseInt(n,16)/255))}
function mat(frag,values){
 let uniforms={};for(let k in values)uniforms[k]={value:values[k]};
 return new T.ShaderMaterial({uniforms,fragmentShader:frag,vertexShader:vertex,side:T.DoubleSide});
}
const finish=(hex,t=.4)=>mat(studio,{metal:rgb(hex),rough:t});
function solid(g,geo,m,x=0,y=0,z=0){
 const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
function makeGeometry(pts,triangles,uv){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(triangles);
 if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();return geo;
}
// Extruded bezel cross sections are continuous through each round corner.
function casePart(g,m,sections,caps=false){
 let pts=[],tri=[],n=4*33;
 sections.forEach(([z,w,h,r],i)=>{
  for(let j=0;j<4;j++)for(let k=0;k<=32;k++){
    let a=(j+k/32)*TAU/4;
    pts.push((j===0||j===3?1:-1)*(w/2-r)+cos(a)*r,(j<2?1:-1)*(h/2-r)+sin(a)*r,z);
    let b=i*n+j*33+k,c=i*n+(j*33+k+1)%n;
    if(i)tri.push(b-n,c-n,b,b,c-n,c);
  }
 });
 if(caps){for(let k=1;k<n-1;k++){let a=(sections.length-1)*n;tri.push(a,a+k,a+k+1,0,k+1,k)}}
 return solid(g,makeGeometry(pts,tri),m);
}
function cylinder(g,m,r,h,x,y,z,segs=72){
 const s=solid(g,new T.CylinderGeometry(r,r,h,segs),m,x,y,z);
 s.rotation.z=-Math.PI/2;return s;
}
function band(g,ink){
 const dye=ink?'31353a':'f15019', front=mat(fabric,{dye:rgb(dye),side:0}),edges=mat(fabric,{dye:rgb(dye),side:1});
 const a=2.27, zc=-2.55, b=3.68, lugStart=.586, sweep=TAU-lugStart*2;
 function curve(t){
  // Rounded loop with a flat attachment near the lugs
  let f=1-.052*pow(sin(t),2);
  return [b*sin(t),zc+a*cos(t)*f+.456*pow(Math.max(0,cos(t)/cos(lugStart)),6)]
 }
 const count=288;
 for(let surface=0;surface<4;surface++){
   let pts=[],uv=[],tri=[],s=surface<2?36:1,run=0;
   for(let i=0;i<=count;i++){
    let t=lugStart+i/count*sweep, [y,z]=curve(t),[yp,zp]=curve(t+.001),[ym,zm]=curve(t-.001);
    let L=Math.hypot(yp-ym,zp-zm),ny=(zm-zp)/L,nz=(yp-ym)/L;
    if(i)run+=L/.002*sweep/count;
    for(let j=0;j<=s;j++){
     let x=surface<2?j/s:surface-2;
     let v=surface<2?surface:j/s,q=2*x-1;
     let thick=(.133-.067*pow(q,16))*(1-2*v);
     let lug=.17*(1-min(1,Math.abs(y)/3.22));
     let width=1.295+lug;
     pts.push(q*width,y+ny*thick,z+nz*thick);
     uv.push(x,run);
     let k=i*(s+1)+j;
     if(i&&j)tri.push(k-s-2,k-s-1,k,k-s-2,k,k-1)
    }
   }
   solid(g,makeGeometry(pts,tri,uv),surface<2?front:edges);
 }
}
function drawPanel(canvas,ink,t,answer){
 let c=canvas.getContext('2d'),w=750,h=890,accent=ink?'#88ddd9':'#ff672f',label=ink?'B':'A';
 c.fillStyle='#060708';c.fillRect(0,0,w,h);c.save();c.scale(1,1);
 function type(s,x,y,size,color,weight=520,font='InterT, Arial',align='left',spacing=0){
 c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.textAlign=align;
 if('letterSpacing' in c)c.letterSpacing=spacing+'px';c.fillText(s,x,y)
 }
 c.fillStyle=accent;c.beginPath();c.arc(133,119,46,0,TAU);c.fill();
 type(label,133,145,72,'#080808',670,'InterT,Arial','center',-2);
 if(!answer)type('10–18 s',642,142,53,'#e8eaeb',550,'InterT,Arial','right',-2);
 const clip=PULSE_RECORDS.clips[ink?2:0];
 if(answer){
   type('CHEST ECG',629,139,49,accent,550,'InterT,Arial','right',-1);
   type(clip.hr[18].toFixed(1),370,460,ink?235:259,'#f5f6f6',515,'InterT,Arial','center',-10);
   type('BPM',375,557,57,'#d8dcdc',520,'InterT,Arial','center',1);
   const beats=clip.rPeaks.filter(x=>x>=10&&x<18);
   c.lineCap='round';
   const now=70+t*76;
   line(70,698,680,698,'#3a4144',3);
   for(let s of beats){
     const x=70+(s-10)*76;
     let f=Math.abs(now-x)<10?1:0;
     line(x,653-f*21,x,744+f*21,f?'#fff':accent,10+4*f)
   }
   line(now,625,now,765,'#eeeeee',4);
   c.restore();return
 }
 function line(x,y,u,v,col,width){
   c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
 }
 type(String(clip.estimates[18]),368,479,333,'#f5f6f6',515,'InterT,Arial','center',-16);
 c.save();c.translate(295,570);c.scale(1+.1*pow(Math.max(0,cos(Math.PI*2*clip.estimates[18]/60*t)),5),1);
 c.fillStyle=accent;c.beginPath();c.moveTo(0,25);c.bezierCurveTo(-71,-17,-21,-49,0,-21);c.bezierCurveTo(21,-49,71,-17,0,25);c.fill();c.restore();
 type('BPM',346,590,57,'#dddfe2',540,'InterT,Arial','left',-.7);
 let points=[],y;const cdata=PULSE_RECORDS.clips[ink?2:0].ppg.slice(10*64,18*64),hi=Math.max(...cdata),lo=Math.min(...cdata);
 for(let u=0;u<630;u++){
  const k= Math.min(511,Math.floor(u/630*512));y=765-(cdata[k]-lo)/(hi-lo)*125;
  points.push([60+u,y])
 }
 const grad=c.createLinearGradient(0,630,0,803);grad.addColorStop(0,accent+'66');grad.addColorStop(1,accent+'00');
 c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.lineWidth=7;c.lineJoin='round';c.strokeStyle=accent;c.stroke();c.lineTo(690,799);c.lineTo(60,799);c.closePath();c.fillStyle=grad;c.fill();
 c.fillStyle=accent;c.beginPath();let [xp,yp]=points[Math.floor((t%8)/8*630)];c.arc(xp,yp,12,0,TAU);c.fill();c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.fillStyle='#888b8d';for(let j=0;j<=24;j++)c.fillRect(100+23*j,801,3,j%4?7:14);
 c.restore();
}
function build(ink){
 let g=new T.Group();
 let body=finish(ink?'525960':'c3bdb0',.66),rim=finish(ink?'69707b':'e7e2d9',.12),seal=finish('1c2022',.48),black=finish('07080a',.06),accent=finish(ink?'68b2b1':'ff622a',.45);
 band(g,ink);
 casePart(g,body,[[-.63,3.05,3.66,.92],[-.58,3.39,4,.99],[-.48,3.63,4.25,1.03],[-.35,3.74,4.37,1.05],[-.19,3.78,4.41,1.06],[.23,3.78,4.41,1.06],[.36,3.74,4.37,1.05],[.454,3.65,4.28,1.02],[.505,3.56,4.19,.99],
  [.505,3.46,4.09,.934],[-.413,3.46,4.09,.934],[-.47,3.31,3.95,.86],
  [-.53,2.54,2.54,1.27],[-.63,2.54,2.54,1.27],[-.63,3.05,3.66,.92]]);
 casePart(g,rim,[[.452,3.65,4.28,1.02],[.505,3.57,4.20,.99],[.516,3.52,4.15,.962]]);
 casePart(g,seal,[[.505,3.52,4.15,.962],[.52,3.48,4.11,.936]]);
 const cover=new T.Group();g.add(cover);
 casePart(cover,seal,[[.43,3.39,4.02,.93],[.53,3.43,4.06,.93]],true);
 casePart(cover,black,[[.52,3.48,4.11,.936],[.571,3.46,4.10,.93],[.61,3.404,4.044,.907],[.637,3.325,3.965,.862],[.645,3.26,3.9,.83]]);
 let cv=document.createElement('canvas');cv.width=750;cv.height=890;drawPanel(cv,ink,0,false);
 let tex=new T.CanvasTexture(cv); tex.anisotropy=4;
 let screen=mat(display,{panel:tex});
 casePart(cover,screen,[[.645,3.26,3.9,.83],[.648,3.258,3.898,.83]],true);
 // Knurled crown and inlaid ring
 let y=.846;
 cylinder(g,seal,.424,.056,1.877,y,0);cylinder(g,body,.382,.22,1.996,y,0);
 const tooth=new T.BoxGeometry(.156,.031,.026);
 for(let j=0;j<60;j++){
   let a=j/60*TAU;
   solid(g,tooth,body,1.99,y+cos(a)*.384,sin(a)*.384).rotation.x=a;
 }
 cylinder(g,rim,.361,.022,2.11,y,0);
 cylinder(g,seal,.323,.025,2.123,y,0);cylinder(g,accent,.305,.019,2.139,y,0);cylinder(g,body,.269,.022,2.151,y,0);
 for(let dir of [1,-1]){
  let sub=new T.Group();sub.rotation.y=dir*Math.PI/2;sub.position.set(dir*1.875,-.76,0);g.add(sub);
  casePart(sub,seal,[[0,.433,1.22,.216],[.03,.426,1.215,.212]],true);
  casePart(sub,dir===1?body:(ink?rim:accent),[[.027,.383,1.17,.191],[.058,.371,1.15,.185],[.067,.326,1.105,.16]],true);
  cylinder(g,black,.049,.021,dir*1.89,.065,0);
 }
 for(let i=0;i<3;i++)for(let j=0;j<4;j++)cylinder(g,black,.044,.04,-1.882,.55+.138*j,.148*(i-1),16);
 for(let side of [-1,1]){
  let lu=new T.Group();lu.position.set(0,side*2.10,-.218);lu.rotation.x=-side*Math.PI/2;
  casePart(lu,seal,[[0,2.98,.456,.22],[.09,2.92,.43,.21]],true);g.add(lu)
 }
 // Aperture through the back plate, with a dark seat for the optical module.
 casePart(g,black,[[-.63,2.82,2.82,1.41],[-.71,2.84,2.84,1.42],[-.77,2.7,2.7,1.35],
  [-.77,2.44,2.44,1.22],[-.53,2.44,2.44,1.22],[-.53,2.54,2.54,1.27],[-.63,2.82,2.82,1.41]]);
 casePart(g,seal,[[-.461,3.27,3.86,.86],[-.451,3.26,3.85,.86],
  [-.451,2.55,2.55,1.275],[-.535,2.55,2.55,1.275]]);
 for(const x of [-1,1])for(const y of [-1,1]){
   const head=solid(g,new T.CylinderGeometry(.125,.125,.023,28),rim,x*1.06,y*1.48,-.444);
   head.rotation.x=Math.PI/2;
   solid(g,new T.BoxGeometry(.15,.026,.006),seal,x*1.06,y*1.48,-.431).rotation.z=x*y*.56;
 }
 if(ink){
   solid(g,new T.CylinderGeometry(1.21,1.21,.14,72),black,0,0,-.696).rotation.x=Math.PI/2;
 }
 return {g,cover,paint(t,ans){drawPanel(cv,ink,t,ans);tex.needsUpdate=true;}};
}
window.PulseScene=function(host){
 const canvas=host.querySelector('canvas');
 const attrs={alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false};
 const context=canvas.getContext('webgl2',attrs);
 if(!context)throw new Error('WebGL 2 unavailable');
 const renderer=new T.WebGLRenderer({canvas,context,...attrs});
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-6,6,4,-4,.1,80);
 cam.position.set(0,0,32);
 const items=[build(false),build(true)];items.forEach(w=>scene.add(w.g));
 let last=-1,showAnswer=false,W=0,H=0,circuit=null,sensors,battery,glow;
 const emphasis=[0,0,0,0],edges=[];
 let focus=-1;
 function setFocus(index,instant=false){
  focus=index>=0&&index<=3?index:-1;
  if(instant)for(let i=0;i<4;i++) emphasis[i]=Number(i===focus);
 }
 function addOutline(part,z,w,h,r){
   const edge=new T.MeshBasicMaterial({color:0xff601e,side:T.DoubleSide,transparent:true,depthWrite:false});
   edges.push(casePart(part,edge,[[z,w,h,r],[z,w-.065,h-.065,r-.0325]]));
 }
 function resize(){
  let w=host.clientWidth,h=host.clientHeight;if(w===0||h===0)return;
  W=w;H=h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,1670/w));
  renderer.setSize(w,h,false);
  let width=Math.max(12.9,11.45*w/h);
  cam.left=-width/2;cam.right=width/2;cam.top=width*h/w/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 }
 function render(time,elapsed,rotX=0,rotY=0,pick=-1,answer=false,hover=-1,zoom=0,explode=1){
  if(!W)resize();
  if(zoom>0&&!circuit){
    circuit=window.instrumentBoard(T,{casePart,solid,finish});items[0].g.add(circuit);
    ({battery,sensors,glow}=window.instrumentParts(T,{casePart,solid,finish}));
    items[0].g.add(sensors,battery);
    addOutline(items[0].cover,.537,3.63,4.26,1.01);
    addOutline(battery,.02,2.60,3.00,.35);
    addOutline(circuit,-.04,3.39,3.99,.92);
    addOutline(sensors,0,2.55,2.55,1.275);
  }
  if(circuit){
   // Separate the stack before rotating the optic clear of the housing and board.
   const k=zoom*explode,f=Math.min(1,Math.max(0,(k-.76)/.24)),flip=f*f*(3-2*f);
   circuit.visible=battery.visible=k>.001;
   circuit.position.z=-.335+4.87*k;
   battery.position.z=.093+6.69*k;
   sensors.position.z=-.624+2.44*k;
   sensors.rotation.set(.18*flip,Math.PI*(1-flip)+.36*flip,0);
   glow.visible=flip>.6;
   // Bring the chosen layer toward the reader once all four pieces have cleared.
   const layers=[items[0].cover,battery,circuit,sensors];
   for(let i=0;i<layers.length;i++){
    const part=layers[i],goal=Number(i===focus);
    emphasis[i]+= .26*(goal-emphasis[i]);
    if(Math.abs(emphasis[i]-goal)<.001)emphasis[i]=goal;
    const e=emphasis[i]*Math.max(0,Math.min(1,(k-.91)/.09));
    edges[i].visible=e>.001;
    edges[i].material.opacity=e;
    if(i<3)part.rotation.set(.085*e,.38*e,0);
    else part.rotation.y+=.23*e;
    part.scale.setScalar(1+e*[.06,.15,.095,.26][i]);
    part.position.x=e*[0,.70,.94,1.03][i];
    part.position.y=e*[.02,.1,.16,.1][i];
   }
  }
  items.forEach(({g,cover,paint},i)=>{
    let z=i===0?zoom:0;
    cover.position.z=8.72*z*explode;
    g.visible=!i||zoom<.999;
    if(!g.visible)return;

    let d=i?1:-1;
    let ax=(i?-.213:.22)+rotX+.019*sin(elapsed*.8+i*3);
    let ay=(i?.305:-.35)+rotY+.028*sin(elapsed*.68+i*3);
    let az=(i?-.22:.22)+rotY*.16;
    if(answer){ay*=.8;az*=.82;}
    ax+=(-.68-.22+.32*explode)*z;
    ay+=(-.925+.35-.045*explode)*z;
    az-=(.49+.06*explode)*z;
    g.rotation.set(ax,ay,az,'ZXY');
    g.position.set(d*3.24+(i?10.8:1.44+3.48*explode)*zoom,d*-.552+.048*sin(elapsed*1.14+i*4)+z*(.74-1.89*explode),i?-1:0);
    let goal=1+z*(.16-.20*explode)+(1-zoom)*(hover===i?.024:(pick===i?.015:0));
    goal-=z*explode*(.12*Math.max(-rotY,0)+.26*Math.max(-rotX,0)+.066*emphasis[0]);
    g.scale.setScalar(goal+(g.scale.x-goal)*.68);
    if(z>0){
      // Fit the projected stack to the canvas throughout the drag. Rounded display
      // bounds plus the elliptical loop cover the extreme ends of the model.
      g.updateMatrix();
      const basis=g.matrix.elements;
      for(let j=0;j<2;j++){
        const u=basis[j],v=basis[j+4],w=basis[j+8];
        const face=.83*Math.abs(u)+1.14*Math.abs(v)+.93*Math.hypot(u,v)+.12*Math.abs(w);
        const loop=1.39*Math.abs(u)+Math.hypot(3.82*v,2.46*w);
        const far=w*(cover.position.z+.54),near=-2.5*w;
        const hi=Math.max(far+face,near+loop),lo=Math.min(far-face,near-loop);
        const limit=(j?cam.top:cam.right)-.17;
        const shift=g.position.getComponent(j);
        g.position.setComponent(j,Math.abs(hi-lo)>limit*2?-(hi+lo)/2:Math.min(limit-hi,Math.max(-limit-lo,shift)));
      }
    }
    if(Math.abs(last-time)>.092||answer!==showAnswer)paint(time,answer);
  });
  if(Math.abs(last-time)>.092||answer!==showAnswer){last=time;showAnswer=answer}
  renderer.render(scene,cam)
 }
 function hit(x,y){
  const ray=new T.Raycaster();
  ray.setFromCamera({x:x*2-1,y:1-y*2},cam);
  let res=ray.intersectObjects(scene.children,true)[0];if(!res)return -1;
  let obj=res.object;while(obj.parent!==scene)obj=obj.parent;
  return items.findIndex(it=>it.g===obj)
 }
 document.fonts.ready.then(()=>{last=-1;});
 resize();
 return {render,resize,hit,canvas,setFocus};
};
})();
