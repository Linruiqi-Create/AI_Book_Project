import {stockName} from './order.js';
import {stockSheets,locateSlot,plan,sizes} from './order.js';
import {foldingTable} from './fold.js';
import {miniature} from './art.js';
import {makeFile,save} from './pdf.js';
import {icon} from './icons.js';
import {isPunch,printCanvas} from './materials.js';
const $=id=>document.getElementById(id),two=n=>String(n).padStart(2,'0');
export function trace({src,p,selected,face,changes,format,margin,conflicts,filename,labelOf,visit,view,repair,punch}){
 const modal=$('tracer'),duplex=['duplex','glue','sewn'].includes(p.binding),loose=!!p.binding&&!duplex,holes=isPunch(p.binding),stock=stockName(format,p.binding,p.bleed);
 const canCompare=!p.valid||conflicts.length>0;
 let active=selected,state=p,stockMap=stockSheets(p),address,preview=false,saving=false,turned=0,initial=selected;
 const lab=s=>s.source?`第 ${s.slot} 页`:`${s.slot} · 补白`;
 const paper=s=>preview&&holes?printCanvas(src.pages[s.source-1],format,p.binding,12,true):face(s);
 const original=s=>s.source?labelOf(src.items[s.source-1]):'自动补白';
 modal.innerHTML=`<div class="traceBar"><button id="traceBack">${icon('prev')} 工作台</button><b>追页打样</b><span id="traceName"></span><button id="traceClose" aria-label="关闭打样">${icon('close')}</button></div>
 <div class="traceSpace"><div class="proofStage">
 <div class="proofTop"><div><small>纸张定位</small><strong id="traceNumber"></strong></div><div class="proofSwitch" id="traceFaces" ${loose?'hidden':''}><button id="traceFront">正面</button><button id="traceReverse">背面</button></div><button id="traceReset" title="恢复视角">${icon('reset')}</button></div>
 <div class="foldArea"><div id="paperStage"></div><div id="tableHint"></div></div>
 <div class="proofBottom"><div id="foldControl" ${p.binding?'hidden':''}><button id="flatSheet">展开</button><input type="range" id="foldRatio" aria-label="折叠纸张" min="0" max="100" value="0"><button id="foldSheet">对折</button></div><div class="stepStock"><button id="stockPrev" aria-label="上一张纸">${icon('prev')}</button><span id="stockCount"></span><button id="stockNext" aria-label="下一张纸">${icon('next')}</button></div></div>
 </div><section class="tracePanel"><div class="proofIntro"><label for="tracePage">查找${p.binding?'打印':'成册'}页</label><div><input id="tracePage" type="number" min="1" max="${p.total}" required><span>/ ${p.total}</span><button id="goPage">定位 ${icon('rightLong')}</button></div></div>
 <div id="traceSummary"><b id="traceLocation"></b><div id="traceOrigin"></div></div><div id="traceFacesList"></div>
 <div id="traceCompare" ${canCompare?'':'hidden'}><b id="traceIssue"></b><div id="traceText"></div><div class="proofSwitch"><button id="traceBefore">当前排法</button><button id="traceAfter">预看修复</button></div><button id="traceApply" hidden>应用到工作台</button></div>
 <div id="deltaSummary" ${changes?'':'hidden'}><b id="deltaTitle"></b><p id="deltaDesc"></p><button id="deltaJump">定位变化页</button></div>
 <div class="traceOutput"><button id="deltaPrint" hidden></button><button id="tracePrint">${icon('download')}<span></span></button><p id="traceInfo" role="status"></p><button id="traceRead">${icon('scan')} 高清查看选中页</button></div></section></div>
 <div class="paperRail"><div><b>印张</b><small id="traceSpec"></small></div><div id="stockRail"></div></div>`;
 $('traceName').textContent=src.name;$('traceSpec').textContent=stock+' · '+(loose?'单面':'双面');
 modal.showModal();const el=$('paperStage');
 function frame(f,t){
  turned=t>=.5?1:0;$('foldRatio').value=Math.round(f*100);
  $('traceFront').setAttribute('aria-pressed',!turned);$('traceReverse').setAttribute('aria-pressed',!!turned);
  $('foldRatio').style.setProperty('--fold',(f*100)+'%');
  $('tableHint').textContent=table?loose?'拖动画面旋转 · 滚轮缩放':f>.76?'拖动旋转纸张，检查对折后的外侧':'点击纸面选页 · 拖动旋转 · 滚轮缩放':'平面打样 · 选择下方印张';
 }
 const table=foldingTable(el,{face:paper,label:lab,frame,choose:n=>select(n,false)});
 if(!table){$('foldControl').hidden=$('traceReset').hidden=true;el.classList.add('noFold')}
 const flat=t=>{const pair=stockMap[address.sheet][t];el.replaceChildren(...pair.map(s=>{const button=document.createElement('button');button.append(miniature(paper(s),470),lab(s));button.onclick=()=>select(s.slot,false);return button}));frame(0,t)};
 function showFace(side,fold=0,ms=600){
  const s=stockMap[address.sheet][side][Math.min(address.col,loose?0:1)];
  if(address.face!==side){active=s.slot;address=locateSlot(stockMap,active);details()}
  if(table){table.select(active,side);table.pose(fold,side,ms)}else flat(side);
 }
 function rail(){
  const entries=stockMap.map((faces,index)=>{
   const b=document.createElement('button'),stack=document.createElement('span');b.dataset.sheet=index+1;b.classList.toggle('needsPrint',!!changes?.indices.includes(index)&&!preview);
   stack.className='sheetIcon';for(const page of faces[0])stack.append(miniature(paper(page),76));
   b.append(stack,two(index+1));b.title='第 '+(index+1)+' 张 · '+faces.flat().map(lab).join('、');
   b.onclick=()=>jump(index);return b;
  });$('stockRail').replaceChildren(...entries);
 }
 function details(){
  const {sheet,face:side,col}=address,faces=stockMap[sheet],s=state.slots[active-1];
  $('tracePage').value=active;$('traceNumber').textContent=`第 ${two(sheet+1)} 张`;
  $('stockCount').textContent=`${sheet+1} / ${state.sheets} 张`;$('stockPrev').disabled=!sheet;$('stockNext').disabled=sheet===state.sheets-1;
  $('traceLocation').textContent=`第 ${active} 页 → 第 ${sheet+1} 张`+(loose?'':` · ${side?'背面':'正面'}${duplex?'':col?'右侧':'左侧'}`);
  $('traceOrigin').textContent=original(s);$('traceOrigin').title=original(s);
  $('traceFacesList').replaceChildren(...faces.map((pair,b)=>{
   const row=document.createElement('div'),label=document.createElement('span');label.textContent=b?'背面':'正面';row.append(label);
   for(const page of pair){const btn=document.createElement('button');btn.textContent=lab(page);btn.title=original(page);btn.dataset.page=page.slot;btn.classList.toggle('needsPrint',!!changes?.slots.includes(page.slot)&&!preview);btn.setAttribute('aria-pressed',page.slot===active);btn.onclick=()=>select(page.slot,false);row.append(btn)}return row;
  }));
  const selected=$('stockRail').children[sheet];for(const btn of $('stockRail').children)btn.setAttribute('aria-pressed',btn===selected);
  const rail=$('stockRail');rail.scrollLeft=Math.max(0,selected.offsetLeft-rail.firstChild.offsetLeft-(rail.clientWidth-selected.clientWidth)/2);
  if(canCompare){
   $('traceIssue').textContent=holes?(preview?'已预留 12 mm':'孔位可能遮挡图文'):(preview?'末页已放到封底':'封底会留白');
   $('traceText').textContent=holes?`涉及第 ${conflicts.map(x=>x.page).join('、')} 页。孔洞不印刷。`:`原稿第 ${p.n} 页：成册 ${p.n} → ${p.total} 页。${p.extra} 页补白移到封底前。`;
   $('traceBefore').setAttribute('aria-pressed',!preview);$('traceAfter').setAttribute('aria-pressed',preview);$('traceApply').hidden=!preview;
  }
  if(changes){
   const {indices,slots,spec,removed}=changes;
   $('deltaSummary').hidden=preview;
   $('deltaTitle').textContent=spec?'规格改变 · 全部重印':indices.length?`${slots.length} 个页位有变化 · 换 ${indices.length} 张`:'没有需要补印的纸张';
   $('deltaDesc').textContent=(indices.length?'更换第 '+indices.map(i=>i+1).join('、')+' 张。':'')+(removed?`旧版末尾另移除 ${removed} 张。`:'')+(!removed&&!indices.length?'与已印版本一致。':'');
   $('deltaJump').hidden=!slots.length;$('deltaJump').onclick=()=>select(slots[(slots.indexOf(active)+1)%slots.length]);
   $('deltaPrint').hidden=preview||!indices.length;$('deltaPrint').disabled=saving||!p.valid||conflicts.length>0;
   $('deltaPrint').textContent='合并补印 '+indices.length+' 张 · PDF';
  }
  $('tracePrint').disabled=preview||!p.valid||saving||conflicts.length>0;$('tracePrint').querySelector('span').textContent=`仅补印第 ${sheet+1} 张 · PDF`;
  $('traceInfo').textContent=preview?'当前仅预览修复。请先应用到工作台。':!p.valid?'请先确认封底排法，再补印。':conflicts.length?'请先核对孔位风险。':duplex?`${stock} 纵向，双面长边翻转，实际大小。`:loose?`${stock} 单面，实际大小。`:`${stock} 横向，双面短边翻转，实际大小。`;
  $('traceRead').disabled=preview;
 }
 function select(n,reload=true,keep=false){
  active=n;const last=address;address=locateSlot(stockMap,active);details();
  if(!table)return flat(address.face);
  if(reload||last?.sheet!==address.sheet)table.show(stockMap[address.sheet],n,address.face,keep);else table.select(n,address.face);
 }
 function jump(index){if(stockMap[index])select(stockMap[index][turned]?.[0]?.slot||stockMap[index][0][0].slot)}
 function compare(on){
  preview=on;state=on&&!holes?plan(p.n,true):p;stockMap=stockSheets(state);rail();
  const at=holes?conflicts[0].page:state.total;select(at,true,true);
 }
 const close=()=>modal.close();
 $('traceBefore').onclick=()=>compare(false);$('traceAfter').onclick=()=>compare(true);
 $('traceApply').onclick=()=>{close();if(holes){visit(conflicts[0].page);punch()}else repair()};
 $('traceBack').onclick=()=>{close();visit(preview?initial:active)};$('traceClose').onclick=close;
 $('traceRead').onclick=()=>{close();view(active)};
 $('goPage').onclick=()=>{if($('tracePage').reportValidity())select(+$('tracePage').value)};
 $('tracePage').onkeydown=e=>{if(e.key==='Enter')$('goPage').click()};
 $('stockPrev').onclick=()=>jump(address.sheet-1);$('stockNext').onclick=()=>jump(address.sheet+1);
 $('traceReset').onclick=()=>table.reset();$('traceFront').onclick=()=>showFace(0);$('traceReverse').onclick=()=>showFace(1);
 $('flatSheet').onclick=()=>showFace(turned);$('foldSheet').onclick=()=>showFace(turned,.98,940);
 $('foldRatio').oninput=e=>table.pose(+e.target.value/100,turned);
 async function download(indices){
  if(saving||!p.valid||preview||conflicts.length)return;
  const info=$('traceInfo'),list=indices.map(i=>i+1).join('、');saving=true;details();info.textContent='正在生成补印文件…';
  try{
   const bytes=await makeFile(src,p,format,'print',margin,indices);
   save(bytes,`${filename.slice(0,70)}-补印${list.length>60?indices.length+'张':'第'+list+'张'}-${stock}.pdf`);
   info.textContent=`已生成第 ${list} 张 · ${duplex?'双面长边翻转':loose?'单面':'双面短边翻转'}`;
  }catch(e){info.textContent='补印失败：'+e.message.slice(0,70)}finally{
   saving=false;if(info.isConnected){$('tracePrint').disabled=$('deltaPrint').disabled=preview}
  }
 }
 $('tracePrint').onclick=()=>download([address.sheet]);
 $('deltaPrint').onclick=()=>download(changes.indices);
 modal.onkeydown=e=>{e.stopPropagation();if(e.target.matches('input'))return;if(e.key==='ArrowLeft')jump(address.sheet-1);if(e.key==='ArrowRight')jump(address.sheet+1);if(e.key.toLowerCase()==='f'&&!loose)showFace(1-turned)};
 modal.onclose=()=>{table?.dispose();modal.replaceChildren();modal.onkeydown=modal.onclose=null};
 rail();select(active);
}
