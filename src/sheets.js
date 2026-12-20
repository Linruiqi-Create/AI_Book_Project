import {stockSheets,sheetSize,stockText,isDuplex} from './order.js';
import {structure,structureTicket} from './structure.js';
const trim=n=>+n.toFixed(3);
export function spans(list){
 const a=[];let start,prev;
 for(const n of list){
  if(n===prev)continue;
  if(n!==prev+1){if(start!==undefined)a.push(start===prev?start:start+'–'+prev);start=n}
  prev=n;
 }
 if(start!==undefined)a.push(start===prev?start:start+'–'+prev);
 return a.join('、');
}
export function selectSheets(text,unit,sheets,total){
 const max=unit==='sheet'?sheets.length:total;
 const parts=text.trim().replace(/\s*[-~～—–至]\s*/g,'-').split(/[,，、;；\s]+/);
 if(!text.trim())throw Error('请填写'+(unit==='sheet'?'印张号':'成册页码')+'，例如 1、3-5。');
 if(parts.length>10000)throw Error('分段过多，请合并连续的范围。');
 const ranges=parts.map(v=>{
  const m=v.match(/^(\d+)(?:-(\d+))?$/);
  if(!m)throw Error('请填写整数或连续范围，例如 1、3-5。');
  const a=Number(m[1]),b=Number(m[2]??m[1]);
  if(a<1||b<1||b>max||a>max)throw Error((unit==='sheet'?'印张号':'成册页码')+'应在 1–'+max+' 之间。');
  if(b<a)throw Error('范围起点应小于或等于终点。');
  return [a,b];
 }).sort((a,b)=>a[0]-b[0]);
 const set=new Set();let end=0;
 for(const [a,b] of ranges){
  for(let i=Math.max(end+1,a);i<=b;i++)set.add(i);
  end=Math.max(end,b);
 }
 const indices=[];
 for(let i=0;i<sheets.length;i++)if(unit==='sheet'?set.has(i+1):sheets[i].some(face=>face.some(s=>set.has(s.slot))))indices.push(i);
 return indices;
}
export function faceText(pair){
 return pair.map(p=>p.slot+(p.source?'':' 空白')).join('  |  ');
}
export function recipe(p,size,margin,separate=false){
 const binding=p.binding||'book';
 const [w,h]=sheetSize(size,binding,p.bleed);
 return {binding,size,w,h,duplex:binding==='book'||isDuplex(binding),paper:p.paper,weight:p.weight,bleed:p.bleed||0,
 margin:['two','three'].includes(binding)?margin:0,separate:!!separate};
}
export function instructions(r){
 return [r.w+' × '+r.h+' mm',r.binding==='book'?'横向 · 双面短边翻转':r.duplex?'纵向 · 双面长边翻转':'纵向 · 单面','实际大小'].join(' · ');
}
export function referenceGuard(a,b){
 if(!b)return '旧稿没有纸境 1.4 的印刷参数，请核实材质、克重和翻边。';
 if(['binding','size','w','h','duplex','paper','weight','bleed','margin','separate'].some(k=>a[k]!==b[k]))throw Error('两版的纸张、装订、留边或封面模式不同，请按新设置重新打样。');
 return '';
}
export function jobSheet(j,p,label,name,status){
 const r=recipe(p,j.size,j.margin,structure(j).separate),s=stockSheets(p);
 const lines=['纸境 1.4  ·  印刷工单',name,label+' · 成品 '+j.size+' · '+j.q+' 份',stockText(p),instructions(r),
  '原稿 '+p.n+' 页 · 排版 '+p.total+' 页 · 每份 '+s.length+' 张 · 共 '+s.length*j.q+' 张'+(r.separate?'内页，另印 '+j.q+' 张封面':''),
  '印刷 PDF 只含单份。打印份数设为 '+j.q+'，逐份打印，先打样。'+(r.duplex?'保留空白面，关闭跳过空白页。':''),
  r.binding==='book'?'已拼版，请勿再次开启小册子排版。':r.binding==='sewn'?'按阅读顺序交付，分帖拼版请交由印厂确认。':r.margin?'左侧留边 '+r.margin+' mm。':'',
  ...structureTicket(j), '印前检查 · '+status,'','印张对应表（每份）'];
 s.forEach((faces,i)=>lines.push('第 '+(i+1)+' 张　'+faces.map((pair,n)=>(n?'背面 ':'正面 ')+faceText(pair)).join('　')));
 lines.push('','原稿对应表');
 p.slots.forEach(v=>{const item=j.items[v.source-1];lines.push('成册 '+v.slot+' ← '+(item?item.file+' · '+item.origin+(item.turn?' · 旋转 '+item.turn*90+'°':'')+(item.patches?.length?' · 已修字':''):'自动补白'))});
 return lines.join('\r\n');
}
// Return grid cells containing pixel differences. Positions refer to the proof,
// never to the physical output PDF.
export function differentTiles(a,b,width,height){
 if(a.length!==b.length||a.length!==width*height*4)throw Error('两版画面尺寸不匹配。');
 const step=32,cols=Math.ceil(width/step),rows=Math.ceil(height/step),bits=new Uint8Array(cols*rows);
 for(let y=0,i=0;y<height;y++){
  const offset=Math.floor(y/step)*cols;
  for(let x=0;x<width;x++,i+=4){
   if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])bits[offset+Math.floor(x/step)]=1;
  }
 }
 const runs=[];
 for(let y=0;y<rows;y++){
  for(let x=0;x<cols;x++){
   if(!bits[y*cols+x])continue;
   const start=x;
   while(x+1<cols&&bits[y*cols+x+1])x++;
   runs.push([start*step,y*step,Math.min(width,(x+1)*step)-start*step,Math.min(height-y*step,step)]);
  }
 }
 return runs;
}
export function pageDimensions(v){
 return [trim(v.width*25.4/72),trim(v.height*25.4/72)];
}

