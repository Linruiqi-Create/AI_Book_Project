import {scanPage} from './scan.js';
import {structure,units,dimensions} from './structure.js';
import {botanical,stockTint} from './palm.js';
const canvas=(w,h)=>{const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w));cv.height=Math.max(1,Math.round(h));return cv};
export async function readJacket(file){
 if(!file||file.size>48*1024**2)throw Error('请选择 48 MB 内的封面文件。');
 const pages=[],scans=[];
 if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){
  const engine=await import('../vendor/pdf.min.js');
  engine.GlobalWorkerOptions.workerSrc=window.paperWorker||new URL('../vendor/pdf.worker.min.js',document.baseURI).href;
  const data=new Uint8Array(await file.arrayBuffer());
  const original=await PDFLib.PDFDocument.load(data);
  const task=engine.getDocument({data:data.slice(),isEvalSupported:false,enableXfa:false,useWasm:false});
  try{
   const pdf=await task.promise;
   if(![1,2,4].includes(pdf.numPages))throw Error('封面 PDF 需为 1、2 或 4 页。');
   for(let i=1;i<=pdf.numPages;i++){
    const page=await pdf.getPage(i),v=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:1500/Math.max(v.width,v.height)});
    const cv=canvas(viewport.width,viewport.height);
    await page.render({canvasContext:cv.getContext('2d'),viewport,intent:'print',annotationMode:engine.AnnotationMode.DISABLE}).promise;
    scans.push(scanPage(original.getPage(i-1),await page.getTextContent().catch(()=>null)));
    pages.push(cv);page.cleanup();
   }
  }finally{await task.destroy()}
  return {file,pages,scans,pdf:original,spread:pages.length<4&&pages[0].width>pages[0].height};
 }
 const im=await createImageBitmap(file);
 if(im.width*im.height>60000000){im.close();throw Error('图片过大，请使用 PDF。')}
 const cv=canvas(im.width,im.height);cv.getContext('2d').drawImage(im,0,0);im.close();
 return {file,pages:[cv],spread:cv.width>cv.height};
}
export function usesSpread(j){return j.cover?.style==='upload'&&j.jacket?.spread}
export function panelIndex(j,side){
 const n=j.jacket?.pages.length;
 if(n===4)return side;
 if(side===0)return 0;
 return side===3&&n===2?1:-1;
}
export function zones(a,inner=false){
 const {w,h,spine,bleed:b,flap}=a;
 const x=b+flap;
 return [{label:inner?'封二':'封底',side:inner?1:3,x,y:b,w,h},
 {label:inner?'封三':'封面',side:inner?2:0,x:x+w+spine,y:b,w,h}];
}
function fit(g,im,x,y,w,h){
 const k=Math.min(w/im.width,h/im.height);g.drawImage(im,x+(w-im.width*k)/2,y+(h-im.height*k)/2,im.width*k,im.height*k);
}
export function spreadRect(a,im){
 const ratio=im.width/im.height;
 return Math.abs(ratio-a.fullW/a.fullH)<Math.abs(ratio-a.width/a.h)?[0,0,a.fullW,a.fullH]:[a.bleed,a.bleed,a.width,a.h];
}
function title(g,a,x,y){
 const {c,spine,h}=a;if(!c.title||!spine)return;
 g.save();g.translate(x+spine/2,y+h/2);g.rotate(c.direction==='up'?-Math.PI/2:Math.PI/2);
 g.fillStyle=c.style==='palm'?'#fffbea':'#142e26';g.textAlign='center';g.textBaseline='middle';
 g.scale(.01,.01);g.font='bold '+Math.min(790,spine*54)+'px "Microsoft YaHei",sans-serif';g.fillText(c.title,0,0,h*86);g.restore();
}
// The geometry is shared by the orthographic proof and the PDF exporter.
export function spreadImage(j,inner=false,res=1800,proof=true){
 const a=structure(j),{c,w,h,spine,flap,bleed:b,fullW,fullH}=a;
 const cv=canvas(res,res*fullH/fullW),g=cv.getContext('2d');
 g.scale(cv.width/fullW,cv.height/fullH);
 if(proof){g.fillStyle=stockTint[c.paper];g.fillRect(0,0,fullW,fullH)}
 if(usesSpread(j)){
  const im=j.jacket.pages[+inner];if(im&&proof)fit(g,im,...spreadRect(a,im));
  return cv;
 }
 const x=b+flap+w;
 if(c.style==='palm'){
  g.fillStyle=inner?'#f9f8ee':'#133f32';g.fillRect(0,0,fullW,fullH);
  if(!inner){g.fillStyle='#fffefa';g.fillRect(x+spine,0,w+b+flap,fullH)}
 }
 for(const panel of zones(a,inner)){
  if(c.style==='palm'){
   g.save();g.translate(panel.x,b);g.scale(w/1000,h/1414);botanical(g,panel.side,proof?c.paper:'铜版纸');g.restore();
  }else if(proof&&c.style==='upload'){
   const im=j.jacket?.pages[panelIndex(j,panel.side)];if(im)fit(g,im,panel.x,b,w,h);
  }
 }
 if(!inner)title(g,a,x,b);
 return cv;
}
export function frontImage(j,spread){
 const a=structure(j),{w,h,bleed:b,flap}=a;
 const cv=canvas(1000,1000*h/w),k=spread.width/a.fullW;
 cv.getContext('2d').drawImage(spread,(a.fullW-b-flap-w)*k,b*k,w*k,h*k,0,0,cv.width,cv.height);return cv;
}
export function jacketIssue(j){
 const a=structure(j);if(a.error)return a.error;
 if(a.c.style==='upload'&&!j.jacket)return '请先上传封面文件，或选择其他版式。';
 return '';
}
export function proofLabel(j){
 const a=structure(j),{c}=a;
 if(jacketIssue(j))return jacketIssue(j);
 if(c.style==='plain')return '空白版式仅含已填写的书脊文字。';
 if(c.style!=='upload')return '棕榈志为示例设计，可切换为自己的封面文件。';
 const {pages,spread}=j.jacket;
 if(spread){const im=pages[0],rect=spreadRect(a,im);return '横版整幅稿，沿用原稿书脊。'+(Math.abs(im.width/im.height-rect[2]/rect[3])>.006?'比例不符，等比居中会留白，请核对。':'请核对原稿折线。')}
 return ({1:'单页作封面，封底留白。',2:'第 1 页为封面，第 2 页为封底。',4:'按封面、封二、封三、封底排列。'})[pages.length]+' 单页稿等比置入裁切区，外围留白。';
}
export async function jacketPDF(j){
 const a=structure(j),{c,w,h,fullW,fullH,bleed:b}=a;
 const issue=jacketIssue(j);if(issue)throw Error(issue);
 const k=72/25.4,{PDFDocument,degrees,PDFName}=PDFLib,doc=await PDFDocument.create();
 doc.setTitle('Paperverse / Cover');doc.setSubject(c.paper+' '+c.weight+' g/m² · '+c.finish);
 const original=j.jacket?.pdf;
 for(let i=0;i<(c.inside?2:1);i++){
  const p=doc.addPage([fullW*k,fullH*k]);p.setTrimBox(b*k,b*k,a.width*k,h*k);p.setBleedBox(0,0,fullW*k,fullH*k);
  async function place(n,[x,y,rw,rh]){
   const cv=j.jacket?.pages[n];if(!cv)return;
   let im,angle=0,iw=cv.width,ih=cv.height;
   if(original){
    const src=original.getPage(n);
    if(!src.node.get(PDFName.of('Contents')))return;
    const box=src.getCropBox();angle=(src.getRotation().angle%360+360)%360;
    im=await doc.embedPage(src,{left:box.x,bottom:box.y,right:box.x+box.width,top:box.y+box.height});
    [iw,ih]=angle%180?[box.height,box.width]:[box.width,box.height];
   }else im=await doc.embedPng(cv.toDataURL());
   const s=Math.min(rw*k/iw,rh*k/ih);
   const px=x*k+(rw*k-iw*s)/2+([180,270].includes(angle)?iw*s:0);
   const py=(fullH-y-rh)*k+(rh*k-ih*s)/2+([90,180].includes(angle)?ih*s:0);
   if(original)p.drawPage(im,{x:px,y:py,xScale:s,yScale:s,rotate:degrees(-angle)});
   else p.drawImage(im,{x:px,y:py,width:iw*s,height:ih*s});
  }
  if(usesSpread(j)){
   const cv=j.jacket.pages[i];if(cv)await place(i,spreadRect(a,cv));
   continue;
  }
  if(c.style==='upload')for(const r of zones(a,!!i))await place(panelIndex(j,r.side),[r.x,b,w,h]);
  if(c.style==='palm'||(!i&&a.spine&&c.title)){
   const cv=spreadImage(j,!!i,Math.min(5700,Math.ceil(fullW*300/25.4)),false);
   const image=await doc.embedPng(cv.toDataURL());p.drawImage(image,{x:0,y:0,width:fullW*k,height:fullH*k});
  }
 }
 return doc.save();
}
export function drawFlat(canvas,j,inner){
 const a=structure(j),bw=canvas.clientWidth,bh=canvas.clientHeight;
 if(!bw||!bh||a.error)return;
 const ratio=Math.min(2,devicePixelRatio||1);
 canvas.width=bw*ratio;canvas.height=bh*ratio;
 const g=canvas.getContext('2d'),{fullW,fullH,bleed:b,spine,flap,w,h}=a;
 g.scale(ratio,ratio);
 const s=Math.min((bw-54)/fullW,(bh-94)/fullH),W=s*fullW,H=s*fullH;
 if(s<=0)return;
 const x=(bw-W)/2,y=(bh-H)/2+2;
 g.translate(x,y);g.shadowColor='#153a2538';g.shadowBlur=24;g.shadowOffsetY=9;
 g.drawImage(spreadImage(j,inner),0,0,W,H);g.shadowColor='transparent';
 const line=(x,y,x1,y1,color='#5f8476')=>{g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke()};
 const text=(t,x,y)=>{g.fillStyle='#204b3a';g.textAlign='center';g.font='500 '+(bw<500?11:13)+'px "Microsoft YaHei"';g.fillText(t,x,y)};
 const l=(b+flap+w)*s,r=l+spine*s;
 if(b){g.strokeStyle='#d54865';g.setLineDash([4,3]);g.strokeRect(0,0,W,H);g.setLineDash([])}
 g.strokeStyle='#41645480';g.strokeRect(b*s,b*s,a.width*s,h*s);
 for(const xx of new Set([l,r,...(flap?[(b+flap)*s,W-(b+flap)*s]:[])])){
  g.setLineDash([4,3]);line(xx,-8,xx,H+7,'#fff');g.lineDashOffset=4;line(xx,-8,xx,H+7,'#358875');g.setLineDash([]);g.lineDashOffset=0;
 }
 for(const z of zones(a,inner))text(z.label+(bw>560?'   '+units(w):''),(z.x+w/2)*s,-17);
 text(spine?'书脊 '+units(spine):'中折线',W/2,-17);
 if(flap&&flap*s>40)for(const u of [(b+flap/2)*s,W-(b+flap/2)*s])text('勒口',u,-17);
 const half=bw<520?66:90;
 line(0,H+24,W/2-half,H+24);line(W/2+half,H+24,W,H+24);
 for(const u of [0,W])line(u,H+19,u,H+29);
 text(dimensions(fullW,fullH),W/2,H+29);
}
