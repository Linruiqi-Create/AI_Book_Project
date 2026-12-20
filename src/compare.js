import {differentTiles,pageDimensions,referenceGuard} from './sheets.js';
export const subjectTag='Paperverse 2.0 / ';
export async function openProof(data){
 const engine=await import('../vendor/pdf.min.js');
 engine.GlobalWorkerOptions.workerSrc=window.paperWorker||new URL('../vendor/pdf.worker.min.js',document.baseURI).href;
 const task=engine.getDocument({data,isEvalSupported:false,useSystemFonts:true,useWasm:false,enableXfa:false,disableAutoFetch:true});
 try{
  const doc=await task.promise;
  const subject=(await doc.getMetadata()).info.Subject||'';
  const spec=[subjectTag,'Paperverse 1.6 / ','Paperverse 1.5 / ','Paperverse 1.4 / '].some(tag=>subject.startsWith(tag))?JSON.parse(subject.slice(subjectTag.length)):null;
  return {doc,spec,close:()=>task.destroy()};
 }catch(e){
  await task.destroy();
  throw Error(e.name==='PasswordException'?'旧稿有打开密码，请提供未加密的印刷版。':'无法读取印刷 PDF，请检查文件。');
 }
}
export async function faceCanvas(doc,n,longEdge=1600,expected=null){
 const page=await doc.getPage(n);
 try{
  const v=page.getViewport({scale:1}),[w,h]=pageDimensions(v);
  if(expected&&(Math.abs(expected.w-w)>.1||Math.abs(expected.h-h)>.1))throw Error('第 '+n+' 面的纸张尺寸或方向不同，请使用同规格的单份印刷版。');
  const scale=longEdge/Math.max(v.width,v.height);
  const view=page.getViewport({scale}),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(view.width));canvas.height=Math.max(1,Math.round(view.height));
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  await page.render({canvasContext:ctx,viewport:view,intent:'print'}).promise;
  return canvas;
 }finally{page.cleanup()}
}
function pixels(cv){return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data}
export async function comparePrints(current,previous,recipe,progress){
 const now=current.doc,old=previous.doc;
 if(previous.spec?.subset)throw Error('这是补印选段，请选择原来导出的完整单份印刷版。');
 const warning=referenceGuard(recipe,previous.spec);
 if(now.numPages!==old.numPages)throw Error('两版印刷面数不同（原 '+old.numPages+' 面，现 '+now.numPages+' 面）。排版可能已变化，请重新核对整册。');
 const faces=recipe.duplex?2:1,changes=new Map(),indices=new Set();
 for(let n=1;n<=now.numPages;n++){
  if(!progress(n,now.numPages))throw Error('已取消比对。');
  const a=await faceCanvas(now,n,1600,recipe);
  try{
   const b=await faceCanvas(old,n,1600,recipe);
   try{
    if(a.width!==b.width||a.height!==b.height)throw Error('第 '+n+' 面的比例不同，请重新核对纸张。');
    const diff=differentTiles(pixels(a),pixels(b),a.width,a.height);
    if(diff.length){changes.set(n,diff);indices.add(Math.floor((n-1)/faces))}
   }finally{b.width=b.height=1}
  }finally{a.width=a.height=1}
 }
 return {indices:[...indices],changes,warning};
}

