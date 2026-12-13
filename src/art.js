const palette=['#ed4922','#ebe5ce','#303a26','#fbbc30','#ebded2','#404b83'];
const serif='"Noto Serif SC","Songti SC",SimSun,serif',sans='"Microsoft YaHei",sans-serif',roman='"Times New Roman",serif';
const art=[];
const articles=[
 ['金盏菊','Calendula','把三月收进口袋','雨停了，花瓣上还挂着水珠。我们沿着东门走，\n在背风的一面找到第一朵金色的花。','03.18'],
 ['银莲花','Anemone','薄得透光的春天','从花的背面看，细小的脉络像一张地图。\n山坡上吹来的风，让整张地图动了起来。','04.03'],
 ['向日葵','Helianthus','一座小小的太阳钟','午后的操场安静下来。花盘上挤满了小花，\n每一朵都有自己的方向和次序。','06.16'],
 ['秋英','Cosmos','在风里画一条曲线','我们从教学楼走到湖边，数过四种深浅的粉。\n那支细得几乎看不见的茎，托着整个秋天。','09.21'],
 ['桔梗','Platycodon','在天黑以前','从图书馆出来，暮色已经很深了。\n花坛边的蓝紫色比白天更清晰。','10.02'],
 ['虞美人','Papaver','红色的回声','回看这一年的记录，我们把最喜欢的那朵花，\n放回这本小册子的第一页。','10.19']
];
export async function loadArt(){
 const all=await Promise.all(palette.map(async(_,i)=>{const im=new Image();im.src=window.paperArt?.[i]||`./assets/flora${i}.webp`;await im.decode();return im}));art.push(...all);
}
export function sheet(width=870){const el=document.createElement('canvas');el.width=width;el.height=Math.round(width*Math.SQRT2);return el}
export function painted(kind,page=1,width=940){
 const el=sheet(width),c=el.getContext('2d');c.scale(width/1000,el.height/1414);
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 const black='#211e19',cream='#f8f5e8';
 function text(s,x,y,px,f=roman,col=black,wt='400',track=0,align='left'){
   c.font=`${wt} ${px}px ${f}`;c.textAlign=align;c.fillStyle=col;c.letterSpacing=track+'px';c.fillText(s,x,y)
 }
 function drawing(i,x,y,w,rotation=0){c.save();c.translate(x+w/2,y+w/2);c.rotate(rotation);c.drawImage(art[i],-w/2,-w/2,w,w);c.restore()}
 if(kind==='blank'){
   rect(0,0,1000,1414,'#fff6e9');c.lineWidth=9;c.strokeStyle='#df8a45';c.setLineDash([38,24]);c.strokeRect(24,24,952,1366);
   text('空白页',500,742,78,sans,'#9d5324',500,6,'center');return el;
 }
 if(kind==='front'){
   rect(0,0,1000,1414,palette[0]);drawing(0,-119,278,1300,-.15);
   text('花事',63,237,201,serif,black,700,-9);text('In Bloom',500,221,110,roman,black,'italic',-6);
   rect(74,290,858,3,black);text('校园植物观察手册',74,343,28,sans,black,600,5);text('VOL. 01    /    2026',928,342,28,roman,black,600,1,'right');
   text('BOTANICAL',75,1317,26,roman,black,700,3);text('FIELD NOTES',75,1351,26,roman,black,700,3);
   text('自然观察社',935,1342,27,serif,black,650,4,'right');
 }else if(kind==='back'){
   rect(0,0,1000,1414,palette[2]);drawing(2,65,200,870,.45);
   text('In Bloom',500,1139,96,roman,cream,'italic',-3,'center');text('自 然 观 察 社     /     2 0 2 6',500,1218,24,sans,cream,400,2,'center');
   for(let i=0;i<61;i++)rect(394+i*3.5,1314,1+((i*i+17)%3),40,cream);
 }else{
   const idx=Math.floor((page-2)/2)%6,[title,latin,headline,body,date]=articles[idx],id=(idx+1)%6,cnt=String(page).padStart(2,'0');
   const dark=[2,5].includes(id),tint=dark?cream:black;
   if(page%2===0){
     rect(0,0,1000,1414,palette[id]);drawing(id,-65,148,1130,idx*.68);text(latin,63,148,113,roman,tint,'italic',-4);text(cnt,932,135,48,roman,tint,400,0,'right');
     rect(68,1256,859,2,tint);text(title,68,1340,55,serif,tint,600,6);text(`PLATE    /    0${idx+1}`,926,1336,27,roman,tint,400,3,'right');
   }else{
     rect(0,0,1000,1414,cream);text('花 事     /     野 外 笔 记',70,98,24,sans);text(date,925,99,32,roman,black,400,0,'right');rect(70,127,855,2,black);
     text(headline,68,298,78,serif,black,600,3);body.split('\n').forEach((l,j)=>text(l,70,413+j*54,31,serif,black,400,2));
     c.save();c.beginPath();c.rect(70,595,855,602);c.clip();drawing(id,-102,425,1190,1.5+idx);c.restore();
     text(latin,75,1294,43,roman,black,'italic');text(cnt,924,1293,31,roman,black,500,0,'right');
   }
 }
 return el;
}
export function sample(n=13){return {name:'花事 · 校园植物观察手册.pdf',n,demo:true,pages:Array.from({length:n},(_,i)=>painted(!i?'front':i===n-1?'back':'body',i+1,i===0||i===n-1?1340:900))}}
export function miniature(cv,width=146){const el=sheet(width);el.getContext('2d').drawImage(cv,0,0,el.width,el.height);return el}
