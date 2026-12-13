import * as T from '../vendor/three.module.min.js';

const W=2.84,H=4.018, gap=.022, U=40,V=8, PI=Math.PI;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const ease=t=>.5-.5*Math.cos(PI*t);
const v3=new T.Vector3();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function makePlane(color,opacity){
  const el=document.createElement('canvas');el.width=el.height=256;
  const c=el.getContext('2d');c.filter='blur(14px)';c.fillRect(32,32,192,192);
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(el),color,opacity,transparent:true,depthWrite:false}));
  return m;
}
function edgeMesh(){
  // One continuous narrow ribbon joins the two printed sides around the cut edge.
  const rim=[];
  for(let u=0;u<U;u++)rim.push(u);
  for(let v=0;v<V;v++)rim.push(v*(U+1)+U);
  for(let u=U;u>0;u--)rim.push(V*(U+1)+u);
  for(let v=V;v>=0;v--)rim.push(v*(U+1));
  const g=new T.BufferGeometry(),idx=[];
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(rim.length*6),3));
  for(let i=0;i<rim.length-1;i++){const k=2*i;idx.push(k,k+1,k+2,k+2,k+1,k+3)}g.setIndex(idx);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xd2cabe,side:T.DoubleSide}));m.frustumCulled=false;
  m.updateRim=(front,back)=>{
    const a=g.attributes.position;
    rim.forEach((k,i)=>{const j=k+U-2*(k%(U+1));a.setXYZ(2*i,front.getX(k),front.getY(k),front.getZ(k));a.setXYZ(2*i+1,back.getX(j),back.getY(j),back.getZ(j))});a.needsUpdate=true;
  };return m;
}
export class Book {
  constructor(canvas,labels,callbacks){
    this.cb=callbacks;this.canvas=canvas;this.labels=labels;
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=this.scene=new T.Scene(), rig=this.rig=new T.Group();scene.add(rig);
    this.camera=new T.PerspectiveCamera(27,1,.25,64);this.camera.position.z=13;
    scene.add(new T.HemisphereLight(0xfffaf1,0xc7d4e2,1.66));
    const sun=new T.DirectionalLight(0xfff6e7,1.63);sun.position.set(-4,5,8);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.2,far:24});sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00012;sun.shadow.normalBias=.009;scene.add(sun);
    const rim=new T.DirectionalLight(0xd9f2ff,.52);rim.position.set(5,1,2);scene.add(rim);
    this.floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.23,transparent:true,depthWrite:false}));this.floor.receiveShadow=true;rig.add(this.floor);
    this.soft=makePlane(0x040608,.87);rig.add(this.soft);
    // A translucent footprint stays on the vacant destination during the exchange.
    this.target=new T.Mesh(new T.PlaneGeometry(1.22,1.725),new T.MeshBasicMaterial({color:0xff5b32,transparent:true,opacity:.22,depthWrite:false}));
    const outline=new T.LineSegments(new T.EdgesGeometry(this.target.geometry),new T.LineDashedMaterial({color:0xea451d,dashSize:.1,gapSize:.055}));
    outline.computeLineDistances();this.target.add(outline);rig.add(this.target);
    this.cache=new Map();this.pages=[];this.rims=[];this.tweens={};
    this.panTool=false;this.space=false;this.s={panX:0,panY:0,turn:0,open:0,fix:0,zoom:1,rx:0,ry:0,rz:0,size:1,intro:1};this.dirty=false;
    this.bind();new ResizeObserver(()=>this.resize()).observe(canvas);this.resize();
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas;if(!w||!h)return;
    this.w=w;this.h=h;this.mobile=matchMedia('(max-width:900px),(max-height:580px)').matches;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8,2200/w));this.renderer.setSize(w,h,false);
    this.viewport=2*this.camera.position.z*Math.tan(this.camera.fov*PI/360);
    this.available=this.viewport*(w*.94)/h;
    this.draw();
  }
  texture(side){
    const key=side.source||0;
    if(!this.cache.has(key)){
      const tex=new T.CanvasTexture(this.cb.face(side));
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.cache.set(key,tex);
    }return this.cache.get(key);
  }
  clear(){this.cancelPick();this.tweens={};this.plan=null;this.drag=null;this.labels.replaceChildren();
    for(const t of this.cache.values())t.dispose();this.cache.clear();
    for(const m of [...this.pages,...this.rims]){this.rig.remove(m);m.geometry.dispose();m.material.dispose()}
    this.pages=[];this.rims=[];this.renderer.clear();
  }
  load(plan){
    this.clear();this.plan=plan;
    for(const side of plan.slots){
      const g=new T.PlaneGeometry(W,H,U,V);g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
      const m=new T.Mesh(g,new T.MeshStandardMaterial({map:this.texture(side),roughness:.94,metalness:0,vertexColors:true}));
      m.castShadow=m.receiveShadow=true;m.material.alphaTest=.5;m.frustumCulled=false;m.userData=side;
      m.flag=document.createElement('div');this.labels.append(m.flag);this.rig.add(m);this.pages.push(m);
      if(side.slot%2===0){const edge=edgeMesh();edge.material.color.setHex([0xb7ad99,0xf0e8d7,0xdbd2c1,0xe7dece][this.rims.length%4]);this.rig.add(edge);this.rims.push(edge)}
    }
    this.s.turn=0;this.s.fix=0;this.s.size=1;this.s.open=0;this.s.intro=1;this.select(1);this.reset(true);this.draw();
  }
  select(slot){this.selected=slot;this.draw()}
  animate(key,to,ms=0,done){
    delete this.tweens[key];
    if(!ms||this.s[key]===to||(reduced&&key!=='intro')){this.s[key]=to;this.draw();done?.();return}
    this.tweens[key]={from:this.s[key],to,start:performance.now(),ms,done};this.draw();
  }
  intro(){this.reset(true);Object.assign(this.s,{turn:0,intro:0,open:0});this.animate('intro',1,4650,()=>this.cb.finish())}
  stopIntro(){if(this.s.intro<1){this.animate('intro',1);this.cb.finish()}}
  reset(fast=false){this.setPan(false);this.cancelPick();for(const key of ['rx','ry','rz','zoom','panX','panY'])this.animate(key,key==='zoom'?1:0,fast?0:450);this.cb.zoom(1)}
  zoom(z,point){
    this.stopIntro();const flat=this.s.open>.98;
    z=clamp(z,.55,flat?6:2);this.cb.zoom(z);
    if(flat){
      const s=this.s,ratio=z/s.zoom;
      this.pan(z===1?0:(s.panX-(point?.x||0))*ratio+(point?.x||0),z===1?0:(s.panY-(point?.y||0))*ratio+(point?.y||0),z);
      this.animate('zoom',z);this.setPan(z>1.01);
    }else this.animate('zoom',z,165);
  }
  setPan(value){this.panTool=value;this.cb.tool(value);this.canvas.classList.toggle('hand',value)}
  pan(x,y,z=this.s.zoom){
    delete this.tweens.panX;delete this.tweens.panY;
    const lim=Math.min(this.w*.47,this.h*.52)*z;
    this.s.panX=clamp(x,-lim,lim);this.s.panY=clamp(y,-lim,lim);this.draw();
  }
  cancelPick(){clearTimeout(this.clickTimer);this.pending=null}
  tap(id,v){
    if(this.pending===id){this.cancelPick();this.cb.inspect(id);return}
    this.cancelPick();this.pending=id;
    if(v>.02)this.cb.pick(id,v);
    this.clickTimer=setTimeout(()=>{this.pending=null;if(!v&&!this.cb.locked()&&!this.s.open)this.cb.pick(id,v)},330);
  }
  centerSlot(slot){
    if(this.s.open<.98||this.s.zoom<=1.01)return;
    const pos=this.layout(slot),k=this.rig.scale.x*this.h/this.viewport;
    this.pan(-pos.x*k,pos.y*k);
  }
  turn(slot){let leaf=Math.floor(slot/2);this.animate('turn',leaf,Math.min(1150,350+Math.abs(this.s.turn-leaf)*405))}
  spread(value,ms=800,done){if(value<.98){this.setPan(false);this.pan(0,0);if(this.s.zoom>2)this.zoom(1)}this.animate('open',value,ms,done)}
  move(to,done){this.animate('fix',to,Math.max(380,1660*Math.abs(to-this.s.fix)),done)}
  draw(){if(!this.dirty){this.dirty=true;requestAnimationFrame(t=>this.frame(t))}}
  frame(t){
    this.dirty=false;
    for(const [key,a] of Object.entries(this.tweens)){
      if(this.tweens[key]!==a)continue;
      const p=clamp((t-a.start)/a.ms);this.s[key]=mix(a.from,a.to,key==='intro'?p:ease(p));
      if(p>=1){delete this.tweens[key];a.done?.()}
    }
    if(!this.plan)return;
    const s=this.s,op=s.open,f=s.fix,animated=s.intro<1,time=s.intro*4.65,leaves=this.plan.total/2;
    const loose=!!this.plan.binding;
    // Shift the projection itself: the meshes, ray hits and flag positions stay in sync.
    if(op>.01&&(s.panX||s.panY))this.camera.setViewOffset(this.w,this.h,-s.panX*op,-s.panY*op,this.w,this.h);
    else if(this.camera.view?.enabled)this.camera.clearViewOffset();
    const turn=animated?1-smooth((time-2.58)/1.69):s.turn;
    const bookOpen=loose?0:smooth(Math.min(turn,leaves-turn));
    const arrival=animated?smooth((time-.72)/3.93):1;
    const tx=mix(-W/2,W/2,smooth(turn)*.5+smooth(turn-leaves+1)*.5);
    const rig=this.rig;
    rig.rotation.set(mix(-.385+.184*bookOpen,0,op)+s.rx*(1-op)-.38*(1-arrival),mix(-.225+.20*bookOpen,0,op)+s.ry*(1-op)+.49*(1-arrival),mix(.164,0,op)+s.rz*(1-op)-.151*bookOpen*(1-op)-.49*(1-arrival),'XYZ');
    const span=mix(3.96,6.42,bookOpen);
    const scale=mix(Math.min(this.available/span,1.102+.015*bookOpen)*s.size*(.82+.18*arrival),Math.min(.855,this.available/7.15),op)*s.zoom;
    // Allow vertical clearance as the reverse sides turn towards the camera.
    const standing=smooth(op/.19)*(1-smooth((op-.22)/.22));
    const fanFit=1-.13*Math.pow(Math.sin(PI*op),2)-.18*standing;
    rig.scale.setScalar(scale*fanFit);rig.position.y=mix(.085,.042,op)-.27*(1-arrival)-.28*standing;
    this.floor.position.z=-.055-op*.22;this.floor.material.opacity=mix(.125,.105,op);
    this.soft.position.set(.085,-.14,-.048);this.soft.scale.set(W*1.42*(1+bookOpen),H*1.37,1);this.soft.material.opacity=(1-op)*.44*smooth(time/1.12);
    this.soft.visible=op<.995;
    const n=this.plan.n,total=this.plan.total;
    // Half travel is a stable fan. The remaining travel sorts the fan into rows.
    const unbind=smooth(op/.52), sort=smooth((op-.52)/.48);
    const movingBack=f>0&&f<1;
    this.target.visible=movingBack;
    if(movingBack){const dest=this.layout(this.tweens.fix?.to===0?n:total);this.target.position.set(dest.x,dest.y,.045);this.target.material.opacity=.32*Math.sin(PI*f)}
    const meshes=[];let settling=false;const drag=this.drag;
    if(drag){this.target.visible=true;const dest=this.layout(drag.dest);this.target.position.set(dest.x,dest.y,.042);this.target.scale.setScalar(dest.width/1.18);this.target.material.opacity=.52}
    else this.target.scale.setScalar(1);
    for(const page of this.pages){
      const side=page.userData, orig=side.id, final=orig<n?orig:orig===n?total:orig-1;
      const slot=f>=.5?final:orig,index=Math.floor((slot-1)/2),even=!loose&&slot%2===0;
      const held=drag&&slot===drag.slot;
      let dest=slot;
      if(drag&&!held){if(slot>drag.slot&&slot<=drag.dest)dest--;if(slot<drag.slot&&slot>=drag.dest)dest++}
      const delta=dest-(page.order??slot);page.order=(page.order??slot)+(Math.abs(delta)<.008?delta:delta*(reduced?1:.26));
      if(Math.abs(delta)>.008)settling=true;
      const glide=op>.99&&(drag||Math.abs(page.order-slot)>.001);
      const a=clamp(turn-index),wave=Math.sin(a*PI),ang=a*PI;
      const base=.016+Math.min(gap,.263/leaves)*mix(leaves-1-index,index,a);
      const fly=animated?1-smooth((time-(leaves-1-index)*1.76/(leaves-1))/1.26):0;
      let start=this.layout(orig),end=this.layout(final);
      if(glide){const lo=Math.floor(page.order),hi=Math.ceil(page.order),u=page.order-lo,l=this.layout(lo),r=this.layout(hi);start=end={x:mix(l.x,r.x,u),y:mix(l.y,r.y,u),width:mix(l.width,r.width,u),z:.15+Math.abs(delta)*.02}}
      if(held)start=end={...this.layout(drag.slot),x:drag.x,y:drag.y,z:.95,width:this.layout(drag.slot).width*1.12};
      const moving=orig===n&&n!==total?Math.sin(f*PI):0;
      const x=mix(start.x,end.x,f),y=mix(start.y,end.y,f)+moving*1.65;
      const z=mix(start.z,end.z,f)+moving*1.56;
      const cardScale=mix(start.width,end.width,f)/W*(1+moving*.13);
      const face=even?-1:1;
      const rank=(slot-1)/Math.max(1,total-1), fan=2*rank-1;
      const centerAngle=mix(ang,even?PI:0,unbind);
      const localScale=mix(mix(1,.534,unbind),cardScale,sort);
      const spin=(held?-.075:0)-fan*.39*unbind*(1-sort),cosSpin=Math.cos(spin),sinSpin=Math.sin(spin);
      const cx=mix(mix(tx+Math.cos(ang)*W*.5,2.26*fan,unbind),x,sort);
      const cy=mix((.21-.74*fan*fan)*unbind,y,sort);
      const cz=mix(mix(base,.11+.84*rank,unbind),z,sort);
      const attr=page.geometry.attributes,points=attr.position,color=attr.color;
      const flip=PI*even;
      const distance=slot-this.selected,rest=loose?Math.min(Math.abs(distance),7):0;
      page.visible=!loose||op>.03||Math.abs(distance)<8;
      // Integrate the tangent along each row: the root stays on the spine, the tip lags.
      for(let v=0;v<=V;v++){
        const b=v/V,py=(.5-b)*H;
        let px=tx, pz=base;
        for(let u=0;u<=U;u++){
          const q=u/U,idx=v*(U+1)+(even?U-u:u);
          const theta=ang+wave*(.79-1.56*q+.16*(b-.5))+.065*Math.cos(ang)*(1-2*q)+fly*(.85*Math.sin(q*4+time*3+index)+.6*b-.4);
          const angle=mix(theta,flip,unbind);
          if(u){px+=Math.cos(angle)*W/U;pz+=Math.sin(angle)*W/U}
          const thickness=face*Math.min(.0088,.112/leaves);
          const bx=px-Math.sin(angle)*thickness+(.0035*Math.sin(index*17)*q+Math.min(.004,.055/leaves)*q*(leaves-1-index))*Math.cos(ang),by=py+.04*wave*q*q*(b-.3),bz=pz+Math.cos(angle)*thickness+Math.sin(q*PI)*.028*bookOpen+wave*.09*q*(b-.5);
          const flutter=fly*(Math.sin(time*4+index)*.4+(index%2?.15:-.42));
          const bookX=bx+fly*(Math.sin(index*4)*2-1.5)+flutter*py;
          const bookY=by+fly*(3.35+index*.13)+flutter*(q-.5);
          const bookZ=bz+fly*(3.7+Math.sin(time*2+index)*.68);
          const lx=(px-tx-Math.cos(centerAngle)*W*.5)*localScale;
          const ly=by*localScale;
          const splitX=cx+cosSpin*lx-sinSpin*ly;
          const splitY=cy+sinSpin*lx+cosSpin*ly;
          const splitZ=(pz-base)*localScale+cz+Math.sin(PI*q)*.035*op+(.5-q)*.08*face*unbind*(1-sort);
          if(loose){
            const offset=rest*.035;
            points.setXYZ(idx,mix((q-.5)*W+offset,splitX,op),mix(py+offset,splitY,op),mix(.22-rest*.026+.042*Math.sin(q*PI),splitZ,op));
          }else points.setXYZ(idx,op?splitX-Math.sin(angle)*thickness*(1-op):bookX,op?splitY:bookY,op?splitZ+Math.cos(angle)*thickness*(1-op):bookZ);
          if(held)points.setZ(idx,points.getZ(idx)+.15*Math.sin(q*PI)*(.9+b*.5));
          const seam=loose?0:(1-op)*(.40*Math.exp(-q*57)+.14*Math.exp(-Math.pow((q-.025)/.014,2)));
          const light=1-seam-.065*b-.025*q+.018*Math.sin(13*q+b);
          color.setXYZ(idx,light,light,light);
        }
      }
      points.needsUpdate=color.needsUpdate=true;page.geometry.computeVertexNormals();page.geometry.computeBoundingSphere();
      meshes[slot-1]=page;
      const flag=page.flag;flag.hidden=op<.92;
      if(!flag.hidden){
        const special=!loose&&orig>=n,focus=slot===this.selected;
        flag.hidden=movingBack||held||(!special&&total>24&&!focus);
        flag.className=`flag ${special?'special':''} ${focus?'active':''} ${!loose&&slot===total?'last':''}`;
        const mark=loose?'':slot===total?(side.kind==='back'?'封底 ✓':'空白封底'):side.kind==='back'?'原末页':side.kind==='blank'?'空白':'';
        const text=`${String(slot).padStart(2,'0')} ${mark}`;if(flag.textContent!==text)flag.textContent=text;
        flag.style.opacity=String(smooth((op-.92)*12.5));
        page.material.emissive.setHex(focus?0x200c03:0x000000);
      }else page.material.emissive.setHex(0);
    }
    this.rims.forEach((m,i)=>{m.visible=!loose&&op<.012&&(!animated||time>3.04);if(m.visible)m.updateRim(meshes[i*2].geometry.attributes.position,meshes[i*2+1].geometry.attributes.position)});
    this.renderer.render(this.scene,this.camera);
    if(op>=.92)for(const page of this.pages){
      v3.fromBufferAttribute(page.geometry.attributes.position,V*(U+1)+U/2).applyMatrix4(rig.matrixWorld).project(this.camera);
      page.flag.style.left=`${(v3.x+1)*this.w*.5}px`;page.flag.style.top=`${(1-v3.y)*this.h*.5+4}px`;
    }
    this.cb.frame(op,s.intro);if(settling||Object.keys(this.tweens).length)this.draw();
  }
  layout(slot){
    const count=this.plan.total;
    const cols=Math.min(count,Math.ceil(Math.sqrt(count*1.72))),rows=Math.ceil(count/cols);
    const dx=Math.min(6.67/cols,1.67),dy=Math.min(5.27/rows,2.57),row=Math.floor((slot-1)/cols);
    const w=Math.min(dx*.84,(dy-.24)/1.414);
    return {x:((slot-1)%cols-(cols-1)/2)*dx,y:((rows-1)/2-row)*dy+.11,z:.15,width:w};
  }
  pickPlane(e){
    const rect=this.canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.camera);
    ray.ray.applyMatrix4(this.rig.matrixWorld.clone().invert());
    const v=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-.15),new T.Vector3());return v||new T.Vector3();
  }
  hit(e){
    const rect=this.canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.camera);
    return ray.intersectObjects(this.pages.filter(page=>page.visible),false)[0]?.object.userData.id;
  }
  bind(){
    let down=null;
    const el=this.canvas;
    el.addEventListener('wheel',e=>{
      if(this.cb.locked()||down)return;e.preventDefault();const r=el.getBoundingClientRect();
      this.zoom((this.tweens.zoom?.to??this.s.zoom)*Math.exp(-e.deltaY*(e.deltaMode===1?.032:.0011)),{x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2});
    },{passive:false});
    window.addEventListener('keydown',e=>{if(e.code==='Space'&&this.s.open>.98&&!this.cb.locked()&&!e.target.matches('input,select,textarea,[contenteditable]')){e.preventDefault();this.space=true;el.classList.add('hand')}});
    const release=()=>{this.space=false;el.classList.toggle('hand',this.panTool)};
    window.addEventListener('keyup',e=>{if(e.code==='Space')release()});window.addEventListener('blur',release);
    el.onpointerdown=e=>{
      if(down||(e.button!==0&&!(e.button===1&&this.s.open))||this.cb.locked())return;this.stopIntro();el.setPointerCapture(e.pointerId);
      for(const k of ['rx','ry','rz'])delete this.tweens[k];
      const hit=this.hit(e),slot=hit&&this.cb.slot(hit);
      const leaf=Math.round(this.s.turn);
      const dir=!this.plan.binding&&!this.s.open&&slot?(slot%2?1:-1):0;
      down={pointer:e.pointerId,pan:this.s.open>0&&(!hit||this.panTool||this.space||e.button===1||e.shiftKey||hit>this.plan.n),px:this.s.panX,py:this.s.panY,hit,slot,dir,leaf,x:e.clientX,y:e.clientY,rx:this.s.rx,ry:this.s.ry,rz:this.s.rz,drag:false};
    };
    el.onpointermove=e=>{
      if(!down||down.pointer!==e.pointerId||!this.plan||this.cb.locked())return;const dx=e.clientX-down.x,dy=e.clientY-down.y;
      if(Math.abs(dx)+Math.abs(dy)<5&&!down.drag)return;
      down.drag=true;this.cancelPick();if(down.pan){this.pan(down.px+dx,down.py+dy);return}
      if(this.s.open>.985&&down.hit&&down.hit<=this.plan.n){
        const point=this.pickPlane(e);let d=Infinity,dest=down.slot;
        for(let i=1;i<=this.plan.total;i++){const at=this.layout(i),dist=Math.hypot(point.x-at.x,point.y-at.y);if(dist<d){dest=i;d=dist}}
        this.drag={x:point.x,y:point.y,slot:down.slot,dest};this.cb.hover(down.slot,dest);this.draw();return;
      }
      if(down.dir){
        const p=clamp(-dx*down.dir/Math.min(this.w*.54,this.h*.58));
        this.animate('turn',down.leaf+down.dir*p);return;
      }
      this.s.rx=clamp(down.rx+dy*.005,-.69,.78);this.s.ry=clamp(down.ry+dx*.003,-.73,1.06);this.s.rz=down.rz+dx*.0024;this.draw();
    };
    el.onpointercancel=()=>{this.drag=null;this.cb.hover();this.draw();if(down?.dir)this.animate('turn',down.leaf,340);down=null};
    el.onpointerup=e=>{
      if(down&&down.pointer!==e.pointerId)return;const d=down;down=null;const drag=this.drag;this.drag=null;this.cb.hover();this.draw();if(!d||this.cb.locked())return;
      if(drag){const rect=el.getBoundingClientRect();if(e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom)this.cb.reorder(drag.slot,drag.dest);return}
      if(d.drag&&d.dir){
        if(Math.abs(this.s.turn-d.leaf)>.29)this.cb.pick(d.hit,0);
        else this.animate('turn',d.leaf,340);
      }else if(!d.drag&&d.hit)this.tap(d.hit,this.s.open);
    };
  }
}
