import {Book} from './book.js';
import {plan,ticket} from './order.js';
import {icon} from './icons.js';
import {artwork} from './art.js';
const $=id=>document.getElementById(id),ui=(id,fn)=>$(id).onclick=fn;
const padded=i=>String(i).padStart(2,'0');
let p=plan(13),selected=1,examining=false,confirmed=false,busy=false,job=0,zoom=1,book;
const thumbs=new Map();
function thumb(side){
  const key=side.kind==='body'?side.source:side.kind;
  if(!thumbs.has(key))thumbs.set(key,artwork(side.kind,side.source,154));
  const cv=thumbs.get(key),copy=cv.cloneNode();copy.getContext('2d').drawImage(cv,0,0);return copy;
}
function flags(){
  const s=p.slots[selected-1];
  $('counter').innerHTML=`<b>${padded(s.slot)}</b><span>/</span><span>${padded(p.total)}</span>`;
  $('prev').disabled=selected===1||busy;$('next').disabled=selected===p.total||busy;
  $('caption').textContent=busy?'':`${s.source?'原稿 '+padded(s.source):'补入空白'}  ·  成册第 ${s.slot} 位${s.slot===1?'  /  封面':s.slot===p.total?'  /  封底':s.kind==='back'?'  /  原封底':''}`;
  $('viewText').textContent=!book?'二维页序 · 阅读顺序':examining?'空间拆解 · 阅读顺序':'成册预览';
  $('tapHint').textContent=examining?'点击选择页位':'点击书页翻页';
  $('split').lastElementChild.textContent=examining?'合拢':'拆解';$('split').classList.toggle('on',examining);
  book?.select(selected);if(!book)picker($('flat'));
}
function act(id,label,ico,fn,disabled=false){
  const el=document.createElement('button');el.id=id;el.innerHTML=`${icon(ico)}${label}`;el.disabled=disabled;el.onclick=fn;$('follow').append(el);
}
function render(){
  flags();$('sheets').textContent=p.sheets;$('slots').textContent=p.total;$('quoteCount').textContent=p.n;
  document.body.classList.toggle('passed',p.valid);
  $('stateIcon').innerHTML=icon(p.valid?'check':'warn');
  $('issue').textContent=busy?'正在调整页序':p.fixed?'封底已归位':p.valid?'页序正确':'封底错位';
  $('reason').innerHTML=busy?`原稿第 ${p.n} 页与 ${p.extra} 页空白交换位置，前 ${p.n-1} 页保持不变。`:p.fixed?`空白页已移到第 <b>${p.n}–${p.total-1}</b> 位。原稿第 <b>${p.n}</b> 页现在是成册封底。`:p.valid?`原稿正好印满 <b>${p.sheets}</b> 张对折纸，无需补空白页。第 ${p.n} 页就是封底。`:`末尾直接补 <b>${p.extra} 页空白</b>，原稿第 ${p.n} 页会留在内页，<b>封底将变成空白。</b>`;
  $('diagram').replaceChildren();
  for(const s of p.slots.slice(-4)){
    const btn=document.createElement('button'),mini=document.createElement('span');
    btn.className=s.slot===p.total?'end':'';btn.title=`成册 ${s.slot} · ${s.source?'原稿 '+s.source:'空白页'}`;
    mini.className=`mini ${!s.source?'empty':''}`;if(s.source)mini.append(thumb(s));btn.append(mini,padded(s.slot));btn.disabled=busy;btn.onclick=()=>goto(s.slot);$('diagram').append(btn);
  }
  $('diagramLegend').innerHTML=`<span>${p.fixed?'补入空白':p.valid?'成册页位':p.extra===3?'原封底':'末四页位'}</span><span>${p.valid?'封底 ✓':'空白封底'}</span>`;
  const main=$('primary');main.disabled=busy;$('follow').replaceChildren();
  if(!p.valid&&!examining){
    main.innerHTML=`${icon('layers')}展开检查${icon('rightLong')}`;main.onclick=()=>spread(1,true);
  }else if(!p.valid){
    main.innerHTML=`${icon('move')}把 ${p.extra} 页空白移到封底前`;main.onclick=()=>relocate(true);
  }else{
    main.innerHTML=`${icon(confirmed?'order':'check')}${confirmed?'查看工单预览':'确认并预览工单'}`;main.onclick=confirmOrder;
  }
  if(!p.valid)act('blocked','确认工单','lock',null,true);
  if(p.valid&&!busy)act('seeBack','查看封底','book',()=>goto(p.total,true));
  if(p.fixed){act('undo','撤销','undo',()=>relocate(false));if(!busy)act('again','重播','replay',()=>relocate(false,true))}
  if(busy)main.innerHTML='调整中…';
  $('separate').disabled=$('split').disabled=!book||busy;
  $('counter').disabled=busy;$('replayIntro').disabled=!book||busy;
}
function goto(slot,close=false){
  if(busy)return;
  book?.stopIntro();selected=Math.min(p.total,Math.max(1,slot));
  if(close&&book){examining=false;book.reset();book.spread(0,850)}
  if(book&&!examining)book.turn(selected);
  render();
}
function spread(value,inspect=false,ms=875){
  if(!book||busy)return;book.stopIntro();examining=value>0;
  if(inspect){selected=p.n;book.reset()}
  if(!examining)book.turn(selected);
  book.spread(value,ms);render();
}
function relocate(to,replay=false){
  const id=++job;confirmed=false;busy=true;examining=true;selected=to?p.total:p.n;
  p=plan(p.n,to);render();
  function end(){if(job!==id)return;busy=false;render();if(replay)relocate(true)}
  function start(){if(job===id)book.move(to?1:0,end)}
  if(!book){end();return}
  book.reset();book.spread(1,book.s.open>.997?0:630,start);
}
function newOrder(){
  job++;confirmed=false;busy=false;p=plan(+$('count').value);selected=1;examining=!book;
  finish();if(book)book.load(p);render();
}
function finish(){$('skip').hidden=true;document.body.classList.remove('intro')}
function intro(){
  if(!book)return;book.stopIntro();if(busy)return;
  selected=1;examining=false;render();document.body.classList.add('intro');$('skip').hidden=false;book.intro();
}
function modal(label,title,html){
  $('content').innerHTML=`<div class="kicker">${label}</div><h2>${title}</h2>${html}`;
  $('dialog').showModal();
}
function confirmOrder(){
  if(busy||!p.valid)return;
  const t=ticket(p,true);if(!t)return;confirmed=true;render();
  const rows=[['文件',t.name],['规格',`${$('size').value} · ${$('print').value}`],['装订','左侧骑马钉 · 同纸自封面'],['用纸',`${t.sheets} 张对折纸 / ${t.total} 个页位`],['原稿',`${t.original} 页（含封面、封底）`],['空白页位',t.blanks.join('、')||'无'],['封底',`原稿 ${t.original} → 成册 ${t.back}`]];
  modal('示例订单  /  已确认','工单预览',rows.map(([k,v])=>`<div class="tiny"><span>${k}</span><span>${v}</span></div>`).join('')+'<p>仅核对成册阅读顺序。未生成印刷拼版，未发送至打印机。</p><button id="done" class="action">完成核对</button>');ui('done',()=>$('dialog').close());
}
function picker(el){
  el.replaceChildren();for(const side of p.slots){
    const btn=document.createElement('button');btn.append(thumb(side),`${padded(side.slot)} · ${side.source?'原 '+side.source:'空白'}`);btn.className=`${selected===side.slot?'chosen':''} ${side.kind}`;
    btn.onclick=()=>{$('dialog').close();goto(side.slot)};el.append(btn);
  }
}
function scrub(v){
  if(book&&examining)$('viewText').textContent=v<.79?'书页扇展':'空间拆解 · 阅读顺序';
  $('separate').value=Math.round(v*100);$('separate').style.setProperty('--progress',`${v*100}%`)}
const canvas=$('scene');
if(canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})){
  book=new Book(canvas,$('labels'),{
    frame:(v,t)=>{scrub(v);if(t>.91&&t<1)document.body.classList.remove('intro')},
    pick:(id,op)=>{const s=p.slots.find(s=>s.id===id);if(s)goto(op>.1?s.slot:s.slot%2?s.slot+1:s.slot-1)},
    zoom:z=>{zoom=z;$('zoom').textContent=Math.round(z*100)+'%'},finish
  });
}else{
  $('flat').hidden=false;canvas.hidden=true;for(const k of ['replayIntro','plus','minus','reset','zoom'])$(k).disabled=true;
  document.querySelector('.guide').hidden=true;
}
ui('counter',()=>{if(busy)return;modal('成册页位 · 原稿页码','选择页位','<div class="picker" id="picker"></div>');picker($('picker'))});
ui('skip',()=>book.stopIntro());ui('replayIntro',intro);ui('prev',()=>goto(selected-1));ui('next',()=>goto(selected+1));
ui('split',()=>spread(examining?0:1));ui('minus',()=>book.zoom(zoom-.1));ui('plus',()=>book.zoom(zoom+.1));ui('zoom',()=>book.zoom(1));ui('reset',()=>{book.stopIntro();book.reset()});
$('separate').oninput=e=>{
  if(!book||busy)return;
  const value=+e.target.value/100;
  if(Boolean(value)!==examining)spread(value,false,0);
  else {book.stopIntro();book.spread(value,0)}
};
$('count').onchange=newOrder;
$('size').onchange=()=>{confirmed=false;book?.stopIntro();book?.animate('size',({A4:1.12,A5:1,A6:.78})[$('size').value],580);render()};
$('print').onchange=()=>{confirmed=false;book?.stopIntro();document.body.classList.toggle('bw',$('print').selectedIndex===1);render()};
ui('screen',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());
ui('help',()=>modal('纸境  /  PAPERVERSE','操作帮助',`<p>拖动书本旋转，滚轮缩放。点击右页向后翻，点击左页往前翻。底部页码可以直接跳到任意页位。</p><p>点「展开检查」或拖动拆解滑杆，查看阅读顺序。点击任一页可核对原稿页码和成册页位。空白页上的虚线和文字只是检查标记。</p><p>本例为同纸自封面，双面印刷后对折，每张纸提供 4 个页位。尺寸预览为示意比例，页序不等于印刷拼版。</p><p>← / → 选页　空格 拆解或合拢　R 复位视角　Esc 跳过开场</p>`));
document.querySelector('.close').onclick=()=>$('dialog').close();$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()};
document.onkeydown=e=>{
  if($('dialog').open||e.target.matches('select,input'))return;
  if(e.key==='Escape')book?.stopIntro();if(e.key==='ArrowLeft')goto(selected-1);if(e.key==='ArrowRight')goto(selected+1);
  if(e.key.toLowerCase()==='r')book?.reset();if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();$('split').click()}
};
newOrder();
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  let show=true;
  try{show=!sessionStorage.getItem('paperverse-intro');sessionStorage.setItem('paperverse-intro','1')}catch{}
  if(show)intro();
}

document.body.classList.remove('loading');
