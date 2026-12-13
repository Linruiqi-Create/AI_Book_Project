// Original, deterministic ink landscapes. Coordinates use an A-series portrait page.
const W=900,H=1273,ink='#163739',paper='#f6f1e5',red='#d4492d';
const sans='"Microsoft YaHei", sans-serif',serif='"Noto Serif SC", "Songti SC", SimSun, serif';
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function type(c,text,x,y,px,face=sans,color=ink,weight=500,tracking=0,align='left'){
  c.save();c.fillStyle=color;c.textAlign=align;c.font=`${weight} ${px}px ${face}`; c.letterSpacing=tracking+'px';c.fillText(text,x,y);c.restore();
}
function line(c,x,y,x1,y1,color=ink,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function disk(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function seal(c,x,y){c.fillStyle=red;c.fillRect(x,y,38,75);c.strokeStyle=paper;c.lineWidth=1.5;c.strokeRect(x+4,y+4,30,67);for(const [i,s] of [...'山野'].entries())type(c,s,x+19,y+30+i*31,25,serif,paper,600,0,'center')}
function ridge(random,anchors,rough){
  const values=[];
  function split(a,b,h,k,amt){if(b-a<2){values[a]=h;return}const mid=(a+b)>>1, v=(h+k)*.5+(random()-.5)*amt;split(a,mid,h,v,amt*.61);split(mid,b,v,k,amt*.61)}
  for(let i=0;i<anchors.length-1;i++)split(Math.round(i*W/(anchors.length-1)),Math.round((i+1)*W/(anchors.length-1)),anchors[i],anchors[i+1],rough);
  values[W]=anchors.at(-1);return values;
}
function tree(c,x,y,size,color,r){
  c.fillStyle=color;c.beginPath();c.moveTo(x-1,y);c.lineTo(x,y-size);c.lineTo(x+1,y);c.fill();
  for(let i=0;i<9;i++) {
    const a=size*(.08+i*.095),w=(.08+.12*r())*a;
    c.beginPath();c.moveTo(x,y-size+a*.7);c.lineTo(x-w,y-size+a*1.08);c.lineTo(x,y-size+a*.95);c.lineTo(x+w*r()*1.3,y-size+a*1.13);c.fill();
  }
}
function mountains(c,seed=42){
  const r=random(seed);const layers=[
    [[665,625,670,618,586,632,582,536,589,548,603,577,548],'#b9c4ba','#e8e3d3'],
    [[615,604,548,611,645,698,655,704,666,603,648,682,651],'#839e9c','#e4dfd1'],
    [[572,654,679,708,758,744,786,725,711,625,585,630,564],'#537981','#d9dbcc'],
    [[718,675,728,756,826,834,837,781,742,733,674,654,608],'#2f6269','#c9d4c6'],
    [[673,726,735,809,843,902,925,944,892,838,809,789,728],'#204e56','#a5bdb2'],
    [[940,923,922,978,980,962,913,875,845,790,768,741,711],'#264e50','#8caba4'],
    [[792,851,876,927,940,980,1004,1056,1040,1005,993,930,909],'#13383f','#537776'],
    [[1054,1051,1035,1069,1080,1099,1045,1033,998,977,918,875,838],'#102e36','#112c32']
  ];
  layers.forEach(([anchors,dark,light],j)=>{
    const h=ridge(r,anchors.map(a=>a+(seed===42?0:(r()-.5)*155)),j<4?64:37);
    const base=Math.max(...h),peak=Math.min(...h);
    const gradient=c.createLinearGradient(0,peak,0,base+50);gradient.addColorStop(0,dark);gradient.addColorStop(.36,dark);gradient.addColorStop(1,light);
    c.fillStyle=gradient;c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x++)c.lineTo(x,h[x]);c.lineTo(W,H);c.fill();
    c.save();c.clip();c.globalAlpha=.13;
    for(let k=0;k<1550;k++){
      const x=Math.floor(r()*W),y=h[x]+r()*r()*(base-h[x]+20),d=r()*36;
      line(c,x,y,x+(j%2===0?1:-1)*d*.38,y+d,r()>.42?dark:light,r()*3);
    }
    c.restore();
    if(j>=3)for(let x=0;x<W;x+=1+Math.floor(r()*3))tree(c,x,h[x]+5,(j-2)*6*(.32+r()*r()*(j===7?3:1.1)),dark,r);
  });
  for(const [x,y,s] of [[297,469,15],[236,501,11],[339,439,10],[381,463,8],[204,485,7],[417,414,6]]){
    c.beginPath();c.moveTo(x-s,y-s*.45);c.quadraticCurveTo(x-.3*s,y-.46*s,x,y);c.quadraticCurveTo(x+.2*s,y-.7*s,x+s,y-s*.8);c.quadraticCurveTo(x+.5*s,y-.65*s,x,y+s*.24);c.fillStyle=ink;c.fill();
  }
}
function badge(c,x,y,s,color){c.save();c.translate(x,y);c.scale(s,s);c.beginPath();c.moveTo(0,30);c.lineTo(24,0);c.lineTo(46,30);c.lineTo(55,30);c.lineTo(36,7);c.lineTo(33,11);c.moveTo(9,30);c.lineTo(24,12);c.lineTo(38,30);c.closePath();c.strokeStyle=color;c.lineWidth=3;c.stroke();c.restore()}
function crease(c,reverse){
  c.save();if(reverse){c.translate(W,0);c.scale(-1,1)}
  const shade=c.createLinearGradient(0,0,48,0);
  for(const [k,col] of [[0,'#12151350'],[.075,'#ffffff28'],[.21,'#fff5d614'],[.36,'#1e201b21'],[.40,'#08191633'],[.43,'#fff2d93b'],[.7,'#25201b04'],[1,'#00000000']])shade.addColorStop(k,col);
  c.fillStyle=shade;c.fillRect(0,0,48,H);
  for(const y of [H*.255,H*.745]){
    const wire=c.createLinearGradient(0,0,9,0);
    ['#3f413d','#a2a5a2','#fff','#a9aaa3','#474742'].forEach((k,i)=>wire.addColorStop(i/4,k));
    c.shadowColor='#100d0988';c.shadowBlur=3;c.shadowOffsetX=2;c.shadowOffsetY=2;
    c.fillStyle=wire;c.beginPath();c.roundRect(-1,y-51,8,102,4);c.fill();
  }c.restore();
}
function front(c){
  badge(c,69,65,1.07,ink);type(c,'山野社',145,94,25,serif,ink,700,3);type(c,'VOL. 01    /    2026',841,93,20,'Georgia',ink,500,2,'right');
  type(c,'山海之间',465,281,121,serif,'#142e32',650,35,'center');
  type(c,'BETWEEN   MOUNTAINS   AND   SEAS',455,351,21,'Georgia',ink,500,5,'center');
  seal(c,770,208);
  disk(c,594,567,166,red);mountains(c);
  type(c,'山野社年度纪念册',70,1195,26,serif,paper,500,8);
  type(c,'FIELD  NOTES',835,1194,19,'Georgia',paper,500,4,'right');
}
function back(c){
  c.fillStyle='#123a40';c.fillRect(0,0,W,H);disk(c,450,555,277,'#ef6644');
  c.save();c.beginPath();c.arc(450,555,277,0,7);c.clip();
  for(let i=0;i<3;i++){
    const h=ridge(random(33+i),[[580,567,618,538,421,542,635,607,525],[540,657,641,577,628,665,563,541,598],[711,674,698,727,699,626,718,661,628]][i],69);
    c.fillStyle=[paper,'#9cb7ae','#204f54'][i];c.beginPath();c.moveTo(0,H);h.forEach((y,x)=>c.lineTo(x,y));c.lineTo(W,H);c.fill();
  }c.restore();
  type(c,'山 野 社',450,990,50,serif,paper,600,12,'center');type(c,'Q F N U    /    2 0 2 6',450,1057,22,'Georgia',paper,500,3,'center');badge(c,405,1150,1.5,paper);
}
const chapters=[['初见山野','开学后的第一个周日，我们在东门集合。','有人背了相机，有人带了一个新的速写本。'],['在路上','走出校园，风从白杨树的缝隙穿过。','一条没有标记的小路，把我们带到山脚。'],['沿溪而上','水流把石头磨圆，也把步子放慢。','我们在浅滩旁停下，记住今年第一声蝉鸣。'],['云的方向','午后起了雾。山脊一会儿消失，一会儿显现。','等云散开，远处的村庄又露出了屋顶。'],['林间手记','树影在纸面游动，铅笔追不上它的速度。','那天的画只完成了一半，留白处写满了名字。'],['观鸟日记','最先听见的是一声短促的啼叫。','等所有人都安静下来，树枝上已经空空如也。'],['登高望远','我们把背包并排放下，在山顶看了很久。','原来脚下这些弯弯绕绕的路，都通向同一片天空。'],['日落时分','夕阳在山脊上停留了几分钟。','最后一缕光落下之前，大家拍了一张合照。'],['星空来信','在营地关掉头灯，星星一下子多了起来。','我们轮流说起，明年最想去的地方。'],['山海相逢','从山上回来，我们又坐了一班去海边的车。','海浪的声音像林涛，只是节奏更慢。'],['归途','回程的车厢里，睡着的人比醒着的人多。','我们把路线和照片整理成册，留给下一次出发。'],['同行的人','队伍走过最后一座桥时，大家不约而同回了头。','桥那边是来路，也是我们彼此认识的地方。'],['风的形状','我们拾起沿途的落叶，用纸和铅笔拓印。','每一片叶脉，都是风走过的路。'],['下一站','有一天，我们也会成为新队员口中的老朋友。','那就相约来年，在熟悉的校门口再见。'],['后记','谢谢所有一起出发的人，也谢谢留下这本书的你。','愿我们总能在山海之间，找到新的路。']];
function inside(c,p){
  const [title,...intro]=chapters[p-2],odd=p%2;type(c,'山海之间     /     野外手记',65,82,22,serif,ink,500,3);type(c,'FIELD   NOTES',836,82,19,'Georgia',ink,400,3,'right');line(c,65,108,836,108);
  const top=odd?170:560;c.save();c.beginPath();c.rect(65,top,771,521);c.clip();c.translate(65,top-280);c.scale(.857,.68);disk(c,200+(p*138)%550,589,99+(p%3)*39,p%3===0?'#d4aa6c':red);mountains(c,81*p);c.restore();
  const y=odd?842:254;type(c,String(p-1).padStart(2,'0'),65,y,68,'Georgia',red);line(c,166,y-61,166,y+6,ink,2);type(c,title,211,y,62,serif,ink,650,9);
  intro.forEach((t,i)=>type(c,t,69,y+98+i*54,27,serif,ink,400,2));line(c,65,1159,836,1159);type(c,'QFNU    /    山野社     2026',65,1210,19,sans,ink,500,3);type(c,String(p).padStart(2,'0'),835,1216,33,'Georgia',ink,500,2,'right');
}
export function artwork(kind,p,width=640){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=Math.round(width*H/W);const c=canvas.getContext('2d',{willReadFrequently:true});c.scale(width/W,canvas.height/H);c.fillStyle=paper;c.fillRect(0,0,W,H);
  if(kind==='front')front(c);else if(kind==='back')back(c);else if(kind==='body')inside(c,p);
  else {c.fillStyle='#fff0d5';c.fillRect(0,0,W,H);c.strokeStyle='#d37b20';c.setLineDash([48,28]);c.lineWidth=14;c.strokeRect(25,25,850,1223);type(c,'空白',450,673,101,serif,'#975512',550,12,'center')}
  if(kind==='front'||kind==='back')crease(c,kind==='back');
  const r=random(p*173+89),data=c.getImageData(0,0,canvas.width,canvas.height),d=data.data;
  for(let i=0;i<d.length;i+=4){const k=(r()+r()-1)*19;d[i]+=k;d[i+1]+=k;d[i+2]+=k}
  c.putImageData(data,0,0);return canvas;
}
