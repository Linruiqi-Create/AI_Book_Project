import {imposed,sizes} from './order.js';
const pt=72/25.4;
const pdf=()=>globalThis.PDFLib;
const fail=message=>{throw new Error(message)};
// Work exclusively in local memory. Only the PDF.js parser worker sees the input.
export async function readBook(file,report){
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
    const n=doc.numPages;if(n<2||n>64)fail(`读到 ${n} 页。当前支持 2–64 页的骑马钉小册子。`);
    let original;
    try{original=await pdf().PDFDocument.load(bytes,{updateMetadata:false})}catch{fail('无法处理这份 PDF 的加密或文档结构，请另存一份标准 PDF。')}
    if(original.getPageCount()!==n)fail('两个读取器得到的页数不同，已停止导入。');
    const fields=await doc.getFieldObjects();if(fields&&Object.keys(fields).length)fail('检测到表单或签名。请先提供可用于印刷的普通 PDF 副本。');
    const pages=[],ratios=[],flags=[];const mini=document.createElement('canvas');mini.width=128;mini.height=181;const check=mini.getContext('2d',{willReadFrequently:true});let notes=false;
    for(let i=1;i<=n;i++){
      report(`正在生成书页　${i} / ${n}`);
      const page=await doc.getPage(i),view=page.getViewport({scale:1});ratios.push(view.width/view.height);
      const anns=await page.getAnnotations({intent:'print'});if(anns.some(a=>a.subtype!=='Link'))notes=true;
      const width=i===1||i===n?1200:n<=24?740:490,height=Math.round(width*Math.SQRT2);
      const cv=document.createElement('canvas');cv.width=width;cv.height=height;const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
      const vp=page.getViewport({scale:Math.min(width/view.width,height/view.height)});
      await page.render({canvasContext:ctx,viewport:vp,transform:[1,0,0,1,(width-vp.width)/2,(height-vp.height)/2],intent:'print',annotationMode:engine.AnnotationMode.DISABLE}).promise;
      check.drawImage(cv,0,0,mini.width,mini.height);const bytes=check.getImageData(0,0,mini.width,mini.height).data;
      let marks=0;for(let j=0;j<bytes.length&&marks<8;j+=4)if(Math.min(bytes[j],bytes[j+1],bytes[j+2])<244)marks++;
      if(marks<8)flags.push({page:i,kind:'blank'});
      if(view.width>view.height)flags.push({page:i,kind:'landscape'});
      else if(Math.abs(view.width/view.height-Math.SQRT1_2)>.015)flags.push({page:i,kind:'fit'});
      pages.push(cv);page.cleanup();
    }
    return {pages,n,original,flags,ratios,edits:new Map(),name:file.name,fit:ratios.some(r=>Math.abs(r-Math.SQRT1_2)>.015),notes};
  }finally{await task.destroy()}
}
// Use the untouched preview for every adjustment. The file output only changes
// the PDF page rotation; vectors, text and original crop boxes remain intact.
export function rotateSource(source,page,reset=false){
 const index=page-1,original=source.original.getPage(index),{degrees}=pdf();
 const edit=source.edits.get(page)||{base:source.pages[index],angle:original.getRotation().angle,turn:0};
 edit.turn=reset?0:(edit.turn+1)%4;
 const ratio=source.ratios[index],odd=edit.turn%2,display=odd?1/ratio:ratio;
 if(edit.turn){
  const base=edit.base,cv=document.createElement('canvas'),w=cv.width=base.width,h=cv.height=base.height;
  const width=Math.min(w,h*ratio),height=width/ratio;
  const scale=odd?Math.min(w/height,h/width):1;
  const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,w,h);c.translate(w/2,h/2);c.rotate(edit.turn*Math.PI/2);c.scale(scale,scale);c.drawImage(base,-w/2,-h/2);
  source.edits.set(page,edit);source.pages[index]=cv;
 }else{source.pages[index]=edit.base;source.edits.delete(page)}
 original.setRotation(degrees((edit.angle+90*edit.turn)%360));
 source.flags=source.flags.filter(f=>f.page!==page||f.kind==='blank');
 if(display>1)source.flags.push({page,kind:'landscape'});else if(Math.abs(display-Math.SQRT1_2)>.015)source.flags.push({page,kind:'fit'});
 source.fit=source.flags.some(f=>f.kind!=='blank');
}
async function samplePdf(source){
  const doc=await pdf().PDFDocument.create();
  for(const cv of source.pages){
    const im=await doc.embedJpg(cv.toDataURL('image/jpeg',.957));
    const page=doc.addPage([148.5*pt,210*pt]);page.drawImage(im,{width:page.getWidth(),height:page.getHeight()});
  }
  // embedPage copies resource references; materialize deferred JPEG streams first.
  await doc.flush();
  return doc;
}
// An unscaled reading copy keeps text, vector paths, rotations and the input page sizes.
export async function makeFile(source,p,size,mode){
  if(!p.valid&&mode!=='source')fail('请先处理封底。');
  const input=source.original||await samplePdf(source);
  if(mode==='source')return input.save();
  const {PDFDocument,PDFName,degrees}=pdf(),out=await PDFDocument.create();
  out.setTitle('Paperverse / '+(mode==='print'?'Saddle stitch':'Reading copy'));
  if(mode==='read'){
    const pages=await out.copyPages(input,input.getPageIndices());
    const ref=pages.at(-1),{width,height}=ref.getCropBox();
    for(const s of p.slots){if(s.source)out.addPage(pages[s.source-1]);else out.addPage([width,height]).setRotation(ref.getRotation())}
  }else{
    const [w,h]=sizes[size].map(n=>n*pt);
    for(const pair of imposed(p).flat()){
      const wide=out.addPage([w*2,h]);
      for(const [col,s] of pair.entries()){
        if(!s.source)continue;
        const original=input.getPage(s.source-1);
        if(!original.node.get(PDFName.of('Contents')))continue;
        const box=original.getCropBox(),angle=((original.getRotation().angle%360)+360)%360;
        const image=await out.embedPage(original,{left:box.x,bottom:box.y,right:box.x+box.width,top:box.y+box.height});
        const rw=angle%180?box.height:box.width,rh=angle%180?box.width:box.height,k=Math.min(w/rw,h/rh);
        const x=col*w+(w-rw*k)/2+([180,270].includes(angle)?rw*k:0);
        const y=(h-rh*k)/2+([90,180].includes(angle)?rh*k:0);
        wide.drawPage(image,{x,y,xScale:k,yScale:k,rotate:degrees(-angle)});
      }
    }
  }
  return out.save();
}
export function save(data,name,type='application/pdf'){
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
