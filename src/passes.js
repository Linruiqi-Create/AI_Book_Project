import {subjectTag} from './compare.js';
import {makeFile} from './pdf.js';
import {instructions,faceText} from './sheets.js';
import {deliveryZip} from './deliveryZip.js';
import {proofCard} from './calibrate.js';

// Sheet numbers are one-based throughout the operator's workflow. A checkpoint
// is the last accepted physical sheet in this pass, even for a reversed stack.
const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
export function passPlan({kind,sheets,copies=1,copy=1,last=0,duplex=true,reverse=false}){
 const trial=kind==='trial',split=kind==='split',whole=kind==='whole';
 if(![trial,split,whole].some(Boolean)&&kind!=='front'&&kind!=='back')throw Error('请选择打印步骤。');
 if(!duplex&&!whole)throw Error('单面任务只能按整张续印。');
 if(trial){sheets=2;copies=1}
 if(!integer(sheets,1,Number.MAX_SAFE_INTEGER)||!integer(copies,1,999))throw Error('请先核对印张和份数。');
 if(trial||split){copy=1;last=0}
 if(!integer(copy,1,copies))throw Error('当前份号应在 1–'+copies+' 之间。');
 if(!integer(last,0,sheets))throw Error('合格印张号应在 0–'+sheets+' 之间。');
 const all=Array.from({length:sheets},(_,i)=>i+1);
 const back=reverse?[...all].reverse():all;
 const files=[];
 function add(side,ids,start=copy,count=1){
  if(ids.length&&count)files.push({side,ids,start,count});
 }
 // Whole sheets can be printed in one pass by an automatic duplex printer.
 // The unfinished copy and the complete copies have distinct printer counts.
 if(whole){
  if(!last)add('whole',all,copy,copies-copy+1);
  else{
   add('whole',all.slice(last));
   add('whole',all,copy+1,copies-copy);
  }
 }else if(kind==='back'){
  add('back',back.slice(last?back.indexOf(last)+1:0));
 }else{
  add('front',all.slice(last));
  add('back',back);
 }
 const later=whole||split||trial?0:copies-copy;
 const left=whole?files.reduce((n,x)=>n+x.ids.length*x.count,0):files[0]?.ids.length||0;
 return {kind,sheets,duplex,copies,copy,last,later,left,files};
}
export function orderText(ids){
 return ids.length>6?[...ids.slice(0,3),'…',ids.at(-1)].join(' → '):ids.join(' → ');
}
export const edgeNames={top:'上边',bottom:'下边',left:'左边',right:'右边'};
export const defaults={up:true,edge:'top',reverse:false,rotate:false};
export function settingsOnly(value){
 if(!value||!Object.hasOwn(edgeNames,value.edge)||['up','reverse','rotate'].some(k=>typeof value[k]!=='boolean'))return null;
 const {up,edge,reverse,rotate}=value;return {up,edge,reverse,rotate};
}
export function feedGuide(prefs){
 return '空白面朝'+(prefs.up?'上':'下')+'，原正面'+edgeNames[prefs.edge]+'先进纸。背面'+(prefs.reverse?'倒序':'顺序')+'，'+(prefs.rotate?'已旋转 180°':'不旋转')+'。';
}
export function groupKey(r){return 'paperverse.feed.1.'+r.w+'x'+r.h}
export const sideName=side=>({whole:'整张',front:'正面',back:'背面'})[side];
export function copyLabel(part){
 return '第'+part.start+(part.count>1?'至'+(part.start+part.count-1):'')+'份';
}
export function fileName(part,i){
 return String(i+1).padStart(2,'0')+'-'+copyLabel(part)+'-'+sideName(part.side)+'-'+(part.ids.length===1?'第'+part.ids[0]+'张':part.ids[0]+'到'+part.ids.at(-1)+'张')+'-打印'+part.count+'份.pdf';
}
export function runLabel(plan){
 if(!plan.files.length)return plan.later?'本份已完成，还剩 '+plan.later+' 份，请用「分面打印」逐份印。':'已到最后一张，无需续印。';
 const f=plan.files[0],start='第 '+f.start+' 份第 '+f.ids[0]+' 张';
 if(plan.kind==='whole')return '从'+start+'开始，剩余 '+plan.left+' 张。'+(plan.files.length>1?'本份余下 '+f.ids.length+' 张，另有 '+plan.files[1].count+' 份整稿。':'');
 if(plan.kind==='trial')return '用两张空白纸试印。左右翻面，检查同张纸的编号是否一致、箭头是否朝上。';
 if(plan.kind==='split')return plan.copies===1?'先打印正面，再按左侧顺序放回这叠纸，打印背面。':'共 '+plan.copies+' 份，文件各排 1 份。每份正反面印完后再印下一份。';
 return '从'+start+'的'+sideName(f.side)+'开始，剩 '+plan.left+' 面。'+(plan.files.length>1?'正面印完，合并本份全部印张再印背面。':'仅续本份背面。')+(plan.later?'另有 '+plan.later+' 份须逐份另印。':'');
}
export function passIndices(part,duplex){
 if(!duplex&&part.side!=='whole')throw Error('单面任务没有背面。');
 return part.ids.flatMap(n=>!duplex?[n-1]:part.side==='whole'?[2*n-2,2*n-1]:[2*n-(part.side==='back'?1:2)]);
}
// Copy original PDF page dictionaries, boxes and resources. Only a back pass
// can have an additional half turn. Never paint guide marks on the artwork.
export async function passPDF(input,part,r,rotate=false,trial=false){
 const {PDFDocument,degrees}=globalThis.PDFLib;
 const out=await PDFDocument.create(),turn=!!rotate&&part.side==='back';
 out.setTitle('Paperverse / '+(trial?'Feed test':'Print pass')+' / '+part.side);
 out.setSubject(subjectTag+JSON.stringify({...r,subset:true,pass:part.side,trial,turn:turn?180:0}));
 const indices=passIndices(part,r.duplex);
 if(!indices.length||indices.some(i=>!integer(i,0,input.getPageCount()-1)))throw Error('印张和稿件不匹配，请重新核对。');
 for(const page of await out.copyPages(input,indices)){
  if(turn)page.setRotation(degrees((page.getRotation().angle+180)%360));
  out.addPage(page);
 }
 return out.save();
}
async function sample(r){
 const doc=await globalThis.PDFLib.PDFDocument.create();
 const w=r.w*72/25.4,h=r.h*72/25.4;
 for(const n of [1,2])for(const back of [false,true]){
  const cv=proofCard(r,back,2100,n);
  const img=await doc.embedPng(cv.toDataURL('image/png'));
  doc.addPage([w,h]).drawImage(img,{x:0,y:0,width:w,height:h});cv.width=cv.height=1;
 }
 return doc;
}
export function passTicket(plan,r,prefs,state,stock){
 const auto=plan.kind==='whole',trial=plan.kind==='trial';
 const lines=['纸境 2.0  ·  '+(trial?'两张试印':plan.kind==='split'?'手动双面':'卡纸续印'),
  trial?'编号试纸，不含正式文稿。':state.job.name+' · '+state.label+' · 每份 '+stock.length+' 张 · 订单 '+state.job.q+' 份',
  r.w+' × '+r.h+' mm · '+r.paper+' · '+r.weight+' g/m²'+(r.separate&&!trial?' · 仅内页，封面请另印':''),
  runLabel(plan),'',auto?instructions(r)+'，多份时逐份打印。':(plan.files.length===1?'本次仅印背面。':'先正面，再背面。')+'选单面、实际大小、1 份，按 PDF 顺序打印。不要开启自动双面。',
  '关闭缩放、逆序打印、跳过空白页和再次拼版，保留所有空白面。'];
 if(r.binding==='sewn'&&!trial)lines.push('锁线胶装按阅读顺序交付，分帖拼版请交由印厂确认。');
 if(!auto)lines.push('回纸时'+feedGuide(prefs),'按实际进纸先后整理纸叠。进纸边以正面图文朝上阅读时为准，打印时无需再旋转 PDF。');
 if(!trial&&plan.kind!=='split')lines.push('已核对第 '+plan.copy+' 份'+(plan.kind==='whole'?'整张':sideName(plan.kind))+'，'+(plan.last?'最后合格的是第 '+plan.last+' 张。':'还没有合格印张。')+'先停止原任务，移走废纸。');
 if(!auto&&plan.files.length===1)lines.push('只放入本份未印背面的完好纸张。正面损坏时请先补齐。');
 if(plan.kind==='front'&&plan.last&&plan.files.length>1)lines.push('将已合格正面与新印的正面合并后，按下方顺序回纸。');
 if(trial)lines.push('两张纸编号对调时改背面顺序，背面倒置时切换旋转，印在同一面时改空白面朝向。每次只改一项并重新试印。');
 plan.files.forEach((part,i)=>{
  lines.push('',fileName(part,i),'PDF 顺序  ·  '+part.ids.length+' 张'+(!auto?'  ·  首张进纸为第 '+part.ids[0]+' 张':''));
  part.ids.forEach((n,j)=>{
   const faces=trial?'试纸 '+n:stock[n-1].map((face,k)=>part.side==='whole'||k===Number(part.side==='back')?(k?'背面 ':'正面 ')+faceText(face):'').filter(Boolean).join('　');
   lines.push((j+1)+'　→　第 '+n+' 张　'+faces);
  });
 });
 return lines.join('\r\n');
}
export async function passPackage(plan,r,prefs,state,stock,active){
 if(!plan.files.length||r.duplex!==plan.duplex||!settingsOnly(prefs))throw Error('请先核对打印计划。');
 const trial=plan.kind==='trial';
 const input=trial?await sample(r):await globalThis.PDFLib.PDFDocument.load(await makeFile(state.source,state.p,state.job.size,'print',state.job.margin));
 if(input.getPageCount()!==plan.sheets*(r.duplex?2:1))throw Error('稿件面数已变化，请重新核对。');
 const entries=[['00-打印顺序.txt',passTicket(plan,r,prefs,state,stock)]];
 for(const [i,part] of plan.files.entries()){
  if(!active())return;
  entries.push([fileName(part,i),await passPDF(input,part,r,prefs.rotate,trial)]);
 }
 if(active())return deliveryZip(entries);
}

