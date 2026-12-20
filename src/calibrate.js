import {instructions} from './sheets.js';
const pt=72/25.4;
export function gauge(s){
 return s.w>=132?100:50;
}
export function proofCard(spec,back=false,longEdge=2600,number=0){
 const {w,h}=spec,dist=gauge(spec),cv=document.createElement('canvas');
 const ratio=longEdge/Math.max(w,h);
 cv.width=Math.round(ratio*w);cv.height=Math.round(ratio*h);
 const c=cv.getContext('2d');c.scale(cv.width/w,cv.height/h);
 c.fillStyle='white';c.fillRect(0,0,w,h);c.fillStyle=c.strokeStyle='#18291f';
 function line(x,y,X,Y,t=.25){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=t;c.stroke()}
 function label(text,x,y,size=3,bold=false,where='center'){
  c.font=(bold?'bold ':'')+(size*100)+'px "Microsoft YaHei","PingFang SC",sans-serif';
  c.save();c.scale(.01,.01);c.textAlign=where;c.textBaseline='middle';c.fillText(text,x*100,y*100);c.restore();
 }
 c.lineWidth=.22;c.setLineDash([1.8,1.2]);c.strokeRect(10,10,w-20,h-20);c.setLineDash([]);
 const marks=[[15,15],[w-15,15],[w-15,h-15],[15,h-15]];
 marks.forEach(([x,y],i)=>{
  const n=(back?[1,0,3,2]:[0,1,2,3])[i];
  if(back){c.beginPath();c.arc(x,y,2,0,Math.PI*2);c.stroke()}
  else{line(x-3,y,x+3,y,.32);line(x,y-3,x,y+3,.32)}
  label('ABCD'[n],x+(x<w/2?6:-6),y,3,true);
 });
 const cx=w/2,cy=h/2;
 line(cx,19,cx,10,.6);line(cx-2.7,13.5,cx,10,.6);line(cx+2.7,13.5,cx,10,.6);
 label('纸张上边',cx,23,3,true);
 label(number?'0'+number+(back?'   背面':'   正面'):back?'02   背面':'01   正面',cx,cy-15,Math.min(10,w/13,h/16),true);
 label(number?'纸境   /   手动双面试印':'纸境   /   印刷校准样张',cx,cy-3,3.25,true);
 label(w+' × '+h+' mm   ·   '+(number?'单面打印 1 份':spec.duplex?spec.binding==='book'?'双面短边翻转':'双面长边翻转':'单面打印'),cx,cy+4,3.05);
 label(number?'左右翻面，核对编号和箭头方向':spec.duplex?'沿左右方向翻面，两个箭头均应向上':'按实际大小打印，关闭缩放',cx,cy+11,2.9);
 const y=cy+23,x=cx-dist/2;
 line(x,y,x+dist,y,.3);
 for(let i=0;i<=dist;i++){
  line(x+i,y,x+i,y-(i%10===0?4:i%5===0?2.7:1.4),.16);
  if(i%10===0)label(i,x+i,y+3.2,2.4);
 }
 label('实测长度应为 '+dist+' mm',cx,y+9,3,true);
 label('虚线距纸边 10 mm',cx,h-15,2.65);
 return cv;
}
export async function proofPDF(spec){
 const doc=await PDFLib.PDFDocument.create();doc.setTitle('Paperverse / Calibration');
 for(let i=0;i<(spec.duplex?2:1);i++){
  const cv=proofCard(spec,!!i),page=doc.addPage([spec.w*pt,spec.h*pt]);
  const im=await doc.embedPng(cv.toDataURL('image/png'));
  page.drawImage(im,{x:0,y:0,width:spec.w*pt,height:spec.h*pt});
  cv.width=cv.height=1;
 }
 return doc.save();
}
export function checks(spec){
 return [instructions(spec),'按实际大小打印 1 份，关闭适合页面、缩放和再次拼版。',
 '用尺量刻度线，长度应为 '+gauge(spec)+' mm。检查四边虚线与纸边的距离是否均为 10 mm。',
 ...(spec.duplex?['左右翻面，检查两面箭头是否朝上。对光查看正面十字和背面同字母圆圈的中心是否重合。']:[])];
}

