import {aiDialog} from './aiDialog.js';
import {numberOf} from './intent.js';
import {propose,stats,layout,files,replaceFile} from './planner.js';
import {archive,unarchive} from './project.js';
import {runInfo,packet,systemPrint} from './dispatch.js';
import {importSet,unsafe,isPunch} from './materials.js';
import {save} from './pdf.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
function node(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el}
function button(text,fn,cls){const b=node('button',text,cls);b.type='button';b.onclick=fn;return b}
function taskName(j){const list=files(j);return !list.length?'空白文稿':list.length===1?list[0].replace(/\.[^.]+$/,''):list.some(x=>/正文|报告/.test(x))&&list.some(x=>/封面/.test(x))?'报告正文与封面':`合并文稿 · ${list.length} 份材料`}
const tally=jobs=>jobs.reduce((a,j)=>a+stats(j).count,0);
const fingerprints=new WeakMap();
function fingerprint(cv){
 if(fingerprints.has(cv))return fingerprints.get(cv);
 const c=document.createElement('canvas');c.width=80;c.height=112;const ctx=c.getContext('2d');ctx.drawImage(cv,0,0,80,112);
 let hash=17,dark=0;const d=ctx.getImageData(0,0,80,112).data;
 for(let i=0;i<d.length;i+=4){hash=Math.imul(hash^d[i]^d[i+1]<<8^d[i+2]<<16,16777619);if(d[i]<235)dark++}
 const key=dark>15?hash:null;fingerprints.set(cv,key);return key;
}
export function preflight(src,locate){
 const checks=$('pageChecks'),seen=new Map();let count=0;
 const flag=(label,i)=>{if(count++>=10)return;const row=node('div');row.append(node('span',label),button('第 '+(i+1)+' 页',()=>locate(i+1)));checks.append(row);checks.hidden=false};
 src.items.forEach((r,i)=>{
  if(r.manual)return;
  const key=fingerprint(src.pages[i]);if(key!==null){if(seen.has(key))flag('与第 '+seen.get(key)+' 页相似',i);else seen.set(key,i+1)}
  if(!r.patches.length){const text=(r.runs||[]).map(t=>t.text).join('\n');if(/(?:姓名|学号|班级|日期)\s*[:：]\s*(?:_{2,}|[Xx×]{2,}|$)|请在此填写|待填写|\{\{.+?\}\}/m.test(text))flag('可能有未填项',i)}
 });
}
export function assistant(api){
 const {read,apply,dialog,close,flash,progress}=api;
 const bar=$('request'),start=$('initialBrief');
 let replaceTarget=null;
 function status(text){$('assistantError').textContent=text;$('assistantError').hidden=!text}
 function rows(root,jobs){
  for(const [i,j] of jobs.entries()){
   const row=node('div',null,'jobRow'),detail=node('div');row.append(node('span',String(i+1).padStart(2,'0')),detail);
   detail.append(node('b',taskName(j)),node('small',files(j).join(' ＋ ')),node('p',stats(j).label));
   const blank=j.items.findIndex(r=>r.coverBlank);if(blank>=0)detail.append(node('small',`第 ${blank+1} 面留白 · 封面单独占纸`));
   root.append(row);
  }
 }
 function preview(result,revise){
  const {jobs,notes,review}=result;
  dialog('核对排法',`<div id="proposal"><div class="sumLine"><b id="sumText"></b><small>应用后可撤销</small></div><div id="planJobs"></div><div id="planNotes"></div><div id="pending"></div><label id="reviewCheck" hidden><input id="reviewed" type="checkbox"> 我会另行处理以上待确认项</label><button class="dark" id="applyPlan">应用到工作台</button><button class="sub" id="reviseRequest">修改要求</button></div>`);
  $('sumText').textContent=`${jobs.length} 项任务 · 共 ${tally(jobs)} 张纸`;
  if(result.source){
   $('proposal').prepend(node('div',result.source+'　·　用纸 '+result.before+' → '+result.after+' 张','aiSummary'),node('div',result.message,'aiQuote'));
  }
  rows($('planJobs'),jobs);
  for(const n of notes)$('planNotes').append(node('div','✓  '+n));
  if(review.length){
   $('pending').append(node('b','没有自动完成'));for(const r of review)$('pending').append(node('div',r));
   $('reviewCheck').hidden=false;$('applyPlan').disabled=true;$('reviewed').onchange=e=>$('applyPlan').disabled=!e.target.checked;
  }
  $('reviseRequest').onclick=revise||(()=>{close();bar.focus()});
  if(!revise&&bar.value.trim())$('proposal').append(button('让 AI 重新整理',openAIPlan,'sub'));
  $('applyPlan').onclick=()=>{close();apply(result,true);bar.value='';status('');flash(`已整理 ${jobs.length} 项 · 共 ${tally(jobs)} 张纸，可撤销`,2700)};
 }
 function submit(){
  if(!api.ready())return;status('');const board=read(),text=bar.value.trim();
  if(!text)return examples();
  if(/怎么印|怎么打|帮我选|省纸|比较方案/.test(text))return compareLayouts();
  if(/^(撤销|撤回|上一步|重做)$/.test(text)){api.undo(text==='重做');bar.value='';return}
  if(/^(?:(?:单独)?(?:打印|印)(?:这页|这一页|当前页)|(?:这页|这一页|当前页)(?:单独)?(?:打印|印))(?:[一二三四五六七八九十百两0-9]+(?:张|份))?[。！!]?$/u.test(text)){
   const j=board.jobs[board.focus],at=layout(j).slots[j.selected-1].source;
   if(!at)return status('请选中有内容的文稿页。');
   const q=text.match(/([一二三四五六七八九十百两0-9]+)(?:张|份)/);
   const copies=q?numberOf(q[1]):1;if(!(copies>0&&copies<=999))return status('请输入 1–999 份。');
   delivery(false,{...j,items:[j.items[at-1]],name:`第 ${j.selected} 页`,q:copies,binding:'loose',fixed:false,selected:1});return;
  }
  if(/^(预览|放大|高清|看一下)(这页|本页)?$/.test(text)){bar.value='';api.inspect();return}
  if(/^(打印|打印全部|确认打印|导出整单)$/.test(text)){bar.value='';delivery(true);return}
  if(/^(修字|改错字|修改这页|编辑正文)$/.test(text)){bar.value='';api.edit(text==='编辑正文');return}
  try{
   const result=propose(text,board.jobs,board.focus);
   const simple=/^(?:改成|改为)?[一二三四五六七八九十百两0-9]+份$|^(?:这页|这一页|当前页|第[一二三四五六七八九十0-9]+页)(?:旋转|移到|放到|后面加|前面加)/.test(text);
   if(simple&&!result.review.length&&result.jobs.length===board.jobs.length&&!/[，,。；;\n]/.test(text)){
    apply(result,true);bar.value='';flash((result.notes[0]||stats(result.jobs[result.focus]).label)+' · 可撤销');return;
   }
   preview(result);
  }catch(e){status(e.message)}
 }
 function compareLayouts(){
  const state=read(),j=state.jobs[state.focus];
  dialog('这份材料怎样印？','<p>比较当前任务的用纸量和成品大小。选中方案先预览排法，不会自动打印。</p><div id="layoutChoices"></div>');
  const choices=[['A4 单面','适合填写、签字，每页单独一张。'],['A4 双面','保留大字，沿长边翻页。']];
  if(j.items.length>1)choices.push(['A5 骑马钉','适合随身翻阅，A4 对折，文字会缩小。']);
  for(const [cmd,hint] of choices){
   const result=propose(cmd,state.jobs,state.focus),candidate=result.jobs[state.focus],plan=layout(candidate);
   const b=button('',()=>{close();bar.value=cmd;preview(result)});
   b.append(node('b',cmd+'　·　'+stats(candidate).count+' 张纸'),node('small',hint+(plan.extra?' 需补 '+plan.extra+' 面空白。':'')));
   $('layoutChoices').append(b);
  }
 }
 function examples(){
  const board=read();dialog('试着这样说','<p>按当前任务和选中页理解要求。点一句放入指令栏，可继续修改。支持中文常用说法。</p><div id="phrases"></div>');
  const prompts=['帮我选个省纸的方案','这页单独印两份','A4 双面，封面背面留白，打印三份','改成两份','这页后面加一页空白','把这页放到最前面','这页旋转 90 度','复制这页','删除这页','撤销'];
  if(board.message)prompts.unshift(board.message);
  if(files(board.jobs[board.focus]).length>1)prompts.unshift(files(board.jobs[board.focus]).at(-1)+' 单独印一份');
  for(const s of prompts)$('phrases').append(button(s,()=>{bar.value=s;status('');close();bar.focus()},'sub'));
 }
 function draw(){
  const section=$('tasks');if(!api.has()){section.hidden=true;bar.value='';status('');return}
  const {jobs,focus}=read();section.hidden=false;
  $('fix').title=jobs.length>1?'只处理当前任务':'';
  $('jobSummary').textContent=`${jobs.length} 项任务 · 共 ${tally(jobs)} 张`;if(jobs.some(j=>j.cover?.separate&&['glue','book','sewn'].includes(j.binding)))$('jobSummary').textContent+='（不含封面）';const tabs=$('jobTabs');tabs.replaceChildren();
  for(const [i,j] of jobs.entries()){
   const tab=button('',()=>{if(i!==focus){status('');apply({...read(),focus:i},false)}});tab.setAttribute('aria-pressed',i===focus);tab.dataset.job=i;
   tab.append(node('b',taskName(j)),node('small',`${j.q} 份 · ${stats(j).count} 张`));tabs.append(tab);
  }
  $('taskFiles').textContent=`材料 ${files(jobs[focus]).length} · 替换`;
  $('taskFiles').disabled=!files(jobs[focus]).length;
  $('runAll').textContent=jobs.length>1?'打印整单':'打印';
 }
 function materials(){
  const {jobs,focus}=read(),j=jobs[focus];
  dialog('当前任务的材料','<p>替换会更新这个文件的全部页，保留其他文件、份数和装订设置。可撤销。</p><div id="sourceList"></div>');
  for(const f of files(j)){
   const line=node('div',null,'sourceLine');line.append(node('span',f),button('替换',()=>{replaceTarget=f;$('replacementFile').click()}));
   if(files(j).length>1)line.append(button('单独印',()=>{close();bar.value=f+' 单独印一份';submit()}));$('sourceList').append(line);
  }
 }
 $('replacementFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';const board=read();close();progress('替换材料…');
  try{const data=await importSet([file],progress);const next=replaceFile(board.jobs[board.focus],replaceTarget,data.items);
   board.jobs[board.focus]=next;apply(board,true);flash('已替换 '+replaceTarget+' · 可撤销');
  }catch(e){flash(e.message,5200)}finally{progress('')}
 };
 function delivery(all=true,single=null){
  const state=read(),jobs=single?[single]:all?state.jobs:[state.jobs[state.focus]],info=runInfo(jobs);
  dialog(single?`仅打印第 ${state.jobs[state.focus].selected} 页`:all?'打印整单':'打印当前任务',`<div id="runJobs"></div><p id="runNote"></p><p id="runWarn"></p><button class="dark" id="printNow">${icon('print')} 调起系统打印</button><button class="sub" id="bundlePDF">${icon('download')} 下载按份排好的 PDF</button><button class="sub" id="onePDF">当前任务 · 导出单份 / 工单</button><p id="runState" role="status"></p>`);
  rows($('runJobs'),jobs);$('runNote').textContent=info.reason||`共 ${info.count} 张纸。已按份数排好，系统份数选 1。${info.note}。${info.double?'保留空白面，关闭跳过空白页。':''}`;
  const warnings=[];
  if(jobs.some(j=>j.cover?.separate&&['glue','sewn','book'].includes(j.binding))){
   warnings.push('独立封面需另行导出。这里的张数、系统打印及整单 PDF 仅含内页。');
   $('onePDF').textContent='导出当前任务的封面、内页与工单';
  }
  if(jobs.some(j=>j.binding==='sewn'))warnings.push('锁线胶装按阅读顺序交付，分帖拼版由印厂完成。');
  if(info.double&&jobs.some(j=>!['book','duplex','glue','sewn'].includes(j.binding)))warnings.push('单面任务已补空白背面，整单使用双面。');
  if(jobs.some(j=>isPunch(j.binding)&&j.items.some(x=>unsafe(x.rendered||x.base,j.size,j.binding,j.margin))))warnings.push('有打孔风险，请先检查装订留边。');
  if(jobs.some(j=>j.items.some(r=>r.notes)))warnings.push('印刷版不包含批注层。');
  $('runWarn').textContent=warnings.join(' ');
  $('onePDF').hidden=!!single;
  $('onePDF').onclick=()=>{close();api.output()};
  async function send(print){
   const btn=$('printNow'),pdf=$('bundlePDF'),out=$('runState');btn.disabled=pdf.disabled=true;
   try{const data=await packet(jobs,s=>out.textContent=s);
    if(print){out.textContent='准备打开系统打印窗口…';await systemPrint(data,s=>{out.textContent=s;return out.isConnected&&$('dialog').open});out.textContent='请在系统窗口确认打印参数。若窗口未出现，请下载 PDF 后打印。'}
    else{save(data,'纸境-'+info.stock+'-'+info.count+'张-按份排好.pdf');out.textContent='已生成整单文件，打印份数选 1。'}
   }catch(e){out.textContent=e.message}finally{btn.disabled=pdf.disabled=false}
  }
  $('printNow').disabled=$('bundlePDF').disabled=!!info.reason;$('printNow').onclick=()=>send(true);$('bundlePDF').onclick=()=>send(false);
 }
 async function open(file){
  progress('正在恢复任务…');try{const data=await unarchive(file,progress);api.open(data);flash('已恢复 '+data.jobs.length+' 项任务')}
  catch(e){flash('打开失败：'+e.message.slice(0,100),5000)}finally{progress('')}
 }
 $('compareLayouts').onclick=compareLayouts;
 $('saveWork').onclick=async()=>{const board=read();progress('正在保存工程…');
  try{const data=await archive(board.jobs,board.focus,board.message);save(data,'纸境-'+taskName(board.jobs[0])+'.paperverse','application/json');flash('工程已下载，打开 .paperverse 可继续编辑')}
  catch(e){flash(e.message,5000)}finally{progress('')}
 };
 $('openWork').onclick=()=>$('projectFile').click();$('projectFile').onchange=e=>{const f=e.target.files[0];if(f)open(f);e.target.value=''};
 const openAIPlan=aiDialog(api,preview,submit);
 $('aiAssist').onclick=openAIPlan;
 $('sendRequest').onclick=submit;$('suggest').onclick=examples;$('taskFiles').onclick=materials;$('runAll').onclick=()=>delivery();
 bar.oninput=()=>status('');bar.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}};
 start.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('file').click()}};
 $('readBrief').onclick=()=>$('briefFile').click();$('briefFile').onchange=async e=>{const f=e.target.files[0];if(f&&f.size<=64000)start.value=(await f.text()).slice(0,3000);else flash('请使用 64 KB 以内的要求文本');e.target.value=''};
 return {draw,delivery,open,reset(){start.value=bar.value='';status('')},imported(text){start.value='';bar.value=text;status('');if(text.trim())submit()}};
}
