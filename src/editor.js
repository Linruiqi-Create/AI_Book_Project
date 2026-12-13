import {flow} from './materials.js';
import {sizes} from './order.js';
import {wordFile} from './word.js';
import {save} from './pdf.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
// For text-first PDFs infer lines from the baseline, then join adjacent body lines.
function paragraphs(item){
 const blocks=item.blocks?.map(b=>({...b}));
 const runs=(item.runs||[]).map(r=>({...r}));
 for(const patch of item.patches){
  const hit=r=>patch.cover&&r.x+r.w/2>=patch.x&&r.x+r.w/2<=patch.x+patch.w&&r.y+r.h/2>=patch.y&&r.y+r.h/2<=patch.y+patch.h;
  const covered=runs.filter(hit);const first=covered[0];
  if(first){covered.forEach(r=>r.text='');first.text=patch.text}
  else if(patch.text){if(blocks)blocks.push({text:patch.text});else runs.push({...patch})}
 }
 if(blocks){for(const [i,part] of blocks.entries())if(!part.image&&runs.some(r=>r.part===i))part.text=runs.filter(r=>r.part===i).map(r=>r.text).join('');return blocks}
 const lines=[];
 for(const r of runs.filter(r=>r.text).sort((a,b)=>a.y-b.y||a.x-b.x)){
  const last=lines.at(-1);if(last&&Math.abs(last.y-r.y)<r.h*.42)last.runs.push(r);else lines.push({y:r.y,runs:[r]});
 }
 const result=[];let prev;
 for(const line of lines){
  const pieces=line.runs.sort((a,b)=>a.x-b.x),first=pieces[0],last=pieces.at(-1);
  const text=pieces.map((r,i)=>((i&&r.x-pieces[i-1].x-pieces[i-1].w>r.size*.2)?' ':'')+r.text).join('');
  const join=prev&&prev.end>item.base.width*.72&&first.y-prev.y<prev.h*1.8&&Math.abs(first.x-prev.x)<first.size*2&&Math.abs(first.size-prev.size)<first.size*.12;
  if(join)result.at(-1).text+=(/[a-z0-9]$/i.test(result.at(-1).text)?' ':'')+text;
  else result.push({text,size:Math.min(64,Math.max(22,first.size/item.base.width*1120)),bold:first.bold});
  prev={...first,end:last.x+last.w};
 }
 return result.length?result:[{text:''}];
}
export function editor(item,format,capacity,initial,apply){
 const modal=$('writer'),px=1120/(sizes[format][0]*72/25.4),blocks=paragraphs(item);
 if(blocks.every(b=>b.image))blocks.push({text:''});
 let active=0,results=[],timer;
 modal.innerHTML=`<div class="writeTop"><button id="writerBack">${icon('prev')} 返回</button><b>正文编辑</b><span id="writeName"></span><button id="docDownload">${icon('download')} 另存 Word</button><button id="writeApply" class="dark">应用修改</button></div>
 <div class="writeBar"><select aria-label="段落字体" id="writeFont"><option value="Microsoft YaHei">微软雅黑</option><option value="SimSun">宋体</option><option value="KaiTi">楷体</option><option>Arial</option><option>Times New Roman</option></select>
 <label><input aria-label="字号" id="writeSize" type="number" step="0.5" min="5" max="36"> 磅</label><button id="writeBold" title="段落加粗"><b>B</b></button><input type="color" title="文字颜色" id="writeColor"><i></i>
 <select id="writeAlign" aria-label="段落对齐"><option value="left">左对齐</option><option value="center">居中</option><option value="right">右对齐</option></select><select id="writeLines" aria-label="行距"><option value="1.25">紧凑行距</option><option value="1.55">常规行距</option><option value="1.95">宽松行距</option></select>
 <button id="addPara">＋ 段落</button><button id="deletePara">删除段落</button></div>
 <div class="writeGrid"><div class="writeMain"><div id="writePaper" aria-label="可编辑正文"></div></div><div class="writeProof"><div><b>打印预览</b><span id="writeStatus"></span></div><div id="writePages"></div></div></div>
 <div class="writeFoot"><span id="writeHint"></span><span id="wordCount"></span></div>`;
 const paper=$('writePaper'),pages=$('writePages'),status=$('writeStatus');
 $('writeName').textContent=item.file+' · 第 '+item.origin+' 页';
 $('writeHint').textContent=item.original?'仅转换本页可读取文字，图形和原版式不会保留。请核对打印预览，或另存 Word。':item.patches.length?'已尝试合并局部修字，请核对本页内容。':'编辑当前页 · 超出纸面自动续页，后面的原稿顺延。';
 function proof(){
  clearTimeout(timer);results=[];pages.replaceChildren();
  try{results=flow(blocks,item.file,capacity);for(const [i,r] of results.entries()){
   const fig=document.createElement('figure'),cap=document.createElement('figcaption');cap.textContent=format+'   /   '+(i+1);fig.append(r.base,cap);pages.append(fig);
  }status.textContent=results.length+' 页';$('wordCount').textContent=blocks.reduce((n,b)=>n+(b.text?.length||0),0)+' 字';
  }catch(e){status.textContent=e.message}
  $('writeApply').disabled=!results.length;$('docDownload').disabled=!results.length;
 }
 function style(b,el){el.style.cssText=`font-size:${(b.size||30)*.56}px;line-height:${b.leading||1.55};font-family:"${b.font||'Microsoft YaHei'}";text-align:${b.align||'left'};color:${b.ink||'#20202a'};font-weight:${b.bold?700:400}`}
 function select(i){
  active=i;const b=blocks[i];for(const x of paper.children)x.classList.toggle('current',x===paper.children[i]);
  $('writeSize').value=Math.round(b.size/px*2)/2;$('writeFont').value=b.font||'Microsoft YaHei';$('writeColor').value=b.ink||'#20202a';$('writeBold').setAttribute('aria-pressed',!!b.bold);$('writeAlign').value=b.align||'left';$('writeLines').value=b.leading||1.55;
 }
 function update(){clearTimeout(timer);timer=setTimeout(proof,95)}
 function populate(index){
  paper.replaceChildren();blocks.forEach((b,i)=>{
   if(b.image){const cv=document.createElement('canvas');cv.width=b.image.width;cv.height=b.image.height;cv.getContext('2d').drawImage(b.image,0,0);cv.style.width=b.width/8.96+'%';paper.append(cv);return}
   const el=document.createElement('textarea');el.rows=1;el.setAttribute('aria-label','第 '+(i+1)+' 段');el.value=b.text;el.spellcheck=false;
   b.size=b.size||(b.title?47:30);b.bold=!!(b.title||b.bold);b.title=false;
   el.onfocus=()=>select(i);el.oninput=()=>{b.text=el.value;update()};style(b,el);paper.append(el);
  });
  if(!blocks[index]||blocks[index].image)index=blocks.findIndex(b=>!b.image);
  select(index);paper.children[index].focus();proof();
 }
 for(const [id,prop,parse] of [['writeColor','ink',String],['writeFont','font',String],['writeSize','size',v=>Math.min(36,Math.max(5,+v))*px],['writeAlign','align',String],['writeLines','leading',Number]])$(id).oninput=()=>{
   if(!$(id).value)return;const b=blocks[active];b[prop]=parse($(id).value);style(b,paper.children[active]);update();
 };
 $('writeBold').onclick=()=>{const b=blocks[active];b.bold=!b.bold;style(b,paper.children[active]);select(active);update()};
 $('addPara').onclick=()=>{blocks.splice(active+1,0,{text:''});populate(active+1)};
 $('deletePara').onclick=()=>{blocks.splice(active,1);if(blocks.every(b=>b.image))blocks.push({text:''});populate(active)};
 $('writerBack').onclick=()=>modal.close();
 $('docDownload').onclick=()=>{proof();if(results.length)save(wordFile(blocks,format),item.file.replace(/\.[^.]+$/,'')+'-第'+item.origin+'页-正文.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document')};
 $('writeApply').onclick=()=>{proof();if(!results.length)return;
   const next=results.map((r,i)=>({...r,id:i?r.id:item.id,turn:item.turn,origin:item.origin,continued:i,edited:true}));modal.close();apply(next);
 };
 modal.onkeydown=e=>{e.stopPropagation();if((e.ctrlKey||e.metaKey)&&e.key==='Enter')$('writeApply').click()};
 modal.onclose=()=>{clearTimeout(timer);modal.onkeydown=modal.onclose=null;modal.replaceChildren()};modal.showModal();
 const index=initial?.part??blocks.findIndex(b=>initial?.text&&b.text?.includes(initial.text));populate(Math.max(0,index));
 if(initial?.text){const el=paper.children[active],i=el.value.indexOf(initial.text);if(i>=0)el.setSelectionRange(i,i+initial.text.length)}
}
