import {sizes,isGlue,scaleFor} from './order.js';
import {holes} from './materials.js';

// Orthographic view. Drawing each leaf separately keeps the binding edge visible
// even on browsers without WebGL. All geometry is in finished-page coordinates.
export function arrival(canvas){
 const c=canvas.getContext('2d'),get=id=>document.getElementById(id);
 const art=new Image(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const colors={'双胶纸':'#f9f9f4','铜版纸':'#ffffff','哑粉纸':'#f3f1ef','轻型纸':'#f4eedb','书写纸':'#f9f7f2','米黄纸':'#f6ebc7','牛皮纸':'#ccab7d','白卡纸':'#fffdf5'};
 let spec,live=false,frame=0,start=0,zoom=1,yaw=.38,pitch=.47,spin=-.32,drag;
 const cover=document.createElement('canvas');cover.width=1000;cover.height=1414;
 function paint(){
  const g=cover.getContext('2d'),{paper,photo}=spec;
  g.fillStyle=colors[paper];g.fillRect(0,0,1000,1414);
  if(photo)g.drawImage(photo,0,0,1000,1414);
  else{
   const text=(s,x,y,font)=>{g.font=font;g.fillStyle='#221e39';g.fillText(s,x,y)};
   const rule=y=>{g.fillStyle='#343049';g.fillRect(85,y,830,3)};
   text('P A P E R V E R S E     /     S T U D I E S',85,100,'bold 21px Arial');
   text('Nº  01',831,100,'bold 26px Georgia');rule(132);
   text('潮 汐',75,337,'bold 178px SimSun,serif');
   text('Tides',578,338,'italic 148px Georgia,serif');
   if(art.naturalWidth)g.drawImage(art,105,395,790,790);
   rule(1246);text('海 洋 自 然 观 察 笔 记',86,1317,'bold 30px SimSun,serif');
   text('OCEAN  FIELD  NOTES',650,1316,'bold 23px Arial');
  }
  if(paper==='铜版纸'){
   const grad=g.createLinearGradient(0,300,850,1050);
   for(const [s,a] of [[0,0],[.43,0],[.57,.25],[.75,0],[1,0]])grad.addColorStop(s,'rgba(255,255,255,'+a+')');
   g.fillStyle=grad;g.fillRect(0,0,1000,1414);
  }
 }
 art.onload=()=>{if(spec){paint();draw()}};art.src=window.shellArt||'./assets/nautilus.webp';
 function draw(){
  cancelAnimationFrame(frame);if(!spec||!live)return;
  const now=performance.now(),t=reduce.matches?1:clamp((now-start)/2200);
  const ease=(a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
  const {type,size,weight,paper,pages,bleed,margin}=spec;
  const [w,h]=sizes[size],H=h/w*300,W=300,d=300/w,glue=isGlue(type),sewn=type==='sewn',saddle=type==='book',punched=holes(type);
  const loose=!(glue||saddle);
  const px=canvas.clientWidth,py=canvas.clientHeight;if(!px||!py)return;
  const ratio=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(px*ratio)||canvas.height!==Math.round(py*ratio)){canvas.width=Math.round(px*ratio);canvas.height=Math.round(py*ratio)}
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,px,py);
  const k=Math.min(px/547,py/546)*scaleFor(size)*zoom;
  const spread=1-ease(.07,.48),close=ease(.67,.94),work=1-close;
  const layers=sewn?7:12,thick=clamp(5+Math.log2(pages+1)*weight/40,9,58)*(saddle?.59:1);
  const a=yaw+(glue?.11:0)+.31*work,b=pitch+.05*work,z=spin-.055*work;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const fit=k*(1-work*.18);c.translate(px/2-work*15*k,py*(.51+work*.065));c.scale(fit,fit);c.rotate(z);
  // Local basis after a tilt around Y followed by X.
  const X=[ca,sa*sb],Y=[0,cb],Z=[sa,-ca*sb];
  const point=(x,y,r)=>[X[0]*x+Z[0]*r,X[1]*x+Y[1]*y+Z[1]*r];
  function plane(x,y,r,axis=X){c.save();c.transform(...axis,...Y,...point(x,y,r))}
  function line(x,y,u,v,color,width=1){
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function poly(points,color){
   c.beginPath();points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...point(...p)));c.closePath();c.fillStyle=color;c.fill();
  }
  const L=-W/2,T=-H/2,D=-thick/2;
  plane(L,T,D);c.shadowColor='#19142f70';c.shadowBlur=k*ratio*28;c.shadowOffsetX=-14*k*ratio;c.shadowOffsetY=18*k*ratio;c.fillStyle='#4f465eaa';c.fillRect(4,5,W-8,H-10);c.restore();
  const fan=loose?(type==='duplex'?16:28):0;
  const gap=spread*(sewn?7:5);
  const height=thick+gap*layers;
  const leaves=[];
  for(let i=0;i<=layers;i++){
   const q=i/layers,offset=fan*(.5-q)+spread*(1-q)*35;
   const x=L+offset,y=T+offset*.45,r=D+height*q;
   leaves.push({x,y,r});
   const last=i===layers;
   if(last)break;
   const depth=thick/layers;
   poly([[x,y,r],[x,y+H,r],[x,y+H,r+depth],[x,y,r+depth]],sewn?'#d6cec3':'#aca69f');
   poly([[x,y+H,r],[x+W,y+H,r],[x+W,y+H,r+depth],[x,y+H,r+depth]],i%2?'#e1dbcf':'#c8c3bb');
   plane(x,y,r+depth);
   c.fillStyle=colors[paper];c.fillRect(0,0,W,H);c.strokeStyle='#5952674a';c.lineWidth=.6;c.strokeRect(0,0,W,H);
   if(sewn)line(2,0,2,H,'#948678',2);
   if(i===layers-1&&!loose){
    for(let j=0;j<21;j++)line(28,55+j*14,260-(j%6===5?60:0),55+j*14,'#d5d1ce',2);
   }
   c.restore();
  }
  const top=leaves.at(-1);
  if(glue){
   plane(L,T,D,Z);
   if(sewn){
    c.strokeStyle='#7235ce';c.lineWidth=2.9;c.lineCap='round';c.lineJoin='round';
    const stitch=ease(.14,.55);
    for(let j=0;j<8;j++){
     const v=34+j*(H-68)/7;
     c.beginPath();c.moveTo(0,v);
     for(let i=1;i<=layers*stitch;i++)c.lineTo(height*i/layers,v+(i%2?10:-7));c.stroke();
    }
   }
   const fill=ease(sewn?.56:.27,.77);
   c.fillStyle='rgba(255,187,89,.77)';c.fillRect(0,0,height,H*fill);
   if(fill>0&&fill<1)line(-3,H*fill,height+3,H*fill,'#e68b18',6);
   const coverWidth=close*height;
   if(coverWidth){
    const g=c.createLinearGradient(0,0,height,0);g.addColorStop(0,'#38314f');g.addColorStop(.52,'#645682');g.addColorStop(1,'#342e51');
    c.fillStyle=g;c.fillRect(0,0,coverWidth,H);
    if(close>.86){line(coverWidth*.5,24,coverWidth*.5,63,'#e5ddff',2);line(coverWidth*.5,H-35,coverWidth*.5,H-22,'#e5ddff',2)}
   }
   c.restore();
  }
  // Lift the cover on its hinge while the book block is gathered and bound.
  const angle=(glue?.94:saddle?.56:.19)*work;
  const axis=[X[0]*Math.cos(angle)+Z[0]*Math.sin(angle),X[1]*Math.cos(angle)+Z[1]*Math.sin(angle)];
  plane(top.x+(glue?work*14:0),top.y,top.r+work*(glue?47:14),axis);
  c.drawImage(cover,0,0,W,H);
  if(!loose){
   const grad=c.createLinearGradient(0,0,glue?22:14,0);
   for(const [stop,color] of [[0,'#19142e55'],[.15,'#ffffff55'],[.42,'#51406818'],[.51,'#251e3e40'],[.6,'#ffffff66'],[1,'#aaa0bb00']])grad.addColorStop(stop,color);
   c.fillStyle=grad;c.fillRect(0,0,glue?22:14,H);
  }
  if(saddle)for(const f of [.26,.74]){
   const v=H*f,dx=3-18*(1-ease(.36,.7));
   line(dx,v-15,dx,v+15,'#473e52',4);line(dx-.6,v-14,dx-.6,v+14,'#d3d7e1',1.7);
  }
  if(punched.length){
   c.fillStyle='#8772d42a';c.fillRect(0,0,margin*d,H);
   if(margin){c.setLineDash([4,3]);line(margin*d,0,margin*d,H,'#8771cf');c.setLineDash([])}
   for(const [j,f] of punched.entries()){
    c.beginPath();c.arc(6*d,f*H,3*d*ease(.21+j*.13,.41+j*.13),0,Math.PI*2);
    c.fillStyle='#726e81';c.fill();c.strokeStyle='#fff';c.stroke();
   }
  }
  if(bleed){
   const r=bleed*d;c.fillStyle='#e445691f';c.beginPath();c.rect(-r,-r,W+2*r,H+2*r);c.rect(0,0,W,H);c.fill('evenodd');
   c.strokeStyle='#dc315a';c.lineWidth=1.4/k;c.setLineDash([5/k,3/k]);c.strokeRect(-r,-r,W+2*r,H+2*r);c.setLineDash([]);
   c.strokeStyle='#7a567866';c.strokeRect(0,0,W,H);
  }
  c.restore();
  if(t<1)frame=requestAnimationFrame(draw);
 }
 function play(){live=true;start=performance.now();draw()}
 function set(next,animate=false){
  const change=spec?.type!==next.type,refresh=spec?.paper!==next.paper||spec?.photo!==next.photo;
  spec=next;if(refresh)paint();
  if(change||animate)play();else draw();
 }
 const resize=new ResizeObserver(draw);resize.observe(canvas);
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch,spin}};
 canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x;pitch=clamp(drag.pitch+(e.clientY-drag.y)*.005,.08,1.08);yaw=clamp(drag.yaw+dx*.003,.12,.94);spin=drag.spin+dx*.002;draw()};
 canvas.onpointercancel=canvas.onpointerup=()=>drag=null;
 function magnify(z){zoom=clamp(z,.6,1.6);get('demoReset').textContent=Math.round(zoom*100)+'%';draw()}
 get('demoMinus').onclick=()=>magnify(zoom-.1);get('demoPlus').onclick=()=>magnify(zoom+.1);
 get('demoReset').onclick=()=>{yaw=.38;pitch=.47;spin=-.32;magnify(1)};
 return {set,play,stop(){live=false;cancelAnimationFrame(frame)}};
}
