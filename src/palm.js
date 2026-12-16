// Original fan palm study. Each pleat consists of two separately shaded blades.
export const stockTint={'双胶纸':'#fafaf4','铜版纸':'#fffefa','哑粉纸':'#f6f5ef','轻型纸':'#f4eedb','书写纸':'#f9f7f2','米黄纸':'#f6ebc7','牛皮纸':'#ccab7d','白卡纸':'#fffdf5'};
export function palm(g,x,y,r,angle,seed=42){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(r/500,r/500);
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const rgb=(h,s,l)=>'hsl('+h+' '+s+'% '+l+'%)';
 const stem=g.createLinearGradient(-15,0,16,0);
 ['#304b20','#87954c','#bad075','#647f32','#203d23'].forEach((v,i)=>stem.addColorStop(i/4,v));
 g.fillStyle=stem;g.beginPath();g.moveTo(-5,-20);g.quadraticCurveTo(-4,170,100,700);g.lineTo(124,700);g.quadraticCurveTo(9,145,5,-20);g.fill();
 const N=52;
 const edge=Array.from({length:N+1},(_,i)=>{
  const f=(i-N/2)/(N/2),a=2.18*f+.018*(rnd()-.5),len=(522-185*f*f)*(1-.1*rnd());
  return {a,len,h:125+26*rnd(),v:16+rnd()*17,split:.47+.31*rnd()};
 });
 function pt(a,d,bend=0){return [Math.sin(a)*d+bend,-Math.cos(a)*d]}
 for(let i=0;i<N;i++){
  const l=edge[i],r=edge[i+1],a=(l.a+r.a)/2;
  const bend=44*Math.sin(a)+20*(rnd()-.5),length=(l.len+r.len)/2+28*rnd();
  const peak=pt(a,length,bend);
  for(const [k,side] of [l,r].entries()){
   const d=side.len*side.split,s=pt(side.a,d,bend*side.split**2),v=l.v+(k?-5:8);
   const shade=g.createLinearGradient(0,0,...peak);
   shade.addColorStop(0,rgb(83,48,v+21));shade.addColorStop(.15,rgb(115,40,v+3));
   shade.addColorStop(.56,rgb(l.h,51,v));shade.addColorStop(1,rgb(l.h-23,48,v+11));
   g.fillStyle=shade;g.strokeStyle=shade;g.lineWidth=.78;g.beginPath();g.moveTo(0,0);
   g.quadraticCurveTo(...pt(side.a,d*.58,bend*.04),...s);
   g.quadraticCurveTo(...pt(.58*a+.42*side.a,(length+d)/2,bend*.7),...peak);
   g.quadraticCurveTo(...pt(a,length*.55,bend*.1),0,0);g.fill();g.stroke();
   for(let z=1;z<=7;z++){
    const aa=a+(side.a-a)*z/8;
    g.strokeStyle=z%2?'#061e1927':'#efffa32d';g.lineWidth=.63;g.beginPath();g.moveTo(0,0);
    g.quadraticCurveTo(...pt(aa,d*.54,bend*.07),...pt(aa,d,bend*side.split**2));
    g.quadraticCurveTo(...pt(.57*a+.43*aa,(length+d)/2,bend*.69),...peak);g.stroke();
   }
  }
  g.strokeStyle='#dfed8e88';g.lineWidth=1.05;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(...pt(a,length*.55,bend*.1),...peak);g.stroke();
 }
 g.restore();
}
export function botanical(g,side,paper='双胶纸'){
 const dark=side===3,ink=dark?'#f3f1d9':'#103f31';
 g.save();g.beginPath();g.rect(0,0,1000,1414);g.clip();
 g.fillStyle=dark?'#133f32':stockTint[paper];g.fillRect(0,0,1000,1414);
 function label(s,x,y,font,align='left'){g.fillStyle=ink;g.textAlign=align;g.font=font;g.fillText(s,x,y)}
 function rule(y){g.fillStyle=ink;g.fillRect(72,y,856,2)}
 if(side===0){
  label('F I E L D    S T U D I E S      /      B O T A N Y',76,86,'bold 19px Arial');
  label('VOL.   01',924,86,'bold 22px Georgia','right');rule(113);
  label('棕榈志',60,305,'bold 142px SimSun,serif');
  label('Palms',920,302,'italic 131px Georgia,serif','right');
  label('热  带  植  物  观  察  手  记',78,385,'28px SimSun,serif');
  label('A R E C A C E A E',920,381,'20px Arial','right');
  palm(g,533,1010,514,-.29);
  label('01',78,1322,'italic 58px Georgia');label('P A P E R V E R S E',916,1322,'bold 20px Arial','right');
 }else if(dark){
  label('P A P E R V E R S E',500,121,'23px Arial','center');palm(g,505,709,290,-.52,142);
  g.fillStyle='#133f32';g.fillRect(0,1090,1000,324);rule(1090);
  label('棕  榈  志',500,1217,'bold 49px SimSun,serif','center');label('BOTANICAL   FIELD   STUDIES     /     01',500,1297,'20px Arial','center');
 }else{
  g.globalAlpha=.12;palm(g,side===1?90:900,970,810,.18,side*87);
 }
 g.restore();
}
export function palmPage(side=0,paper,width=1200){
 const el=document.createElement('canvas');el.width=width;el.height=Math.round(width*1.414);
 const g=el.getContext('2d');g.scale(width/1000,el.height/1414);botanical(g,side,paper);return el;
}
