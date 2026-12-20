import {corners,proper,paperEdges,rectify,describe,rankSheets} from './recognition.js';
import {makeFile,save} from './pdf.js';
import {stockSheets} from './order.js';
import {faceText} from './sheets.js';
import {openProof,faceCanvas} from './compare.js';
import {createFeed} from './feed.js';
import {proofCard,proofPDF,checks} from './calibrate.js';

const $=id=>document.getElementById(id);
const node=(tag,t)=>{const v=document.createElement(tag);v.textContent=t;return v};
function canvas(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el;
}
function descriptor(cv){
 const temp=canvas(256,256),g=temp.getContext('2d',{willReadFrequently:true});
 g.imageSmoothingQuality='high';g.drawImage(cv,0,0,256,256);
 return describe(g.getImageData(0,0,256,256));
}
async function photo(file){
 if(!file||!file.size||file.size>32*1024*1024)throw Error('请选择 32 MB 以内的照片。');
 const im=await createImageBitmap(file).catch(()=>{throw Error('照片无法读取，请使用 JPG、PNG 或 WebP。')});
 try{
  if(Math.min(im.width,im.height)<160)throw Error('照片过小，请换一张清晰完整的照片。');
  if(Math.max(im.width,im.height)/Math.min(im.width,im.height)>7)throw Error('请使用正常横拍或竖拍的整张纸照片。');
  const k=Math.min(1,1800/Math.max(im.width,im.height));
  const cv=canvas(Math.round(im.width*k),Math.round(im.height*k)),g=cv.getContext('2d',{willReadFrequently:true});
  g.fillStyle='white';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);
  const small=canvas(Math.round(cv.width*.25),Math.round(cv.height*.25)),sc=small.getContext('2d');
  sc.drawImage(cv,0,0,small.width,small.height);
  const detected=paperEdges(sc.getImageData(0,0,small.width,small.height));
  return {cv,pixels:g.getImageData(0,0,cv.width,cv.height),q:detected?detected.map(p=>p.slice()):corners(),detected};
 }finally{im.close()}
}
function corrected(p,w=512,h=512,turn=0){
 const cv=canvas(w,h),g=cv.getContext('2d');
 const q=p.q.map((_,i)=>p.q[(i+4-turn)%4]);
 g.putImageData(rectify(p.pixels,q,g.createImageData(w,h)),0,0);return cv;
}
const markup='<div class="spHead"><strong>印张工具</strong><div class="spTabs"><button id="spPhoto">拍照找印张</button><button id="spGauge">打印校准</button><button id="spFeed">手动双面与续印</button></div><button id="spClose" aria-label="关闭印张工具">×</button></div>'+
 '<div class="spGrid"><section class="spStage"><div class="spBar"><span id="spCaption"></span><div id="spSwitch" class="spTabs"><button id="spA">正面</button><button id="spB">背面</button></div></div>'+
 '<div id="spMat"><div id="spImage"></div><div id="spEmpty" hidden><svg viewBox="0 0 96 80" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 24V10h16m44 0h16v14M10 56v14h16m44 0h16V56"/><rect x="21" y="19" width="54" height="42" rx="3"/><path d="M48 19v42M27 27h15m-15 6h15m-15 6h11m15 13 7-12 4 6 4-3 4 9z"/><circle cx="60" cy="30" r="3"/></svg><b id="spEmptyTitle"></b><span>拍全四个角，避开阴影和反光</span></div></div>'+
 '<div id="spStageFoot"></div></section>'+
 '<section class="spRail"><div id="spCal"><div class="spOver">校准样张</div><h2 id="spPaper"></h2><p id="spSpec"></p><div id="spSteps"></div>'+
 '<div class="spCallout">校准 PDF 单独生成。正式印刷文件不会添加刻度、箭头或角标。</div><button id="spPrint" class="spMain">下载校准 PDF</button></div>'+
 '<div id="spFinder"><div id="spStart"><div class="spOver">本机识别</div><h2>这张纸印的是哪几页？</h2><p id="spDetail"></p><button id="spImport" class="spMain">选择内页文件</button><button id="spFix" class="spMain">将末页移到封底</button></div>'+
 '<div id="spWork"><div id="spPhotos"></div><input id="spFile" type="file" hidden accept="image/jpeg,image/png,image/webp"><button id="spPick">选择印张照片</button>'+
 '<div id="spCrop"><p>拖动四个圆点，对齐纸角。照片可以横放、竖放或倒放。</p><div class="spInline"><button id="spDetect">自动找边</button><button id="spFull">使用全图</button><button id="spRemove">移除此面</button></div></div>'+
 '<div id="spResults" hidden><h2 id="spHeadline"></h2><p id="spExplain"></p><div id="spCandidates" aria-label="核对照片与纸张"></div><button id="spAdjust">重新调角或补拍</button></div>'+
 '<div id="spHint" class="spCallout">可拍摄未折叠、未裁切的整张印刷品。重复版式可补拍同张纸的另一面。</div>'+
 '<button id="spSearch" class="spMain">查找对应印张</button><button id="spConfirm" class="spMain" hidden>核对后进入补印</button></div></div>'+
 '<p id="spFeedback" role="status"></p><div class="spPrivacy">照片仅在本机处理，关闭工具后清除。</div></section></div>';

export function sheetStudio(api){
 const dialog=document.createElement('dialog');dialog.id='studio';dialog.setAttribute('aria-label','印张工具');dialog.innerHTML=markup;document.body.append(dialog);
 let s,serial=0;
 const live=st=>st===s&&dialog.open&&!st.closed;
 const msg=(message='',error=false)=>{const n=$('spFeedback');n.textContent=message;n.classList.toggle('spErr',error)};
 const regular=dialog.querySelector('.spGrid');
 const feed=createFeed(dialog,api,busy);
 function dispose(st){
  if(!st||st.closed)return;feed.stop();st.closed=true;st.photos=[];st.index=null;st.reader?.close().catch(()=>{});st.reader=null;
 }
 function busy(value){
  s.busy=value;
  for(const id of ['spSearch','spPrint','spPick','spPhoto','spGauge','spFeed','spA','spB','spConfirm','spDetect','spFull','spRemove','spAdjust'])$(id).disabled=value;
  dialog.classList.toggle('spBusy',value);
  for(const b of $('spPhotos').children)b.disabled=value;
 }
 function surface(cv,editable=false){
  const box=$('spImage');box.replaceChildren(cv);box.hidden=false;$('spEmpty').hidden=true;
  box.classList.toggle('spEditable',editable);
  cv.id='spCanvas';cv.setAttribute('aria-label',$('spCaption').textContent);
  fit();
 }
 function fit(){
  const mat=$('spMat'),el=$('spImage'),cv=$('spCanvas');
  if(!cv||el.hidden||!mat.clientWidth)return;
  const k=Math.min((mat.clientWidth-24)/cv.width,(mat.clientHeight-24)/cv.height);
  if(k>0){el.style.width=cv.width*k+'px';el.style.height=cv.height*k+'px'}
 }
 new ResizeObserver(fit).observe($('spMat'));
 function tabs(visible,left,right,index){
  $('spSwitch').hidden=!visible;
  for(const [i,id] of ['spA','spB'].entries()){$(id).textContent=i?right:left;$(id).setAttribute('aria-pressed',i===index)}
 }
 function calibration(){
  const {r}=s;
  $('spPaper').textContent=r.w+' × '+r.h+' mm';
  const [spec,...lines]=checks(r);$('spSpec').textContent=spec.split(' · ').slice(1).join(' · ');
  $('spSteps').replaceChildren(...lines.map((text,i)=>{const row=node('div','');row.append(node('b',String(i+1).padStart(2,'0')),node('span',text));return row}));
  tabs(r.duplex,'正面','背面',s.back);
  $('spCaption').textContent='校准预览 · '+(s.back?'背面':'正面');
  $('spStageFoot').textContent='按当前印刷纸张尺寸生成，含出血设置';
  $('spPrint').textContent='下载校准 PDF · 1 张 '+(r.duplex?'2 面':'1 面');
  surface(proofCard(r,s.back,1500));
 }
 function empty(){
  $('spImage').replaceChildren();$('spImage').hidden=true;$('spEmpty').hidden=false;
  $('spEmptyTitle').textContent=s.state?'选择或拖入纸张照片':'先导入原稿，建立印张对应表';
  $('spCaption').textContent='纸张照片';$('spStageFoot').textContent='整张拍摄 · 四角校正 · 正反面比对';
  tabs(false,'','',0);
 }
 function editCrop(){
  const p=s.photos[s.which];
  if(!p){empty();return}
  tabs(false,'','',0);
  $('spCaption').textContent='照片 '+(s.which+1)+' · 纸张范围';
  const box=$('spImage');surface(p.cv,true);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('fill-rule','evenodd');svg.append(path);box.append(svg);
  const handles=[];
  function draw(){
   const valid=proper(p.q);
   path.setAttribute('d','M0 0H1000V1000H0Z M'+p.q.map(([x,y])=>x*1000+' '+y*1000).join(' L')+' Z');
   svg.classList.toggle('invalid',!valid);
   handles.forEach((b,i)=>{b.style.left=p.q[i][0]*100+'%';b.style.top=p.q[i][1]*100+'%'});
   $('spStageFoot').textContent=valid?'拖动四角调整范围，也可用方向键微调':'四角交叉或范围过小，请重新调角';
   $('spSearch').disabled=s.busy||s.photos.some(a=>!proper(a.q));
  }
  for(let i=0;i<4;i++){
   const b=node('button','');b.className='spCorner';b.setAttribute('aria-label','移动纸角 '+(i+1));handles.push(b);box.append(b);
   const place=(x,y)=>{
    if(!s||s.busy)return;
    p.q[i]=[x,y].map(t=>Math.min(1,Math.max(0,t)));draw();
   };
   b.onpointerdown=e=>{if(!s.busy){e.preventDefault();b.setPointerCapture(e.pointerId)}};
   b.onpointermove=e=>{if(!b.hasPointerCapture(e.pointerId))return;const r=box.getBoundingClientRect();place((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
   b.onkeydown=e=>{
    const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(move){e.preventDefault();const d=e.shiftKey ? .02 : .002;place(p.q[i][0]+move[0]*d,p.q[i][1]+move[1]*d)}
   };
  }
  draw();
 }
 function finder(){
  const active=s.state?.p.valid,has=s.photos.length>0;
  $('spStart').hidden=has;$('spWork').hidden=!active;$('spImport').hidden=!!s.state;$('spFix').hidden=!s.state||active;
  $('spDetail').textContent=!s.state?'导入内页，设置装订和尺寸，再打开这里拍照核对。':!active?'先把原稿末页移到封底，再识别印张。':
   s.state.label+' · 共 '+s.stock.length+' 张。选择与当前任务对应的整张纸照片，系统将按四个方向查找。';
  $('spPhotos').hidden=!has;$('spCrop').hidden=!has;$('spSearch').hidden=!has;
  $('spPick').textContent=has?'更换照片 '+(s.which+1):'选择印张照片';
  $('spHint').textContent=(s.r.duplex?'相似页面可补拍同一张纸的另一面。':'请拍摄纸张有内容的一面。')+(s.r.separate?'独立封面不参与比对。':'请使用未折叠、未裁切的整张纸。');
  for(const id of ['spPick','spPhotos','spCrop','spSearch','spHint'])if(s.result)$(id).hidden=true;
  $('spResults').hidden=$('spConfirm').hidden=!s.result;
  if(s.result){results();return}
  $('spPick').hidden=$('spHint').hidden=false;
  const area=$('spPhotos');area.replaceChildren();
  const count=s.r.duplex?2:1;
  for(let i=0;i<count;i++){
   const b=node('button',s.photos[i]?'照片 '+(i+1):'＋ 补拍另一面');
   b.setAttribute('aria-pressed',s.which===i);b.onclick=()=>{if(s.busy)return;if(!s.photos[i])choose(i);else{s.which=i;msg();finder()}};
   area.append(b);
  }
  editCrop();
 }
 function mode(next){
  if(!s||s.busy)return;
  if(s.mode===next)return;
  serial++;s.mode=next;msg();
  regular.hidden=next==='feed';
  $('spFeed').setAttribute('aria-pressed',next==='feed');
  if(next!=='feed')feed.hide();
  $('spPhoto').setAttribute('aria-pressed',next==='photo');$('spGauge').setAttribute('aria-pressed',next==='gauge');
  $('spCal').hidden=next!=='gauge';$('spFinder').hidden=next==='gauge';
  if(next==='feed')feed.open(s);else if(next==='gauge')calibration();else finder();
  dialog.querySelector('.spRail').scrollTop=0;
 }
 function choose(i){s.target=i;$('spFile').value='';$('spFile').click()}
 async function load(file){
  const st=s;if(!file||!st||st.busy||!st.state?.p.valid)return;
  const which=Math.min(st.target||0,st.photos.length);
  busy(true);msg('正在读取照片…');
  try{
   const p=await photo(file);
   if(!live(st))return;
   st.photos[which]=p;st.which=which;st.result=null;st.show=0;st.pick=0;
   busy(false);finder();msg(p.detected?'已找到纸张边缘，请核对四角。':'未检测到清晰边缘，已选全图，可手动调角。');
  }catch(e){if(live(st)){busy(false);msg(e.message,true)}}
 }
 async function buildIndex(st){
  if(st.index)return;
  const {source,p,job}=st.state;
  msg('正在准备当前版本的印刷面…');
  const bytes=await makeFile(source,p,job.size,'print',job.margin);
  if(!live(st))return;
  const reader=await openProof(bytes);
  if(!live(st)){await reader.close();return}
  st.reader=reader;
  const index=[];
  for(let i=0;i<st.stock.length;i++){
   const faces=[];
   for(let side=0;side<st.stock[i].length;side++){
    if(!live(st))return;
    const num=i*st.stock[i].length+side+1;
    msg('正在核对第 '+num+' / '+reader.doc.numPages+' 面…');
    const cv=await faceCanvas(reader.doc,num,510);
    faces.push(descriptor(cv));cv.width=cv.height=1;
   }
   index.push(faces);
  }
  st.index=index;
 }
 async function search(){
  const st=s;if(!st||st.busy||!st.photos.length)return;
  busy(true);msg('正在校正纸面…');
  try{
   const profiles=st.photos.map(p=>descriptor(corrected(p)));
   if(profiles.some(p=>p.blank))throw Error('照片接近空白。请更换有内容的照片，或移除空白面。');
   await buildIndex(st);if(!live(st))return;
   st.result=rankSheets(st.index,profiles);st.pick=0;st.show=0;st.which=0;
   busy(false);msg();finder();dialog.querySelector('.spRail').scrollTop=0;
  }catch(e){
   if(!live(st))return;
   if(!st.index&&st.reader){st.reader.close().catch(()=>{});st.reader=null}
   busy(false);msg(e.message.slice(0,140),true);
  }
 }
 function results(){
  const {state,list}=s.result;
  const weak=state==='weak',ambiguous=state==='ambiguous';
  $('spHeadline').textContent=weak?'没有可靠匹配':ambiguous?'有多个相近候选':'请核对候选印张';
  $('spExplain').textContent=(weak?'请重新对齐纸角，换一张清晰照片再试。':ambiguous?'请核对页码与图文细节，必要时补拍另一面。':'切换照片与原稿，确认印张和方向。')+'相似度仅供排序。';
  const area=$('spCandidates');area.replaceChildren();
  const limit=Math.min(list.length,5);
  for(let k=0;k<limit;k++){
   const item=list[k],b=node('button',''),a=node('div','');
   const visibleSide=s.which?1-item.side:item.side;
   a.append(node('b','第 '+(item.id+1)+' 张 · '+(visibleSide?'背面':'正面')),node('span','相似度 '+Math.round(item.score*100)+'%'));
   b.append(a,node('small',s.stock[item.id].map((face,i)=>(i?'背 ':'正 ')+faceText(face)).join('　　 ')));
   b.dataset.rank=k;b.setAttribute('aria-pressed',k===s.pick);
   b.onclick=()=>{s.pick=k;s.show=0;results()};area.append(b);
  }
  $('spAdjust').textContent=s.r.duplex&&s.photos.length<2?'重新调角或补拍另一面':'重新选择或调角';
  $('spConfirm').hidden=weak;
  $('spConfirm').disabled=!list[s.pick]||list[s.pick].weak||list[s.pick].score<.52;
  $('spConfirm').textContent=list[s.pick]?'已核对 · 去补印第 '+(list[s.pick].id+1)+' 张':'请重新选择';
  if(s.photos.length>1){
   const more=node('div','');more.className='spPair';
   for(const [i,p] of s.photos.entries()){
    const b=node('button','核对照片 '+(i+1));b.setAttribute('aria-pressed',s.which===i);
    b.onclick=()=>{s.which=i;s.show=0;results()};more.append(b);
   }
   area.prepend(more);
  }
  showMatch();
 }
 async function showMatch(){
  const st=s,seq=++serial,entry=st.result.list[st.pick];if(!entry)return;
  const side=st.which?1-entry.side:entry.side,turn=entry.matches[st.which].turn;
  tabs(true,'校正照片','印刷原稿',st.show);
  $('spCaption').textContent='第 '+(entry.id+1)+' 张 · '+(side?'背面':'正面');
  $('spStageFoot').textContent='照片 '+(st.which+1)+'　·　'+(turn?'顺时针校正 '+turn*90+'°':'方向一致')+'　·　'+faceText(st.stock[entry.id][side]);
  try{
   const k=1220/Math.max(st.r.w,st.r.h);
   const cv=st.show?await faceCanvas(st.reader.doc,entry.id*(st.r.duplex?2:1)+side+1,1220):
    corrected(st.photos[st.which],Math.round(st.r.w*k),Math.round(st.r.h*k),turn);
   if(live(st)&&seq===serial)surface(cv);
  }catch(e){if(live(st)&&seq===serial)msg(e.message,true)}
 }
 function open(next){
  dispose(s);
  const state=api.read(),r=api.recipe();
  s={state,r,stock:state?stockSheets(state.p):[],back:0,which:0,target:0,photos:[]};
  dialog.showModal();busy(false);mode(next||(state?'photo':'gauge'));
 }
 $('spFeed').onclick=()=>mode('feed');$('spPhoto').onclick=()=>mode('photo');$('spGauge').onclick=()=>mode('gauge');
 $('spClose').onclick=()=>dialog.close();
 dialog.onclose=()=>{if(dialog.open)return;dispose(s);s=null;$('spFile').value='';$('spImage').replaceChildren();$('spCandidates').replaceChildren();$('spPhotos').replaceChildren()};
 for(const [i,id] of ['spA','spB'].entries())$(id).onclick=()=>{if(s.mode==='gauge'){s.back=i;calibration()}else{s.show=i;showMatch()}};
 $('spPrint').onclick=async()=>{
  const st=s;busy(true);msg('正在生成校准样张…');
  try{
   const bytes=await proofPDF(st.r);if(!live(st))return;
   save(bytes,'纸境-校准-'+st.r.w+'×'+st.r.h+'mm.pdf');msg('校准样张已生成，请以实际大小打印 1 份。');
  }catch(e){if(live(st))msg(e.message,true)}finally{if(live(st))busy(false)}
 };
 $('spImport').onclick=()=>{dialog.close();api.upload()};
 $('spFix').onclick=()=>{api.fix();s.state=api.read();s.stock=stockSheets(s.state.p);finder()};
 $('spPick').onclick=()=>choose(s.which);
 $('spFile').onchange=e=>load(e.target.files[0]);
 $('spFull').onclick=()=>{s.photos[s.which].q=corners();editCrop();msg()};
 $('spDetect').onclick=()=>{const p=s.photos[s.which];if(p.detected){p.q=p.detected.map(a=>a.slice());editCrop();msg('已恢复自动识别的四角。')}else msg('背景对比不足，请手动调整四角。')};
 $('spRemove').onclick=()=>{s.photos.splice(s.which,1);s.which=0;s.target=0;msg();finder()};
 $('spSearch').onclick=search;
 $('spAdjust').onclick=()=>{s.result=null;finder();msg()};
 $('spConfirm').onclick=()=>{
  const item=s.result?.list[s.pick];if(!item||$('spConfirm').disabled||s.result.state==='weak')return;
  const side=s.which?1-item.side:item.side;
  dialog.close();api.locate(item.id,side);
 };
 for(const event of ['dragover','drop'])window.addEventListener(event,e=>{
  if(!dialog.open)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(event==='drop'&&s.mode==='photo'&&!s.busy&&s.state?.p.valid){
   s.target=s.which;load(e.dataTransfer.files[0]);
  }
 },true);
 return {open};
}
