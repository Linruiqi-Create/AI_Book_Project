import {sheet} from './art.js';
let shell;
export async function tide(){
 shell=new Image();shell.src=window.shellArt||'./assets/nautilus.webp';await shell.decode();
 return {name:'潮汐 · 海洋图志_最终版.pdf',pages:Array.from({length:13},(_,i)=>page(i+1)),n:13,demo:true,tide:true};
}
const stories=[['螺旋的秩序','潮水退去，浅滩上留下一道细小的螺旋。','每一圈生长的痕迹，都记录着海水的温度。'],['潮间带','同一块岩石，每天两次成为孤岛。','盐分在表面析出，留下潮汐最后的边界。'],['蓝色深处','沿着水面向下，红色先一步离去。','余下的光线，将海洋染成不同深浅的蓝。'],['等高线','水下的山脊沿着海床蜿蜒起伏。','纸上的细线，是另一片陆地的轮廓。'],['浮游之光','夜色浸没岸线，波峰忽然闪烁。','数不清的微小生命，画出了海浪的形状。'],['回声','我们把捡到的贝壳轻轻贴在耳边。','风声绕过一圈圈内壁，仿佛潮水重新回来。']];
function page(i){
 const el=sheet(i===1||i===13?1320:820),c=el.getContext('2d');c.scale(el.width/1000,el.height/1414);
 const serif='"Bodoni MT", "Times New Roman",serif',cn='"Noto Serif SC",SimSun,serif',sans='Arial,"Microsoft YaHei",sans-serif';
 const ink='#181735',light='#f6f5ff';
 const text=(str,x,y,px,f=sans,clr=ink,gap=0,weight='400',align='left')=>{c.fillStyle=clr;c.font=`${weight} ${px}px ${f}`;c.textAlign=align;c.letterSpacing=gap+'px';c.fillText(str,x,y)};
 const line=(x,y,z,b,col=ink,w=1.8)=>{c.beginPath();c.moveTo(x,y);c.lineTo(z,b);c.strokeStyle=col;c.lineWidth=w;c.stroke()};
 function fill(top,bot){const g=c.createLinearGradient(0,0,820,1414);g.addColorStop(0,top);g.addColorStop(1,bot);c.fillStyle=g;c.fillRect(0,0,1000,1414)}
 function conch(x,y,w,angle){c.save();c.translate(x,y);c.rotate(angle);const h=w*shell.height/shell.width;c.shadowColor='#1b103844';c.shadowBlur=32;c.shadowOffsetY=24;c.drawImage(shell,-w/2,-h/2,w,h);c.restore()}
 if(i===1){
  fill('#edeaff','#bbb8ee');text('FIELD  JOURNAL     /     OCEANIC  FORMS',67,75,20,sans,ink,3,'600');text('VOL.  01',928,75,21,sans,ink,3,'600','right');line(65,103,935,103);
  text('TIDAL',50,355,272,serif,ink,-12);text('潮',866,226,74,cn,ink,0,600);text('汐',866,323,74,cn,ink,0,600);
  conch(508,798,854,-.28);
  line(65,1278,935,1278);text('海 洋 自 然 图 志',66,1348,33,cn,ink,4,600);text('36°  N    —    120°  E',930,1345,21,sans,ink,2,'500','right');
 }else if(i===13){
  fill('#171332','#272357');text('T I D A L',500,147,36,serif,light,9,'400','center');conch(510,638,566,1.5);
  text('潮   汐',500,1095,65,cn,light,6,500,'center');text('O C E A N I C    F O R M S',500,1172,19,sans,light,4,500,'center');
  for(let k=0;k<80;k++)line(380+k*3,1260,380+k*3,1325,light,1+(k*k%5)*.47);
 }else{
  const j=Math.floor((i-2)/2),t=stories[j],even=i%2===0;
  if(even){fill(['#34337a','#bfdfea','#181732','#ffb693','#35356f','#ada0df'][j],'#7465b0');
    for(let k=0;k<146;k++){
      c.beginPath();for(let x=-10;x<=1010;x+=5){const y=340+5*k+122*Math.sin(x/213+k*.023+j)+41*Math.cos(x/83+j+k*.041);c.lineTo(x,y)}c.strokeStyle=`rgba(232,229,255,${.21+.28*Math.sin(k*.012)})`;c.lineWidth=1.4;c.stroke();
    }conch(518,672,645,(i-3)*.83);text('0'+(j+1),56,1331,151,serif,light,-4);text('N A T U R A L    F O R M S',923,1317,20,sans,light,2,500,'right');
  }else{fill('#fcfbf8','#eeedea');text('TIDAL     /     海 洋 图 志',78,93,25,sans,ink,1);text('0'+i,919,93,26,sans,ink,1,500,'right');line(78,129,920,129);text(t[0],78,354,85,cn,ink,5,600);for(let l=1;l<3;l++)text(t[l],80,436+l*58,33,cn,ink,1.4);c.save();c.beginPath();c.rect(79,681,841,535);c.clip();conch(514,1158,1028,j*.6);c.restore();text('PLATE   /   '+(j+1),81,1310,22,sans,ink,3)}
 }
 const dat=c.getImageData(0,0,el.width,el.height),d=dat.data;let r=i*211;
 for(let k=0;k<d.length;k+=4){r=(Math.imul(1664525,r)+1013904223)>>>0;const n=(r/4294967296-.5)*13;d[k]+=n;d[k+1]+=n;d[k+2]+=n}c.putImageData(dat,0,0);return el;
}
