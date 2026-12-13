import {paintPage,revised} from './materials.js';
import {sizes} from './order.js';
const $=id=>document.getElementById(id),clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function correct(item,format,apply,initial,write){
 const modal=$('corrector'),cv=$('paperEdit'),paper=$('proofPage'),rect=$('rect'),input=$('replacement');
 const w=cv.width=item.base.width,h=cv.height=item.base.height,px=w/(sizes[format][0]*72/25.4);
 const context=cv.getContext('2d'),base=paintPage({...item,turn:0});let start,box,zoom=1,patch,editing=-1;
 $('toWriter').hidden=!(item.manual||item.flow||item.runs?.length);$('toWriter').onclick=()=>{modal.close();write(initial)};
 $('correctName').textContent=item.file+' · '+item.origin;
 $('editHint').textContent=item.runs?.length?'点击文字行修改，或按住拖出一个框。':'在错字上拖出一个框。取消遮盖即可在空白处添加文字。';
 $('saveEdit').disabled=true;rect.hidden=true;input.value='';$('heavy').checked=false;$('ink').value='#17171c';$('family').value='Microsoft YaHei';$('cover').checked=true;
 context.drawImage(base,0,0);modal.showModal();
 const resize=()=>{paper.style.width=Math.max(70,Math.min(paper.parentElement.clientWidth-32,(paper.parentElement.clientHeight-30)*w/h)*zoom)+'px'};
 resize();const observer=new ResizeObserver(resize);observer.observe(paper.parentElement);
 const setBox=b=>{Object.assign(rect.style,{left:b.x/w*100+'%',top:b.y/h*100+'%',width:b.w/w*100+'%',height:b.h/h*100+'%'});rect.hidden=false};
 function preview(){if(!box)return;
  patch={...box,text:input.value,ink:$('ink').value,bg:$('paint').value,cover:$('cover').checked,bold:$('heavy').checked,font:$('family').value,size:clamp(+$('fontPt').value,3,144)*px};
  const measure=context;measure.font=(patch.bold?'bold ':'')+patch.size+'px '+patch.font;
  const need=Math.max(...patch.text.split('\n').map(t=>measure.measureText(t).width))+3;
  const obstacle=(item.runs||[]).filter(r=>r.x>=box.x+box.w-1&&r.y<box.y+box.h&&r.y+r.h>box.y).reduce((end,r)=>Math.min(end,r.x),w);
  patch.w=Math.min(w-box.x,Math.max(box.w,Math.min(need,obstacle-box.x)));
  patch.erase=box.w;setBox(patch);
  $('editHint').textContent=need>patch.w+1?'文字超过可用宽度。请缩小字号，或用正文编辑自动换行。':'可在右侧空白处延长文字，原框以外的底图会保留。';
  const temp=editing<0?base:paintPage({...item,turn:0},item.patches.filter((_,i)=>i!==editing));
  context.drawImage(paintPage({base:temp,turn:0,patches:[patch]}),0,0);
  $('saveEdit').disabled=(!patch.text&&!patch.cover)||!$('fontPt').checkValidity();
 }
 function select(b){
  editing=item.patches.indexOf(b);box={x:clamp(b.x,0,w-4),y:clamp(b.y,0,h-4)};
  box.w=clamp(b.erase||b.w,4,w-box.x);box.h=clamp(b.h,4,h-box.y);setBox(box);
  input.value=b.text||'';$('heavy').checked=!!b.bold;$('family').value=b.font||'Microsoft YaHei';$('ink').value=b.ink||'#161620';$('cover').checked=b.cover??true;
  const ctx=base.getContext('2d'),samples=[];
  for(const edge of [0,1])for(let j=0;j<=8;j++)samples.push(ctx.getImageData(Math.floor(box.x+j*(box.w-1)/8),Math.floor(box.y+edge*(box.h-1)),1,1).data);
  $('paint').value=b.bg||'#'+[0,1,2].map(k=>samples.map(s=>s[k]).sort((a,b)=>a-b)[9].toString(16).padStart(2,'0')).join('');
  $('fontPt').value=clamp(Math.round((b.size||box.h*.76)*2/px)/2,3,144);preview();input.focus();input.select();
 }
 const point=e=>{const r=cv.getBoundingClientRect();return {x:clamp((e.clientX-r.left)*w/r.width,0,w),y:clamp((e.clientY-r.top)*h/r.height,0,h)}};
 const zone=e=>{const a=point(e);return {x:Math.min(a.x,start.x),y:Math.min(a.y,start.y),w:Math.abs(a.x-start.x),h:Math.abs(a.y-start.y)}};
 cv.onpointerdown=e=>{if(e.button!==0)return;start=point(e);cv.setPointerCapture(e.pointerId)};
 cv.onpointermove=e=>{if(start)setBox(zone(e))};cv.onpointercancel=()=>{start=null;rect.hidden=!box;if(box)setBox(box)};
 cv.onpointerup=e=>{if(!start)return;const b=zone(e),p=start;start=null;
  if(b.w>7&&b.h>6)return select(b);
  const hit=[...item.patches].reverse().concat(item.runs||[]).find(r=>p.x>=r.x-2&&p.x<=r.x+r.w+2&&p.y>=r.y-2&&p.y<=r.y+r.h+2);
  select(hit||{x:p.x,y:p.y,w:w*.32,h:w*.048,cover:false});
 };
 for(const k of ['replacement','fontPt','heavy','ink','cover','paint','family'])$(k).oninput=preview;
 $('shrinkEdit').onclick=()=>{zoom=Math.max(1,zoom-.5);resize()};$('growEdit').onclick=()=>{zoom=Math.min(5,zoom+.5);resize()};$('fitEdit').onclick=()=>{zoom=1;resize()};
 $('cancelEdit').onclick=()=>modal.close();$('saveEdit').onclick=()=>{if(!patch)return;const patches=item.patches.slice();if(editing<0)patches.push(patch);else patches[editing]=patch;modal.close();apply(revised(item,{patches}))};
 if(initial)select(initial);
 modal.onclose=()=>{observer.disconnect();cv.width=cv.height=1;cv.onpointermove=cv.onpointerdown=cv.onpointercancel=cv.onpointerup=null;modal.querySelectorAll('button,input,textarea,select').forEach(el=>{el.onclick=el.oninput=null});input.value='';$('correctName').textContent='';modal.onclose=null};
}
