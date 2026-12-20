import {stockSheets} from './order.js';
import {recipe,selectSheets,spans,faceText,jobSheet,instructions} from './sheets.js';
import {openProof,faceCanvas,comparePrints} from './compare.js';
import {makeFile,save} from './pdf.js';
import {jacketPDF,jacketIssue} from './jacket.js';
import {structure} from './structure.js';
import {summary,report} from './preflight.js';
import {deliveryZip} from './deliveryZip.js';

const $=id=>document.getElementById(id);
const clean=name=>name.replace(/\.[a-z0-9]{1,10}$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,80)||'纸境';
const pause=()=>new Promise(resolve=>setTimeout(resolve,20));
const pretty=indices=>spans(indices.map(i=>i+1));
const template='<div class="reHead"><strong>打样与补印</strong><span id="reName"></span><button id="reClose" aria-label="关闭打样">×</button></div>'+
 '<div class="reGrid"><section class="reLeft"><div class="reBar"><div class="reTabs"><button id="reFront">正面</button><button id="reBack">背面</button></div><button id="reOld" hidden>查看旧稿</button></div>'+
 '<div class="reArt"><canvas id="rePage" aria-label="印张预览"></canvas><span id="reLoad" role="status"></span></div>'+
 '<div class="reLegend" id="reLegend"></div><div class="reNav"><button id="rePrev" aria-label="上一张">‹</button><strong id="reAt"></strong><button id="reNext" aria-label="下一张">›</button></div></section>'+
 '<section class="rePanel"><div class="reTitle"><strong>选择印张</strong><span id="reCount"></span></div>'+
 '<div class="reTabs reModes"><button id="reSlots">按成册页码</button><button id="reSheets">按印张号</button><button id="reCompare">对比旧稿</button></div>'+
 '<div id="reManual"><label for="reRange" id="reHint"></label><input id="reRange" type="text" autocomplete="off" placeholder="例如 1、3-5、8"><div class="reShort"><button id="reCurrent">当前页</button><button id="reFirst">首张打样</button><button id="reAll">全部印张</button></div></div>'+
 '<div id="reAuto" hidden><p>选择上次导出的单份印刷 PDF。请使用相同纸型、方向、装订和印刷面数。</p><input hidden type="file" id="reFile" accept=".pdf,application/pdf"><button id="rePick">选择旧版印刷 PDF</button><p id="reInfo" role="status"></p></div>'+
 '<p id="reError" role="alert"></p><div class="reTitle reLine"><b id="reAmount"></b><small id="reSave"></small></div><div id="reRows"></div>'+
 '<div class="reBottom"><b id="reBinding"></b><p id="reStock"></p><p id="reNote"></p><button id="reDownload">下载所选印张 PDF</button><p id="reStatus" role="status"></p></div></section></div>';

export function reprintDesk(api){
 const dlg=document.createElement('dialog');dlg.id='reprint';dlg.setAttribute('aria-label','打样与补印');dlg.innerHTML=template;document.body.append(dlg);
 let task,serial=0;
 function reset(s){
  if(!s)return;
  s.stale=true;s.current?.close();s.old?.close();
  s.current=s.old=null;
 }
 const live=s=>task===s&&!s.stale&&dlg.open;
 function error(text=''){$('reError').textContent=text}
 function updateButtons(s){
  $('reDownload').disabled=s.busy||!s.ids.length;
  for(const id of ['reSlots','reSheets','reCompare','rePick','reRange','reFirst','reCurrent','reAll'])$(id).disabled=s.busy;
  $('reDownload').textContent=s.ids.length?'下载 '+s.ids.length+' 张印刷 PDF · 单份':'下载所选印张 PDF';
  $('rePrev').disabled=s.busy||s.pos<=0;
  $('reNext').disabled=s.busy||s.pos>=s.ids.length-1;
  $('reFront').disabled=$('reBack').disabled=$('reOld').disabled=s.busy||!s.ids.length;
 }
 function loader(text){$('reLoad').hidden=!text;$('reLoad').textContent=text}
 function clearPreview(){
  serial++;$('rePage').hidden=true;$('rePage').width=1;$('reAt').textContent='尚未选张';
  $('reLegend').textContent='';$('reOld').hidden=true;loader('选择印张后预览');
 }
 function highlight(s){
  const i=s.ids[s.pos],sides=s.r.duplex?2:1,n=i*sides+s.face+1;
  $('reAt').textContent='第 '+(i+1)+' 张 · 共选 '+s.ids.length+' 张';
  $('reFront').setAttribute('aria-pressed',!s.face);$('reBack').setAttribute('aria-pressed',!!s.face);
  const changes=s.mode==='diff'?s.comparison?.changes:null;
  $('reOld').hidden=!changes;$('reOld').textContent=s.viewOld?'返回新版':'查看旧稿';
  $('reLegend').textContent=(changes?(s.viewOld?'旧稿':'新版')+' · ':'')+(s.face?'背面':'正面')+'　'+faceText(s.stock[i][s.face])+(changes?(changes.has(n)?'　橙色为差异区域':'　此面未见差异'):'');
  for(const b of $('reRows').querySelectorAll('button[data-id]'))b.setAttribute('aria-pressed',Number(b.dataset.id)===i);
  updateButtons(s);
 }
 async function render(s){
  if(!s.ids.length){clearPreview();return}
  const seq=++serial,i=s.ids[s.pos],face=s.face,n=i*(s.r.duplex?2:1)+face+1;
  highlight(s);loader('正在绘制印张…');$('rePage').hidden=true;
  try{
   const current=s.mode==='diff'&&s.comparison;
   const proof=current?(s.viewOld?s.old:s.current):await openProof(await makeFile(s.source,s.p,s.job.size,'print',s.job.margin,i));
   const doc=proof.doc;
   let cv;
   try{
    if(!live(s)||seq!==serial)return;
    cv=await faceCanvas(doc,current?n:face+1,1600);
   }finally{if(!current)await proof.close()}
   if(!live(s)||seq!==serial)return;
   const g=cv.getContext('2d');
   g.fillStyle='rgba(251,145,41,.33)';g.strokeStyle='#d76521';g.lineWidth=2;
   for(const [x,y,w,h] of current?.changes?.get(n)||[]){g.fillRect(x,y,w,h);g.strokeRect(x+1,y+1,w-2,h-2)}
   cv.id='rePage';cv.setAttribute('aria-label','第 '+(i+1)+' 张'+(face?'背面':'正面'));$('rePage').replaceWith(cv);loader('');
  }catch(e){if(seq===serial&&live(s))loader('预览失败，'+e.message.slice(0,90))}
 }
 function rows(s){
  const list=$('reRows'),start=Math.floor(s.pos/40)*40;
  list.replaceChildren();
  for(const [k,index] of s.ids.slice(start,start+40).entries()){
   const b=document.createElement('button');b.dataset.id=index;
   const title=document.createElement('b');title.textContent='第 '+(index+1)+' 张';b.append(title);
   for(const [side,face] of s.stock[index].entries()){
    const div=document.createElement('span');
    const changed=s.mode==='diff'&&s.comparison?.changes.has(index*s.stock[index].length+side+1);
    div.textContent=(side?'背 ':'正 ')+faceText(face);div.classList.toggle('changed',!!changed);b.append(div);
   }
   b.onclick=()=>pick(s,start+k);list.append(b);
  }
  for(const [label,at] of [['上一组',start-1],['下一组',start+40]])if(at>=0&&at<s.ids.length){
   const more=document.createElement('button');more.textContent=label;more.onclick=()=>pick(s,at);list.append(more);
  }
 }
 function pick(s,pos,side){
  if(s.busy||!live(s)||pos<0||pos>=s.ids.length)return;
  const refresh=Math.floor(pos/40)!==Math.floor(s.pos/40);
  s.pos=pos;s.viewOld=false;
  const i=s.ids[pos];
  s.face=side??(s.mode==='diff'&&s.r.duplex&&!s.comparison?.changes.has(i*2+1)?1:0);
  if(refresh)rows(s);render(s);
  const chosen=$('reRows').querySelector('[aria-pressed=true]');
  if(chosen){const list=$('reRows');list.scrollTop=chosen.offsetTop-list.clientHeight/2+chosen.offsetHeight/2}
 }
 function selection(s,ids,focus=false){
  s.ids=ids;s.pos=0;s.face=0;s.viewOld=false;
  $('reAmount').textContent='每份 '+ids.length+' 张 · '+ids.length*(s.r.duplex?2:1)+' 面';
  $('reSave').textContent=ids.length?'按 '+s.job.q+' 份计 '+ids.length*s.job.q+' 张':'';
  $('reStatus').textContent='';
  $('reNote').textContent=(s.r.duplex?'整张保留正反两面和空白面。':'按原印张顺序输出。')+(s.r.separate?'独立封面另印。':'')+(s.mode==='diff'?'按长边 1600 像素比对画面，细小差别、专色和工艺需人工确认。':'先试印 1 份，再按实际需求设置份数。');
  rows(s);updateButtons(s);
  if(!ids.length){clearPreview();if(s.mode==='diff')loader(s.comparison?'两版画面未见差异':'选择旧版印刷 PDF 后对比');return}
  const side=focus&&s.r.duplex&&s.stock[ids[0]][1].some(v=>v.slot===s.selected)?1:undefined;
  pick(s,0,side);
 }
 function manual(focus=false){
  const s=task;if(!s||s.mode==='diff'||s.busy)return;
  error();
  try{selection(s,selectSheets($('reRange').value,s.mode,s.stock,s.p.total),focus)}
  catch(e){selection(s,[]);error(e.message)}
 }
 function mode(unit,range){
  const s=task;if(!s||s.busy)return;
  const diff=unit==='diff';s.mode=unit;error();
  for(const [id,k] of [['reSlots','slot'],['reSheets','sheet'],['reCompare','diff']])$(id).setAttribute('aria-pressed',unit===k);
  $('reManual').hidden=diff;$('reAuto').hidden=!diff;
  $('reHint').textContent=unit==='sheet'?'印张号 · 共 '+s.stock.length+' 张':'成册页码 · 共 '+s.p.total+' 页，含自动补白';
  $('reCurrent').textContent=unit==='sheet'?'当前印张':'当前页';
  if(diff)selection(s,s.comparison?.indices||[]);
  else{
   $('reRange').value=range??String(unit==='sheet'?s.at+1:s.selected);
   manual(range==null);
  }
 }
 async function compare(file){
  const s=task;if(!file||!s||s.busy)return;
  error();s.comparison=null;s.old?.close();s.old=null;
  selection(s,[]);s.busy=true;updateButtons(s);
  $('reInfo').textContent='';loader('正在准备新版印刷文件…');
  try{
   if(file.size>256*1024**2)throw Error('旧稿较大，请选择 256 MB 内的单份印刷 PDF。');
   if(!s.current){
    const current=await openProof(await makeFile(s.source,s.p,s.job.size,'print',s.job.margin));
    if(!live(s)){await current.close();return}
    s.current=current;
   }
   const old=await openProof(new Uint8Array(await file.arrayBuffer()));
   if(!live(s)){await old.close();return}
   s.old=old;
   const result=await comparePrints(s.current,old,s.r,(n,total)=>{
    if(!live(s))return false;
    loader('正在比对 · 第 '+n+' / '+total+' 面');return true;
   });
   if(!live(s))return;
   s.busy=false;s.comparison=result;
   const message=result.indices.length?'发现 '+result.changes.size+' 面有变化，共涉及 '+result.indices.length+' 张。':'未发现画面变化，无需下载空文件。';
   $('reInfo').textContent=file.name+'　'+message+result.warning;
   selection(s,result.indices);
  }catch(e){
   if(!live(s))return;
   s.old?.close();s.old=null;error(e.message.slice(0,155));loader('请重新选择旧稿');
  }finally{if(live(s)){s.busy=false;updateButtons(s)}}
 }
 async function download(){
  const s=task;if(!s?.ids.length||s.busy)return;
  s.busy=true;updateButtons(s);const seq=s.ids.slice();
  $('reStatus').textContent='正在生成印刷文件…';
  try{
   const data=await makeFile(s.source,s.p,s.job.size,'print',s.job.margin,seq);
   if(!live(s))return;
   const spec=pretty(seq);
   save(data,clean(s.source.name)+'-补印-'+(spec.length<45?'第'+spec:seq.length)+'张-单份.pdf');
   $('reStatus').textContent='已生成单份 PDF，打印时保留全部页面。';
  }catch(e){if(live(s))error(e.message.slice(0,100))}finally{if(live(s)){s.busy=false;updateButtons(s)}}
 }
 function open(target=null){
  const s=api.read();if(!s||!s.p.valid){api.invalid();return}
  const {p,job,source}=s;
  s.r=recipe(p,job.size,job.margin,structure(job).separate);
  s.stock=stockSheets(p);s.at=Math.max(0,s.stock.findIndex(sheet=>sheet.some(pair=>pair.some(v=>v.slot===s.selected))));
  s.busy=false;s.ids=[];reset(task);task=s;
  $('reName').textContent=source.name;
  $('reCount').textContent='全稿 '+s.stock.length+' 张';$('reBack').hidden=!s.r.duplex;
  $('reBinding').textContent=s.label+' · '+job.size+'　'+job.paper+' '+job.weight+' g/m²';
  $('reStock').textContent=instructions(s.r);$('reInfo').textContent='';$('reFile').value='';
  dlg.showModal();
  if(target&&s.stock[target.index]?.[target.side]){
   s.selected=s.stock[target.index][target.side][0].slot;
   s.at=target.index;mode('sheet');
  }else mode('slot');
  dlg.querySelector('.rePanel').scrollTop=0;
 }
 $('reClose').onclick=()=>dlg.close();
 dlg.onclose=()=>{if(dlg.open)return;reset(task);task=null;clearPreview();$('reRows').replaceChildren()};
 dlg.onkeydown=e=>{if(!task||e.target.matches('input'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(task,task.pos+(e.key==='ArrowLeft'?-1:1))}};
 $('rePrev').onclick=()=>pick(task,task.pos-1);$('reNext').onclick=()=>pick(task,task.pos+1);
 $('reFront').onclick=()=>pick(task,task.pos,0);$('reBack').onclick=()=>pick(task,task.pos,1);
 $('reOld').onclick=()=>{task.viewOld=!task.viewOld;render(task)};
 $('reSlots').onclick=()=>mode('slot');$('reSheets').onclick=()=>mode('sheet');$('reCompare').onclick=()=>mode('diff');
 let debounce;
 $('reRange').oninput=()=>{
  const s=task;clearTimeout(debounce);s.ids=[];serial++;$('reDownload').disabled=true;
  debounce=setTimeout(()=>{if(live(s))manual()},150);
 };$('reFirst').onclick=()=>mode('sheet','1');
 $('reCurrent').onclick=()=>mode(task.mode);
 $('reAll').onclick=()=>mode('sheet','1-'+task.stock.length);
 $('rePick').onclick=()=>$('reFile').click();
 $('reFile').onchange=e=>{const file=e.target.files[0];e.target.value='';compare(file)};
 $('reDownload').onclick=download;
 return {open};
}

export async function packageJob(state,flight,status){
 const {p,job,source,label}=state;
 if(!p.valid)throw Error('请先核对封底。');
 const separate=structure(job).separate;
 if(separate&&jacketIssue(job))throw Error(jacketIssue(job));
 status('正在生成单份印刷 PDF…');await pause();
 const print=await makeFile(source,p,job.size,'print',job.margin);
 const files=[['01-'+(separate?'内页':'全稿')+'-单份印刷版.pdf',print]];
 if(separate){
  status('正在生成独立封面…');await pause();
  files.push(['02-独立封面-单份.pdf',await jacketPDF(job)]);
 }
 status('正在整理工单和检查报告…');await pause();
 const serial=files.length+1;
 files.push(['0'+serial+'-印刷工单.txt',jobSheet(job,p,label,source.name,summary(flight))],
  ['0'+(serial+1)+'-印前检查报告.txt',report(flight,source.name,label)]);
 const zip=deliveryZip(files);
 save(zip,clean(source.name)+'-'+job.size+'-'+job.q+'份-印刷交付包.zip','application/zip');
 return files.length;
}

