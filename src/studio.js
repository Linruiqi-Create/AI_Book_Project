import {Folio,clamp} from './folio.js';
import {icon} from './icons.js';
import {brief,parseBrief} from './intent.js';
import {sizes} from './order.js';
const $=id=>document.getElementById(id),click=(id,fn)=>$(id).onclick=fn;
const h=(id,str)=>$(id).innerHTML=str,txt=(id,str)=>$(id).textContent=str;
const play='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3.8a1.4 1.4 0 0 1 2.1-1.2l13 8.2a1.4 1.4 0 0 1 0 2.4l-13 8A1.4 1.4 0 0 1 6 20z"/></svg>';
const pause='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
const stamp='<svg viewBox="0 0 40 40" width="38" height="38" fill="none"><path fill="#a793ff" d="M1 10 20 19 39 10 20 36Z"/><path fill="#e3dcff" d="M1 5 17 9 20 32Z"/><path fill="#c0b1ff" d="M39 5 23 9 20 32Z"/><path fill="#7462bd" d="M1 10 12 28 20 36Z"/></svg>';
export class Studio{
 constructor(api){
  this.api=api;this.t=0;this.version=null;this.running=false;this.message=brief;this.key='';
  const root=this.root=document.createElement('section');root.id='studio';root.innerHTML=`
   <div class="haze"></div><div class="sthead"><div class="sig">${stamp}<strong>纸境</strong><span>Paperverse</span></div>
    <div class="sttabs"><button id="live" class="current">${icon('layers')}装订预演</button><button id="toDesk">${icon('book')}印前工作台</button></div>
    <div class="sttools"><button id="choose">${icon('upload')}导入 PDF</button><button id="stHelp" title="操作帮助" aria-label="操作帮助">${icon('help')}</button></div></div>
   <div id="theatre"><div id="glow"></div><div class="orbital"></div><canvas id="folio" aria-label="可旋转和展开的实体印张"></canvas><div class="pin" id="sink"></div><div class="pin" id="pickup"></div>
   <button id="compare">${icon('layers')}整单对比</button><div id="lens"><button id="near" aria-label="放大">${icon('plus')}</button><button id="far" aria-label="缩小">${icon('minus')}</button><span></span><button id="refocus" title="重置视角" aria-label="重置视角">${icon('reset')}</button></div>
   <div id="cue">${icon('drag')}<span id="cueText">拖动旋转 · 滚轮缩放</span></div></div>
   <section class="story"><button id="docChip" title="查看或替换文件">${icon('file')}<span id="docname"></span>${icon('down')}</button>
   <div id="kicker"></div><h1 id="headline"></h1><p id="storyText"></p>
   <button id="quote" title="编辑顾客原话与数量"><span id="quoteText"></span>${icon('next')}</button>
   <div id="specs"></div>
   <div class="actions"><button id="run"></button><button id="secondary"></button></div>
   </section>
   <div id="cut"><button id="playPause" title="播放或暂停" aria-label="播放或暂停">${play}</button><div class="sequence"><input id="timeline" type="range" min="0" max="1000" value="0" aria-label="装订时间轴"><div id="steps"></div></div><button id="restart" title="回到起点" aria-label="回到起点">${icon('replay')}</button></div>
   <div id="compareBar"><button id="before">直接补白</button><input id="sweep" type="range" min="0" max="1000" value="0" aria-label="对照两种封底方案"><button id="after">末页作封底</button></div>
   <div id="studioHint" role="status" hidden></div>`;
  document.body.append(root);this.canvas=$('folio');
  this.scene=new Folio(this.canvas,{stop:()=>{if(!this.scene.sideBySide)this.stop()},compare:x=>this.scrub((x-.12)/.76),count:(n,total)=>{txt('cueText',n===0?'直接补白 · 封底空白':n===total?'末页作封底 · 原稿第 '+this.p.n+' 页':'左右拖动 · 对比两种封底')},drag:v=>this.seek(v,true),drop:ok=>ok?this.repair():this.animate(.633,320),tap:()=>this.tap(),pins:(a,b,show)=>{
    [a,b].forEach(([x,y],i)=>{const el=$(i?'pickup':'sink');el.hidden=!show;el.style.left=x+'%';el.style.top=y+'%'});
  }});
  click('compare',()=>this.compare());click('before',()=>this.roll(0));click('after',()=>this.roll(1));$('sweep').oninput=e=>this.scrub(e.target.value/1000);
  click('choose',()=>{this.stop();$('file').click()});click('toDesk',()=>this.exit());click('live',()=>this.home());click('restart',()=>this.home());
  click('docChip',()=>this.files());click('quote',()=>this.edit());click('stHelp',()=>{
    this.stop();api.dialog('装订预演',`<p>点「整单对比」，左右拖动书阵，查看两种封底方案。对比不改动订单。</p><p>按空格键播放或暂停，拖时间轴查看印张如何对折。拖动书册旋转，滚轮缩放，R 复位。到达“找回末页”后，把右侧页面拖向左侧空白位置，或点修复。</p><p>点击顾客原话可以录入新要求。按出现顺序提取单个订单中的份数（1 至 999）、A4/A5/A6 和封底选择。请人工核对文件和未识别的要求。</p><p>进入「印前工作台」可逐页翻阅、检查每张纸正反面并导出。所有内容都在本机处理。</p>`)
  });
  click('run',()=>this.action());click('secondary',()=>this.alternate());click('near',()=>this.lens(.12));click('far',()=>this.lens(-.12));click('refocus',()=>this.scene.reset());click('playPause',()=>this.running?this.stop():this.advance());
  $('timeline').oninput=e=>{const t=+e.target.value/1000;this.stop();this.seek(t)};
  document.addEventListener('keydown',e=>{if(!this.active||$('dialog').open||e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey)return;
    if(this.scene.sideBySide){if(e.key==='Escape')this.leaveWall();if(e.key==='ArrowRight'||e.key==='ArrowLeft')this.roll(e.key==='ArrowRight'?1:0);return}
    if(e.code==='Space'&&(!e.target.matches('button')||e.target.id==='run')){e.preventDefault();$('playPause').click()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){this.stop();this.seek(this.t+(e.key==='ArrowRight'?1:-1)*.04)}
    if(e.key.toLowerCase()==='r')this.scene.reset();
  });
 }
 release(){this.scene.release();this.src=this.p=null;this.message='';this.key='';txt('docname','');txt('quoteText','');txt('storyText','');txt('headline','')}
 get active(){return document.body.classList.contains('cinema')}
 say(s){clearTimeout(this.toast);txt('studioHint',s);$('studioHint').hidden=false;this.toast=setTimeout(()=>$('studioHint').hidden=true,3800)}
 lens(d){this.scene.zoom=clamp(this.scene.zoom+d,.54,1.65);this.scene.draw()}
 open(){this.leaveWall();document.body.classList.remove('focus');document.body.classList.add('cinema');this.sync();this.scene.resize();this.home()}
 exit(tab){this.leaveWall();this.stop();document.body.classList.remove('cinema');this.api.work(tab);}
 sync(){
   const state=this.api.state();if(this.src!==state.src){this.message=state.src.tide?brief:'';this.scene.reset()}
   Object.assign(this,state);this.scene.load(this.src,this.p,this.q,this.size);this.key='';this.buildSteps();this.update();
 }
 compare(){
  this.stop();this.root.classList.add('comparing');const scene=this.scene;
  scene.sideBySide=true;scene.reveal=0;this.scrub(this.p.fixed?1:0);
  txt('kicker','两种装订方案　/　仅预览');h('headline','同一份原稿，<br>两种封底。');
  txt('storyText','左右拖动书阵，比较直接补白与保留末页的区别。'+(this.q>20?'共 '+this.q+' 本，抽取 20 本展示。':'这一单 '+this.q+' 本，都会使用同一种排法。'));
  h('run',icon('scan')+(this.p.fixed?'查看成品':'定位错页'));txt('secondary','返回预演');
  const now=performance.now(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick=t=>{scene.reveal=reduce?1:clamp((t-now)/700);scene.draw();if(scene.reveal<1)this.spreadId=requestAnimationFrame(tick)};
  this.spreadId=requestAnimationFrame(tick);
 }
 leaveWall(){if(!this.scene.sideBySide)return;cancelAnimationFrame(this.spreadId);cancelAnimationFrame(this.rollId);this.scene.sideBySide=false;this.root.classList.remove('comparing');this.scene.draw();this.key='';this.update()}
 scrub(value){cancelAnimationFrame(this.rollId);const v=this.scene.sweep=clamp(value);$('sweep').value=Math.round(1000*v);$('sweep').style.setProperty('--x',v*100+'%');this.scene.draw()}
 roll(target){const t0=performance.now(),start=this.scene.sweep;cancelAnimationFrame(this.rollId);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return this.scrub(target);
  const tick=t=>{const f=clamp((t-t0)/1020);this.scrub(start+(target-start)*f);if(f<1)this.rollId=requestAnimationFrame(tick)};this.rollId=requestAnimationFrame(tick)
 }
 get max(){return this.p.valid?1:.633}
 buildSteps(){const ready=this.p.valid;this.steps=[[0,'封面'],[.245,'翻至封底'],[.53,'展开印张'],[.633,ready?'核对页位':'找回末页'],[1,'成品']];
   $('steps').replaceChildren(...this.steps.map(([t,label],i)=>{const b=document.createElement('button');b.innerHTML=`<small>0${i+1}</small>${label}`;b.onclick=()=>{if(t>this.max){this.say('先把原末页放回封底，再核对成品。');this.animate(.633,1050);return}this.animate(t,Math.min(2150,340+Math.abs(this.t-t)*4100))};return b}));
 }
 home(){this.leaveWall();this.stop();this.scene.reset();this.seek(0)}
 stop(){cancelAnimationFrame(this.id);this.running=false;this.update()}
 seek(x,drag=false){this.t=this.scene.t=clamp(x,0,drag ? .804 : this.max);this.scene.draw();this.update()}
 animate(end,ms,done){
  this.stop();this.scene.reset();const t0=performance.now(),from=this.t;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(end-from)<.003){this.seek(end);done?.();return}
  this.running=true;this.update();const next=now=>{
   const phase=clamp((now-t0)/ms);this.seek(from+(end-from)*phase,from>.633&&end===.633);
   if(phase===1){this.running=false;this.update();done?.()}else this.id=requestAnimationFrame(next)
  };this.id=requestAnimationFrame(next);
 }
 advance(){if(this.running){this.stop();return}if(this.t>=this.max-.002)this.seek(0);this.animate(this.max,Math.max(450,(this.max-this.t)*8800))}
 tap(){if(this.t<.2)this.animate(.245,1580);else if(this.t<.61)this.animate(.633,2060);else if(this.t>.95)this.home()}
 repair(){this.stop();this.api.revise(true);this.sync();this.animate(1,Math.max(1600,9000*(1-this.t)))}
 action(){if(this.scene.sideBySide){this.leaveWall();if(!this.p.valid)this.animate(.633,1500);else this.animate(1,1450);return}if(this.running)return this.stop();if(!this.p.valid&&this.t>=.61)return this.repair();if(this.p.valid&&this.t>.94)return this.api.output();this.advance()}
 alternate(){if(this.scene.sideBySide)return this.leaveWall();if(this.p.fixed){this.stop();this.api.revise(false);this.sync();this.seek(.633)}else if(!this.p.valid&&this.t<.61)this.animate(.633,1500);else this.exit('impose')}
 update(){
  if(!this.p||this.scene.sideBySide)return;const {n,total,extra,fixed,valid,sheets,protect}=this.p,t=this.t;
  const chapter=t<.174?0:t<.392?1:t<.607?2:t<.85?3:4;
  const input=$('timeline');input.value=Math.round(t*1000);input.style.setProperty('--t',100*t+'%');
  const key=[this.running,chapter,t>=.61,t>=.805,t>.94,valid,fixed,this.q,n].join('/');if(this.key===key)return;this.key=key;
  Array.from($('steps').children).forEach((b,i)=>{b.classList.toggle('lit',i===chapter);b.classList.toggle('blocked',i===4&&!valid)});
  const isBad=extra>0&&protect&&!fixed,showingFault=extra>0&&protect&&t<.805;
  $('compare').hidden=!extra||!protect||this.running;txt('docname',this.src.name);txt('pickup',`原稿 ${n}　← 拖到左侧`);txt('sink',`封底 · 第 ${total} 页`);
  let title,explain,kicker=this.src.demo?'示例订单':'本地订单';
  if(chapter===0){
    title=isBad?`这 ${this.q} 本书，<br>封底会是空白。`:fixed?'封底已归位。':'装订前，<br>先翻一本。';
    explain=isBad?`原稿共 ${n} 页，骑马钉要补 ${extra} 页。直接补在最后，会把顾客指定的封底夹进内页。`:fixed?`原稿第 ${n} 页已移到第 ${total} 位。可重看修复过程，或进入工作台逐页检查。`:`每册 ${sheets} 张 ${sizes[this.size][2]} 纸，${this.q} 册共 ${sheets*this.q} 张。${extra?'依照当前选择，末尾保留空白。':'原稿正好印满，无需补白。'}`;
  }else if(chapter===1){
    title=showingFault?'翻到背面，<br>图案不见了。':extra?'留白，<br>是这次的选择。':'这一面是封底。';
    explain=showingFault?`现在看到的是直接补白的结果。最后一面是第 ${total} 页，而顾客要的是原稿第 ${n} 页。`:`当前封底是第 ${total} 页。把这本书拆开，看看它在印张上的位置。`;
  }else if(chapter===2){title='封面和封底，<br>在同一张纸上。';explain=`摊开最外层的 ${sizes[this.size][2]} 纸，右边是封面，左边才是封底。${showingFault?'原末页被排到了别的位置。':'对折之后，两面正好包住内页。'}`}
  else if(chapter===3){
    title=showingFault?(fixed?'末页正在<br>移向封底。':'把末页放回<br>封底的位置。'):'核对最外层印张。';
    const pos=imposedIndex(n,total);explain=showingFault?`原稿第 ${n} 页在第 ${pos.index} 张纸的${pos.back?'背':'正'}面。${fixed?'正在回看封底修复过程。':'将右边的图案拖到左侧空白处，或点击下方按钮。'}`:`封底在左，封面在右。${extra&&!protect?'封底按要求保留空白。':`原稿第 ${n} 页在最外侧。`}`;
  }else{title=fixed?'封底已归位。':'样书核对完成。';explain=`${fixed?`原稿 ${n} → 成册 ${total}，空白移到封底前。`:''}本次共 ${this.q} 册，需 ${sheets*this.q} 张 ${sizes[this.size][2]} 纸。${this.q>20?'画面最多展示 20 册。':'请确认后再导出。'}`}
  h('headline',title);txt('storyText',explain);
  h('kicker',`${isBad?icon('warn'):icon('check')} ${kicker}　/　${isBad?'封底风险':fixed?'已修复':'页序通过'}`);$('kicker').classList.toggle('ok',valid);
  const ev=this.message?parseBrief(this.message).events.filter(e=>e.key==='copies'):[];
  const first=ev.length>1&&ev.at(-1).value===this.q?`<s>${ev[0].value} 本</s> → `:'';
  h('quoteText',`<b>${this.message?'顾客要求':'设置订单'}</b>　${first}${this.q} 本 · ${protect?'保留末页作封底':'允许封底留白'}`);
  h('specs',`<span>${this.size} 成品</span><i></i><span>双面骑马钉</span><i></i><span>${n} 页原稿</span>`);
  txt('cueText',!valid&&t>=.61?'拖动原末页到空白封底':'拖动旋转　·　滚轮缩放');
  h('run',this.running?pause+'暂停预演':!valid&&t>=.61?icon('move')+'修复并重新装订':valid&&t>.94?icon('download')+'确认并导出':play+(t>.01?'继续预演':'开始预演'));
  h('secondary',fixed?icon('undo')+'撤销修复':!valid&&t<.61?'直接定位':'查看拼版');h('playPause',this.running?pause:play);
 }
 files(){this.leaveWall();this.stop();this.api.dialog('当前原稿','<p id="activeFile"></p><button class="dark" id="replaceFile">选择新的 PDF</button><button class="sub" id="sampleTide">装入《潮汐》示例订单</button><button class="sub" id="saveTide">下载《潮汐》原稿</button>');txt('activeFile',this.src.name+' · '+this.p.n+' 页');click('replaceFile',()=>{this.api.close();$('file').click()});click('sampleTide',async()=>{this.api.close();await this.api.sample();this.message=brief;this.open()});click('saveTide',()=>this.api.raw())}
 edit(){
  this.leaveWall();this.stop();const api=this.api;
  api.dialog('核对顾客要求',`<p id="fileCheck"></p><textarea id="messages" aria-label="顾客原话" placeholder="粘贴同一份小册子的顾客原话，例如：A5 印 30 本。改成 20 本，末页做封底。"></textarea><p id="found"></p>
   <label class="row">印刷份数<input type="number" min="1" max="999" id="orderQty"></label><label class="row">成品尺寸<select id="orderSize"><option>A4</option><option>A5</option><option>A6</option></select></label>
   <label class="row">原末页作封底<input type="checkbox" id="orderBack"></label><label id="needCheck"><input type="checkbox" id="verified"> 我已核对当前文件和待确认要求</label>
   <button id="applyOrder" class="dark">应用到这份原稿</button><p>本地规则提取，按消息顺序更新。仅处理单个文件的份数、尺寸和封底，其他要求请另行核对。</p>`);
  txt('fileCheck',this.src.name);$('messages').value=this.message;
  const parse=(initial=false)=>{const result=parseBrief($('messages').value,{size:this.size,protect:this.p.protect,copies:this.q});
    const {state,events,review}=result;
    $('orderQty').value=initial?this.q:state.copies;$('orderSize').value=initial?this.size:state.size;$('orderBack').checked=initial?this.p.protect:state.protect;
    const route=events.filter(e=>e.key==='copies').map(e=>e.value+' 本').join(' → ');
    const need=!!(review.length||state.revision);$('needCheck').hidden=!need;$('verified').checked=false;$('applyOrder').disabled=need;
    txt('found',[route,state.revision,review.length?'需人工核对：'+review.join('；'):''].filter(Boolean).join('　·　')||'请直接核对下方设置。');
  };parse(true);$('messages').oninput=()=>parse();$('verified').onchange=()=>$('applyOrder').disabled=!$('verified').checked;
  click('applyOrder',()=>{if(!$('orderQty').value||!$('orderQty').reportValidity())return;this.message=$('messages').value;api.apply(+$('orderQty').value,$('orderSize').value,$('orderBack').checked);api.close();this.sync();this.home()});
 }
}
function imposedIndex(slot,total){const n=Math.min(slot-1,total-slot);return {index:Math.floor(n/2)+1,back:n%2===1}}
