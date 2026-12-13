import {Studio} from './studio.js';
import {tide} from './tide.js';
import {brief} from './intent.js';
import {arrival} from './arrival.js';
let studio,opening,tideSource,flowers;
import {Book} from './book.js';
import {plan,imposed,sizes,examples} from './order.js';
import {sample,painted,loadArt,miniature} from './art.js';
import {icon} from './icons.js';
import {readBook,makeFile,save,rotateSource} from './pdf.js';
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn;
let src,p,book,mode='bound',selected=1,leaf=0,reverse=0,zoom=1,busy=false,operation=0,loading=false,timer,thumbnails=[];
const blank=painted('blank',0,440),zero=n=>String(n).padStart(2,'0');
const face=s=>s.source?src.pages[s.source-1]:blank;
const current=()=>p.slots[selected-1];
const pressPair=()=>imposed(p)[leaf][reverse];
const copies=()=>Math.max(1,Math.min(999,Math.trunc(+$('copies').value)||1));
const size=()=>$('size').value;
const baseName=()=>src.name.replace(/\.pdf$/i,'');
function flash(message,ms=2300){if(studio?.active){studio.say(message);return}clearTimeout(timer);$('notice').textContent=message;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,ms)}
function progress(text){$('progress').textContent=text;$('progress').hidden=!text;loading=!!text}
function action(label,ico,fn,id){const b=document.createElement('button');if(id)b.id=id;b.innerHTML=(ico?icon(ico):'')+label;b.onclick=fn;return b}
function thumb(s,last=false){
 const b=document.createElement('button');b.className=s.kind+(s.slot===p.total?' end':'');b.dataset.slot=s.slot;
 const el=miniature(thumbnails[s.source||0],120);
 const orig=s.source?'原稿 '+s.source:'补入空白页';b.title=`成册 ${s.slot} · ${orig}`;
 const suffix=last?(s.slot===p.total?' 封底':s.source===p.n?' 末页':''):'';
 b.append(el,zero(s.slot)+suffix);b.onclick=()=>go(s.slot,mode==='impose'?'impose':'bound');return b;
}
function usage(){
 const q=copies();$('less').disabled=q<=1;$('more').disabled=q>=999;
 if(!p){$('usage').textContent='每张 '+sizes[size()][2]+' 纸对折成 4 页，导入后计算用纸量。';return}
 $('usage').innerHTML=`每册 <b>${p.total}</b> 页 · ${p.sheets} 张纸　共 <b>${q*p.sheets}</b> 张 ${sizes[size()][2]}`;
}
function setPosition(){
 const s=current(),spread=selected>1&&selected<p.total?Math.floor(selected/2)*2:0;
 $('position').textContent=mode==='impose'?`第 ${leaf+1} / ${p.sheets} 张`:mode==='exploded'?`第 ${selected} / ${p.total} 页`:spread?`${zero(spread)} – ${zero(spread+1)} / ${p.total}`:selected===1?'封面 · 01':'封底 · '+p.total;
 $('mapping').textContent=s.source?`原稿 ${s.source} → 第 ${selected} 页`:`第 ${selected} 页 · 补白`;
 $('prev').disabled=busy||(mode==='impose'?leaf===0:selected===1);$('next').disabled=busy||(mode==='impose'?leaf===p.sheets-1:selected===p.total);
 $('guide').textContent=mode==='impose'?'点纸张翻面　·　虚线为折痕':mode==='exploded'?'点选书页核对　·　拖动滑杆收拢':book?'拖动书页翻页　·　拖动桌面旋转':'平面预览 · 点击缩略图选页';
 const marks=mode==='impose'?pressPair().map(t=>t.slot):[selected];
 for(const b of $('film').children)b.classList.toggle('chosen',marks.includes(+b.dataset.slot));
 const target=$('film').children[selected-1];if(target){const a=target.getBoundingClientRect(),b=$('film').getBoundingClientRect();if(a.right>b.right-5||a.left<b.left+5)$('film').scrollLeft=target.offsetLeft-$('film').children[0].offsetLeft-b.width/2+target.clientWidth/2}
 $('pageEdit').hidden=!src.original||!s.source||mode==='impose'||busy;
 if(!$('pageEdit').hidden){$('rotatePage').querySelector('span').textContent='旋转第 '+s.source+' 页';$('restorePage').hidden=!src.edits.has(s.source)}
 book?.select(selected);
 if(!book){$('flat').replaceChildren(...(mode==='bound'?[s]:p.slots.slice(-Math.min(16,p.total))).map(t=>thumb(t)));$('flat').classList.toggle('single',mode==='bound')}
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
 $('count').textContent=`原稿 ${n} 页 · 补 ${extra} 页`;
 const stripX=$('film').scrollLeft;$('film').replaceChildren(...p.slots.map(s=>thumb(s)));$('film').scrollLeft=stripX;
 $('diagram').replaceChildren(...p.slots.slice(-4).map(s=>thumb(s,true)));
 document.body.classList.toggle('passed',valid&&!busy);
 $('badge').innerHTML=icon(busy?'move':valid?'check':'warn')+(busy?'正在调整':valid?'页序通过':'1 处待处理');
 $('issue').textContent=busy?'正在交换封底与空白页':!valid?'封底将变成空白':fixed?'封底已归位':extra?'已保留空白封底':'无需补白';
 $('reason').innerHTML=busy?`原稿第 ${n} 页与 ${extra} 页空白沿相反方向移动。`:!valid?`骑马钉需要补 <b>${extra} 页空白</b>。直接补在末尾，原稿第 ${n} 页就会留在内页。`:fixed?`已将 ${extra} 页空白移到封底前。<b>原稿第 ${n} 页</b> 现在是成册第 ${total} 页。`:extra?`按当前设置，末尾补 ${extra} 页。原稿第 ${n} 页留在内页，第 ${total} 页为空白封底。`:`正好印满 ${p.sheets} 张对折纸，原稿最后一页即为封底。`;
 const main=$('fix');main.disabled=busy;main.innerHTML=busy?'调整中…':valid?`查看印张拼版 ${icon('rightLong')}`:`将第 ${n} 页移至封底 ${icon('rightLong')}`;
 if(valid&&mode==='impose')main.innerHTML=icon('download')+'导出印刷文件';
 main.onclick=()=>!valid?move(true):mode==='impose'?output():switchMode('impose');
 $('follow').replaceChildren();
 if(!busy){
  if(fixed)$('follow').append(action('撤销修复','undo',()=>move(false),'undo'));
  if(!valid)$('follow').append(action('定位错页','scan',()=>go(n,'exploded'),'locate'));
  else $('follow').append(action('查看封底','book',()=>go(total,'bound'),'seeBack'));
  if(extra&&!valid)$('follow').append(action('预览空白封底','book',()=>go(total,'bound'),'seeBack'));
 }else $('follow').append(action('取消调整','undo',cancelMove,'undo'));
 showPageChecks();$('fit').hidden=!src.fit&&!src.notes;$('fit').textContent=(src.fit?'原稿比例与成品不同，拼版等比居中，留白不裁切。':'')+(src.notes?'检测到批注，拼版不含批注层。':'');
 for(const k of ['protect','amount','export','again','bound','exploded','impose','studioReturn','clearFile'])$(k).disabled=busy;
 if(!book)$('again').hidden=true;usage();tabs();
}
function stopIntro(){book?.stopIntro();$('again').innerHTML=icon('replay')+'<span>重演</span>'}
function load(source,protect=true){
 opening?.stop();studio?.leaveWall();studio?.stop();document.body.classList.remove('empty','cinema','focus');$('notice').hidden=true;
 if(studio?.src&&studio.src!==source)studio.release();
 $('studioReturn').hidden=!book;book?.resize();
 ++operation;busy=false;stopIntro();src=source;thumbnails=[blank,...src.pages].map(c=>miniature(c));p=plan(src.n,false,protect);
 $('protect').checked=protect;$('filename').textContent=src.name;$('filename').title=src.name;$('mobileName').textContent=src.name;
 $('example').innerHTML=(src.demo?'示例':'示例')+icon('down');
 selected=1;mode='bound';leaf=reverse=0;$('film').scrollLeft=0;book?.load(p);if(book)book.s.size=({A4:1.07,A5:1,A6:.82})[size()];settings();
}
function go(slot,target=mode){
 $('notice').hidden=true;
 if(busy)return;stopIntro();const last=mode;mode=target;selected=Math.max(1,Math.min(p.total,slot));
 if(mode==='impose'){
   const list=imposed(p);leaf=list.findIndex(sheet=>sheet.flat().some(s=>s.slot===selected));reverse=Number(!list[leaf][0].some(s=>s.slot===selected));
 }else if(mode==='bound'){
   if(last!=='bound')book?.reset();book?.turn(selected);book?.spread(0,740);
 }else if(last!=='exploded'||(book&&book.s.open<.98)){book?.reset();book?.spread(1,970)}
 if(last!==mode)settings();else tabs();
}
function switchMode(name){
 $('notice').hidden=true;
 if(busy)return;
 if(name==='impose'){leaf=0;reverse=0;selected=1;mode=name;stopIntro();settings()}
 else go(selected,name);
}
function jump(dir){
 $('notice').hidden=true;
 if(busy)return;stopIntro();
 if(mode==='impose'){
   leaf=Math.min(p.sheets-1,Math.max(0,leaf+dir));selected=pressPair()[0].slot;tabs();return;
 }
 if(mode==='exploded')return go(selected+dir);
 const next=Math.floor(selected/2)+dir;
 go(next<=0?1:next>=p.total/2?p.total:next*2);
}
function flip(){reverse=1-reverse;selected=pressPair()[0].slot;tabs()}
function cancelMove(){if(!busy)return;operation++;busy=false;$('protect').checked=p.protect;book?.animate('fix',p.fixed?1:0,300);selected=p.back;settings()}
function move(to){
 if(busy)return;stopIntro();const id=++operation;
 const wasOpen=mode==='exploded'&&book?.s.open>.98;
 mode='exploded';selected=p.back;busy=true;settings();book?.reset();
 const finish=()=>{
   if(operation!==id)return;
   p=plan(src.n,to,$('protect').checked);selected=p.back;busy=false;settings();
   if(!to)flash('已恢复末尾补白',1400);
 };
 if(!book){finish();return}
 book.spread(1,wasOpen?0:920,()=>{if(operation===id)book.move(to?1:0,finish)});
}
function dialog(title,html){$('content').innerHTML=`<h1>${title}</h1>${html}`;$('dialog').showModal()}
function close(){$('dialog').close()}
async function download(kind){
 const source=src,state=p,format=size();
 try{
  progress('正在生成 PDF…');await new Promise(r=>setTimeout(r,35));
  const bytes=await makeFile(source,state,format,kind);
  save(bytes,baseName()+({read:`-阅读版-${state.total}页`,print:`-骑马钉-${sizes[format][2]}双面`,source:'-原稿'})[kind]+'.pdf');
  const live=$('sent');if(live)live.textContent='已生成文件，请在浏览器下载列表中查看。';else flash('PDF 已生成');
 }catch(e){close();flash(`导出失败：${e.message.slice(0,80)}`,6500)}finally{progress('')}
}
function output(){
 if(busy||!src)return;stopIntro();
 if(!p.valid){document.body.classList.remove('focus');go(p.back,'exploded');flash('封底仍为空白。请修复，或关闭“保留末页作封底”。',4300);return}
 const paper=sizes[size()][2],q=copies(),blanks=p.slots.filter(s=>!s.source).map(s=>s.slot).join('、')||'无';
 dialog('确认并导出',`<p id="exportName"></p><div class="row"><span>成品 / 份数</span>${size()} · 左侧骑马钉 · ${q} 份</div><div class="row"><span>每册</span>${p.total} 页 · ${p.sheets} 张 ${paper} 纸</div><div class="row"><span>补空白页位</span>${blanks}</div><div class="row"><span>成册封底</span>${p.slots.at(-1).source?'原稿第 '+p.n+' 页':'空白'}</div><p>拼版已排好每张纸的正反面。选 ${paper} 横向、双面短边翻转，按实际大小打印 ${q} 份。不要再开启小册子排版。先试印一份。</p><button id="printFile" class="orange">${icon('download')}下载双面拼版 · ${paper}</button><button id="readFile" class="sub">${icon('book')}下载阅读版 · 保持原稿尺寸</button><button id="saveTicket" class="sub">${icon('order')}保存工单</button><p id="sent" role="status">${src.notes?'拼版不含批注。':''}两份 PDF 均只排一册，份数记在工单中。</p>`);
 $('exportName').textContent=src.name+(src.edits?.size?' · 已调整 '+src.edits.size+' 页方向':'')+(src.flags?.length?' · 请核对标记页':'');on('readFile',()=>download('read'));on('printFile',()=>download('print'));
 on('saveTicket',()=>{save('\ufeff'+['纸境 · 装订工单',src.name,...Array.from(src.edits||[],([page,edit])=>'原稿第 '+page+' 页顺时针旋转 '+edit.turn*90+'°'),`原稿 ${p.n} 页 / 成册 ${p.total} 页 / ${q} 份`,`${size()} 左侧骑马钉（同纸自封面） / 每册 ${p.sheets} 张 / 共 ${p.sheets*q} 张 ${paper}`,`空白页位：${blanks}；封底：${p.slots.at(-1).source?'原稿 '+p.n:'空白'}`,`拼版 PDF：${paper} 横向，双面短边翻，实际大小；勿再次拼版。`,'',...imposed(p).map((faces,i)=>`纸张 ${i+1}（成册页位，左 | 右）　正 ${faces[0].map(s=>s.slot).join(' | ')}　背 ${faces[1].map(s=>s.slot).join(' | ')}`)].join('\r\n'),baseName()+'-装订工单.txt','text/plain');$('sent').textContent='已生成本次装订工单。'});
}
function correctRotation(reset){
 const page=current().source;if(!src.original||!page||busy||loading)return;
 stopIntro();rotateSource(src,page,reset);thumbnails[page]=miniature(src.pages[page-1]);
 if(studio?.src===src)studio.scene.release();
 if(book){book.load(plan(src.n,false,p.protect));book.s.fix=Number(p.fixed);book.s.turn=Math.floor(selected/2);book.s.open=Number(mode==='exploded');book.s.size=({A4:1.07,A5:1,A6:.82})[size()]}
 settings();flash(reset?'已还原原稿第 '+page+' 页':'已顺时针旋转原稿第 '+page+' 页，导出时生效',1550);
}
function showPageChecks(){
 const list=$('pageChecks');list.replaceChildren();list.hidden=!src.flags?.length;if(list.hidden)return;
 for(const [kind,label] of [['blank','疑似空白'],['landscape','横向页面'],['fit','比例不同']]){
  const pages=src.flags.filter(f=>f.kind===kind);if(!pages.length)continue;
  const row=document.createElement('div'),title=document.createElement('span');title.textContent=label;row.append(title);
  for(const {page} of pages){const b=action('第 '+page+' 页',null,()=>go(p.slots.find(s=>s.source===page).slot,'bound'));b.disabled=busy;row.append(b)}list.append(row);
 }
}
function emptyDesk(){
 ++operation;busy=false;stopIntro();studio?.stop();studio?.leaveWall();document.body.classList.remove('cinema','focus','passed');document.body.classList.add('empty');
 book?.clear();studio?.release();src=p=null;thumbnails=[];tideSource=null;mode='bound';selected=1;
 for(const id of ['film','diagram','flat','labels','out','in','pageChecks','content','reason','issue','filename','fit','position','mapping','mobileName','follow','count','badge','fix','notice'])$(id).replaceChildren();
 $('filename').title='';$('file').value='';$('export').disabled=true;$('studioReturn').hidden=true;$('notice').hidden=true;$('copies').value=1;$('size').value='A5';$('protect').checked=true;usage();opening.play();
}
async function getTide(){return tideSource??=await tide()}
async function sampleOrder(){
 progress('正在准备示例…');try{const data=await getTide();$('size').value='A5';$('copies').value=20;load(data);if(studio)studio.message=brief}
 catch(err){flash(err.message,4000)}finally{progress('')}
}
async function accept(file){
 if(!file||loading)return;if(studio?.active)studio.stop();if($('dialog').open)close();progress('正在读取 PDF…');
 try{
  const data=await readBook(file,progress);const protect=src?true:$('protect').checked;
  if(src){$('copies').value=1;$('size').value='A5'}
  load(data,protect);flash('已导入 '+data.n+' 页 · '+(p.extra?'需补 '+p.extra+' 页':'无需补白'),1850);
 }catch(e){flash(e.message.slice(0,108)||'无法读取文件',6500)}finally{progress('');$('file').value=''}
}
function bind(){
 on('import',()=>$('file').click());$('file').onchange=e=>accept(e.target.files[0]);
 window.addEventListener('dragover',e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))$('drop').hidden=false});
 window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
 window.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;accept(e.dataTransfer.files[0])});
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
 on('again',()=>{if(!book||busy)return;if(book.s.intro<1){stopIntro();return}mode='bound';selected=1;book.tweens={};settings();book.intro();$('again').innerHTML=icon('next')+'<span>跳过</span>'});
 on('plus',()=>book.zoom(zoom+.1));on('minus',()=>book.zoom(zoom-.1));on('reset',()=>book?.reset());on('zoom',()=>book.zoom(1));
 $('amount').oninput=e=>{if(busy)return;stopIntro();const v=+e.target.value/100;const m=v?'exploded':'bound';book.spread(v,0);if(!v)book.turn(selected);if(mode!==m){mode=m;settings()}};
 $('size').onchange=()=>{if(!p)return usage();book?.animate('size',({A4:1.07,A5:1,A6:.82})[size()],460);usage();tabs()};
 for(const [id,k] of [['less',-1],['more',1]])on(id,()=>{$('copies').value=copies()+k;usage()});
 $('copies').oninput=usage;$('copies').onchange=()=>{$('copies').value=copies();usage()};
 $('protect').onchange=()=>{if(!p)return;if(p.fixed&&!$('protect').checked)move(false);else{p=plan(p.n,p.fixed,$('protect').checked);settings()}};
 on('help',()=>dialog('操作帮助','<p>拖入一本 2–64 页、48 MB 以内的普通 PDF。左侧骑马钉、同纸封面，每张对折纸容纳 4 页。</p><p>点右页向后翻，点左页向前翻，或直接拖动纸页。拖动桌面旋转，滚轮缩放。按 F 专注查看，R 复位，← / → 翻页。点击左上角示例可切换页数。</p><p>“拆页”核对阅读顺序，虚线与空白字样不会印出来。“拼版”显示每张纸的正反面。阅读版保留原尺寸；拼版按所选尺寸等比适配，不加出血和爬移补偿。</p><p>有签名、表单或密码的文件请提供普通副本。文件只在本机处理，刷新后清除。</p>'));
 on('close',close);$('dialog').onclick=e=>{if(e.target===$('dialog'))close()};
 document.onkeydown=e=>{if(!src||studio?.active||loading||$('dialog').open||e.target.matches('input,select')||e.ctrlKey||e.metaKey)return;
   if(e.key==='ArrowLeft')jump(-1);if(e.key==='ArrowRight')jump(1);if(e.key.toLowerCase()==='r')book?.reset();if(e.key.toLowerCase()==='f')$('wide').click();if(e.key==='Escape'){stopIntro();document.body.classList.remove('focus')}
 };
}
async function start(){
 bind();usage();opening=arrival($('paperFan'));on('reopenFan',()=>opening.play());const el=$('scene');
 if(el.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})){
  book=new Book(el,$('labels'),{face,locked:()=>!src||busy||loading,slot:id=>p.slots.find(s=>s.id===id)?.slot,
    pick:(id,v)=>{if(busy)return;const s=p.slots.find(x=>x.id===id);if(!s)return;if(v>.02){selected=s.slot;setPosition()}else jump(s.slot%2?1:-1)},
    zoom:z=>{zoom=z;$('zoom').textContent=Math.round(z*100)+'%'},
    frame:v=>{$('amount').value=Math.round(v*100);$('amount').style.setProperty('--fill',100*v+'%')},finish:()=>{$('again').innerHTML=icon('replay')+'<span>重演</span>'}
  });
 }else el.hidden=true;

 function change(fixed,protect=p.protect){
   p=plan(src.n,fixed,protect);$('protect').checked=protect;
   if(book){book.s.size=({A4:1.07,A5:1,A6:.82})[size()];book.s.fix=Number(p.fixed);book.s.turn=book.s.open=0;book.tweens={};book.draw()}
   selected=1;mode='bound';settings();
 }

 if(book){
  on('studioReturn',()=>{if(src&&!busy){stopIntro();studio.open()}});
  studio=new Studio({state:()=>({src,p,size:size(),q:copies()}),dialog,close,output,sample:sampleOrder,revise:fixed=>change(fixed),
   work:tab=>{book.resize();stopIntro();if(tab)switchMode(tab);else go(1,'bound')},
   apply:(q,format,protect)=>{$('size').value=format;$('copies').value=q;change(protect&&p.fixed,protect)},
   raw:async()=>{close();progress('正在生成原稿…');try{save(await makeFile(await getTide(),plan(13),'A5','source'),'潮汐-原稿.pdf')}finally{progress('')}}
  });
 }

}
start().catch(e=>{document.body.classList.remove('loading','cinema');$('intro').style.display='grid';$('intro').textContent='打开失败：'+e.message;console.error(e)});
