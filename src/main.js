import {assistant,preflight} from './assistant.js';
import {editOrder} from './orderDialog.js';
import {tide} from './tide.js';
import {brief} from './intent.js';
import {arrival} from './arrival.js';
let orderMessage='',opening,tideSource,flowers;
import {Book} from './book.js';
import {plan,imposed,sizes,examples,locateSlot,stockSheets} from './order.js';
import {sample,painted,loadArt,miniature} from './art.js';
import {icon} from './icons.js';
import {makeFile,save} from './pdf.js';
import {capturePrint,changedSheets} from './revision.js';
import {trace} from './proof.js';
import {reader} from './reader.js';
import {editor} from './editor.js';
import {correct} from './correct.js';
import {records,compose,newBlank,shifted,revised,fresh,importSet,paperPlan,printCanvas,unsafe,isPunch} from './materials.js';
const past=[],future=[];
let desk,jobs=[],focusJob=0,lastRequest='';
function board(){
 const current={items:src.items,name:src.name,selected,binding:binding(),fixed:p.fixed,protect:$('protect').checked,size:size(),q:copies(),margin:margin(),baseline,orderMessage};
 const all=jobs.slice();all[focusJob]=current;return {jobs:all,focus:focusJob,message:lastRequest};
}
function checkpoint(){past.push(board());if(past.length>24)past.shift();future.length=0}
function useBoard(next,remember=false){
 if(remember)checkpoint();
 if(focusJob!==next.focus)mode='bound';
 jobs=next.jobs;focusJob=next.focus;lastRequest=next.message||'';
 const j=jobs[focusJob];baseline=j.baseline||null;orderMessage=j.orderMessage||'';
 $('filename').textContent=$('filename').title=$('mobileName').textContent=j.name;
 $('size').value=j.size;$('copies').value=j.q;$('margin').value=j.margin;
 restore({...j,src:compose(j.items,j),backId:j.fixed&&j.items.at(-1).id});
}
function delivery(all){desk.delivery(all)}

let baseline=null;
let insertAt=0,proofs=[],conflicts=[],savedBook=false;
const binding=()=>$('binding').value,margin=()=>Number($('margin').value);
const bindName=()=>$('binding').selectedOptions[0].textContent;
const buildPlan=(n,fixed=false,protect=$('protect').checked)=>paperPlan(n,fixed,protect,binding());
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn;
let src,p,book,mode='bound',selected=1,leaf=0,reverse=0,zoom=1,loading=false,timer,thumbnails=[];
const blank=painted('blank',0,440),zero=n=>String(n).padStart(2,'0');
const face=s=>s.source?proofs[s.source-1]:blank;
const current=()=>p.slots[selected-1];
const pressPair=()=>imposed(p)[leaf][reverse];
const copies=()=>Math.max(1,Math.min(999,Math.trunc(+$('copies').value)||1));
const size=()=>$('size').value;
const baseName=()=>src.name.replace(/\.[^.]+$/,'');
function flash(message,ms=2300){clearTimeout(timer);$('notice').textContent=message;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,ms)}
function progress(text){$('progress').textContent=text;$('progress').hidden=!text;loading=!!text}
function action(label,ico,fn,id){const b=document.createElement('button');if(id)b.id=id;b.innerHTML=(ico?icon(ico):'')+label;b.onclick=fn;return b}
function thumb(s,last=false){
 const b=document.createElement('button');b.className=s.kind+(s.slot===p.total?' end':'');b.dataset.slot=s.slot;
 const el=miniature(thumbnails[s.source||0],120);
 b.title=s.source?labelOf(src.items[s.source-1]):'自动补白 · 按装订方式计算';
 if(!last){b.draggable=!!s.source;b.ondragstart=e=>{if(!s.source)return e.preventDefault();e.dataTransfer.setData('application/x-paperverse',String(s.slot));e.dataTransfer.effectAllowed='move'};
 b.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-paperverse')){e.preventDefault();b.classList.add('landing')}};b.ondragleave=()=>b.classList.remove('landing');
 b.ondrop=e=>{b.classList.remove('landing');const from=+e.dataTransfer.getData('application/x-paperverse');if(from){e.stopPropagation();e.preventDefault();reorder(from,s.slot)}}}

 const suffix=last&&!p.binding?(s.slot===p.total?' 封底':s.source===p.n?' 末页':''):'';
 b.append(el,zero(s.slot)+suffix);b.onclick=()=>go(s.slot,last?'bound':mode);b.ondblclick=()=>inspect(s.slot);return b;
}
function stockPreview(){
 if(src)return;
 const [w,h]=sizes[size()];$('stockLabel').textContent=`${size()}    /    ${w} × ${h} mm    ·    ${bindName().split(' · ')[0]}`;
 for(const b of document.querySelectorAll('.emptyChoices button'))b.setAttribute('aria-pressed',b.dataset.type===binding());
 opening?.set?.(binding(),size(),margin());
}
function usage(){
 desk?.draw();stockPreview();
 const q=copies();$('less').disabled=q<=1;$('more').disabled=q>=999;
 const loose=binding()!=='book'||p?.binding;document.querySelector('.toggle').hidden=!!loose;$('punchSetting').hidden=!isPunch(binding());$('mm').textContent=margin()+' mm';
 if(binding()==='duplex'){$('usage').textContent=p?`双面 · 每份 ${p.sheets} 张 · 共 ${q*p.sheets} 张 ${size()}`:`${size()} 双面 · 长边翻转`;return}
 if(loose){$('usage').textContent=p?`单面 · 每份 ${p.n} 页 · 共 ${q*p.sheets} 张 ${size()}`:`单面按原序打印 · ${size()} · 每页一张纸`;return}
 if(!p){$('usage').textContent='每张 '+sizes[size()][2]+' 纸对折成 4 页，导入后计算用纸量。';return}
 $('usage').innerHTML=`每册 <b>${p.total}</b> 页 · ${p.sheets} 张纸　共 <b>${q*p.sheets}</b> 张 ${sizes[size()][2]}`;
}
function setPosition(){
 const s=current(),spread=selected>1&&selected<p.total?Math.floor(selected/2)*2:0;
 $('position').textContent=p.binding?`第 ${selected} / ${p.total} 页`:mode==='impose'?`第 ${leaf+1} / ${p.sheets} 张`:mode==='exploded'?`第 ${selected} / ${p.total} 页`:spread?`${zero(spread)} – ${zero(spread+1)} / ${p.total}`:selected===1?'封面 · 01':'封底 · '+p.total;
 $('prev').disabled=(mode==='impose'?leaf===0:selected===1);$('next').disabled=(mode==='impose'?leaf===p.sheets-1:selected===p.total);
 $('guide').textContent=mode==='impose'?'点纸张翻面　·　虚线为折痕':mode==='exploded'?'双击高清查看 · 空格拖动画布 · 滚轮缩放':p.binding?'点选下方纸页 · 拆页可拖动排序':book?'拖动书页翻页　·　拖动桌面旋转':'平面预览 · 点击缩略图选页';
 const marks=mode==='impose'?pressPair().map(t=>t.slot):[selected];
 for(const b of $('film').children)b.classList.toggle('chosen',marks.includes(+b.dataset.slot));
 const target=$('film').children[selected-1];if(target){const a=target.getBoundingClientRect(),b=$('film').getBoundingClientRect();if(a.right>b.right-5||a.left<b.left+5)$('film').scrollLeft=target.offsetLeft-$('film').children[0].offsetLeft-b.width/2+target.clientWidth/2}
 const address=locateSlot(stockSheets(p),selected);
 if(p.binding==='duplex')$('reason').textContent=`第 ${selected} 页在第 ${address.sheet+1} 张纸的${address.face?'背':'正'}面。`+(p.extra?'末张背面自动留白。':'');
 const d=delta();$('markPrinted').textContent=baseline?'更新已印版本':'标记已印版本';
 $('track').classList.toggle('hasChanges',!!d?.indices.length);$('track').querySelector('b').textContent=d?.indices.length?`追页打样 · ${d.indices.length} 张有变化`:'追页打样';
 $('trackHint').textContent=d?(d.indices.length?'查看差异，合并补印变化的纸张':d.removed?'无新增印张 · 移除 '+d.removed+' 张':'与标记版本一致'):`第 ${selected} 页 → 第 ${address.sheet+1} 张${p.binding&&p.binding!=='duplex'?' · 单面':address.face?'背面':'正面'} · 可单张补印`;
 syncTools();$('pageEdit').hidden=!s.source||mode==='impose';
 if(!$('pageEdit').hidden){$('rotatePage').querySelector('span').textContent='旋转第 '+s.source+' 页';$('restorePage').hidden=!src.edits.has(s.source)}
 $('pageScope').textContent='第 '+selected+' 页';book?.select(selected);
 if(!book){$('flat').replaceChildren(...(mode==='bound'?[s]:p.slots).map(t=>thumb(t)));$('flat').classList.toggle('single',mode==='bound')}
}
function printView(){
 const pair=imposed(p)[leaf];
 for(const [i,id] of ['out','in'].entries()){
   $(id).replaceChildren(...pair[i].map(s=>{const cv=miniature(face(s),650);if(!s.source){const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height)}return cv}));
 }
 $('leaf').classList.toggle('reverse',!!reverse);
 $('flip').innerHTML=icon('turn')+(reverse?'翻到正面':'翻到背面');
 const hint=s=>s.source?`原稿 ${s.source}`:'空白';
 $('pressHint').textContent=`${sizes[size()][2]} 横向  ·  ${reverse?'背面':'正面'}　左 ${hint(pair[reverse][0])}　/　右 ${hint(pair[reverse][1])}`;
}
function tabs(){
 for(const name of ['bound','exploded','impose']){$(name).classList.toggle('active',mode===name);$(name).setAttribute('aria-pressed',mode===name)}
 const press=mode==='impose';$('press').hidden=!press;$('flip').hidden=!press;$('slide').hidden=press||!book;
 $('scene').style.visibility=press?'hidden':'visible';$('labels').hidden=press;$('flat').hidden=!!book||press;
 document.querySelector('.scale').style.visibility=press||!book?'hidden':'visible';
 if(press)printView();setPosition();
}
function settings(){
 const {valid,extra,total,n,fixed}=p;
 $('count').textContent=p.binding==='duplex'?`${p.sheets} 张 · ${p.total} 面`:p.binding?`${n} 页 · 按原序`:`原稿 ${n} 页 · 补 ${extra} 页`;
 const stripX=$('film').scrollLeft;document.querySelector('.legend span').textContent=p.binding?'打印页序':'成册页序';$('film').replaceChildren(...p.slots.map(s=>thumb(s)));$('film').scrollLeft=stripX;
 $('diagram').replaceChildren(...p.slots.slice(-4).map(s=>thumb(s,true)));
 document.body.classList.toggle('passed',valid);
 $('badge').innerHTML=icon(valid?'check':'warn')+(valid?'页序通过':'1 处待处理');
 $('issue').textContent=!valid?'封底将变成空白':fixed?'封底已归位':extra?'已保留空白封底':'无需补白';
 $('reason').innerHTML=!valid?`骑马钉需要补 <b>${extra} 页空白</b>。直接补在末尾，原稿第 ${n} 页就会留在内页。`:fixed?`已将 ${extra} 页空白移到封底前。<b>原稿第 ${n} 页</b> 现在是成册第 ${total} 页。`:extra?`按当前设置，末尾补 ${extra} 页。原稿第 ${n} 页留在内页，第 ${total} 页为空白封底。`:`正好印满 ${p.sheets} 张对折纸，原稿最后一页即为封底。`;
 const main=$('fix');main.innerHTML=valid?`查看印张拼版 ${icon('rightLong')}`:`将第 ${n} 页移至封底 ${icon('rightLong')}`;
 if(valid&&mode==='impose')main.innerHTML=icon('download')+'导出印刷文件';
 main.onclick=()=>!valid?applyCover(true):mode==='impose'?output():switchMode('impose');
 $('follow').replaceChildren();
  if(fixed)$('follow').append(action('撤销修复','undo',()=>applyCover(false),'undo'));
  if(!valid)$('follow').append(action('定位错页','scan',()=>go(n,'exploded'),'locate'));
  else $('follow').append(action('查看封底','book',()=>go(total,'bound'),'seeBack'));
  if(extra&&!valid)$('follow').append(action('预览空白封底','book',()=>go(total,'bound'),'seeBack'));
 const loose=!!p.binding;
 $('impose').hidden=!!loose;$('orderDialog').hidden=loose;$('canvasTools').hidden=!book||mode!=='exploded';
 $('bound').lastChild.textContent=p.binding==='duplex'?'按面':loose?'单页':'成册';$('diagram').hidden=$('follow').hidden=!!loose;
 $('wordTip').hidden=!src.items.some(item=>/\.docx$/i.test(item.file));
 if(loose){
  const punch=isPunch(p.binding);
  $('issue').textContent=conflicts.length?`${conflicts.length} 页可能被打穿`:punch?'打孔预览':'按页打印';
  $('reason').textContent=punch?'左侧孔心距边 6 mm，孔径 6 mm。预览孔位不印刷。'+(conflicts.length?'建议增加留边。':'按留边等比缩放。'):'按当前顺序，每页印一张，单面不补白。';
  $('badge').textContent=conflicts.length?'孔位风险':punch?'孔位已检查':'无需拼版';document.body.classList.toggle('passed',!conflicts.length);
  main.innerHTML=conflicts.length?'留出 12 mm 装订边':'导出单页文件 '+icon('download');main.onclick=()=>{if(!conflicts.length)return output();$('margin').value=12;refreshStock()};
 }
 if(p.binding==='duplex'){
  $('issue').textContent='双面 · 沿长边翻转';$('reason').textContent=`第 ${selected} 页在第 ${Math.ceil(selected/2)} 张纸的${selected%2?'正':'背'}面。`+(extra?'末张背面自动留白。':'');$('badge').textContent='双面就绪';main.innerHTML=icon('print')+' 打印当前任务';main.onclick=()=>delivery(false);
 }
 showPageChecks();$('fit').hidden=!src.fit&&!src.notes;$('fit').textContent=(src.fit?'原稿比例与成品不同，拼版等比居中，留白不裁切。':'')+(src.notes?'检测到批注，拼版不含批注层。':'');
 $('export').disabled=false;usage();tabs();
}
function load(source,protect=true){
 jobs=[];focusJob=0;lastRequest='';desk?.reset();
 past.length=future.length=0;savedBook=false;baseline=null;
 if(!source.items)source=compose(records(source),source);
 if(source.n===1&&binding()==='book')$('binding').value='loose';
 opening?.stop();orderMessage='';document.body.classList.remove('empty','focus');$('notice').hidden=true;
 book?.resize();
 src=source;p=buildPlan(src.n,false,protect);prepareProofs();
 $('protect').checked=protect;$('filename').textContent=src.name;$('filename').title=src.name;$('mobileName').textContent=src.name;
 $('example').innerHTML='示例'+icon('down');
 selected=1;mode='bound';leaf=reverse=0;$('film').scrollLeft=0;book?.load(p);if(book)book.s.size=({A4:1.07,A5:1,A6:.82})[size()];settings();
}
function go(slot,target=mode){
 $('notice').hidden=true;
 const last=mode;mode=target;selected=Math.max(1,Math.min(p.total,slot));
 if(mode==='impose'){
   const list=imposed(p);leaf=list.findIndex(sheet=>sheet.flat().some(s=>s.slot===selected));reverse=Number(!list[leaf][0].some(s=>s.slot===selected));
 }else if(mode==='bound'){
   if(last!=='bound')book?.reset();if(!p.binding)book?.turn(selected);book?.spread(0,740);
 }else if(last!=='exploded'||(book&&book.s.open<.98)){book?.reset();book?.spread(1,970)}
 if(mode==='exploded'&&last===mode)book?.centerSlot(selected);if(last!==mode)settings();else tabs();
}
function switchMode(name){
 $('notice').hidden=true;
 if(name==='impose'){leaf=0;reverse=0;selected=1;mode=name;settings()}
 else go(selected,name);
}
function jump(dir){
 $('notice').hidden=true;
 if(mode==='impose'){
   leaf=Math.min(p.sheets-1,Math.max(0,leaf+dir));selected=pressPair()[0].slot;tabs();return;
 }
 if(mode==='exploded'||p.binding)return go(selected+dir);
 const next=Math.floor(selected/2)+dir;
 go(next<=0?1:next>=p.total/2?p.total:next*2);
}
function flip(){reverse=1-reverse;selected=pressPair()[0].slot;tabs()}
function applyCover(fixed){
 const id=current().id;
 p=plan(src.n,fixed,$('protect').checked);
 // Follow the same content in the book/grid; in imposition keep the physical face in view.
 if(mode!=='impose')selected=p.slots.find(s=>s.id===id).slot;
 book?.applyPlan(p,selected);
 $('notice').hidden=true;
 settings();
}
function dialog(title,html){$('content').innerHTML=`<h1>${title}</h1>${html}`;$('dialog').showModal()}
function close(){$('dialog').close()}
async function download(kind){
 const source=src,state=p,format=size();
 try{
  progress('正在生成 PDF…');await new Promise(r=>setTimeout(r,35));
  const bytes=await makeFile(source,state,format,kind,margin());
  save(bytes,baseName()+({read:`-阅读版-${state.total}页`,print:state.binding?`-${state.binding==='duplex'?'双面':'单页'}-${format}`:`-骑马钉-${sizes[format][2]}双面`,source:'-原稿'})[kind]+'.pdf');
  const live=$('sent');if(live)live.textContent='已生成文件，请在浏览器下载列表中查看。';else flash('PDF 已生成');
 }catch(e){close();flash(`导出失败：${e.message.slice(0,80)}`,6500)}finally{progress('')}
}
function output(){
 if(!src)return;
 if(p.binding)return sheetOutput();
 if(!p.valid){document.body.classList.remove('focus');$('fix').focus();flash('封底仍为空白。请修复，或关闭“保留末页作封底”。',4300);return}
 const paper=sizes[size()][2],q=copies(),blanks=p.slots.filter(s=>!s.source).map(s=>s.slot).join('、')||'无';
 dialog('确认并导出',`<p id="exportName"></p><div class="row"><span>成品 / 份数</span>${size()} · 左侧骑马钉 · ${q} 份</div><div class="row"><span>每册</span>${p.total} 页 · ${p.sheets} 张 ${paper} 纸</div><div class="row"><span>补空白页位</span>${blanks}</div><div class="row"><span>成册封底</span>${p.slots.at(-1).source?'原稿第 '+p.n+' 页':'空白'}</div><p>拼版已排好每张纸的正反面。选 ${paper} 横向、双面短边翻转，按实际大小打印 ${q} 份。不要再开启小册子排版。先试印一份。</p><button id="printFile" class="orange">${icon('download')}下载双面拼版 · ${paper}</button><button id="readFile" class="sub">${icon('book')}下载阅读版 · 按成册页序</button><button id="saveTicket" class="sub">${icon('order')}保存工单</button><p id="sent" role="status">${src.notes?'拼版不含批注。':''}两份 PDF 均只排一册，份数记在工单中。</p>`);
 $('exportName').textContent=src.name+(src.edits?.size?' · 已调整 '+src.edits.size+' 页方向':'')+(src.flags?.length?' · 请核对标记页':'');on('readFile',()=>download('read'));on('printFile',()=>download('print'));
 on('saveTicket',()=>{save('\ufeff'+['纸境 · 装订工单',src.name,...Array.from(src.edits||[],([page,edit])=>'原稿第 '+page+' 页顺时针旋转 '+edit.turn*90+'°'),`原稿 ${p.n} 页 / 成册 ${p.total} 页 / ${q} 份`,`${size()} 左侧骑马钉（同纸自封面） / 每册 ${p.sheets} 张 / 共 ${p.sheets*q} 张 ${paper}`,`空白页位：${blanks}；封底：${p.slots.at(-1).source?'原稿 '+p.n:'空白'}`,`拼版 PDF：${paper} 横向，双面短边翻，实际大小；勿再次拼版。`,'',...src.items.map((v,i)=>'文稿 '+(i+1)+' ← '+labelOf(v)+(v.patches.length?' · 已修字':'')),'',...imposed(p).map((faces,i)=>`纸张 ${i+1}（成册页位，左 | 右）　正 ${faces[0].map(s=>s.slot).join(' | ')}　背 ${faces[1].map(s=>s.slot).join(' | ')}`)].join('\r\n'),baseName()+'-装订工单.txt','text/plain');$('sent').textContent='已生成本次装订工单。'});
}
function labelOf(item){return item.file+(item.manual?'':' · 第 '+item.origin+' 页')+(item.continued?' · 续 '+item.continued:'')+(item.edited?' · 已编辑':'')}
function prepareProofs(){
 conflicts=[];proofs=src.pages.map((cv,i)=>{
  if(!isPunch(p.binding))return cv;
  const risk=unsafe(cv,size(),p.binding,margin());if(risk)conflicts.push({page:i+1});return printCanvas(cv,size(),p.binding,margin(),true,risk);
 });thumbnails=[blank,...proofs].map(c=>miniature(c));
}
function syncTools(){
 const s=current();const at=s.source||0;const item=src.items[at-1];
 $('identity').textContent=item?`选中 ${at} / ${src.n}　·　${labelOf(item)}`:'自动补白 · 选择原稿页即可编辑';
 $('identity').title=$('identity').textContent;
 for(const id of ['movePage','duplicate','removePage','editText'])$(id).disabled=!item;
 $('movePage').disabled||=src.n===1;$('removePage').disabled||=src.n===1;$('duplicate').disabled||=src.n===64;
 $('historyBack').disabled=!past.length;$('historyNext').disabled=!future.length;
 $('bodyEdit').disabled=!item||!(item.manual||item.flow||item.runs?.length);$('bodyEdit').title=$('bodyEdit').disabled?'本页无可读取正文，请使用局部修字':'编辑本页正文、自动续页、另存 Word';$('insert').disabled=src.n===64;$('binding').options[0].disabled=src.n===1;
 $('mapping').textContent=item?`文稿 ${at} → 第 ${selected} 页`:`第 ${selected} 页 · 自动补白`;
}
function snapshot(){return {src,selected,fixed:p.fixed,backId:p.binding?savedBook:p.fixed&&src.items.at(-1).id,protect:$('protect').checked,binding:binding()}}
function restore(state){
 src=state.src;
 $('binding').value=state.binding;$('protect').checked=state.protect;savedBook=state.backId===src.items.at(-1).id?state.backId:false;
 p=buildPlan(src.n,!!savedBook&&state.protect,state.protect);
 selected=Math.min(p.total,Math.max(1,state.selected));if(mode==='impose')mode='exploded';
 prepareProofs();if(book){const view=mode==='exploded'&&book.s.open>.98?{zoom:book.s.zoom,panX:book.s.panX,panY:book.s.panY,hand:book.panTool}:null;book.load(p);book.s.turn=p.binding?0:Math.floor(selected/2);book.s.open=Number(mode==='exploded');if(view){book.zoom(view.zoom);book.pan(view.panX,view.panY);book.setPan(view.hand)}book.s.size=({A4:1.07,A5:1,A6:.82})[size()]}
 settings();
}
function refreshStock(){if(!src)return usage();restore(snapshot())}
function historyStep(redo){const from=redo?future:past;if(!from.length)return;(redo?past:future).push(board());const mark=baseline;const old=focusJob;const next=from.pop();if(next.focus===old&&mark)next.jobs[old]={...next.jobs[old],baseline:mark};useBoard(next);flash(redo?'已重做':'已撤销',1050)}
function commit(items,at,msg){
 if(!items.length||items.length>64)return;
 checkpoint();
 const state=snapshot();state.src=compose(items,src);if(items.length===1&&state.binding==='book')state.binding='loose';
 state.selected=state.fixed&&state.backId===items.at(-1).id&&at===items.length?Math.ceil(at/4)*4:at;
 restore(state);flash(msg,1400);
}
function changePage(item,msg){const at=current().source;if(!at)return;const items=src.items.slice();items[at-1]=item;commit(items,at,msg)}
function delta(){return baseline?changedSheets(baseline,src,p,size(),margin()):null}
function markPrinted(){
 if(!src)return;
 if(!p.valid||conflicts.length){flash('先处理封底或孔位风险，再标记已印版本。');return}
 const d=delta();
 dialog(baseline?'更新已印版本':'标记已印版本',`<p>将当前 ${p.sheets} 张 ${p.binding?size():sizes[size()][2]} 作为补印对照。改字、插删页或调整装订后，纸境会找出要换的整张纸。</p><p>这不会打印文件。对照只保留在本次工作台，关闭或换稿后清除。</p><button id="markConfirm" class="dark">${baseline?'用当前排版更新对照':'确认标记'}</button>`+(d?'<button id="markClear" class="sub">清除对照</button>':''));
 on('markConfirm',()=>{baseline=capturePrint(src,p,size(),margin());close();setPosition();flash('已记录印张，改稿后可按变化补印')});
 if(d)on('markClear',()=>{baseline=null;close();setPosition()});
}
function trackSheet(){
 if(!src||loading||document.querySelector('dialog[open]'))return;
 book?.cancelPick();
 trace({src,p,selected,face,changes:delta(),format:size(),margin:margin(),conflicts,filename:baseName(),labelOf,
  visit:n=>go(n,mode),view:n=>inspect(n),repair:()=>applyCover(true),punch:()=>{$('margin').value=12;refreshStock()}});
}
function inspect(slot){
 if(!src||loading||document.querySelector('dialog[open]'))return;
 book?.cancelPick();
 const visit=n=>{selected=n;if(mode==='impose')go(n);else{if(mode==='bound'&&!p.binding)book?.turn(n);setPosition()}};
 visit(slot);reader({src,p,slot,format:size(),margin:margin(),visit,correct:()=>startCorrection(),write:()=>startBody()});
}
function startBody(run){
 const at=current().source,item=src.items[at-1];if(!item)return;
 book?.cancelPick();
 editor(item,size(),65-src.n,run,items=>{
   const next=src.items.slice();next.splice(at-1,1,...items);commit(next,at,items.length>1?'正文已重排为 '+items.length+' 页':'已应用正文修改，可撤销');
 });
}
function startCorrection(run){
 const item=src.items[current().source-1];if(!item)return;
 book?.cancelPick();correct(item,size(),next=>changePage(next,'已应用修字，可撤销'),run,startBody);
}
function findText(){
 dialog('查找并修字',`<input id="query" type="search" autocomplete="off" placeholder="输入要找的字词" aria-label="查找文稿"><p id="hits" role="status"></p><div id="matches"></div>`);
 const query=$('query'),list=$('matches');
 const show=()=>{
  list.replaceChildren();const key=query.value.trim().toLowerCase();let count=0;
  if(key)for(const s of p.slots){
   const item=src.items[s.source-1];if(!item)continue;
   for(const run of [...(item.runs||[]),...item.patches]){
    const at=run.text.toLowerCase().indexOf(key);if(at<0)continue;
    const x=run.x+run.w/2,y=run.y+run.h/2;
    if(item.patches.slice(item.patches.indexOf(run)+1).some(b=>b.cover&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h))continue;
    count++;if(count>100)continue;
    const b=document.createElement('button'),tag=document.createElement('b'),mark=document.createElement('mark');
    tag.textContent=`第 ${s.slot} 页`;mark.textContent=run.text.slice(at,at+key.length);
    b.append(tag,run.text.slice(Math.max(0,at-11),at),mark,run.text.slice(at+key.length,at+key.length+15));
    b.title=labelOf(item);b.onclick=()=>{close();go(s.slot,'bound');startCorrection(run)};list.append(b);
   }
  }
  $('hits').textContent=!key?'查找文字行和已改内容。扫描件或图片请直接框选修字。':count?`找到 ${count} 处${count>100?'，显示前 100 处':''} · 选择一行进入修字`:'未找到可读取的匹配文字。图片或扫描件可框选修字。';
 };
 query.oninput=show;query.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();list.firstChild?.click()}};show();query.focus();
}
function correctRotation(reset){
 const item=src.items[current().source-1];if(!item||loading)return;
 changePage(revised(item,{turn:reset?0:(item.turn+1)%4}),reset?'已还原方向':'已顺时针旋转 90°');
}
function reorder(from,to){
 if(!p.slots[from-1]?.source||!p.slots[to-1])return;
 const a=p.slots[from-1].source,b=p.slots[to-1].source||src.n;
 if(a===b)return;commit(shifted(src.items,a-1,b-1),b,`第 ${a} 页已移至第 ${b} 页`);
}
function insertItems(items,pos){const next=src.items.slice();next.splice(pos,0,...items);commit(next,pos+1,'已插入 '+items.length+' 页')}
function placeDialog(adding){
 const n=src.n,at=current().source||n;
 dialog(adding?'插入页面':'移动第 '+at+' 页',`<label class="row">${adding?'插入后成为第':'移动后成为第'} <input id="place" type="number" min="1" max="${n+Number(adding)}" value="${adding?at+1:at}"> 页</label><p>${adding?'原有页面顺延。可一次选择多份文件。':'中间的页面自动让位。也可在拆页视图直接拖动。'}</p>`+(adding?'<button id="fileInsert" class="dark">插入文件</button><button class="sub" id="blankInsert">插入空白页</button>':'<button class="dark" id="placeNow">移动到这里</button>'));
 $('place').required=true;
 const choose=fn=>()=>{if(!$('place').reportValidity())return;const v=+$('place').value;close();fn(v)};
 if(adding){on('blankInsert',choose(v=>insertItems([newBlank()],v-1)));on('fileInsert',choose(v=>{insertAt=v-1;$('addFiles').click()}))}
 else on('placeNow',choose(v=>{if(v!==at)commit(shifted(src.items,at-1,v-1),v,'已移动到第 '+v+' 页')}));
}
function sheetOutput(){
 const q=copies(),punch=isPunch(p.binding),info=punch?`左侧 ${p.binding==='two'?2:3} 孔，留边 ${margin()} mm，孔径 6 mm，孔心距左边 6 mm。`:'';
 dialog('确认并导出',`<p id="exportName"></p><div class="row">${bindName()}<b>${size()} · ${q} 份</b></div><div class="row">每份 ${p.sheets} 张<b>共 ${q*p.sheets} 张</b></div><p>${info}${p.binding==='duplex'?'纵向双面，长边翻转，保留所有空白面。':'按当前顺序单面印刷，不补白。'}${punch?'孔位仅用于预览，印刷版保留装订边。':''}</p><p id="sheetWarning"></p><button id="printFile" class="orange">下载印刷版 · ${size()}</button><button id="readFile" class="sub">下载阅读版 · 不加留边</button><button id="saveTicket" class="sub">保存工单</button><p id="sent">PDF 仅排一份，按实际大小打印。</p>`);
 $('exportName').textContent=src.name;$('sheetWarning').textContent=conflicts.length?'孔位可能遮挡：第 '+conflicts.map(x=>x.page).join('、')+' 页。请核对。':'';
 on('readFile',()=>download('read'));on('printFile',()=>download('print'));
 on('saveTicket',()=>save('\ufeff'+[src.name,bindName(),`${size()} · ${q} 份 · 共 ${q*p.sheets} 张`,info,punch?'孔心距顶边：'+(p.binding==='two'?[.32,.68]:[.16,.5,.84]).map(v=>(sizes[size()][1]*v).toFixed(1)).join('、')+' mm':'',...src.items.map((v,i)=>(i+1)+' ← '+labelOf(v))].join('\r\n'),baseName()+'-工单.txt','text/plain'));
}
function showPageChecks(){
 const list=$('pageChecks');list.replaceChildren();list.hidden=!src.flags?.length&&!conflicts.length;preflight(src,n=>go(p.slots.find(s=>s.source===n).slot,'bound'));if(list.hidden)return;
 for(const [kind,label] of [['hole','孔位压字'],['blank','疑似空白'],['landscape','横向页面'],['fit','比例不同']]){
  const pages=kind==='hole'?conflicts:src.flags.filter(f=>f.kind===kind);if(!pages.length)continue;
  const row=document.createElement('div'),title=document.createElement('span');title.textContent=label;row.append(title);
  for(const {page} of pages){const b=action('第 '+page+' 页',null,()=>go(p.slots.find(s=>s.source===page).slot,'bound'));row.append(b)}list.append(row);
 }
}
function emptyDesk(){
 jobs=[];focusJob=0;lastRequest='';desk?.reset();
 orderMessage='';document.body.classList.remove('focus','passed');document.body.classList.add('empty');
 past.length=future.length=0;baseline=null;proofs=[];conflicts=[];savedBook=false;$('binding').options[0].disabled=false;$('binding').value='book';$('margin').value=12;$('wordTip').hidden=true;$('identity').textContent='';$('binding').disabled=false;book?.clear();src=p=null;thumbnails=[];tideSource=null;mode='bound';selected=1;
 for(const id of ['film','diagram','flat','labels','out','in','pageChecks','content','reason','issue','filename','fit','position','mapping','mobileName','follow','count','badge','fix','notice'])$(id).replaceChildren();
 $('filename').title='';$('file').value='';$('export').disabled=true;$('orderDialog').hidden=true;$('notice').hidden=true;$('copies').value=1;$('size').value='A5';$('protect').checked=true;usage();opening.play();
}
async function getTide(){return tideSource??=await tide()}
async function sampleOrder(){
 progress('正在准备示例…');try{const data=await getTide();$('size').value='A5';$('copies').value=20;$('binding').value='book';load(data);orderMessage=brief}
 catch(err){flash(err.message,4000)}finally{progress('')}
}
async function accept(list,pos=null){
 const files=Array.from(list);if(!files.length||loading||document.querySelector('#corrector[open],#reader[open],#writer[open],#tracer[open]'))return;
 if($('dialog').open)close();
 if(files.length===1&&/\.paperverse$/i.test(files[0].name)){await desk.open(files[0]);$('file').value='';return}
 let briefText=$('initialBrief').value;
 progress('正在读取文件…');
 try{
  if(pos===null&&files.length>1){
   const i=files.findIndex(f=>/^(打印要求|老师通知|提交要求|打印说明)\.(txt|md)$/i.test(f.name)&&f.size<64000);
   if(i!==-1)briefText+="\n"+await files.splice(i,1)[0].text();
  }
  const data=await importSet(files,progress,pos===null?64:64-src.n);
  if(pos!==null){insertItems(data.items,pos);return}
  const protect=src?true:$('protect').checked;if(src){$('copies').value=1;$('size').value='A5';$('binding').value='book'}
  load(data,protect);progress('');desk.imported(briefText);if(!briefText.trim())flash('已导入 '+data.n+' 页 · '+(p.extra?'需补 '+p.extra+' 页':'无需补白'),1600);
 }catch(e){flash(e.message.slice(0,108)||'文件读取失败，原文稿已保留',5500)}finally{progress('');$('file').value=$('addFiles').value=''}
}
function bind(){
 desk=assistant({read:board,apply:useBoard,has:()=>!!src,ready:()=>!!src&&!loading,dialog,close,flash,progress,undo:historyStep,inspect:()=>inspect(selected),edit:body=>body?startBody():startCorrection(),output,
  open:data=>{const j=data.jobs[data.focus];$('binding').value=j.binding;load(compose(j.items,j),j.protect);useBoard(data)}
 });
 on('import',()=>$('file').click());$('file').onchange=e=>accept(e.target.files);$('addFiles').onchange=e=>accept(e.target.files,insertAt);
 for(const b of document.querySelectorAll('.emptyChoices button'))b.onclick=()=>{$('binding').value=b.dataset.type;usage()};
 on('markPrinted',markPrinted);on('track',trackSheet);on('panMode',()=>book.setPan(true));on('sortMode',()=>book.setPan(false));on('readPage',()=>inspect(selected));on('bodyEdit',()=>startBody());
 on('historyBack',()=>historyStep(false));on('historyNext',()=>historyStep(true));on('movePage',()=>placeDialog(false));on('insert',()=>placeDialog(true));
 on('duplicate',()=>{const at=current().source;const {id,...data}=src.items[at-1];insertItems([fresh(data)],at)});
 on('removePage',()=>{const at=current().source;commit(src.items.filter((_,i)=>i!==at-1),Math.min(at,src.n-1),'已删除第 '+at+' 页 · 可撤销')});
 on('editText',()=>startCorrection());on('findText',findText);
 $('binding').onchange=()=>{if(!src)return usage();const state=snapshot(),at=current().source||src.n;if(binding()!=='duplex'&&src.items.some(x=>x.coverBlank))state.src=compose(src.items.filter(x=>!x.coverBlank),src);state.selected=binding()==='book'&&state.backId&&at===src.n?Math.ceil(src.n/4)*4:at;mode='bound';restore(state)};
 let previewTimer;
 $('margin').oninput=()=>{stockPreview();$('mm').textContent=margin()+' mm';clearTimeout(previewTimer);previewTimer=setTimeout(()=>{if(src&&isPunch(p.binding)&&!loading)refreshStock()},120)};
 $('margin').onchange=()=>{clearTimeout(previewTimer);refreshStock()};
 window.addEventListener('dragover',e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files')){$('drop').lastChild.textContent=src?'松开以插入到当前页之后':'松开以导入文件';$('drop').hidden=false}});
 window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
 window.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;accept(e.dataTransfer.files,src?(current().source||src.n):null)});
 on('rotatePage',()=>correctRotation(false));on('restorePage',()=>correctRotation(true));
 on('pickFile',()=>$('file').click());on('clearFile',emptyDesk);
 on('trySample',()=>$('example').click());
 on('example',()=>{dialog('选择示例文件','<p>示例会替换当前工作台内容，原文件不会改变。</p><button class="dark" id="tryTide">《潮汐》 · 13 页 · 20 本示例订单</button><p>《花事》 · 选择原稿页数</p><div class="examples" id="examples"></div><button class="sub" id="raw">下载《花事》13 页原稿</button>');
  on('tryTide',()=>{close();sampleOrder()});
  const flower=async(n,download=false)=>{close();progress('正在准备示例…');try{await (flowers??=loadArt());const data=sample(n);if(download)save(await makeFile(data,plan(n),'A5','source'),'花事-原稿.pdf');else{$('copies').value=1;$('size').value='A5';load(data)}}finally{progress('')}};
  for(const n of examples)$('examples').append(action(n+' 页','',()=>flower(n)));on('raw',()=>flower(13,true));});
 on('export',output);on('prev',()=>jump(-1));on('next',()=>jump(1));on('leaf',flip);on('flip',flip);
 for(const name of ['impose','exploded','bound'])on(name,()=>switchMode(name));
 on('wide',()=>{document.body.classList.toggle('focus');$('wide').title=document.body.classList.contains('focus')?'退出专注预览':'专注预览'});
 on('plus',()=>book.zoom(zoom+.1));on('minus',()=>book.zoom(zoom-.1));on('reset',()=>book?.reset());on('zoom',()=>book.zoom(1));
 $('amount').oninput=e=>{const v=+e.target.value/100;const m=v?'exploded':'bound';book.spread(v,0);if(!v&&!p.binding)book.turn(selected);if(mode!==m){mode=m;settings()}};
 $('size').onchange=()=>{if(!p)return usage();if(p.binding)return refreshStock();book?.animate('size',({A4:1.07,A5:1,A6:.82})[size()],460);usage();tabs()};
 for(const [id,k] of [['less',-1],['more',1]])on(id,()=>{$('copies').value=copies()+k;usage()});
 $('copies').oninput=usage;$('copies').onchange=()=>{$('copies').value=copies();usage()};
 $('protect').onchange=()=>{if(p&&!p.binding)applyCover(p.fixed&&$('protect').checked)};
 on('help',()=>dialog('纸境 · 打印助手','<p>输入「A4 双面三份，封面背面留白，评分表单独印一张」。回车使用本地规则。复杂要求点「AI 整理」，可复制给豆包再粘回排法，或在本机配置后按次发送给方舟。发送要求与材料简称前请删去隐私信息。暂不识别通知截图。选中页后可输入「这页单独印两份」「这页旋转 90 度」等。右侧打印整单已包含份数，系统选择 1 份；顶部导出只生成当前任务一份。保存工程会包含原始材料，请妥善保管。</p><p>一次选择多份 PDF、DOCX、图片或 TXT，按选择器返回顺序合并。总页数 1–64，单次不超过 48 MB。DOCX 正文重新排版，复杂样式请先转 PDF。</p><p>印完后点击「标记已印版本」，改稿后可在「追页打样」合并补印。按 T 找到本页所在的纸张。双击页面高清查看，可并排对照相邻页。骑马钉的透纸功能将背面镜像叠在纸上，滑动调整显影强度。拆页视图滚轮放大后自动进入平移，点排序恢复拖页。空格拖动也可平移，R 复位。插页可以指定位置。拖入新文件会插在选中页后，顶部换整稿会替换所有任务。材料 · 替换可保留其他文件。自动补白由装订方式决定。</p><p>正文编辑会重新换行，可另存为 Word。复杂 PDF 请用局部修字保留版式。Ctrl+F 查找文稿中的可读取文字，选择结果直接修字。图片和扫描件请用修字框选区域。修字页按图像输出。Ctrl+Z 撤销、Ctrl+Y 重做，Delete 删页。关闭或刷新清空当前工作。</p><p>骑马钉按四的倍数补白。双面散页用长边翻转，骑马钉用短边翻转。打孔与单面散页按原顺序印刷。打孔仅为位置预览，不会打印孔洞。请先试印一份。</p>'));
 on('close',close);$('dialog').onclick=e=>{if(e.target===$('dialog'))close()};
 document.onkeydown=e=>{if(!src||loading||document.querySelector('dialog[open]')||e.target.matches('input,select,textarea'))return;
   if(e.ctrlKey||e.metaKey){const k=e.key.toLowerCase();if(k==='f'){e.preventDefault();findText();return}if(k==='z'||k==='y'){e.preventDefault();historyStep(k==='y'||e.shiftKey)}return}
   if(e.key==='Enter'&&!e.target.closest('button'))inspect(selected);if(e.key.toLowerCase()==='t')trackSheet();if(e.key==='Delete')$('removePage').click();
   if(e.key==='ArrowLeft')jump(-1);if(e.key==='ArrowRight')jump(1);if(e.key.toLowerCase()==='r')book?.reset();if(e.key.toLowerCase()==='f')$('wide').click();if(e.key==='Escape'){document.body.classList.remove('focus')}
 };
}
async function start(){
 bind();usage();opening=arrival($('paperFan'));stockPreview();on('reopenFan',()=>opening.play());const el=$('scene');
 if(el.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})){
  book=new Book(el,$('labels'),{face,locked:()=>!src||loading||!!document.querySelector('dialog[open]'),
    tool:v=>{for(const [id,active] of [['panMode',v],['sortMode',!v]])$(id).setAttribute('aria-pressed',active)},
    inspect:id=>{const s=p.slots.find(t=>t.id===id);if(s)inspect(p.binding&&mode==='bound'?selected:s.slot)},slot:id=>p.slots.find(s=>s.id===id)?.slot,
    reorder,hover:(a,b)=>{const el=$('dragLabel');el.hidden=!a;if(a)el.textContent='第 '+a+' 页  →  '+(p.slots[b-1].source?'第 '+b+' 页':'移到末尾')},
    pick:(id,v)=>{const s=p.slots.find(x=>x.id===id);if(!s)return;if(p.binding||v>.02){if(p.binding&&v<.02)return;selected=s.slot;setPosition()}else jump(s.slot%2?1:-1)},
    zoom:z=>{zoom=z;$('zoom').textContent=Math.round(z*100)+'%'},
    frame:v=>{$('amount').value=Math.round(v*100);$('amount').style.setProperty('--fill',100*v+'%')}
  });
 }else el.hidden=true;

 on('orderDialog',()=>{
  if(!src||p.binding||loading)return;
  editOrder({dialog,close,name:src.name,message:orderMessage,size:size(),copies:copies(),protect:p.protect,
   apply:(message,q,format,protect)=>{
    orderMessage=message;$('size').value=format;$('copies').value=q;$('protect').checked=protect;
    book?.animate('size',({A4:1.07,A5:1,A6:.82})[format]);
    applyCover(protect&&p.fixed);
   }
  });
 });
}
start().catch(e=>{document.body.classList.remove('loading');$('intro').style.display='grid';$('intro').textContent='打开失败：'+e.message;console.error(e)});
