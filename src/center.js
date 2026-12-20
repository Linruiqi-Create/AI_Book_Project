import {pressPlan,sideLabel,checkDevice,statusText,printFile,nativeData,bridge} from './press.js';
import {proofCard} from './calibrate.js';
import {stockSheets} from './order.js';
import {faceText} from './sheets.js';
import {openProof,faceCanvas} from './compare.js';
import {makeFile,save} from './pdf.js';
import {systemPrint} from './dispatch.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value;
const visible=(id,show)=>$(id).hidden=!show;
const ranges={gauge:'校准纸',sample:'首份试印',rest:'剩余份数',full:'全部份数'};
const markup=`
<div class="pcHead"><strong>${icon('print')}打印中心</strong><span id="pcName"></span><span id="pcEdition"></span><button id="pcClose" aria-label="关闭打印中心">×</button></div>
<div class="pcGrid">
 <section class="pcStage">
  <div class="pcLine"><strong id="pcCaption"></strong><div class="pcSwitch" id="pcFaces"><button id="pcFront">正面</button><button id="pcBack">背面</button></div></div>
  <div id="pcPreview"><span role="status" id="pcLoad"></span><div id="pcSheet"></div></div>
  <div id="pcFooter"><div id="pcPage"></div><div class="pcNav"><button id="pcPrev" aria-label="上一张">‹</button><b id="pcIndex"></b><button id="pcNext" aria-label="下一张">›</button></div></div>
 </section>
 <section class="pcRail">
  <fieldset id="pcControls">
   <div class="pcLine"><h2>打印范围</h2><button id="pcPreflight"></button></div>
   <div id="pcMode" class="pcSwitch"><button id="pcGauge">校准纸</button><button id="pcSample">试印 1 份</button><button id="pcRest">印剩余</button><button id="pcFull">全部</button></div>
   <div id="pcIntro"><span id="pcIntroText"></span><button id="pcImport">导入原稿</button></div>
   <div id="pcSummary"><div class="pcLine"><strong id="pcCount"></strong><span id="pcFormat"></span></div><div id="pcPaper"></div></div>
   <div class="pcLine pcTitle"><h2><label for="pcPrinter">打印设备</label></h2><button id="pcReload">${icon('replay')}刷新设备</button></div>
   <select id="pcPrinter"></select>
   <div id="pcDeviceNote" role="status"></div>
   <div id="pcOverview">
    <div class="pcLine"><span id="pcDriver"></span><button id="pcQueueButton" aria-expanded="false" aria-controls="pcQueue"></button></div>
    <div id="pcMatch"></div>
    <details id="pcSpecs"><summary>查看驱动纸型和翻边</summary><div id="pcSides"></div><ul id="pcSizes"></ul></details>
    <div id="pcQueue" hidden><div class="pcLine">Windows 打印队列<button id="pcRefresh">刷新队列</button></div><div id="pcList"></div><small>仅显示任务号及驱动进度。队列结束后仍需检查实物。</small></div>
   </div>
   <div id="pcFallback"></div>
   <div class="pcTools"><button id="pcFeed">手动双面与续印</button><button id="pcProof">打样与补印</button><button id="pcPhoto">拍照找印张</button></div>
   <div id="pcTip"></div>
   <label id="pcAccept"><input type="checkbox" id="pcOK"><span id="pcConfirm"></span></label>
   <button id="pcGo"></button><button id="pcAgain" hidden>核对后重新打印</button>
   <div class="pcLine" id="pcActions"><button id="pcDownload">${icon('download')}下载打印 PDF</button><button id="pcSystem">改用系统打印</button></div>
  </fieldset>
  <p id="pcStatus" role="status"></p>
  <button id="pcExit">退出本机打印服务</button>
 </section>
</div>`;
export function printCenter(api){
 const dlg=document.createElement('dialog');dlg.id='printCenter';dlg.innerHTML=markup;dlg.setAttribute('aria-label','打印中心');document.body.append(dlg);
 let call=bridge();
 let s,serial=0,readID=0,timer,previous='';
 const live=st=>!!st&&s===st&&dlg.open;
 const note=(t='',warn=false)=>{set('pcStatus',t);$('pcStatus').classList.toggle('pcWarn',warn)};
 function dispose(){
  clearInterval(timer);serial++;readID++;s=null;$('pcSheet').replaceChildren();$('pcList').replaceChildren();
 }
 function stop(){
  if(s?.sending)return;
  dlg.close();dispose();
 }
 function jump(fn){if(!s.busy){stop();fn()}}
 $('pcClose').onclick=stop;
 dlg.oncancel=e=>{e.preventDefault();stop()};
 dlg.onclose=()=>{if(!dlg.open)dispose()};
 for(const type of ['drop','dragover'])window.addEventListener(type,e=>{
  if(dlg.open){e.preventDefault();e.stopImmediatePropagation()}
 },true);
 $('pcPreflight').onclick=()=>jump(api.flight);$('pcProof').onclick=()=>jump(api.proof);
 $('pcPhoto').onclick=()=>jump(()=>api.studio('photo'));$('pcFeed').onclick=()=>jump(()=>api.studio('feed'));
 $('pcImport').onclick=()=>{if(!s.state)jump(api.import);else{api.fix();open()}};
 function reset(){s.lock=false;$('pcOK').checked=false;note()}
 function match(){
  if(!s.name||!s.plan)return null;
  return s.detail?checkDevice(s.detail,s.plan):{reason:'正在核对打印机设置。'};
 }
 function enable(){
  const check=match();
  $('pcGo').disabled=!s.plan||s.busy||s.lock||!!check?.reason||(!$('pcAccept').hidden&&!$('pcOK').checked);
  $('pcDownload').disabled=!s.plan||s.busy||(s.mode==='rest'&&!$('pcOK').checked);
  $('pcClose').disabled=$('pcExit').disabled=!!s.sending;
 }
 function paintDevice(){
  const d=s.detail,p=s.plan,check=match(),direct=!!s.name;
  visible('pcOverview',!!d);visible('pcSystem',direct);
  if(d){
   set('pcDriver',d.device.simulated?'虚拟设备 · '+statusText(d.device.status):statusText(d.device.status));
   set('pcQueueButton','队列 '+d.device.count+' 项 '+($('pcQueue').hidden?'⌄':'⌃'));
   set('pcMatch',p?((check.size?'纸型匹配':'未列出此纸型')+'　·　'+(check.flip?sideLabel[p.side]:'翻边未确认')):'');
   $('pcMatch').classList.toggle('pcWarn',!!p&&(!check.size||!check.flip));
   const list=$('pcList');list.replaceChildren();
   if(!d.jobs?.length)list.textContent=d.jobs?'队列中未见任务。':'无法读取队列明细。';
   else for(const job of d.jobs){
    const row=document.createElement('div');
    row.textContent='#'+job.number+'　'+statusText(job.status)+(job.pages>0?'　'+job.done+' / '+job.pages+' 面':'');list.append(row);
   }
  }
  const fallback=check?.reason||'';
  set('pcFallback',d?fallback:'');visible('pcFallback',d&&fallback);
  if(!direct)set('pcDeviceNote',call?'在系统窗口选择打印机。也可以从列表选择 Windows 设备。':'在系统窗口选择打印机。如需读取纸型、双面能力和队列，请打开 Windows 版。');
  const rest=s.mode==='rest',confirm=rest||direct&&!check?.reason;
  visible('pcAccept',confirm&&p);
  set('pcConfirm',rest&&p?'首份已印好，已核对纸张和翻边，只印余下 '+p.copies+' 份。':'已核对设备、进纸方向、纸张及份数');
  visible('pcAgain',s.lock);visible('pcGo',!s.lock&&(!direct||!check?.reason));
  set('pcGo',direct?'在 Windows 中确认打印':'打开系统打印窗口');
  set('pcTip',!p?'请先处理封底。':(p.mode==='gauge'?'校准页含标尺和方向箭头，不含正式文稿。':s.r.separate?'本次只印内页，独立封面请另印。':'')+
   (p.mode!=='gauge'&&s.r.binding==='sewn'?'锁线胶装分帖请与印厂确认。':'')+
   (direct?(check?.reason?'系统打印请选 1 份、实际大小，并核对纸型和翻边。':'本机直印按 240 dpi 输出，请留意不可打印边缘。'):'文件已排好份数，系统选 1 份、实际大小，关闭再次拼版'+(s.r.duplex?'和跳过空白页':'')+'。'));
  enable();
 }
 function queueWatch(){
  clearInterval(timer);
  if(!$('pcQueue').hidden&&s?.name)timer=setInterval(()=>{if(live(s)&&!document.hidden&&!s.busy&&!s.polling)fetchDevice(false)},5000);
 }
 $('pcQueueButton').onclick=()=>{
  const q=$('pcQueue');q.hidden=!q.hidden;$('pcQueueButton').setAttribute('aria-expanded',!q.hidden);paintDevice();queueWatch();
  if(!q.hidden)fetchDevice(false);
 };
 $('pcRefresh').onclick=()=>fetchDevice(false);
 async function fetchDevice(full=true){
  const st=s,id=++readID,name=s.name;
  if(!call||!name)return;
  st.polling=true;
  if(full){st.detail=null;set('pcDeviceNote','正在读取驱动和打印队列…');paintDevice()}
  try{
   const data=await call(full?'detail':'status',name);
   if(!live(st)||id!==readID)return;
   if(data.device.name!==name)throw Error('打印机已变化，请刷新设备。');
   st.detail={...st.detail,...data};set('pcDeviceNote','');
   if(full){
    const modes=[['TwoSidedLongEdge','长边翻转'],['TwoSidedShortEdge','短边翻转']].filter(([code])=>data.sides.includes(code)).map(([,label])=>label);
    set('pcSides',modes.length?'支持双面 · '+modes.join('、'):'驱动未报告自动双面能力');
    const sizes=$('pcSizes');sizes.replaceChildren();
    for(const m of data.paper){const li=document.createElement('li');li.textContent=(m.label||'自定义')+'　'+m.w+' × '+m.h+' mm';sizes.append(li)}
    if(!data.paper.length)sizes.textContent='未获取到纸型列表。';
   }
   if(st.detail.device.blocked)$('pcOK').checked=false;
   paintDevice();
  }catch(e){
   if(!live(st)||id!==readID)return;
   st.detail=null;clearInterval(timer);set('pcDeviceNote',e.message);$('pcOK').checked=false;paintDevice();
  }finally{if(id===readID)st.polling=false}
 }
 function choose(){
  clearInterval(timer);readID++;s.polling=false;s.detail=null;
  $('pcSpecs').open=false;
  previous=s.name=$('pcPrinter').value;
  $('pcQueue').hidden=true;$('pcQueueButton').setAttribute('aria-expanded','false');
  reset();paintDevice();if(s.name)fetchDevice();
 }
 async function refresh(){
  const st=s,id=++readID;
  clearInterval(timer);st.detail=null;st.name='';reset();
  $('pcPrinter').replaceChildren(new Option('系统打印窗口',''));paintDevice();
  if(!call)return;
  $('pcReload').disabled=true;set('pcDeviceNote','正在读取本机打印机…');
  try{
   const {printers}=await call('list');
   if(!live(st)||id!==readID)return;
   for(const d of printers)$('pcPrinter').add(new Option(d.name+(d.simulated?' · 虚拟':''),d.name));
   const remembered=printers.find(v=>v.name===previous);
   if(remembered){$('pcPrinter').value=remembered.name;choose()}
   else set('pcDeviceNote',printers.length?'已找到 '+printers.length+' 台 Windows 设备，选择后可核对纸型和队列。':'未找到 Windows 打印机，仍可使用系统打印或 PDF。');
  }catch(e){if(live(st)&&id===readID)set('pcDeviceNote',e.message)}
  finally{if(live(st))$('pcReload').disabled=false}
 }
 $('pcPrinter').onchange=choose;$('pcReload').onclick=refresh;
 $('pcSystem').onclick=()=>{$('pcPrinter').value='';choose()};
 $('pcExit').onclick=async()=>{
  if(!call||s.busy||!confirm('退出后将无法读取设备或直印。当前网页仍可下载 PDF，未保存的工程请及时保存。'))return;
  try{await call('exit')}catch(e){note('未能确认服务是否退出，请查看任务栏纸境图标。',true);return}
  call=null;set('pcEdition','离线版');previous='';$('pcPrinter').replaceChildren(new Option('系统打印窗口',''));choose();
  set('pcDeviceNote','重新打开 Windows 版可恢复设备服务。');visible('pcExit',false);visible('pcReload',false);
 };
 async function picture(){
  const st=s,id=++serial,{state,r,pos,side,plan,stock}=s,cal=s.mode==='gauge',total=cal?1:stock.length;
  $('pcSheet').replaceChildren();visible('pcSheet',false);
  set('pcCaption',cal?'校准样张':plan?'第 '+(pos+1)+' 张 · '+(side?'背面':'正面'):'等待处理封底');
  set('pcIndex','第 '+(pos+1)+' / '+total+' 张');
  visible('pcFaces',r.duplex&&plan);visible('pcFooter',plan);
  $('pcFront').setAttribute('aria-pressed',!side);$('pcBack').setAttribute('aria-pressed',!!side);
  $('pcPrev').disabled=pos===0;$('pcNext').disabled=pos===total-1;
  set('pcPage',cal?'按实际大小打印，核对标尺及纸张方向':plan?'成册页位　'+faceText(stock[pos][side]):'');
  if(!plan){set('pcLoad','先把末页放到封底，或切换到校准纸。');return}
  set('pcLoad','正在生成预览…');
  try{
   let cv;
   if(cal)cv=proofCard(r,side,1450);
   else{
    const bytes=await makeFile(state.source,state.p,state.job.size,'print',state.job.margin,pos);
    if(!live(st)||id!==serial)return;
    const reader=await openProof(bytes);try{cv=await faceCanvas(reader.doc,side+1,1450,r)}finally{await reader.close()}
   }
   if(!live(st)||id!==serial)return;
   cv.setAttribute('aria-label',$('pcCaption').textContent);$('pcSheet').replaceChildren(cv);visible('pcSheet',true);set('pcLoad','');
  }catch(e){if(live(st)&&id===serial)set('pcLoad','预览失败，'+e.message.slice(0,85))}
 }
 $('pcPrev').onclick=()=>{s.pos--;picture()};$('pcNext').onclick=()=>{s.pos++;picture()};
 $('pcFront').onclick=()=>{s.side=0;picture()};$('pcBack').onclick=()=>{s.side=1;picture()};
 function select(mode){
  reset();s.mode=mode;s.pos=s.side=0;
  const {state,r}=s;
  s.plan=mode==='gauge'||state?.p.valid?pressPlan(r,state,mode):null;
  const p=s.plan;
  for(const [id,v] of Object.entries({pcGauge:'gauge',pcSample:'sample',pcRest:'rest',pcFull:'full'}))$(id).setAttribute('aria-pressed',v===mode);
  visible('pcIntro',!state?.p.valid);visible('pcSummary',p);
  set('pcIntroText',state?'骑马钉末页尚未放到封底。':'未导入原稿，可先打印一张校准纸。');
  set('pcImport',state?'将末页移到封底':'导入原稿');
  if(p){
   set('pcCount',p.copies+' 份 · 共 '+p.sheets+' 张');
   set('pcFormat',p.w+' × '+p.h+' mm');
   set('pcPaper',[sideLabel[p.side],r.paper,r.weight+' g/m²',r.bleed?'出血 '+r.bleed+' mm':''].filter(Boolean).join(' · '));
  }
  paintDevice();picture();
 }
 for(const [id,v] of Object.entries({pcGauge:'gauge',pcSample:'sample',pcRest:'rest',pcFull:'full'}))$(id).onclick=()=>select(v);
 $('pcOK').onchange=enable;
 $('pcAgain').onclick=()=>{reset();paintDevice();note('请先核对原队列和实物，确认确实需要再次打印。')};
 function open(){
  dispose();
  const state=api.read(),r=api.recipe(),q=state?.job.q||1;
  s={state,r,stock:state?stockSheets(state.p):[],name:'',busy:false,detail:null};
  $('pcControls').disabled=false;$('pcSpecs').open=false;
  set('pcEdition',call?'Windows 本机版':'离线版');
  set('pcName',state?.job.name||'打印前校准');
  visible('pcExit',call);visible('pcReload',call);
  visible('pcMode',state);visible('pcRest',q>1);visible('pcFull',q>1);visible('pcSample',state);
  set('pcSample',q>1?'试印 1 份':'打印 1 份');set('pcRest','余下 '+(q-1)+' 份');set('pcFull','全部 '+q+' 份');
  visible('pcPreflight',state);if(state)set('pcPreflight','印前检查 · '+api.status());
  visible('pcProof',state);visible('pcPhoto',state);set('pcFeed',r.duplex?'手动双面与续印':'单面卡纸续印');
  $('pcQueue').hidden=true;$('pcQueueButton').setAttribute('aria-expanded','false');
  if(!dlg.open)dlg.showModal();
  dlg.querySelector('.pcRail').scrollTop=0;
  select(state?'sample':'gauge');refresh();
 }
 async function send(download){
  const st=s,{state,r,plan,name}=st;
  if(st.busy||!plan||$(download?'pcDownload':'pcGo').disabled)return;
  const native=!download&&!!name;
  const report=t=>{if(!live(st))return false;note(t);return true};
  st.busy=true;$('pcControls').disabled=true;note('正在准备印刷文件…');
  try{
   const data=await printFile(state,r,plan,report,native);
   if(!live(st))return;
   if(download){
    const title=state&&st.mode!=='gauge'?state.job.name.replace(/\.[a-z0-9]{1,10}$/i,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,64):'纸境';
    save(data,title+'-'+ranges[st.mode]+'-'+plan.sheets+'张-系统选1份.pdf');
    note('已按本次份数排好，打印时系统选 1 份。');return;
   }
   if(native){
    const file=await nativeData(data,plan,name,report);if(!live(st))return;
    st.sending=true;enable();note('请在 Windows 确认窗口中核对纸张、设备和份数。');$('pcStatus').scrollIntoView({block:'nearest'});
    const result=await call('submit',file);
    if(!live(st))return;
    st.lock=result.sent;
    note(result.sent?'已提交给 Windows，请核对队列和实际出纸。':'已取消，没有提交打印。');
    if(result.sent){$('pcQueue').hidden=false;$('pcQueueButton').setAttribute('aria-expanded','true');queueWatch();fetchDevice(false)}
   }else{
    await systemPrint(data,report);
    if(!live(st))return;st.lock=true;
    note('请核对打印队列与实物。若在系统窗口取消，可选择重新打印。');
   }
  }catch(e){if(live(st)){if(st.sending)st.lock=true;note(e.message.slice(0,140),true)}}
  finally{if(live(st)){st.busy=st.sending=false;$('pcControls').disabled=false;paintDevice();$('pcStatus').scrollIntoView({block:'nearest'})}}
 }
 $('pcGo').onclick=()=>send(false);$('pcDownload').onclick=()=>send(true);
 return {open};
}

