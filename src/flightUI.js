import {checkJob,groups,limits,summary,report} from './preflight.js';
import {spreadImage} from './jacket.js';
import {save} from './pdf.js';

const $=id=>document.getElementById(id);
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const button=(label,click)=>{const e=el('button',label);e.onclick=click;return e};
function proof(p,issue,job){
 const cv=$('flightPage'),w=p.trimW||p.w,h=p.trimH||p.h,b=p.b,k=1550/Math.max(w+2*b,h+2*b);
 cv.width=Math.round(k*(w+2*b));cv.height=Math.round(k*(h+2*b));
 const g=cv.getContext('2d');g.scale(k,k);g.translate(b,b);
 g.fillStyle='#fff';g.fillRect(-b,-b,w+2*b,h+2*b);
 const src=p.template?spreadImage(job,!!p.side):p.rotate?p.item.base:p.base;
 if(src){
  const {x,y,w:width,h:height}=p.art;
  g.save();
  if(p.clip){g.beginPath();g.rect(p.clip.x,p.clip.y,p.clip.w,p.clip.h);g.clip()}
  g.translate(x+width/2,y+height/2);
  g.rotate((p.rotate||0)*Math.PI/2);
  let dw=p.rotate%2?height:width,dh=p.rotate%2?width:height;
  if(p.item&&p.clip){
   const fit=Math.min(src.width/dw,src.height/dh);
   dw=src.width/fit;dh=src.height/fit;
  }
  g.drawImage(src,-dw/2,-dh/2,dw,dh);g.restore();
 }
 g.lineWidth=3.6/k;
 if(b){g.strokeStyle='#c65050';g.strokeRect(0,0,w,h)}
 const [l,t,r,d]=p.safe;
 g.strokeStyle='#168460';g.setLineDash([13/k,9/k]);g.strokeRect(l,t,w-l-r,h-t-d);g.setLineDash([]);
 g.strokeStyle='#cb492e';g.fillStyle='#ef603327';g.lineWidth=4/k;
 for(const box of issue?.boxes||[]){
  const x=Math.max(-b+.45,box.x-.4),y=Math.max(-b+.45,box.y-.4);
  const rw=Math.min(w+b-.45,box.x+box.w+.4)-x,rh=Math.min(h+b-.45,box.y+box.h+.4)-y;
  if(rw<=0||rh<=0)continue;
  if(rw*rh<w*h*.65)g.fillRect(x,y,rw,rh);g.strokeRect(x,y,rw,rh);
 }
}
export function flightUI(api){
 const dlg=$('flight');
 dlg.innerHTML='<div class="pfTop"><strong>印前检查</strong><span id="pfName"></span><button id="pfDownload">下载报告</button><button aria-label="关闭检查" id="pfClose">×</button></div>'+
 '<div class="pfGrid"><div class="pfProof"><div id="pfMeta"></div><div class="pfPaper"><canvas id="flightPage" aria-label="当前页标记预览"></canvas></div><div class="pfLegend"><span id="pfTrim">裁切线</span><span>安全区</span><span id="pfMark">问题位置</span></div><div class="pfNav"><button id="pfPrev" aria-label="上一页">‹</button><b id="pfPage"></b><button id="pfNext" aria-label="下一页">›</button><button id="pfJump">定位原稿</button></div></div>'+
 '<div class="pfRail"><div class="pfSummary"><strong id="pfTotal"></strong><button id="pfOptions" aria-expanded="false">检查设置</button></div>'+
 '<form id="pfSettings" hidden><label>安全边距 mm<input name="safe" type="number" required min="0" max="30" step="0.1"></label><label>胶装内侧 mm<input name="gutter" type="number" required min="0" max="40" step="0.1"></label><label>清晰度 PPI<input name="ppi" type="number" required min="50" max="2400"></label><label><input name="rgb" type="checkbox">提示 RGB 用色</label><button type="button" id="pfReset">恢复默认</button><button id="pfApply">应用</button></form>'+
 '<div id="pfGroups"></div><div class="pfFilter"><b id="pfCounter"></b><button id="pfDetails">本页记录</button><select id="pfLevel" aria-label="按严重程度筛选"><option value="0">全部等级</option><option value="2">仅风险</option><option value="1">仅复核</option></select></div><div id="pfList"></div><div class="pfFoot">按印刷尺寸估算。出血只核对范围，请另查底图是否铺满、转曲文字和印厂色彩要求。</div></div></div>';
 let result,group='',level=0,shown,index,cache;
 function refresh(){
  const data=api.read();
  const key=[data.items,data.slots,data.job.size,data.job.bleed,data.job.binding,data.job.margin,data.job.n,data.job.cover,data.job.jacket,data.config];
  if(!cache||key.some((x,i)=>x!==cache[i])){
   result=checkJob(data.job,data.items||[],data.slots||[],data.config);cache=key;
  }
  const dot=$('flightDot');dot.hidden=!result.pages.length;
  dot.dataset.status=result.errors?'red':result.issues.length?'yellow':'green';
  $('openFlight').title=summary(result);return result;
 }
 function show(p,issue=null){
  $('pfInspect')?.remove();index=result.pages.indexOf(p);
  $('pfPrev').disabled=index<=0;$('pfNext').disabled=index===result.pages.length-1;
  $('pfPage').textContent=p.label;
  $('pfJump').disabled=false;$('pfJump').textContent=p.cover?'查看封面':'定位此页';
  $('pfMeta').textContent=p.source;$('pfMeta').title=p.source;
  $('pfTrim').hidden=!p.b;$('pfMark').hidden=!issue?.boxes.length;
  proof(p,issue,result.job);
  for(const row of $('pfList').children)row.setAttribute('aria-pressed',!!issue&&row.item===issue);
 }
 function list(){
  const r=result,container=$('pfList');
  $('pfTotal').textContent=summary(r);$('pfTotal').dataset.risk=String(!!r.errors);
  const keys={'':'全部',...groups};
  const filtered=r.issues.filter(i=>!level||i.severity===level);
  shown=filtered.filter(i=>!group||i.key===group);
  $('pfGroups').replaceChildren(...Object.keys(keys).map(key=>{
   const count=key?filtered.filter(i=>i.key===key).length:filtered.length;
   const b=button(keys[key],()=>{group=key;list()});b.dataset.category=key;b.setAttribute('aria-pressed',group===key);
   b.append(el('small',count));return b;
  }));
  $('pfCounter').textContent=shown.length+' 项提示 · '+new Set(shown.map(i=>i.page)).size+' 页';
  container.replaceChildren();container.scrollTop=0;
  let offset=0;
  function more(){
   for(const issue of shown.slice(offset,offset+80)){
    const row=button('',()=>show(issue.page,issue));row.item=issue;row.className='pfRow';
    row.dataset.severity=issue.severity;
    const tag=el('span',issue.severity===2?'风险':'复核');
    const header=el('div','');header.append(tag,el('b',issue.page.label),el('small',groups[issue.key]));
    row.append(header,el('strong',issue.title),el('p',issue.advice));container.append(row);
   }
   offset+=80;
   if(offset<shown.length){const b=button('继续显示',()=>{b.remove();more()});container.append(b)}
  }
  more();
  if(!shown.length){
   const empty=el('div','');empty.className='pfNone';
   empty.append(el('strong',r.pages.length?'当前筛选下没有提示':'请先导入内页或独立封面'),el('p',r.pages.length?'可翻页查看各页检查记录。':'导入后将按当前设置检查五项印刷参数。'));
   if(!r.pages.length)empty.append(button('选择内页文件',()=>{dlg.close();$('pickFile').click()}));
   container.append(empty);
  }
  dlg.querySelector('.pfProof').classList.toggle('pfEmpty',!r.pages.length);
  $('pfDetails').disabled=$('pfDownload').disabled=!r.pages.length;
  if(shown.length)show(shown[0].page,shown[0]);
  else if(r.pages.length)show(r.pages[0]);
  else{
   $('pfMeta').textContent='等待导入';$('pfPage').textContent='暂无页面';
   for(const id of ['pfPrev','pfNext','pfJump'])$(id).disabled=true;
   const cv=$('flightPage');cv.width=440;cv.height=622;
   const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,440,622);g.setLineDash([8,7]);g.strokeStyle='#398361';g.lineWidth=2;g.strokeRect(26,26,388,570);
   $('pfTrim').hidden=$('pfMark').hidden=true;
  }
 }
 function turn(step){
  const page=result.pages[index+step];if(!page)return;
  const issue=shown.find(i=>i.page===page);show(page,issue);
  if(issue){
   const row=Array.from($('pfList').children).find(b=>b.item===issue);
   row?.scrollIntoView({block:'nearest'});
  }
  pageInfo();
 }
 function pageInfo(){
  $('pfInspect')?.remove();
  if(!result.pages.length)return;
  const p=result.pages[index];
  const box=el('div','');box.id='pfInspect';box.append(el('b',p.label+' · 检查记录'));
  for(const [key,v] of Object.entries(groups))if(p.notes[key])box.append(el('p',v+'　'+p.notes[key]));
  if(p.problem)box.append(el('p',p.problem));
  $('pfList').prepend(box);$('pfList').scrollTop=0;
 }
 const form=$('pfSettings');
 function fill(cfg){
  for(const k of ['safe','gutter','ppi'])form.elements[k].value=cfg[k];
  form.elements.rgb.checked=cfg.rgb;
 }
 function options(open){form.hidden=!open;$('pfOptions').setAttribute('aria-expanded',open);fill(result.config)}
 $('pfOptions').onclick=()=>options(form.hidden);
 $('pfReset').onclick=()=>fill(limits());
 form.onsubmit=e=>{
  e.preventDefault();const c={rgb:form.elements.rgb.checked};
  for(const k of ['safe','gutter','ppi'])c[k]=form.elements[k].valueAsNumber;
  api.configure(limits(c));refresh();options(false);list();
 };
 $('pfLevel').onchange=e=>{level=+e.target.value;list()};
 $('pfPrev').onclick=()=>turn(-1);$('pfNext').onclick=()=>turn(1);
 $('pfJump').onclick=()=>{dlg.close();api.jump(result.pages[index])};
 $('pfDetails').onclick=()=>$('pfInspect')?$('pfInspect').remove():pageInfo();
 $('pfClose').onclick=()=>dlg.close();
 dlg.onclose=()=>{if(!dlg.open){$('pfList').replaceChildren();shown=[];$('flightPage').width=1}};
 $('pfDownload').onclick=()=>save('\ufeff'+report(result,api.title(),api.binding()),'纸境-印前检查报告.txt','text/plain;charset=utf-8');
 dlg.onkeydown=e=>{if(e.target.matches('input,select'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}};
 function open(){
  refresh();group='';level=0;$('pfLevel').value='0';$('pfName').textContent=api.title()+'　·　'+result.job.size+'　·　'+api.binding();
  options(false);list();dlg.showModal();
  if(result.pages.length&&!result.issues.length)pageInfo();
 }
 $('openFlight').onclick=open;
 return {open,refresh};
}

