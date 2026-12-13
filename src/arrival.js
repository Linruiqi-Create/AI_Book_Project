import * as T from '../vendor/three.module.min.js';
// A folded paper sculpture, with no file or sample attached.
export function arrival(canvas){
 if(!canvas.getContext('webgl2',{alpha:true,antialias:true})){canvas.hidden=true;canvas.nextElementSibling.hidden=false;document.getElementById('reopenFan').hidden=true;return {stop(){},play(){}}}
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 const stage=new T.Scene(),rig=new T.Group(),eye=new T.PerspectiveCamera(31,1,.1,55);
 eye.position.set(0,0,11);stage.add(rig);stage.add(new T.HemisphereLight(0xf6f4ff,0x8b7bb6,1.42));
 for(const [color,power,x,y,z] of [[0xfff8f3,1.94,-3,5,4],[0xc7bdff,1.65,4,-1,3],[0x9580ff,2.9,1,4,-3]]){
   const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);stage.add(light);
 }
 const clamp=x=>Math.min(1,Math.max(0,x)),ease=t=>t*t*(3-2*t),sheets=[];
 const U=42,V=12;
 for(let k=0;k<9;k++)for(const side of [-1,1]){
   const g=new T.PlaneGeometry(1,1,U,V),tint=new T.Color().setHex([0x6750ce,0x9580ec,0xafa2f5,0xc4b9ff,0xddd6ff,0xe6e1ff,0xf0eeff,0xf8f4ff,0xfffdf8][k]);
   const attr=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);g.setAttribute('color',attr);
   for(let i=0;i<attr.count;i++){
    const u=(i%(U+1))/U,v=Math.floor(i/(U+1))/V;
    const lum=(.57+.42*Math.pow(u,.53))*(.78+.18*v)+.11*Math.sin(u*5.1+k*.09)+.12*(u>.976||v===1);
    attr.setXYZ(i,tint.r*lum,tint.g*lum,tint.b*lum);
   }
   const m=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.76,vertexColors:true}));m.frustumCulled=false;rig.add(m);sheets.push({k,side,g});
 }
 const still=matchMedia('(prefers-reduced-motion: reduce)');let start=0,id=0,live=false,tilt=0,turn=0;
 const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;eye.aspect=w/h;eye.updateProjectionMatrix();renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);if(live)draw(performance.now())};
 function draw(now){
  cancelAnimationFrame(id);if(!live)return;
  const time=still.matches?3:Math.max(0,(now-start)/1000),a=ease(clamp(time/1.9));
  rig.rotation.set(.51+tilt+.22*(1-a),-.20+turn+.62*(1-a),.11-.22*(1-a),'XYZ');
  rig.position.set(0,-.88-.2*(1-a),0);rig.scale.setScalar(Math.min(.94,.69*eye.aspect));
  for(const {k,side,g} of sheets){
   const fraction=k/8,fall=1-ease(clamp((time-.063*k)/1.26)),fan=ease(clamp((time-.053*k)/1.48));
   const pos=g.attributes.position;
   for(let row=0;row<=V;row++){
    const v=row/V-.5;let x=0,y=0;
    for(let i=0;i<=U;i++){
     const u=i/U,theta=.12+(.76*fraction+.20)*fan+.39*(1-u)-.9*u+(.28+.30*fraction)*Math.sin(u*Math.PI*1.15)+.15*v+.18*side*fall;
     if(i){x+=Math.cos(theta)*3.58/U;y+=Math.sin(theta)*3.58/U}
     const ripple=fall*.44*Math.sin(Math.PI*u+v*2+time*4+k*.5);
     pos.setXYZ(row*(U+1)+i,side*x+fall*(k%2?1:-1)*(.8+fraction)+v*.14*u,y+.034*k+fall*(4.1+fraction*1.9)+ripple+.21*v*u,-v*3.65+fall*.34*k+u*u*.24);
    }
   }
   pos.needsUpdate=true;g.computeVertexNormals();
  }
  renderer.render(stage,eye);if(time<1.96)id=requestAnimationFrame(draw);
 }
 const ro=new ResizeObserver(resize);ro.observe(canvas);
 const play=()=>{live=true;start=performance.now();resize()};
 canvas.onpointermove=e=>{if(still.matches||!live||e.pointerType!=='mouse')return;turn=(e.offsetX/canvas.clientWidth-.5)*.4;tilt=(e.offsetY/canvas.clientHeight-.5)*.16;draw(performance.now())};
 canvas.onpointerleave=()=>{turn=tilt=0;if(live)draw(performance.now())};
 play();return {play,stop(){live=false;cancelAnimationFrame(id)}};
}
