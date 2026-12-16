import {proofForPrint} from './pdf.js';
import {flow,isPunch,printCanvas,imagePage} from './materials.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Full-resolution rendering is local to a reading session. No document-wide texture inflation.
export function reader({src,p,slot,format,margin,visit,correct,write}){
 const modal=$('reader');let start=slot,pair=false,light=false,scale=1,x=0,y=0,drag,sequence=0,stock=isPunch(p.binding),width,height;
 const verso=()=>start%2?start+1:start-1;
 const itemAt=n=>src.items[p.slots[n-1]?.source-1];
 modal.innerHTML=`<div class="readBar"><button id="readClose" aria-label="关闭预览">${icon('prev')} 返回</button><span id="readTitle"></span><div class="readGroup"><button id="solo">单页</button><button id="pair">并排</button><button id="light" title="镜像叠加同一张纸的背面" ${p.binding&&!['duplex','glue','sewn'].includes(p.binding)?'hidden':''}>透纸</button></div><button id="readStock" ${isPunch(p.binding)?'':'hidden'}>孔位</button><button id="readCorrect">局部修字</button><button id="readWrite">正文编辑</button></div>
 <div id="readSurface"><div id="readSheets"></div><div id="readStatus" role="status"></div></div>
 <div class="readFoot"><label id="lightBar" hidden><span id="lightLabel"></span><input id="lightAmount" aria-label="背面显影强度" type="range" min="5" max="85" value="40"><output id="lightValue">40%</output></label><span id="readSource"></span><div class="readGroup"><button id="readPrev" aria-label="上一页">${icon('prev')}</button><span id="readCount"></span><button id="readNext" aria-label="下一页">${icon('next')}</button></div><div class="readGroup"><button id="readMinus" aria-label="缩小">−</button><button id="readScale" title="适合窗口"></button><button id="readPlus" aria-label="放大">＋</button><button id="readWidth">适合宽度</button></div></div>`;
 const stage=$('readSurface'),sheets=$('readSheets'),status=$('readStatus');modal.showModal();
 const layout=()=>{
  const count=pair?2:1,sw=stage.clientWidth,sh=stage.clientHeight;
  width=Math.min((sw-40-18*(count-1))/count,(sh-44)/Math.SQRT2);height=width*Math.SQRT2;
  const maxX=Math.max(0,(scale*(width*count+18*(count-1))-sw)/2+28),maxY=Math.max(0,(scale*height-sh)/2+28);
  x=clamp(x,-maxX,maxX);y=clamp(y,-maxY,maxY);
  sheets.style.height=height+'px';sheets.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  $('readScale').textContent=Math.round(scale*100)+'%';$('readMinus').disabled=scale<=.65;$('readPlus').disabled=scale>=6;
 };
 function zoom(next,dx=0,dy=0){next=clamp(next,.65,6);x=dx+(x-dx)*next/scale;y=dy+(y-dy)*next/scale;scale=next;layout()}
 function select(n){
  slot=n;visit(slot);const item=itemAt(slot);
  $('readTitle').textContent=item?item.file+'  /  '+item.origin:'自动补白';$('readCorrect').disabled=!item;$('readWrite').disabled=!item||!(item.manual||item.flow||item.runs?.length);
  for(const cv of sheets.children)cv.classList.toggle('reading',pair&&Number(cv.dataset.page)===slot);
  $('readSource').textContent=light?'正面与背面镜像对位 · 仅预览':'第 '+slot+' 页  ·  '+format+(stock?'  ·  留边 '+margin+' mm':'  ·  滚轮缩放，拖动平移');
 }
 function load(){
  const key=++sequence;start=clamp(start,1,p.total-Number(pair));
  const last=start+Number(pair);$('readCount').textContent=`${start}${pair?' – '+last:''} / ${p.total}`;
  $('readPrev').disabled=start===1;$('readNext').disabled=last===p.total;$('pair').disabled=p.total===1;
  for(const [id,active] of [['solo',!pair&&!light],['pair',pair],['light',light],['readStock',stock]])$(id).setAttribute('aria-pressed',active);
  $('lightBar').hidden=!light;
  if(light)$('lightLabel').textContent='第 '+start+' 页  /  背面 '+verso()+' 页'+(itemAt(verso())?'':' · 补白');
  sheets.replaceChildren();status.textContent='';let remain=0;
  for(const n of light?[start,verso()]:pair?[start,last]:[start]){
   const item=itemAt(n),canvas=document.createElement('canvas');canvas.dataset.page=n;canvas.title='第 '+n+' 页';sheets.append(canvas);
   if(light&&n!==start){canvas.className='verso';canvas.style.opacity=$('lightAmount').value/100}
   const paint=cv=>{
    if(stock)cv=printCanvas(cv,format,p.binding,margin,true);
    canvas.width=cv.width;canvas.height=cv.height;canvas.getContext('2d').drawImage(cv,0,0);
   };
   if(!item){canvas.width=800;canvas.height=1131;const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,800,1131);continue}
   paint(src.pages[p.slots[n-1].source-1]);
   if(item.original){
    remain++;status.textContent='正在精绘原页…';
    proofForPrint(item,2500).then(cv=>{if(key===sequence){paint(cv);if(!--remain&&status.textContent==='正在精绘原页…')status.textContent=''}}).catch(()=>{if(key===sequence)status.textContent='无法精绘，显示工作台预览'});
   }else if(item.blocks&&!item.patches.length&&!item.turn){paint(flow(item.blocks,item.file,1,2)[0].base)}else if(item.imageFile&&!item.patches.length&&!item.turn){createImageBitmap(item.imageFile).then(im=>{if(key===sequence)paint(imagePage(im,item.file,2500).base);im.close()}).catch(()=>{})}
  }
  select(clamp(slot,start,last));layout();
 }
 function step(by){start=clamp(start+by,1,p.total-Number(pair));slot=start;x=y=0;load()}
 const fit=()=>{scale=1;x=y=0;layout()};
 for(const id of ['pair','solo','light'])$(id).onclick=()=>{pair=id==='pair';light=id==='light';start=slot;fit();load()};
 $('lightAmount').oninput=e=>{sheets.querySelector('.verso').style.opacity=e.target.value/100;$('lightValue').textContent=e.target.value+'%'};
 $('readStock').onclick=()=>{stock=!stock;load()};$('readPrev').onclick=()=>step(-1);$('readNext').onclick=()=>step(1);
 $('readScale').onclick=fit;$('readPlus').onclick=()=>zoom(scale*1.25);$('readMinus').onclick=()=>zoom(scale/1.25);
 $('readWidth').onclick=()=>{zoom((stage.clientWidth-42)/(pair?width*2+18:width));y=height*scale/2;x=0;layout()};
 const point=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]};
 stage.onwheel=e=>{e.preventDefault();zoom(scale*Math.exp(-e.deltaY*.0015),...point(e))};
 stage.onpointerdown=e=>{if(e.button>0||drag)return;drag={a:e.clientX,b:e.clientY,x,y,n:Number(e.target.dataset.page)};stage.setPointerCapture(e.pointerId)};
 stage.onpointermove=e=>{if(!drag)return;x=drag.x+e.clientX-drag.a;y=drag.y+e.clientY-drag.b;layout()};
 stage.onpointercancel=()=>drag=null;
 stage.onpointerup=e=>{if(drag?.n&&Math.hypot(e.clientX-drag.a,e.clientY-drag.b)<5)select(drag.n);drag=null};
 stage.ondblclick=e=>scale>1.02?fit():zoom(2.2,...point(e));
 modal.onkeydown=e=>{e.stopPropagation();if(e.target.matches('input'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft')step(e.key==='ArrowRight'?1:-1);if(e.key==='0')fit();if(e.key==='+'||e.key==='=')zoom(scale*1.2);if(e.key==='-')zoom(scale/1.2)};
 $('readClose').onclick=()=>modal.close();$('readCorrect').onclick=()=>{modal.close();correct()};$('readWrite').onclick=()=>{modal.close();write()};
 const watch=new ResizeObserver(layout);watch.observe(stage);
 modal.onclose=()=>{sequence++;watch.disconnect();modal.onkeydown=modal.onclose=null;modal.replaceChildren()};load();
}
