import {passPlan,orderText,feedGuide,groupKey,settingsOnly,defaults,runLabel,passPackage,sideName,copyLabel} from './passes.js';
import {proofCard} from './calibrate.js';
import {faceText,instructions} from './sheets.js';
import {makeFile,save} from './pdf.js';
import {openProof,faceCanvas} from './compare.js';
import {stockSheets} from './order.js';

const $=id=>document.getElementById(id);
const markup=`
<section class="spStage">
 <div class="spBar"><strong id="mfCaption"></strong><div class="spTabs" id="mfSides"><button id="mfFront">正面</button><button id="mfBack">背面</button></div></div>
 <div id="mfMat"><div id="mfStack"><div id="mfArrow" aria-hidden="true">↑</div><div id="mfPaper"></div></div><span id="mfLoad" role="status"></span></div>
 <div id="mfFoot"><div id="mfPaging"><button id="mfPrev" aria-label="上一张">‹</button><b id="mfPage"></b><button id="mfNext" aria-label="下一张">›</button></div>
 <div id="mfGuide"></div><div id="mfSequence" aria-label="按打印顺序查看印张"></div></div>
</section>
<section class="spRail">
 <fieldset id="mfForm">
  <div class="spOver" id="mfSpec"></div><h2 id="mfTitle"></h2>
  <div id="mfModes" class="spTabs"><button id="mfTrial">两张试印</button><button id="mfSplit">分面打印</button><button id="mfJam">卡纸续印</button></div>
  <div id="mfNeeded"><p id="mfReason"></p><button class="spMain" id="mfAction"></button></div>
  <div id="mfWork">
   <div id="mfResume">
    <label id="mfKindLabel">中断在哪一步<select id="mfKind"><option value="whole">整张续印 · 自动双面</option><option value="front">手动双面 · 正面中断</option><option value="back">手动双面 · 仅续背面</option></select></label>
    <div class="mfPair"><label><span id="mfCopyLabel"></span><input type="number" min="1" step="1" id="mfCopy"></label>
     <label><span id="mfLastLabel"></span><input type="number" min="0" step="1" id="mfLast" placeholder="尚无合格张填 0"></label></div>
   </div>
   <div id="mfSetup">
    <div class="mfRow"><strong>回纸设置</strong><button id="mfProfiles" aria-expanded="false" aria-controls="mfStorage">纸盒预设</button></div>
    <div id="mfStorage" hidden>
     <div class="mfRow"><select id="mfSaved" aria-label="已保存的纸盒"></select><button id="mfDelete">删除</button></div>
     <div class="mfRow"><input id="mfName" aria-label="打印机及纸盒名称" maxlength="36" placeholder="如 1 号机 · 旁路纸盒"><button id="mfSave">保存</button></div>
     <small>仅在此浏览器按纸张尺寸和方向保存，同名覆盖。</small>
    </div>
    <div class="mfPair">
     <label>空白面<select id="mfUp"><option value="up">朝上</option><option value="down">朝下</option></select></label>
     <label>原正面进纸边<select id="mfEdge"><option value="top">上边先入</option><option value="bottom">下边先入</option><option value="left">左边先入</option><option value="right">右边先入</option></select></label>
     <label>背面进纸顺序<select id="mfOrder"><option value="normal">顺序 · 首张先入</option><option value="reverse">倒序 · 末张先入</option></select></label>
     <label>背面图文<select id="mfTurn"><option value="0">保持方向</option><option value="180">旋转 180°</option></select></label>
    </div>
   </div>
   <div class="spCallout" id="mfSummary" role="status"></div>
   <p id="mfAdvice"></p>
   <label id="mfCheck"><input id="mfOK" type="checkbox"><span id="mfConfirm"></span></label>
   <button id="mfDownload" class="spMain"></button>
   <div id="mfStatus" role="status"></div>
  </div>
 </fieldset>
</section>`;
function readProfiles(key){
 try{
  const data=JSON.parse(localStorage.getItem(key)||'[]');
  return new Map(data.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&x[0].length<=36&&settingsOnly(x[1])));
 }catch{return new Map()}
}
function settings(){
 return {up:$('mfUp').value==='up',edge:$('mfEdge').value,reverse:$('mfOrder').value==='reverse',rotate:$('mfTurn').value==='180'};
}
function apply(p){
 $('mfUp').value=p.up?'up':'down';$('mfEdge').value=p.edge;
 $('mfOrder').value=p.reverse?'reverse':'normal';$('mfTurn').value=p.rotate?'180':'0';
}
const modes={trial:'mfTrial',split:'mfSplit',jam:'mfJam'};
export function createFeed(dialog,api,busy){
 const grid=document.createElement('div');grid.id='feed';grid.className='spGrid';grid.hidden=true;grid.innerHTML=markup;dialog.append(grid);
 let s,mode,plan,part,pos,side,serial=0,cache;
 const live=st=>s===st&&dialog.open&&!st.closed&&!grid.hidden;
 const status=(t='',error=false)=>{$('mfStatus').textContent=t;$('mfStatus').classList.toggle('mfError',error)};
 function profiles(name=''){
  const saved=readProfiles(groupKey(s.r)),list=$('mfSaved');
  list.replaceChildren(new Option('选择已存纸盒',''));
  for(const key of saved.keys())list.add(new Option(key,key));
  list.value=saved.has(name)?name:'';$('mfDelete').disabled=!list.value;
 }
 function storeProfile(remove=false){
  const key=groupKey(s.r),saved=readProfiles(key),name=remove?$('mfSaved').value:$('mfName').value.trim();
  if(!name){status('请先填写打印机和纸盒名称。',true);$('mfName').focus();return}
  if(remove)saved.delete(name);else saved.set(name,settings());
  try{localStorage.setItem(key,JSON.stringify([...saved]))}
  catch{status('浏览器未允许本地保存，当前设置仍可使用。',true);return}
  profiles(remove?'':name);if(remove)$('mfName').value='';
  status(remove?'已删除纸盒预设。':'已在本机保存「'+name+'」。');
 }
 $('mfProfiles').onclick=()=>{
  const panel=$('mfStorage');panel.hidden=!panel.hidden;$('mfProfiles').setAttribute('aria-expanded',!panel.hidden);
 };
 $('mfSaved').onchange=()=>{
  const name=$('mfSaved').value,p=readProfiles(groupKey(s.r)).get(name);
  $('mfDelete').disabled=!p;$('mfName').value=name;
  if(p){apply(p);refresh();status('已加载「'+name+'」，请核对进纸方向。')}
 };
 $('mfSave').onclick=()=>storeProfile();$('mfDelete').onclick=()=>storeProfile(true);
 function clear(text){
  serial++;$('mfPaper').replaceChildren();$('mfStack').hidden=true;$('mfLoad').textContent=text;
 }
 function fit(){
  const mat=$('mfMat'),el=$('mfStack'),cv=$('mfPaper').firstChild;
  if(!cv||el.hidden)return;
  const gap=mat.clientHeight<220?38:74;
  const k=Math.min((mat.clientWidth-gap)/cv.width,(mat.clientHeight-gap)/cv.height);
  if(k>0){el.style.width=cv.width*k+'px';el.style.height=cv.height*k+'px'}
 }
 new ResizeObserver(fit).observe($('mfMat'));
 async function artwork(st,n,back){
  if(mode==='trial')return proofCard(st.r,back,1300,n);
  if(cache?.n===n&&cache[back])return cache[back];
  const {source,p,job}=st.state;
  const bytes=await makeFile(source,p,job.size,'print',job.margin,n-1);
  if(!live(st))return;
  const reader=await openProof(bytes);
  try{return await faceCanvas(reader.doc,back?2:1,1300)}
  finally{await reader.close()}
 }
 async function show(animate=false){
  const st=s,n=part.ids[pos],back=!!side,turn=back&&plan.kind!=='whole'&&settings().rotate;
  const caption=mode==='trial'?'试纸 '+n:'第 '+n+' 张';
  $('mfCaption').textContent=caption+' · '+(back?'背面':'正面')+(turn?' 180°':'');
  $('mfSides').hidden=!s.r.duplex;
  $('mfFront').setAttribute('aria-pressed',!back);$('mfBack').setAttribute('aria-pressed',back);
  $('mfPrev').disabled=pos===0;$('mfNext').disabled=pos===part.ids.length-1;
  $('mfPage').textContent=mode==='trial'?'试纸 0'+n+' / 02':'成册页位　'+faceText(s.stock[n-1][side]);
  const auto=plan.kind==='whole',prefs=settings();
  $('mfGuide').textContent=auto?instructions(s.r):back?'背面 PDF 预览 · '+(turn?'文件已旋转 180°':'保持原方向'):'回纸示意 · '+feedGuide(prefs);
  $('mfStack').dataset.edge=prefs.edge;
  $('mfArrow').hidden=auto||back;
  for(const b of $('mfSequence').children)b.setAttribute('aria-pressed',b.part===part);
  clear('正在准备印张…');const id=serial;
  try{
   const cv=await artwork(st,n,back);
   if(!live(st)||id!==serial||!cv)return;
   if(mode!=='trial'){if(cache?.n!==n)cache={n};cache[back]=cv}
   cv.setAttribute('aria-label',$('mfCaption').textContent);
   cv.style.transform=turn?'rotate(180deg)':'';
   $('mfPaper').replaceChildren(cv);$('mfStack').hidden=false;$('mfLoad').textContent='';fit();
   if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('mfStack').animate([{transform:'perspective(900px) rotateY('+(back?65:-65)+'deg)',opacity:.3},{transform:'none',opacity:1}],{duration:290,easing:'ease-out'});
  }catch(e){if(live(st)&&id===serial)clear('预览失败，请重新核对文稿。'+e.message.slice(0,65))}
 }
 function choose(item){
  part=item;pos=0;side=Number(part.side==='back');show();
 }
 function sequence(preferBack){
  const area=$('mfSequence');area.replaceChildren();
  for(const entry of plan.files){
   const b=document.createElement('button');b.part=entry;
   const strong=document.createElement('b'),seq=document.createElement('span');
   strong.textContent=entry.side==='whole'?copyLabel(entry):sideName(entry.side)+'进纸';
   seq.textContent=orderText(entry.ids);b.append(strong,seq);
   b.onclick=()=>choose(entry);area.append(b);
  }
  choose((preferBack&&plan.files.find(f=>f.side==='back'))||plan.files[0]);
 }
 $('mfPrev').onclick=()=>{if(pos>0){pos--;show()}};
 $('mfNext').onclick=()=>{if(pos<part.ids.length-1){pos++;show()}};
 for(const [i,id] of ['mfFront','mfBack'].entries())$(id).onclick=()=>{if(side!==i){side=i;show(true)}};
 function inactive(message){
  clear(message);$('mfCaption').textContent='印张预览';$('mfSides').hidden=true;$('mfFoot').hidden=true;
 }
 function canDownload(){
  $('mfDownload').disabled=!plan?.files.length||(mode!=='trial'&&!$('mfOK').checked);
 }
 function refresh(preferBack=false){
  const {state,r,stock}=s,trial=mode==='trial',jam=mode==='jam';
  const kind=jam?$('mfKind').value:mode,manual=kind!=='whole';
  grid.dataset.resume=jam&&manual?'yes':'no';
  status();plan=null;$('mfOK').checked=false;
  for(const [key,id] of Object.entries(modes))$(id).setAttribute('aria-pressed',mode===key);
  $('mfResume').hidden=!jam;$('mfKindLabel').hidden=!r.duplex;
  $('mfSetup').hidden=!manual;$('mfCheck').hidden=trial;
  $('mfTitle').textContent=trial?'校对进纸方向':jam?'从合格印张后继续':'分两次打印正反面';
  const need=!trial&&!state?.p.valid;
  $('mfNeeded').hidden=!need;$('mfWork').hidden=need;
  if(need){
   $('mfReason').textContent=state?'骑马钉需要先把原稿末页放到封底。':'请先导入要打印的原稿，再回来核对印张。';
   $('mfAction').textContent=state?'将末页移到封底':'选择原稿';inactive($('mfReason').textContent);return;
  }
  $('mfCopyLabel').textContent='当前第几份 / '+(state?.job.q||1);
  $('mfLastLabel').textContent='最后合格张号 / '+stock.length;
  $('mfCopy').max=state?.job.q||1;$('mfLast').max=stock.length;
  const opts=settings();
  $('mfDownload').textContent=trial?'下载两张试印包 · ZIP':jam?'下载续印包 · ZIP':'下载正反面包 · ZIP';
  $('mfConfirm').textContent=jam?'已停止原队列，核对了合格张号'+(manual?'和试印方向':''):'已试印并核对正反面编号、方向和纸序';
  $('mfAdvice').textContent=trial?'两次都选单面、实际大小、1 份。编号不合时改顺序，背面倒置时改旋转，同面重印时改朝向。':jam?
   '填印张号，未印好任何一张填 0。'+(kind==='back'?'只放入正面完好、背面待印的纸。':manual?'保留本份已印好的正面。':'用新纸从整张开始，按文件名设置份数。'):
   '两次均用单面、实际大小、1 份。关闭逆序、跳过空白页和小册子排版。';
  if(!trial&&r.separate)$('mfAdvice').textContent+='独立封面另印。';
  const awaiting=jam&&($('mfCopy').value===''||$('mfLast').value==='');
  let message='';
  if(awaiting)message='请填写当前份号和本次中断前最后一张合格纸的印张号。';
  else try{
   plan=passPlan({kind,sheets:stock.length,copies:state?.job.q,duplex:r.duplex,copy:$('mfCopy').valueAsNumber,last:$('mfLast').valueAsNumber,reverse:opts.reverse});
   message=runLabel(plan);
  }catch(e){message=e.message}
  $('mfSummary').textContent=message;
  $('mfSummary').classList.toggle('mfError',!plan&&!awaiting);
  $('mfCheck').hidden=trial||!plan?.files.length;
  if(jam&&manual&&plan?.files.length===1)$('mfAdvice').textContent='仅放入正面完好、背面待印的纸。单面打印 1 份，关闭逆序和跳过空白页。'+(r.separate?'独立封面另印。':'');
  canDownload();
  if(!plan?.files.length){inactive(message);return}
  $('mfFoot').hidden=false;sequence(preferBack);
 }
 function resetLast(){$('mfLast').value=''}
 function change(next){
  mode=next;refresh();grid.querySelector('.spRail').scrollTop=0;
 }
 for(const [key,id] of Object.entries(modes))$(id).onclick=()=>{if(mode!==key)change(key)};
 for(const id of ['mfOrder','mfEdge','mfTurn','mfUp','mfKind'])$(id).onchange=()=>{
  if(id==='mfKind')resetLast();else profiles();
  refresh(id==='mfTurn');
 };
 $('mfCopy').oninput=()=>{resetLast();refresh()};$('mfLast').oninput=()=>refresh();
 $('mfOK').onchange=canDownload;
 $('mfAction').onclick=()=>{
  if(!s.state){dialog.close();api.upload();return}
  api.fix();s.state=api.read();s.stock=stockSheets(s.state.p);cache=null;refresh();
 };
 $('mfDownload').onclick=async()=>{
  if($('mfDownload').disabled||!plan?.files.length||s.busy)return;
  const st=s,opts=settings(),selected=plan;
  busy(true);$('mfForm').disabled=true;status('正在生成 PDF 和打印顺序表…');
  try{
   const blob=await passPackage(selected,s.r,opts,s.state,s.stock,()=>live(st));
   if(!blob||!live(st))return;
   const prefix=mode==='trial'?'纸境-'+s.r.w+'×'+s.r.h+'mm':s.state.job.name.replace(/\.[a-z0-9]{1,10}$/i,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,70);
   const name=mode==='trial'?'两张试印':mode==='jam'?'续印-第'+selected.files[0].start+'份-'+sideName(selected.files[0].side):'手动双面';
   save(blob,prefix+'-'+name+'.zip','application/zip');
   status('已生成 '+selected.files.length+' 个 PDF，请先查看包内的打印顺序表。');
  }catch(e){if(live(st))status('导出失败，'+e.message.slice(0,100),true)}
  finally{if(live(st)){busy(false);$('mfForm').disabled=false}}
 };
 function open(st){
  grid.hidden=false;
  if(st===s){refresh();return}
  s=st;cache=null;const {state,r,stock}=s;
  $('mfSpec').textContent=r.w+' × '+r.h+' mm · '+(state?(r.separate?'内页 ':'')+stock.length+' 张 / 份 · '+state.job.q+' 份':r.duplex?'手动双面':'单面');
  $('mfModes').hidden=!r.duplex;
  $('mfStorage').hidden=true;$('mfProfiles').setAttribute('aria-expanded','false');$('mfForm').disabled=false;
  $('mfName').value='';apply(defaults);profiles();
  $('mfCopy').value='1';resetLast();$('mfKind').value='whole';
  change(r.duplex?state?.p.valid?'split':'trial':'jam');
 }
 function hide(){grid.hidden=true;clear('')}
 function stop(){hide();s=null;cache=plan=part=null;$('mfSequence').replaceChildren()}
 return {open,hide,stop};
}

