/* Pip / 啵芽. Original parametric Three.js miniature, modeled after the six
   portraits. All fur, glass, silk and bronze are shaded in object/view space.
   The source image isn't sampled by the renderer. */
(function(){
'use strict';
const T=window.THREE, V=(...args)=>new T.Vector3(...args), {PI,sin,cos,sqrt,max,min,pow,exp}=Math;
const TAU=2*PI,clamp=(x,l=0,h=1)=>max(l,min(h,x));
function ease(lo,hi,value){
 const u=clamp((value-lo)/(hi-lo));
 return u*u*(3-2*u)
}
const editions={
  vanilla:['ffead0','f9a574','ff9453','b5cd4a','d85631'],
  berry:  ['ffb6ae','f88873','ff7950','a6be50','bc243c'],
  tide:   ['d9e5cb','f4a589','ff9561','a7c943','384aaf'],
  night:  ['413868','ae7abc','f894b9','695680','e6a644']
};
const vert=`
varying vec3 o,n,v;
varying float w;
#ifdef NAP
attribute float fuzz;
#endif
void main(){
 o=position;
 n=normalize(normalMatrix*normal);
 vec4 p=modelViewMatrix*vec4(position,1.);
 v=p.xyz;
 w=0.;
 #ifdef NAP
 w=fuzz;
 #endif
 gl_Position=projectionMatrix*p;
}`;
const frag=`
varying vec3 o,n,v;
varying float w;
uniform vec3 tint, blush;
uniform float kind, midnight, belly;
float hash(vec3 p){
 p=fract(p*vec3(.11369,.1031,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float falloff(vec3 v){return exp(-dot(v,v));}
float bright(vec2 p,float s){return 1.-smoothstep(s*.83,s,length(p));}
void main(){
 vec3 N=normalize(n);
 vec3 L=normalize(vec3(-.72,1.,.68)),R=reflect(vec3(0.,0.,-1.),N);
 float face=clamp(N.z,0.,1.);
 float rim=pow(1.-face,2.6);
 float key=dot(N,L);
 float back=max(0.,dot(N,normalize(vec3(.9,.65,-.4))));
 vec3 p=vec3(abs(o.x),o.y,o.z);
 float g=(hash(floor(o*512.))-.5)*.68+(hash(floor(o*170.))-.5)*.54;
 vec3 base=tint;
 float ao=0.,grain=.066;
 if(kind==10.){
   vec2 a=(N.xy-vec2(-.078,.184))*vec2(1.,1.16);
   vec3 c=vec3(.218,.127,.108)+.107*max(0.,.61-N.y);
   c+=vec3(.064,.051,.045)*sin(N.x*13.+N.y*9.);
   c+=vec3(.3)*exp(-68.*dot(a,a))+.148*rim;
   c+=vec3(.197,.186,.173)*(1.-smoothstep(.064,.078,length(a)));
   gl_FragColor=vec4(c,.946);return;
 }else if(kind==1.){
   float cheek=falloff((p-vec3(.61,-.038,.676))*vec3(9.,11.,4.));
   float muzzle=falloff((p-vec3(.0,.036,.855))*vec3(3.94,6.,3.));
   base=mix(base,blush,clamp(cheek*1.15,0.,1.));
   base=mix(base,vec3(1.,.89,.766),min(muzzle*1.6,1.));
   ao+=.26*falloff((p-vec3(.36,.115,.783))*vec3(6.7,6.2,5.));
   ao+=.09*falloff((p-vec3(.05,.060,.84))*vec3(6.,8.,8.));
   ao+=.14*falloff((p-vec3(.64,.51,-.04))*vec3(3.8,3.7,5.7));
   ao+=.14*falloff((p-vec3(.0,.67,.0))*vec3(5.,6.,5.));
   ao+=.15*(1.-smoothstep(-.515,-.39,p.y));
 }else if(kind==2.){
   base=mix(base,vec3(1.,.89,.76),belly*smoothstep(.5,.64,p.z+.06-.34*p.y));
   ao+=.31*smoothstep(.02,.31,p.y);
   ao+=.09*(1.-smoothstep(-.58,-.41,p.y));
   ao+=.17*falloff((p-vec3(.51,-.045,.64))*vec3(4.,3.5,4.));
 }else if(kind==3.){
   float inner=smoothstep(.53,.78,p.z);base=mix(base,blush,inner);ao+=inner*(.125-.1*p.z)+.11*(1.-smoothstep(-.2,.8,p.y));
 }else if(kind==4.){
   // Glazed coffee-coloured button eyes with a softbox and secondary catchlight.
   vec3 c=mix(vec3(.116,.052,.041),vec3(.52,.27,.115),smoothstep(.19,.96,-N.y));
   c+=vec3(.095,.10,.14)*smoothstep(-.14,.68,N.y);
   c+=vec3(.17,.135,.092)*rim;
   c+=vec3(.23,.23,.29)*exp(-dot((N.xy-vec2(-.28,.42))*vec2(4.,3.),(N.xy-vec2(-.28,.42))*vec2(4.,3.)));
   c=mix(c,vec3(1.,.98,.92),bright((N.xy-vec2(-.27,.405))*vec2(.96,1.12),.20));
   c=mix(c,vec3(.98,.94,.90),bright(N.xy-vec2(.358,.025),.066));
   gl_FragColor=vec4(c,1.);return;
 }else if(kind==5.){
   // Warm metallic enamel
   vec3 c=base*(.74+.19*N.y+.15*key)+.26*rim;
   c+=vec3(.31,.26,.18)*exp(-18.*pow(abs(R.y-.48*R.x-.58),2.));
   c+=vec3(.19,.13,.08)*exp(-21.*pow(abs(R.y+.6),2.));
   gl_FragColor=vec4(c+g*.04,1.);return;
 }else if(kind==6.){
   vec3 c=base*(.89+.17*key)+vec3(.16,.148,.14)*pow(face,4.);
   c+=vec3(.33)*pow(max(dot(R,L),0.),14.);
   c+=vec3(.18)*pow(max(dot(R,normalize(vec3(.8,.54,.5))),0.),8.);
   gl_FragColor=vec4(c,1.);return;
 }else if(kind==7.){
   grain=.085;ao+=.21*smoothstep(.01,.11,p.y)+.062*sin(p.y*46.+p.x*1.5);
 }else if(kind==8.){
   gl_FragColor=vec4(tint*(.984+.14*key)+vec3(.22,.17,.06)*rim,1.);return;
 }else if(kind==9.){ao+=.19*(1.-smoothstep(.17,.65,p.y));}
 float hemi=.5+.5*N.y;
 float spec=pow(max(dot(N,normalize(vec3(-.39,.47,1.))),0.),9.);
 vec3 c=base*(.81+.112*hemi+.103*key+.036*back);
 c+=vec3(1.,.82,.66)*(.031*spec+.116*pow(back,2.)+.021*hemi);
 c+=vec3(.107,.099,.095)*rim+.014;
 c*=1.-vec3(.84,.98,1.09)*ao;
 c*=mix(vec3(.99,.95,.93),vec3(1.018,1,.991),hemi);
 c+=vec3(1.,.98,.94)*(g*grain+w*.142);
 gl_FragColor=vec4(c,1.);
}`;
const rgb=h=>V(...h.match(/../g).map(x=>parseInt(x,16)/255));
const point=(parent,x=0,y=0,z=0)=>{const obj=new T.Group();obj.position.set(x,y,z);parent.add(obj);return obj};
const solid=(parent,geo,mat,x=0,y=0,z=0)=>{const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
function ball(parent,mat,x,y,z,w,h=w,d=w,count=32){
 const obj=solid(parent,new T.SphereGeometry(1,count,Math.round(count*.75)),mat,x,y,z);
 obj.scale.set(w,h,d);return obj
}
function line(parent,mat,r,pts,n=23){
 return solid(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),n,r,9),mat)
}
function mesh(pts,idx){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 geo.setIndex(idx);geo.computeVertexNormals();return geo
}
// The two continuous, slightly bottom-heavy volumes have a softened bottom edge.
function form(face){
 const f=(a,b)=>{
   const t=cos(b),u=pow(sin(b),face?.871:.946)*(1-(face?.147:.042)*t);
   return [sin(a)*u*(face?.965:.935),t*(face?(t>0?.69:.602):.62),cos(a)*u*(face?.859:.787)]
 };
 const pts=[],idx=[],H=58,W=96;
 for(let i=0;i<=H;i++)for(let j=0;j<W;j++){
   pts.push(...f(j*TAU/W,.00001+(PI-.00002)*i/H));
   if(!i)continue;
   const a=i*W+j,b=i*W+(j+1)%W;
   idx.push(a-W,a,b-W,b-W,a,b)
 }
 return {geo:mesh(pts,idx),f}
}
function free(obj){
 const g=new Set(),m=new Set();obj.traverse(o=>{if(o.isMesh){g.add(o.geometry);m.add(o.material)}});
 for(const x of g)x.dispose();for(const x of m)x.dispose();obj.clear()
}
function newPip(renderer,opt){
 const {skin,stage,item}=opt,[cream,inner,cheek,green,red]=editions[skin],night=skin==='night',black='48261b',ivory='ffead0',gold='f5b857',leg=night?ivory:cream;
 const materials=new Map();
 function m(color,kind=0,fluff=false){
   const id=color+kind+fluff;
   if(!materials.has(id)){
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,
      side:fluff?T.DoubleSide:T.FrontSide,defines:fluff?{NAP:1}:{},
      uniforms:{tint:{value:rgb(color)},blush:{value:rgb(kind===3?inner:cheek)},kind:{value:kind},belly:{value:+(skin==='tide')},midnight:{value:+night}}});
    materials.set(id,mat)
   }
   return materials.get(id)
 }
 let seed=45352+stage;
 const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 // Short tapered fibre tufts anchored to the surface. Randomness is seeded,
 // so the coat remains still during turntable motion.
 function coat(parent,geo,mat,count,length,width){
   const pts=[],ns=[],jitter=[],a=geo.attributes.position,nrm=geo.attributes.normal,I=geo.index.array;
   for(let i=0;i<count;i++){
     const j=3*Math.floor(rand()*I.length/3);
     let x=rand(),y=rand();if(x+y>1){x=1-x;y=1-y}
     const vector=attr=>{
       const vec=V();let k=0;
       for(const q of [x,y,1-x-y])vec.addScaledVector(V().fromBufferAttribute(attr,I[j+k++]),q);
       return vec
     };
     const base=vector(a),N=vector(nrm).normalize(),d=V(rand()-.5,rand()-.5,rand()-.5).normalize();
     const tangent=d.clone().cross(N).normalize(),tip=base.clone().addScaledVector(N,length*(.45+.66*rand())).addScaledVector(d,.61*length);
     const c=rand()-.5;
     for(const s of [-1,1,0]){
       const v=s?base.clone().addScaledVector(tangent,s*width):tip;
       pts.push(v.x,v.y,v.z);ns.push(N.x,N.y,N.z);jitter.push(c+(s?0:.24))
     }
   }
   const shape=new T.BufferGeometry();
   shape.setAttribute('position',new T.Float32BufferAttribute(pts,3));shape.setAttribute('normal',new T.Float32BufferAttribute(ns,3));shape.setAttribute('fuzz',new T.Float32BufferAttribute(jitter,1));
   return solid(parent,shape,mat)
 }
 const body=point(renderer),torso=point(body),neck=point(body),head=point(neck),tips=[],feet=[],ears=[],arms=[],eyes=[],lids=[],sparkles=[];
 const h=[.457,.56,.68][stage],sy=[.69,.86,1][stage],lift=h+.99*sy;
 torso.position.y=h;torso.scale.set(.906+.047*stage,sy,.96);neck.position.y=lift;
 const pear=form(true),base=form(false);
 solid(torso,base.geo,m(cream,2));solid(head,pear.geo,m(cream,1));
 coat(head,pear.geo,m(cream,1,true),14600,.014,.0026);
 coat(torso,base.geo,m(cream,2,true),7100,.015,.0031);
 const snout=m(ivory),mouth=point(head,0,.008,.865);
 const joy=point(mouth),smile=point(mouth);
 ball(joy,m('8d3c25'),0,-.104,.022,.117,.134,.032);
 ball(joy,m('e8765c'),0,-.175,.044,.08,.051,.012);
 for(const s of [-1,1]){
   const ear=point(head,s*.673,.467,-.09);ears.push(ear);ear.rotation.z=-s*.54;ear.rotation.y=s*.16;
   const disc=ball(ear,m(cream,3),0,0,0,.355,.401,.22,42);
   coat(disc,disc.geometry,m(cream,3,true),1750,.031,.007);
   const socket=point(head,s*.36,.115,.781);
   socket.rotation.y=s*.32;socket.rotation.x=-.27;
   const eye=ball(socket,m(black,4),0,0,.009,.119,.136,.079,42);
   eyes.push(eye);
   const lid=point(socket);lids.push(lid);
   line(lid,m('542919'),.016,[[-.125,.022,.04],[-.065,-.019,.063],[0,-.03,.074],[.065,-.02,.063],[.12,.021,.046]]);
   ball(mouth,snout,.067*s,0,0,.082,.067,.066);
   line(smile,m('6e3422'),.008,[[0,.035,.063],[0,-.022,.059],[.052*s,-.057,.045],[.117*s,-.052,.031],[.143*s,-.02,.018]]);
   // Rotate the whole paw about its own long axis, independently of the shoulder.
   const shoulder=point(body,s*.68,h+.158*sy,.472);
   const forearm=point(shoulder,0,-.144,.142);forearm.rotation.x=-.55;
   const wrist=point(forearm);arms.push({shoulder,forearm,wrist});
   const hand=ball(wrist,m(cream,9),0,0,0,.164,.318,.168);
   coat(hand,hand.geometry,m(cream,9,true),830,.039,.01);
   // Seat each pad on the curved palm. The tips follow the distal end of the paw.
   function pad(x,y,w,l,d){
     const z=.168*sqrt(1-(x/.164)**2-(y/.318)**2);
     const normal=V(x/.164**2,y/.318**2,z/.168**2).normalize();
     const node=ball(wrist,m(inner),x,y,z,w,l,d,22);
     node.position.addScaledVector(normal,.006);
     node.quaternion.setFromUnitVectors(V(0,0,1),normal)
   }
   pad(0,-.143,.068,.055,.027);
   for(let t=-1;t<=1;t++)pad(t*.052,-.234+.016*Math.abs(t),.021,.023,.017);
   const toe=point(body,s*(stage===0?.31:.44),stage===0?.176:.081,stage===0?.652:.245);feet.push(toe);
   toe.rotation.y=s*.13;
   ball(toe,m(leg),0,0,0,.174,stage===0?.184:.114,.207);
   if(stage===0)ball(toe,m(inner),0,-.018,.177,.079,.083,.041)
 }
 ball(mouth,m('95502b',6),0,.07,.061,.054,.041,.036);
 ball(torso,m(cream),0,-.112,-.8,.257,.25,.246);


 const scarf=point(body,0,h+.478*sy,.01),cord=m(red,7);
 // A gathered band with a double fold and two loose ends.
 function wrap(){
   const pts=[],idx=[],W=108,H=22;
   for(let i=0;i<W;i++)for(let j=0;j<H;j++){
     const a=i/W*TAU,b=j/H*TAU,f=.009*cos(2*a)-.038*cos(a+.34)+.033*sin(2*a),p=.127*sin(b),r=.092*cos(b)+.009*cos(4*b)+.011*sin(6*a+p*5)-.068*sin(b);
     pts.push((.744+r)*sin(a),p+f,(.699+r)*cos(a));
     const x=i*H+j,y=i*H+(j+1)%H,A=(x+H)%(H*W),B=(y+H)%(H*W);
     idx.push(x,A,y,A,B,y)
   }
   return mesh(pts,idx)
 }
 solid(scarf,wrap(),cord);
 function petal(parent,mat,len,w,d,curve){
   const geo=new T.SphereGeometry(1,34,22),p=geo.attributes.position;
   for(let i=0;i<p.count;i++){
     const t=(p.getY(i)+1)/2,x=p.getX(i),z=p.getZ(i);
     p.setXYZ(i,x*w*(1-.32*t),t*len,d*z*(1-.37*t)+curve*sin(t*PI)+.029*Math.abs(x))
   }
   p.needsUpdate=true;geo.computeVertexNormals();return solid(parent,geo,mat)
 }
 const knot=point(scarf,.405,-.002,.695);knot.rotation.y=.37;
 const ends=point(knot,.126,-.003,-.019);
 for(const side of [-1,1]){
   const bow=petal(ends,cord,.523+stage*.101,.131,.104,.07);bow.rotation.z=side===-1?-1.415:-2.22;bow.rotation.x=.12;bow.rotation.y=-.14;
 }
 ball(knot,cord,.094,.005,.008,.112,.107,.098);
 function bead(parent){
   ball(parent,m(gold,5),0,0,.065,.125,.125,.067);
   solid(parent,new T.TorusGeometry(.114,.011,10,44),m(gold,5),0,0,.094);
   const pts=[[-.096,0],[-.043,0],[-.019,.05],[.006,-.05],[.036,.015],[.053,0],[.096,0]];
   for(let i=1;i<pts.length;i++)line(parent,m('733918'),.006,[pts[i-1],pts[i]].map(([x,y])=>[x,y,.13-.025*(x/.099)**2]),4)
 }
 bead(knot);const sprout=point(head,0,.65,-.016),leaves=point(sprout,0,.258,0),plant=m(green);
 const sw=.76+stage*.115;
 sprout.scale.set(sw,sw,sw);
 line(sprout,plant,.041,[[0,-.02,0],[.008,.136,.005],[0,.285,0]]);
 for(const s of [-1,1]){
   const limb=point(leaves);tips.push(limb);
   const leaf=petal(limb,plant,.57,.18,.097,.027);leaf.rotation.y=s*.115;
   line(limb,m(night?'836987':'b6cb5e'),.008,[[0,.025,.046],[0,.174,.101],[0,.33,.102],[0,.491,.057]])
 }
 const jewel=point(leaves,0,.194,.073);
 if(skin==='berry'){
   for(let i=0;i<5;i++){
     const g=point(jewel);g.rotation.z=TAU*i/5;
     ball(g,m('ff95a1'),0,.097,0,.088,.132,.047)
   }
   ball(jewel,m('ffbd51',8),0,0,.04,.049,.048,.03);
   for(let i=0;i<7;i++){
     const a=TAU*i/7;
     ball(jewel,m('ffce62',8),.065*sin(a),.065*cos(a),.062,.017)
   }
 }else if(skin==='tide')ball(jewel,m('fae4d1',6),0,0,.002,.198);
 else if(night){
   const moon=new T.Shape();
   moon.absarc(0,0,.211,.995,2*PI-.995,false);
   moon.bezierCurveTo(-.14,-.131,-.14,.135,.211*cos(.995),.211*sin(.995));
   const icon=solid(jewel,new T.ExtrudeGeometry(moon,{depth:.061,bevelThickness:.022,bevelSize:.02,bevelSegments:4,curveSegments:30}),m('ffc056',8));icon.rotation.z=.26;
   for(const [parent,vol] of [[head,pear],[torso,base]]){
     for(let i=0;i<87;i++){
       const a=TAU*rand(),b=.38+2.09*rand(),p=vol.f(a,b);
       if(parent===head&&p[2]>.33&&Math.abs(p[1])<.288)continue;
       const dot=point(parent,...p);dot.lookAt(dot.localToWorld(V(...p)));
       const size=i%9===0?.016:.004+.006*rand();
       if(i%9===0)for(const s of [-1,1])ball(dot,m('ffcb78',8),0,0,.004,s<0?size:size*3,s>0?size:size*3,size*.6,12);
       else ball(dot,m('ffcb78',8),0,0,.006,size,size,size,9)
     }
   }
 }
 if(item==='glasses'){
   for(const s of [-1,1]){
     const glass=point(head,s*.353,.107,.916);
     glass.rotation.x=-.18;glass.rotation.y=s*.22;
     solid(glass,new T.TorusGeometry(.254,.023,12,56),m('aa5425',5));
     const shades=m('35201c',10);shades.transparent=true;ball(glass,shades,0,0,.004,.249,.249,.087);
     ball(glass,m(gold,5),s*.287,.063,-.008,.046,.045,.048);
     line(glass,m('8f431b',5),.021,[[.246*s,.06,0],[.26*s,.066,-.033],[.387*s,.066,-.227],[s*.397,.185,-.65]])
   }
   line(head,m('8c421c',5),.023,[[-.1,.15,.963],[0,.182,.967],[.1,.15,.963]])
 }else if(item==='bow'){
   const bow=point(head,.522,.617,.492);bow.rotation.set(-.28,.377,-.32);
   const silk=m('c52849',7);
   for(const s of [-1,1]){
    const wing=point(bow);wing.rotation.z=s*PI*.5;
    const loop=ball(wing,silk,0,.18,0,.143,.21,.089);
    const surface=loop.geometry.attributes.position;
    for(let i=0;i<surface.count;i++)surface.setX(i,surface.getX(i)*(.873+.676*surface.getY(i)));
    surface.needsUpdate=true;loop.geometry.computeVertexNormals();
    line(wing,m('a21141'),.014,[[0,.041,.046],[0,.146,.084],[0,.282,.065]]);
    const tail=petal(bow,silk,.389,.103,.054,.059);tail.rotation.z=s*2.44;tail.rotation.x=-.28
   }
   ball(bow,silk,0,0,.069,.087,.12,.092)
 }else if(item==='crown'){
   const cap=point(head,0,.582,.34);cap.rotation.z=-.06;cap.rotation.x=-.21;
   solid(cap,new T.CylinderGeometry(.249,.239,.121,40),m(gold,5),0,.053,0);
   solid(cap,new T.TorusGeometry(.234,.021,9,48),m(gold,5),0,.019,0).rotation.x=PI/2;
   for(const s of [-1,0,1]){
     const apex=point(cap,.185*s,.081,s===0?.185:.065);
     apex.rotation.z=-.46*s;
     const y=s===0?.221:.176;
     solid(apex,new T.ConeGeometry(.13,y+.07,22),m(gold,5),0,y*.4,0);
     ball(apex,m(gold,5),0,y,0,.082);
     ball(apex,m('e04d31',6),0,y,.047,.059)
   }
 }else if(item==='citrus'){
   const fruit=point(head,.347,.637,.183);
   ball(fruit,m('ff9016'),0,0,0,.246,.225,.23);
   line(fruit,m('618426'),.014,[[0,.203,0],[.047,.281,0]]);
   const citrus=petal(fruit,m('70a335'),.276,.103,.065,.055);
   citrus.rotation.z=-1.4;citrus.position.set(.042,.235,0)
 }else if(item==='beats'){
   const frame=m('839eef'),pad=m('ffebd3');
   line(head,frame,.073,[[-.919,.065,.138],[-.713,.519,.158],[-.41,.725,.161],[0,.771,.184],[.41,.725,.161],[.713,.519,.158],[.919,.065,.138]],64);
   for(const s of [-1,1]){
     const set=point(head,s*.888,.037,.175);
     set.rotation.y=-s*.441;set.rotation.z=s*.087;
     const cushion=ball(set,pad,0,0,0,.217,.378,.331);
     coat(cushion,cushion.geometry,m('ffebd3',0,true),2000,.035,.009);
     ball(set,frame,s*.117,0,0,.172,.289,.266);
     for(let i=-1;i<=1;i++)ball(set,pad,s*.279,-.012*(i*i),i*.063,.039,i?.062:.09,.062)
   }
 }else if(item==='orbit'){
   const ring=point(head,0,.836,0);ring.rotation.z=-.246;
   solid(ring,new T.TorusGeometry(.63,.025,12,100),m('ffc65f',5)).rotation.x=PI/2;
   for(let k=0;k<2;k++){
     const mark=point(ring,.698+k*.118,.181-.129*k,.147);
     mark.scale.setScalar(1-.396*k);
     for(let i=0;i<4;i++){
       const g=point(mark);g.rotation.z=i*PI/2;solid(g,new T.ConeGeometry(.047,i%2?.09:.122,9),m('ffbe34',8),0,.043,0)
     }
   }
 }
 const stars=point(renderer);
 for(let j=0;j<9;j++){
   const star=point(stars);sparkles.push(star);
   const mat=m(j%2?'f7ae3a':'f67941',8);
   for(let i=0;i<4;i++){
     const g=point(star);g.rotation.z=i*PI/2;
     solid(g,new T.ConeGeometry(.019,i%2?.063:.089,8),mat,0,.025,0)
   }
 }
 return function animate(t,act,k,reduced){
   const wave=act==='wave',win=act==='celebrate',jump=act==='jump'||win,eat=act==='eat',sleep=opt.mood==='sleep'||act==='sleep';
   const excited=opt.mood==='happy'||wave||jump,awake=!sleep,breath=sin(t*(sleep?1.85:2.52)),e=sin(k*PI),bounce=jump?max(0,1-((k-.435)/.288)**2):0;
   const squash=jump?-.087*(exp(-(((k-.12)/.077)**2))+exp(-(((k-.748)/.064)**2)))+.021*bounce:0;
   body.position.y=.137*bounce;
   const nod=eat?.065*sin(6*PI*k)*e:0;
   body.scale.set(1-squash*.52,1+squash+.009*breath,1-squash*.45);
   neck.rotation.z=(excited?-.074:-.023)+sin(t*.75)*.038+.087*e*(wave||win?1:0)-(sleep?.164:0);
   neck.rotation.y=.086*sin(t*.53);
   neck.rotation.x=-.112+.019*sin(t*1.35)+nod+(sleep?.193:0);
   neck.position.y=lift+.012*breath-(sleep?.019:0);
   scarf.position.y=h+.478*sy+.004*breath;
   ends.rotation.z=sin(2.11*t)*.05+.22*bounce;
   sprout.rotation.z=(sleep?-.57:-.057)+.071*sin(t*2.09)+.15*e*sin(PI*k*4);
   for(let i=0;i<2;i++){
     const s=i?1:-1;
     const blink=(t+1.34)%4.13;
     const blinked=sleep||(!reduced&&blink<.127);
     eyes[i].visible=!blinked;lids[i].visible=blinked;
     eyes[i].scale.y=.143*(1-(blink<.17?clamp((.17-blink)/.052):0));
     tips[i].rotation.z=sleep?-1.4-s*.27:-s*(1.025+.05*sin(t*2.8+i));tips[i].rotation.x=sleep?-.359*s:0;
     ears[i].rotation.z=-s*(.54+.04*sin(t*2.43+i)+.18*e*sin(k*6*PI));
     const {shoulder,forearm,wrist}=arms[i];
     const rest=stage===0?-.337:-.718;
     const reach=awake&&(jump||(wave&&i===0))?
       ease(jump?.08:0,jump?.33:.25,k)*(1-ease(jump?.57:.74,jump?.84:1,k)):0;
     const high=jump?2.04+.23*bounce:2.49+.31*sin(k*6*PI)*e;
     const a=(sleep?-.98:eat?rest+(-.95-.54*e-rest)*e:rest+(high-rest)*reach)+.049*sin(t*2.52+i);
     shoulder.rotation.z=s*a;
     shoulder.rotation.x=-(sleep?.37:.025+(eat?.485*e:0));
     shoulder.position.x=s*(stage===0?.631:.605);
     shoulder.position.y=h+(.139+.106*ease(.38,1.9,a))*sy;
     // Pads face the belly at rest. Supinate only the paw that rises above shoulder height.
     const open=ease(1.19,2.14,a);
     forearm.rotation.x=-.32-.23*open-shoulder.rotation.x*(1-open)*.75;
     wrist.rotation.y=-s*(PI-.24)*(1-open);
     feet[i].rotation.x=-.31*bounce
   }
   joy.visible=awake&&((excited&&stage===2)||(jump||wave)||(eat&&sin(k*6*PI)>.15));
   smile.visible=!joy.visible;
   stars.visible=(win||jump||eat)&&k>0;
   if(stars.visible)sparkles.forEach((o,i)=>{
     const a=TAU*i/sparkles.length+t*.38;
     o.position.set((.94+.4*k)*sin(a),lift+.1+(.57+.3*k)*cos(a)+.41*k,.214);
     o.rotation.z=k*2.39;
     o.scale.setScalar(max(.001,e*(1+.36*sin(t*21+i))))
   });
   return bounce
 }
}


window.PipModel=function(canvas,settings={}){
 const opt={skin:'vanilla',stage:0,mood:'calm',item:'none',reduce:false,...settings};
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
 const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,40),turn=point(world);
 r.setClearColor(0,0);
 const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{fade:{value:1}},
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 st;uniform float fade;void main(){
      vec2 p=(st-.5)*2.;float d=dot(p,p);
      float a=exp(-5.*d)*.204+exp(-17.*d)*.177;
      gl_FragColor=vec4(.34,.19,.085,a*fade*(1.-smoothstep(.8,1.,d)));
    }`});
 const shadow=solid(world,new T.PlaneGeometry(3.21,.66),shade,0,.006,-.5);
 const refX=0,refY=1.395,reduce=opt.reduce,actor=point(turn);
 let alive=true,t=0,action='',actionStart=0,yaw=-.262,pitch=0,drag,old=0,raf=0,time=0,anim,last=-1000;
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   r.setPixelRatio(min(2,devicePixelRatio||1,1240/max(w,h)));r.setSize(w,h,false);
   const f=max(1.76,1.528*h/w);
   camera.top=f;camera.bottom=-f;camera.left=-f*w/h;camera.right=f*w/h;
   camera.position.set(refX,refY+.83,9);camera.lookAt(0,refY,0);camera.updateProjectionMatrix();
   shadow.rotation.x=-.093;draw()
 }
 function refresh(){
   free(actor);
   anim=newPip(actor,opt);
   const size=(opt.stage===0?1.128:opt.stage===1?1.064:1)*(opt.skin==='night'?.948:1);
   turn.scale.setScalar(size)
 }
 function draw(){
   if(!alive||!anim)return;
   const k=clamp((time-actionStart)/(action==='celebrate'?1.42:action==='sleep'?3.1:1.16));
   if(k>=1)action='';
   turn.rotation.y=yaw+.075*sin(t*.66);turn.rotation.x=pitch;
   const bounce=anim(t,action,k,reduce);
   shadow.scale.setScalar(1+.15*bounce);shade.uniforms.fade.value=1-.59*bounce;
   r.render(world,camera)
 }
 function frame(now){
   raf=0;
   if(!alive||document.hidden)return;
   if(now-last>=32){
     const dt=min(.09,max(0,now-(old||now))*.001);old=now;last=now;
     time+=dt;if(!reduce)t+=dt;
     if(!drag&&Math.abs(pitch)>.001)pitch*=exp(-7*dt);
     draw()
   }
   if(!reduce||action||(!drag&&Math.abs(pitch)>.001))wake()
 }
 function wake(){if(alive&&!raf)raf=requestAnimationFrame(frame)}
 function play(a){action=a;actionStart=time;wake()}
 function down(e){
   if(e.button!==0||drag)return;
   canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:yaw,p:pitch,moved:false}
 }
 function move(e){
   if(!drag||e.pointerId!==drag.id)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)>5)drag.moved=true;
   if(!drag.moved)return;
   yaw=drag.a+dx*4.5/canvas.clientWidth;pitch=clamp(drag.p+dy/canvas.clientHeight,-.18,.16);wake()
 }
 function up(e){
   if(!drag||e.pointerId!==drag.id)return;
   const tap=e.type==='pointerup'&&!drag.moved;drag=null;wake();
   if(tap){play('jump');opt.onTap?.()}
 }
 const listeners={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
 for(const key in listeners)canvas.addEventListener(key,listeners[key]);
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 document.addEventListener('visibilitychange',wake);
 refresh();resize();wake();
 return {
   play,
   snapshot(){draw();return canvas.toDataURL('image/png')},
   update(next){
     const changed=['skin','stage','item'].some(k=>next[k]!==undefined&&opt[k]!==next[k]);
     Object.assign(opt,next);if(changed)refresh();draw();wake()
   },
   dispose(){
     alive=false;cancelAnimationFrame(raf);observer.disconnect();
     document.removeEventListener('visibilitychange',wake);
     for(const key in listeners)canvas.removeEventListener(key,listeners[key]);
     free(world);r.dispose()
   }
 }
};
})();

