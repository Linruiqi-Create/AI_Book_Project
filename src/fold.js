import * as T from '../vendor/three.module.min.js';
// A physical sheet with two printed faces. Back columns swap around the vertical axis.
const pi=Math.PI,U=64,V=12,W=2.23,H=3.154;
const ease=t=>t*t*(3-2*t),clamp=t=>Math.min(1,Math.max(t,0));
export function foldingTable(el,callbacks){
 const canvas=document.createElement('canvas');el.append(canvas);
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
 if(!gl){canvas.remove();return null}
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.1,50),rig=new T.Group();scene.add(rig);
 camera.position.z=10;
 scene.add(new T.HemisphereLight(0xfffaff,0xe5ddfb,1.73));
 const key=new T.DirectionalLight(0xfffaff,1.63);key.position.set(-3,4,6);scene.add(key);
 const edge=new T.DirectionalLight(0xcac4ff,1.48);edge.position.set(5,1,-3);scene.add(edge);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let w,h,zoom=1,paper=[],fold=.2,turn=0,tx=0,ty=0,animation=0,focus,loose=false,down;
 const ray=new T.Raycaster(),v=new T.Vector3();
 function render(){
  if(!w||!paper.length)return;
  const angle=fold*1.51,bend=Math.sin(fold*pi),fit=Math.min(1.18,(w/h)*(loose?1.91:.96));
  // At the half-turn the inside faces move towards each other, with the outside facing out.
  const yaw=turn*pi+tx-(loose?.12:.08)-fold*1.35;
  rig.rotation.set(-.15-.19*bend+ty,yaw,.035+.052*bend,'YXZ');
  rig.scale.setScalar(fit*zoom*(1+.07*fold));
  for(const part of paper){
   const {mesh,side,back,slot,tag}=part,g=mesh.geometry,a=g.attributes.position,c=g.attributes.color;
   const unit=loose?W/2:W;
   for(let j=0;j<=V;j++){
    let x=0,z=0;const y=(.5-j/V)*H;
    for(let i=0;i<=U;i++){
     const u=i/U,theta=angle+(loose?0:bend*.34*Math.sin(u*pi*1.58)+.032*(1-fold)*Math.sin(u*pi)+.03*y*bend);
     if(i){x+=Math.cos(theta)*unit/U;z-=Math.sin(theta)*unit/U}
     const n=j*(U+1)+i,d=(back?-1:1)*.0024;
     a.setXYZ(n,side*(x+d*Math.sin(theta)),y,z+(loose?0:Math.sin(angle)*unit*.5)+d*Math.cos(theta));
     const tone=(loose?1:1-(.12+.2*fold)*Math.exp(-u*28))*(1-.048*j/V);
     c.setXYZ(n,tone,tone,tone);
    }
   }
   a.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   mesh.material.emissive.setHex(slot.slot===focus?0x060407:0);
   tag.classList.toggle('tracked',slot.slot===focus);
  }
  renderer.render(scene,camera);
  for(const {mesh,tag,back,side} of paper){
   const a=mesh.geometry.attributes.position;
   const normal=new T.Vector3(side*Math.sin(angle),0,Math.cos(angle)).applyQuaternion(rig.quaternion);
   v.fromBufferAttribute(a,Math.round(U*.67)+V*(U+1)).applyMatrix4(rig.matrixWorld);
   const visible=normal.dot(camera.position.clone().sub(v))*(back?-1:1)>.65;
   v.project(camera);tag.hidden=!visible||fold>.78||(!loose&&Math.abs(turn-.5)<.13);
   tag.style.left=(1+v.x)*w*.5+'px';tag.style.top=(1-v.y)*h*.5+5+'px';
  }
  callbacks.frame(fold,turn);
 }
 const observer=new ResizeObserver(()=>{w=el.clientWidth;h=el.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,2,2200/w));renderer.setSize(w,h,false);render()});observer.observe(el);
 function clear(){
  cancelAnimationFrame(animation);
  for(const {mesh,tag} of paper){rig.remove(mesh);mesh.material.map.dispose();mesh.material.dispose();mesh.geometry.dispose();tag.remove()}
  paper=[];
 }
 function show(faces,active,initial,keepPose=false){
  clear();loose=faces[0].length===1;focus=active;if(!keepPose){fold=loose?0:.12;tx=ty=0;zoom=1}turn=initial;
  for(const [b,pair] of faces.entries())for(let index=0;index<2;index++){
   const slot=pair[loose?0:index],side=(index===0?-1:1)*(b?-1:1),back=!!b;
   const g=new T.PlaneGeometry(W,H,U,V),uv=g.attributes.uv;
   for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
    const u=i/U;
    uv.setX(j*(U+1)+i,loose?.5+side*(back?-1:1)*u*.5:index?u:1-u);
   }
   const texture=new T.CanvasTexture(callbacks.face(slot));texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
   g.setAttribute('color',new T.BufferAttribute(new Float32Array(uv.count*3),3));
   const material=new T.MeshStandardMaterial({side:faces.length===1?T.DoubleSide:(side>0)!==back?T.FrontSide:T.BackSide,map:texture,roughness:.98,vertexColors:true,alphaTest:.5});
   const mesh=new T.Mesh(g,material);mesh.userData=slot;mesh.frustumCulled=false;rig.add(mesh);
   const tag=document.createElement('span');tag.textContent=callbacks.label(slot);tag.className='paperTag';el.append(tag);
   if(loose&&index)tag.style.display='none';paper.push({mesh,tag,slot,side,back});
  }
  render();
 }
 function pose(f,t,ms=0){
  cancelAnimationFrame(animation);const old=fold,from=turn,ox=tx,oy=ty,start=performance.now();
  const tick=now=>{const u=reduced||!ms?1:ease(clamp((now-start)/ms));fold=old+u*(f-old);turn=from+u*(t-from);tx=ox*(1-u);ty=oy*(1-u);render();if(u<1)animation=requestAnimationFrame(tick)};tick(start);
 }
 canvas.onpointerdown=e=>{if(e.button!==0)return;cancelAnimationFrame(animation);down={x:e.clientX,y:e.clientY,tx,ty};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!down)return;tx=down.tx+(e.clientX-down.x)*.008;ty=Math.max(-1,Math.min(1,down.ty+(e.clientY-down.y)*.006));render()};
 canvas.onpointercancel=()=>down=null;
 canvas.onpointerup=e=>{
  const d=down;down=null;if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;
  const r=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
  const hit=ray.intersectObjects(paper.map(o=>o.mesh))[0];if(hit)callbacks.choose(hit.object.userData.slot);
 };
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.68,Math.min(1.85,zoom*Math.exp(-e.deltaY*.001)));render()};
 return {show,pose,select(slot,b){focus=slot;pose(loose?0:Math.min(fold,.18),b,550)},reset(){zoom=1;pose(0,Math.round(turn),460)},dispose(){clear();observer.disconnect();renderer.dispose();renderer.forceContextLoss();canvas.remove()}};
}
