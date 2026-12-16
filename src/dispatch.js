import {compose} from './materials.js';
import {layout,stats} from './planner.js';
import {makeFile} from './pdf.js';
// A print run has a physical sheet boundary between every two copies and tasks.
export function runInfo(jobs){
 const first=stats(jobs[0]),papers=jobs.map(stats),count=papers.reduce((a,x)=>a+x.count,0);
 const double=jobs.some(j=>['duplex','book','glue','sewn'].includes(j.binding));
 const book=jobs[0].binding==='book';
 const reason=papers.some(x=>!x.valid)?'请先处理封底':papers.some(x=>x.stock!==first.stock)||jobs.some(j=>j.size!==jobs[0].size||(j.bleed||0)!==(jobs[0].bleed||0))||jobs.some(j=>(j.binding==='book')!==book)?'纸型或方向不同，请分任务输出':jobs.some(j=>j.paper!==jobs[0].paper||j.weight!==jobs[0].weight)?'纸张材质或克重不同，请分任务输出':'';
 return {reason,count,double,stock:first.stock,note:`${first.stock} ${book?'横向':'纵向'} · ${double?(book?'双面短边翻转':'双面长边翻转'):'单面'} · 实际大小`};
}
export async function packet(jobs,progress){
 const {reason,double}=runInfo(jobs);if(reason)throw Error(reason);
 const {PDFDocument}=globalThis.PDFLib,doc=await PDFDocument.create();
 for(const j of jobs){
  progress('正在生成 · '+j.name);
  const data=await makeFile(compose(j.items,j),layout(j),j.size,'print',j.margin);
  const part=await PDFDocument.load(data),pages=await doc.copyPages(part,part.getPageIndices());
  for(let k=0;k<j.q;k++)for(const page of pages){
   // Separate page nodes share the same fonts and artwork.
   const copy=doc.addPage([page.getWidth(),page.getHeight()]);
   for(const [key,value] of page.node.entries())if(key.toString()!=='/Parent')copy.node.set(key,value);
   if(double&&!['book','duplex','glue','sewn'].includes(j.binding))doc.addPage([page.getWidth(),page.getHeight()]);
  }
 }
 return doc.save();
}
export async function systemPrint(data,report){
 // The offline PDF viewer may live in an inaccessible extension frame. Use our
 // bundled renderer in an independent print document with exact physical sizes.
 const engine=await import('../vendor/pdf.min.js');
 engine.GlobalWorkerOptions.workerSrc=window.paperWorker||new URL('../vendor/pdf.worker.min.js',document.baseURI).href;
 const task=engine.getDocument({data,isEvalSupported:false,useSystemFonts:true,useWasm:false,enableXfa:false});
 const frame=document.createElement('iframe');frame.title='纸境 · 打印文件';
 frame.style.cssText='position:fixed;left:-5000px;top:0;width:850px;height:1100px;border:0';
 const dispose=()=>frame.remove();
 try{
  const doc=await task.promise;
  const first=(await doc.getPage(1)).getViewport({scale:1});
  const w=first.width.toFixed(3)+'pt',h=first.height.toFixed(3)+'pt';
  const scale=Math.min(240/72,Math.sqrt(190000000/(first.width*first.height*doc.numPages)));
  if(scale<1.65)throw Error('当前印张较多，请下载整单 PDF 后以原始画质打印。');
  document.body.append(frame);
  const target=frame.contentDocument,style=target.createElement('style');
  style.textContent=`@page{size:${w} ${h};margin:0}*{padding:0;margin:0}body{width:${w}}img{display:block;width:${w};height:${h};break-after:page;break-inside:avoid}img:last-child{break-after:auto}`;
  target.head.append(style);
  const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{alpha:false});
  for(let i=1;i<=doc.numPages;i++){
   if(!report(`正在准备系统打印 · ${i} / ${doc.numPages} 面`))throw Error('已取消');
   const page=await doc.getPage(i),viewport=page.getViewport({scale});
   cv.width=Math.ceil(viewport.width);cv.height=Math.ceil(viewport.height);
   await page.render({canvasContext:ctx,viewport,intent:'print'}).promise;
   const image=target.createElement('img');image.src=cv.toDataURL('image/png');target.body.append(image);await image.decode();page.cleanup();
  }
  cv.width=cv.height=0;
  if(!report('请在打印窗口中核对纸张、份数和翻边方向。'))throw Error('已取消');
  const win=frame.contentWindow;win.addEventListener('afterprint',()=>setTimeout(dispose,1200),{once:true});
  win.focus();win.print();setTimeout(dispose,180000);
 }catch(e){dispose();throw e}finally{await task.destroy()}
}
