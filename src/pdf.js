import {scanPage} from './scan.js';
import {area,records,paintPage} from './materials.js';
import {stockSheets,sizes} from './order.js';
import {recipe} from './sheets.js';
import {subjectTag} from './compare.js';
const pt=72/25.4;
const pdf=()=>globalThis.PDFLib;
const fail=message=>{throw new Error(message)};
// Work exclusively in local memory. Only the PDF.js parser worker sees the input.
export async function readBook(file,report,limit=Infinity){
  if(!file||file.size>48*1024**2)fail('请选择不超过 48 MB 的 PDF。');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))fail('没有读到 PDF 标头，请选择一个 PDF 文件。');
  const engine=await import('../vendor/pdf.min.js');
  const url=window.paperWorker || new URL('../vendor/pdf.worker.min.js',document.baseURI).href;
  engine.GlobalWorkerOptions.workerSrc=url;
  const task=engine.getDocument({data:bytes.slice(),isEvalSupported:false,useSystemFonts:true,useWasm:false,enableXfa:false,disableAutoFetch:true});
  let doc;
  try{doc=await task.promise}catch(e){await task.destroy();fail(e.name==='PasswordException'?'这份 PDF 需要密码。请先在本机另存为未加密副本。':'无法打开这份 PDF，请先确认文件是否完整。')}
  try{
    const n=doc.numPages;if(n<1||n>limit)fail(`读到 ${n} 页。本次最多可加入 ${limit} 页。`);
    let original;
    try{original=await pdf().PDFDocument.load(bytes,{updateMetadata:false})}catch{fail('无法处理这份 PDF 的加密或文档结构，请另存一份标准 PDF。')}
    if(original.getPageCount()!==n)fail('两个读取器得到的页数不同，已停止导入。');
    const fields=await doc.getFieldObjects();if(fields&&Object.keys(fields).length)fail('检测到表单或签名。请先提供可用于印刷的普通 PDF 副本。');
    const scans=[],pages=[],ratios=[],flags=[],runs=[];const mini=document.createElement('canvas');mini.width=128;mini.height=181;const check=mini.getContext('2d',{willReadFrequently:true});let notes=false;
    for(let i=1;i<=n;i++){
      report(`正在生成书页　${i} / ${n}`);
      const page=await doc.getPage(i),view=page.getViewport({scale:1});ratios.push(view.width/view.height);
      const anns=await page.getAnnotations({intent:'print'});if(anns.some(a=>a.subtype!=='Link'))notes=true;
      const width=i===1||i===n?1200:n<=24?740:n<=96?490:Math.max(112,Math.min(380,Math.floor(4020/Math.sqrt(n)))),height=Math.round(width*Math.SQRT2);
      const cv=document.createElement('canvas');cv.width=width;cv.height=height;const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
      const vp=page.getViewport({scale:Math.min(width/view.width,height/view.height)});
      await page.render({canvasContext:ctx,viewport:vp,transform:[1,0,0,1,(width-vp.width)/2,(height-vp.height)/2],intent:'print',annotationMode:engine.AnnotationMode.DISABLE}).promise;
      const content=await page.getTextContent(),ox=(width-vp.width)/2,oy=(height-vp.height)/2;
      scans.push(scanPage(original.getPage(i-1),content));
      runs.push(content.items.filter(t=>t.str?.trim()).flatMap(t=>{
        const [a,b,,,x,y]=engine.Util.transform(vp.transform,t.transform),size=Math.hypot(a,b);
        if(Math.abs(b)>.05||size<1||t.width<=0)return [];
        const ascent=content.styles[t.fontName]?.ascent||.83;
        return [{text:t.str,x:x+ox-1,y:y+oy-size*ascent-1,w:t.width*vp.scale+2,h:size*1.12+2,size}];
      }));
      check.drawImage(cv,0,0,mini.width,mini.height);const bytes=check.getImageData(0,0,mini.width,mini.height).data;
      let marks=0;for(let j=0;j<bytes.length&&marks<8;j+=4)if(Math.min(bytes[j],bytes[j+1],bytes[j+2])<244)marks++;
      if(marks<8)flags.push({page:i,kind:'blank'});
      if(view.width>view.height)flags.push({page:i,kind:'landscape'});
      else if(Math.abs(view.width/view.height-Math.SQRT1_2)>.015)flags.push({page:i,kind:'fit'});
      pages.push(cv);page.cleanup();
    }
    return {scans,pages,n,original,flags,runs,ratios,edits:new Map(),name:file.name,fit:ratios.some(r=>Math.abs(r-Math.SQRT1_2)>.015),notes};
  }finally{await task.destroy()}
}
// Preserve vector pages in the new order, replacing only pages that need pixels.
// Re-render only corrected PDF pages at print resolution, not at thumbnail resolution.
export async function proofForPrint(item,width){
  const single=await pdf().PDFDocument.create();
  const [original]=await single.copyPages(item.original,[item.origin-1]);single.addPage(original);
  const engine=await import('../vendor/pdf.min.js');
  const task=engine.getDocument({data:await single.save(),isEvalSupported:false,useSystemFonts:true,useWasm:false,enableXfa:false});
  try{
    const doc=await task.promise,page=await doc.getPage(1),view=page.getViewport({scale:1});
    const base=document.createElement('canvas');base.width=width;base.height=Math.round(width*Math.SQRT2);
    const context=base.getContext('2d'),vp=page.getViewport({scale:Math.min(width/view.width,base.height/view.height)});
    context.fillStyle='white';context.fillRect(0,0,width,base.height);
    await page.render({canvasContext:context,viewport:vp,transform:[1,0,0,1,(width-vp.width)/2,(base.height-vp.height)/2],intent:'print',annotationMode:engine.AnnotationMode.DISABLE}).promise;
    const k=width/item.base.width;
    const patches=item.patches.map(p=>({...p,x:p.x*k,y:p.y*k,erase:(p.erase||p.w)*k,w:p.w*k,h:p.h*k,size:p.size*k}));
    return paintPage({...item,base,patches});
  }finally{await task.destroy()}
}
async function assembled(source,size){
 const {PDFDocument,degrees}=pdf(),doc=await PDFDocument.create();
 const groups=new Map(),byIndex=new Map();
 for(const [i,item] of source.items.entries())if(item.original&&!item.patches.length){
  if(!groups.has(item.original))groups.set(item.original,[]);groups.get(item.original).push([i,item]);
 }
 for(const [original,items] of groups){
  const copies=await doc.copyPages(original,items.map(([,r])=>r.origin-1));
  items.forEach(([i,r],j)=>{const page=copies[j];page.setRotation(degrees((page.getRotation().angle+90*r.turn)%360));byIndex.set(i,page)});
 }
 const [w,h]=sizes[size];
 for(const [i,item] of source.items.entries()){
  if(byIndex.has(i)){doc.addPage(byIndex.get(i));continue}
  const page=doc.addPage([w*pt,h*pt]);if(item.manual&&!item.patches.length)continue;
  const cv=item.original?await proofForPrint(item,Math.round(w*240/25.4)):source.pages[i],image=item.flow||item.patches.length?await doc.embedPng(cv.toDataURL()):await doc.embedJpg(cv.toDataURL('image/jpeg',.957));
  page.drawImage(image,{width:w*pt,height:h*pt});
 }
 await doc.flush();return doc;
}
// An unscaled reading copy keeps text, vector paths, rotations and the input page sizes.
export async function makeFile(source,p,size,mode,margin=0,onlySheet=null){
  if(!p.valid&&mode!=='source')fail('请先处理封底。');
  let material=source.items?source:{...source,items:records(source)};
  let faces;
  if(mode==='print'){
    const stock=stockSheets(p);
    if(onlySheet===null)faces=stock.flat();
    else{
      const chosen=Array.isArray(onlySheet)?onlySheet:[onlySheet];
      if(!chosen.length||chosen.some(i=>!Number.isInteger(i)||!stock[i]))fail('补印纸张不存在');
      // Preserve blank sides. Render only the source pages actually on this sheet.
      const indices=[];
      faces=[...new Set(chosen)].sort((a,b)=>a-b).flatMap(i=>stock[i]).map(pair=>pair.map(s=>s.source?{...s,source:indices.push(s.source-1)}:s));
      material={items:indices.map(i=>material.items[i]),pages:indices.map(i=>material.pages[i])};
    }
  }
  const input=await assembled(material,size);
  if(mode==='source')return input.save();
  const {PDFDocument,PDFName,degrees}=pdf(),out=await PDFDocument.create();
  out.setTitle('Paperverse / '+(mode==='print'?(p.binding==='glue'?'Perfect bound':p.binding==='sewn'?'Section sewn':p.binding==='duplex'?'Duplex':p.binding?'Single sheets':'Saddle stitch'):'Reading copy'));
  if(mode==='print')out.setSubject(subjectTag+JSON.stringify({...recipe(p,size,margin,p.separate),subset:onlySheet!==null}));
  if(mode==='read'){
    const pages=await out.copyPages(input,input.getPageIndices());
    const ref=pages.at(-1),{width,height}=ref.getCropBox();
    for(const s of p.slots){if(s.source)out.addPage(pages[s.source-1]);else out.addPage([width,height]).setRotation(ref.getRotation())}
  }else{
    const [w,h]=sizes[size].map(n=>n*pt),b=(p.bleed||0)*pt;
    const loose=!!p.binding;
    const a=area(size,p.binding,margin);
    for(const pair of faces){
      const trimW=loose?w:w*2;
      const wide=out.addPage([trimW+2*b,h+2*b]);
      if(b){
        wide.setTrimBox(b,b,trimW,h);
        wide.setBleedBox(0,0,trimW+2*b,h+2*b);
      }
      for(const [col,s] of pair.entries()){
        if(!s.source)continue;
        const original=input.getPage(s.source-1);
        if(!original.node.get(PDFName.of('Contents')))continue;
        const angle=((original.getRotation().angle%360)+360)%360;
        // Place an explicit source trim box at the finished size. Retain available
        // artwork outside trim, clipping to the output bleed and never across a fold.
        const marked=b>0&&original.node.get(PDFName.of('TrimBox'));
        const box=marked?original.getTrimBox():original.getCropBox();
        const ext=marked?original.getBleedBox():box;
        const image=await out.embedPage(original,{left:ext.x,bottom:ext.y,right:ext.x+ext.width,top:ext.y+ext.height});
        const rw=angle%180?box.height:box.width,rh=angle%180?box.width:box.height,k=Math.min(w/rw,h/rh)*a.k;
        const dx=(box.x-ext.x+box.width/2)*k,dy=(box.y-ext.y+box.height/2)*k,rad=angle*Math.PI/180;
        const x=b+col*w+w/2+w*a.x/2-dx*Math.cos(rad)-dy*Math.sin(rad);
        const y=b+h/2+dx*Math.sin(rad)-dy*Math.cos(rad);
        if(!loose&&marked){
          const {pushGraphicsState,rectangle,clip,endPath}=pdf();
          wide.pushOperators(pushGraphicsState(),rectangle(col*(w+b),0,w+b,h+2*b),clip(),endPath());
        }
        wide.drawPage(image,{x,y,xScale:k,yScale:k,rotate:degrees(-angle)});
        if(!loose&&marked)wide.pushOperators(pdf().popGraphicsState());
      }
    }
  }
  return out.save();
}
export function save(data,name,type='application/pdf'){
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
