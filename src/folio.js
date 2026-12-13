import * as T from '../vendor/three.module.min.js';
import {imposed,plan} from './order.js';
const PI=Math.PI,W=2.82,H=W*Math.SQRT2,cols=42,rows=10;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const mix=(a,b,t)=>a+(b-a)*t,curve=x=>x*x*(3-2*x),at=(v,a,b)=>curve(clamp((v-a)/(b-a)));
const V=new T.Vector3();
function paperTexture(source){
 const m=new T.CanvasTexture(source);m.colorSpace=T.SRGBColorSpace;m.anisotropy=8;return m;
}
function contact(){
 const cv=document.createElement('canvas');cv.width=cv.height=384;const c=cv.getContext('2d');c.filter='blur(27px)';c.fillRect(65,65,254,254);
 return new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:paperTexture(cv),color:0x010108,transparent:true,depthWrite:false}));
}
function textureBlank(mark=true){
 const cv=document.createElement('canvas');cv.width=600;cv.height=849;const c=cv.getContext('2d');c.fillStyle=mark?'#f5efe1':'#fff';c.fillRect(0,0,600,849);if(!mark)return cv;c.strokeStyle='#c87a33';c.lineWidth=4;c.setLineDash([15,12]);c.strokeRect(28,28,544,793);c.setLineDash([]);c.textAlign='center';c.fillStyle='#8d531b';c.font='500 38px Microsoft YaHei';c.fillText('空白封底',300,432);c.font='20px Arial';c.fillText('B L A N K',300,483);return cv;
}
// A physical sheet has a shared fold and two wings. Each wing carries both
// printed faces: outside and inside have opposite winding and mirrored UVs.
function wing(id,side,root){
 const geo=new T.PlaneGeometry(W,H,cols,rows),mat=new T.MeshStandardMaterial({roughness:.84,metalness:.025,vertexColors:true});
 const color=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);geo.setAttribute('color',color);
 const pieces=[mat,mat.clone()].map((material,i)=>{
   const g=i?geo.clone():geo;
   if(i){material.side=T.BackSide;const uv=g.attributes.uv;for(let n=0;n<uv.count;n++)uv.setX(n,1-uv.getX(n));g.setAttribute('position',geo.attributes.position);g.setAttribute('normal',geo.attributes.normal);g.setAttribute('color',color)}
   const mesh=new T.Mesh(g,material);root.add(mesh);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.userData={id,side,inside:i};return mesh;
 });
 const rim=new T.BufferGeometry(),edge=[];
 for(let x=0;x<=cols;x++)edge.push(x);for(let y=1;y<=rows;y++)edge.push(y*(cols+1)+cols);for(let x=cols-1;x>=0;x--)edge.push(rows*(cols+1)+x);for(let y=rows-1;y>=0;y--)edge.push(y*(cols+1));
 const vtx=new T.BufferAttribute(new Float32Array(edge.length*6),3);rim.setAttribute('position',vtx);const idx=[];
 for(let k=0;k<edge.length*2-2;k+=2)idx.push(k,k+1,k+2,k+2,k+1,k+3);rim.setIndex(idx);
 const cut=new T.Mesh(rim,new T.MeshBasicMaterial({color:id%2?0xd4d1df:0xf8f5fa,side:T.DoubleSide}));cut.frustumCulled=false;root.add(cut);
 function set(front,back){for(const [j,map] of [front,back].entries()){const m=pieces[j].material;if(m.map!==map){m.map=map;m.needsUpdate=true}}}
 function deform(bend,depth,spread,curl,turn=0){
   const a=geo.attributes.position,half=side<0,fl=half?bend:0;
   for(let j=0;j<=rows;j++){
     const v=j/rows-.5;
     let x=0,z=depth;
     for(let k=0;k<=cols;k++){
       const q=k/cols,ix=j*(cols+1)+(half?cols-k:k);
       const theta=fl+Math.sin(fl)*(.42-.84*q+.15*v)+side*curl*(.5-q)+turn;
       if(k){x+=side*Math.cos(theta)*W/cols;z+=side*Math.sin(theta)*W/cols}
       const flip=at(bend,0,PI),lift=half?-2*depth*flip:0;
       a.setXYZ(ix,x+side*spread+side*.012*id*q,-v*H+.015*Math.sin(Math.PI*q)*v,z+lift+.07*Math.sin(q*PI)*(half?Math.cos(fl):1)+.04*Math.cos(v*PI)*q*curl);
       const light=1-.145*Math.exp(-q*20)-.14*Math.exp(-((q-.027)**2)/.00017)-.042*(v+.5)+.025*Math.sin(q*PI);color.setXYZ(ix,light,light,light);
     }
   }
   a.needsUpdate=color.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();pieces[1].geometry.boundingSphere=geo.boundingSphere;
   const normals=geo.attributes.normal;
   edge.forEach((k,j)=>{for(let h=0;h<2;h++){const d=(h?1:-1)*.009;vtx.setXYZ(j*2+h,a.getX(k)+normals.getX(k)*d,a.getY(k)+normals.getY(k)*d,a.getZ(k)+normals.getZ(k)*d)}});vtx.needsUpdate=true;
 }
 return {pieces,cut,set,deform,visible:yes=>{pieces.forEach(m=>m.visible=yes);cut.visible=yes}};
}
export class Folio{
 constructor(canvas,cb){
  this.canvas=canvas;this.cb=cb;this.yaw=0;this.pitch=0;this.zoom=1;this.t=0;this.maps=new Map();this.redraw=false;
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.camera=new T.PerspectiveCamera(26,1,.1,70);this.camera.position.z=13;
  const scene=this.scene=new T.Scene(),rig=this.rig=new T.Group();scene.add(rig);
  this.model=new T.Group();rig.add(this.model);
  const lamp=new T.DirectionalLight(0xfff7ed,2.07);lamp.position.set(-4,7,8);lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);
  Object.assign(lamp.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.2,far:24});lamp.shadow.camera.updateProjectionMatrix();lamp.shadow.bias=-.00011;lamp.shadow.normalBias=.008;scene.add(lamp);
  const rim=new T.DirectionalLight(0xb2b9ff,1.36);rim.position.set(4,1,-6);scene.add(rim);
  scene.add(new T.HemisphereLight(0xf4f2ff,0xd8ccff,1.82));
  this.soft=contact();scene.add(this.soft);
  this.ink=new T.Group();rig.add(this.ink);
  this.anchor=new T.Group();this.ink.add(this.anchor);
  this.patch=wing(0,1,this.anchor);
  this.blank=paperTexture(textureBlank());this.white=paperTexture(textureBlank(false));
  this.stacks=new T.Group();rig.add(this.stacks);
  this.wall=new T.Group();scene.add(this.wall);this.sideBySide=false;this.sweep=0;this.reveal=0;
  this.spine=new T.Group();this.model.add(this.spine);
  for(const cy of [-.99,.99]){
    const m=new T.Mesh(new T.CylinderGeometry(.014,.014,.285,10),new T.MeshStandardMaterial({color:0xf4e6d6,metalness:.73,roughness:.31}));m.position.set(-.009,cy,.13);this.spine.add(m);
  }
  this.attach();new ResizeObserver(()=>this.resize()).observe(canvas);this.resize();
 }
 resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;this.aspect=w/h;this.camera.aspect=this.aspect;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(2.1,Math.max(1.3,devicePixelRatio),2200/w));this.renderer.setSize(w,h,false);this.draw()}
 release(){
  this.src=null;this.maps.forEach(m=>m.dispose());this.maps.clear();this.patch.set(this.white,this.white);
  for(const o of [this.book,this.stacks,this.wall])if(o){o.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});o.clear()}
  if(this.book)this.model.remove(this.book);this.book=null;this.sheet=[];this.renderer.clear();
 }
 load(src,p,q,size){
  this.format=size;
  if(this.src!==src){
   this.src=src;this.maps.forEach(m=>m.dispose());this.maps.clear();
   for(const o of [this.book,this.stacks,this.wall])if(o){o.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});o.clear()}
   if(this.book)this.model.remove(this.book);this.book=new T.Group();this.model.add(this.book);
   this.sheet=Array.from({length:p.sheets},(_,id)=>[wing(id,-1,this.book),wing(id,1,this.book)]);
   this.patch.set(this.map(src.n),this.map(src.n));
   // Each comparison copy has the two alternative outer backs, never a screen capture.
   for(let i=0;i<20;i++){
    const proof=new T.Group();this.wall.add(proof);
    const pages=new T.Mesh(new T.BoxGeometry(W,H,.115),new T.MeshStandardMaterial({color:0xd4d2e3}));proof.add(pages);
    for(const [j,tex] of [this.blank,this.map(src.n)].entries()){
     const face=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshStandardMaterial({map:tex,roughness:.76}));
     face.rotation.y=PI*j;face.position.z=j?-.06:.06;proof.add(face);
    }
   }
   for(let i=0;i<19;i++){
    const g=new T.Group();const slab=new T.Mesh(new T.BoxGeometry(W,H,.088),new T.MeshStandardMaterial({color:0xc0bdcf,roughness:.87}));g.add(slab);
    const print=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshStandardMaterial({map:this.map(1)}));print.position.z=.045;g.add(print);this.stacks.add(g);
   }
  }
  this.p=p;this.q=q;this.orig=imposed(plan(p.n,false,p.protect));this.repaired=imposed(plan(p.n,true,p.protect));this.draw();
 }
 map(n){if(!n)return this.white;if(!this.maps.has(n))this.maps.set(n,paperTexture(this.src.pages[n-1]));return this.maps.get(n)}
 reset(){this.pitch=this.yaw=0;this.zoom=1;this.draw()}
 draw(){if(this.redraw)return;this.redraw=true;requestAnimationFrame(()=>{this.redraw=false;if(this.src&&this.aspect&&this.canvas.clientWidth)this.render()})}
 renderWall(){
  const count=Math.min(20,this.q),wide=this.aspect>1.26;
  const across=Math.min(count,count===20?(wide?7:5):Math.ceil(Math.sqrt(count*(wide?2:1.2)))),down=Math.ceil(count/across);
  const dx=W+.33,dy=H+.32;
  const scale=Math.min(1,5.12/(down*dy),this.aspect*5.12/(across*dx));
  this.wall.rotation.set(-.10,-.105,.058);this.wall.scale.setScalar(scale);
  this.wall.position.y=.09;
  let corrected=0;
  this.wall.children.forEach((g,i)=>{
   g.visible=i<count;if(!g.visible)return;
   const col=i%across,row=Math.floor(i/across),last=Math.min(count-row*across,across);
   const order=(col+.46*row)/Math.max(1,across-1+.46*(down-1));
   const roll=at(this.sweep,order*.61,.39+order*.61),lift=Math.sin(PI*roll);
   const spread=at(this.reveal,i/count*.4,.58+i/count*.4);
   g.position.set((col-(last-1)/2)*dx*spread,((down-1)/2-row)*dy*spread,(1-spread)*(-.145*i)+lift*.67);
   g.scale.setScalar(mix(.98,1,spread)-lift*.10);
   g.rotation.set(.035*lift,-PI*roll,.11*(1-spread));if(roll>=.5)corrected++;
  });
  this.cb.count(corrected,count);
 }
 render(){
  this.wall.visible=this.sideBySide;this.rig.visible=this.soft.visible=!this.sideBySide;
  if(this.sideBySide){this.renderWall();this.renderer.render(this.scene,this.camera);return}
  const t=this.t,p=this.p,showError=p.extra>0&&p.protect,reverse=at(t,0,.245),open=at(t,.26,.55),inspect=at(t,.49,.635)*(1-at(t,.818,.90)),finish=at(t,.835,.974),stack=at(t,.945,1);
  const unfolded=open*(1-finish),fold=1-unfolded;const a=PI*fold;
  const drift=at(t,.633,.805),arc=Math.sin(PI*drift),repair=showError&&t>.804;
  const sheet=repair?this.repaired:this.orig,N=this.sheet.length,back=reverse*(1-at(t,.252,.465))+at(t,.845,.99);
  const depth=Math.min(.033,.255/N);const bound=N*depth;
  const scale=Math.min(1.16,5.45*this.aspect/(3.95+unfolded*(2.7+inspect*2.6)))*(1-.095*unfolded-.12*inspect)*(1-stack*(this.q>1?.26:.07))*this.zoom*mix(({A6:.85,A5:1,A4:1.038})[this.format]||1,1,unfolded);
  this.rig.scale.setScalar(scale);this.rig.rotation.set(-.34+.23*unfolded+this.pitch,-.31*(1-unfolded)+this.yaw,.205*(1-unfolded)+.032*unfolded-stack*.08,'XYZ');
  this.model.rotation.y=back*PI;
  const center=-W*.5*fold;
  this.model.position.set(center*Math.cos(back*PI)-inspect*1.42+stack*.56,.055+stack*.29,-center*Math.sin(back*PI)+stack*.47);
  for(const [i,sides] of this.sheet.entries()){
   const lev=(N-i)*depth;
   for(const [j,s] of sides.entries()){
    const sep=(i/N)*open*(1-finish);
    const front=sheet[i][0][j],inner=sheet[i][1][1-j];
    s.set(!front.source&&front.slot===p.total&&p.protect?this.blank:this.map(front.source),this.map(inner.source));
    const lift=sep*(.65+.75*inspect);
    s.deform(a,lev,.001,.065+Math.sin(t*PI)*.066);
    for(const mesh of [...s.pieces,s.cut]){mesh.position.z=-lift*.77;mesh.position.x=-lift*.48;mesh.position.y=lift*.46;mesh.rotation.z=lift*.08}
   }
  }
  this.spine.visible=fold>.9;for(const m of this.spine.children)m.position.z=bound+.014;
  this.soft.position.set(.26-inspect*1.42,-.34,-3.9);this.soft.scale.set((W*1.56)*(1+unfolded),H*1.51,1);this.soft.material.opacity=.74-.33*unfolded;
  const showPatch=inspect>.001&&showError&&!repair;
  this.ink.visible=showPatch;
  if(showPatch){
    const x=mix(3.03,-W/2-1.42,drift),y=.055+.62*arc;
    const origin=this.orig.findIndex(f=>f.flat().some(s=>s.source===p.n));
    const right=this.orig[origin][0][1].source===p.n||this.orig[origin][1][0].source===p.n;
    const startX=(right?1:-1)*W*.5-origin/N*.45;
    this.ink.scale.setScalar(mix(.82,.89,inspect)+.11*drift);
    this.ink.position.set(mix(startX,x,inspect),y+Math.sin(inspect*PI)*.7,mix(-.5,.43,inspect)+arc*1.52+Math.sin(inspect*PI)*.72-(.43-bound)*drift);
    this.ink.rotation.set(-.04*(1-drift)-.14*arc,-.14*(1-drift)+.16*arc,-.093*(1-drift)+.12*arc);
    this.anchor.position.x=-W*.5;this.patch.deform(0,0,0,.035+.95*arc);
  }
  this.stacks.visible=stack>.002&&this.q>1;
  const count=Math.min(19,this.q-1);
  if(this.stacks.visible)this.stacks.children.forEach((g,i)=>{
   g.visible=i<count;if(!g.visible)return;
   const s=at(stack,.44*i/count,.56+.44*i/count);g.scale.setScalar(Math.max(.001,s));
   g.position.set(.56-(i+1)*1.06/count+(1-s)*2,.29-(i+1)*.78/count-(1-s)*2,.47-bound-.064-(i+1)*.104);g.rotation.z=-.11*(i+1)/count;
  });
  this.renderer.render(this.scene,this.camera);
  const pin=(x,y,z,g=this.rig)=>{V.set(x,y,z).applyMatrix4(g.matrixWorld).project(this.camera);return [(V.x+1)*50,(1-V.y)*50]};
  this.cb.pins(pin(-W*.5,-H*.5,bound,this.model),pin(0,-H*.5,0,this.ink),showPatch&&!p.valid&&inspect>.97&&drift<.01);
 }
 attach(){
  let drag=null;const el=this.canvas;
  const local=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
  el.onpointerdown=e=>{
    if(e.button!==0)return;this.cb.stop();el.setPointerCapture(e.pointerId);const pt=local(e);if(this.sideBySide){drag={wall:true};this.cb.compare(pt.x);return}const ray=new T.Raycaster();ray.setFromCamera({x:pt.x*2-1,y:1-2*pt.y},this.camera);
    const patch=!this.p.valid&&this.ink.visible&&this.t>=.61&&this.t<.805&&ray.intersectObjects(this.patch.pieces,false).length;
    const target=V.set(-W*.5,0,0).applyMatrix4(this.model.matrixWorld).project(this.camera).x;
    const from=V.set(0,0,0).applyMatrix4(this.ink.matrixWorld).project(this.camera).x;
    drag={patch,travel:Math.max(.09,(from-target)/2),x:pt.x,y:pt.y,yaw:this.yaw,pitch:this.pitch,t:this.t};
  };
  el.onpointermove=e=>{if(!drag)return;if(drag.wall){this.cb.compare(local(e).x);return}const pt=local(e),dx=pt.x-drag.x,dy=pt.y-drag.y;
   if(drag.patch){const dist=drag.travel;this.cb.drag(clamp(.633-dx*.171/dist,.633,.803));return}
   this.yaw=drag.yaw+dx*4.2;this.pitch=clamp(drag.pitch+dy*2.5,-.78,.98);this.draw();
  };
  el.onpointerup=e=>{if(!drag)return;if(drag.wall){drag=null;return}const pt=local(e);if(drag.patch)this.cb.drop(this.t>.73&&Math.abs(pt.y-drag.y)<.30);else if(Math.hypot(pt.x-drag.x,pt.y-drag.y)<.012)this.cb.tap();drag=null};
  el.onpointercancel=()=>{if(drag?.patch)this.cb.drop(false);drag=null};
  el.onwheel=e=>{if(this.sideBySide)return;e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.001),.54,1.65);this.draw()};
 }
}
