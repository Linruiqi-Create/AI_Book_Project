import {instructions,parseReply,validateRequest} from './aiProtocol.js';
import {describe,materialize} from './aiPlan.js';
const $=id=>document.getElementById(id);
const api='/api/plan',headers={'X-Paperverse':'plan'};
const local=!document.querySelector('meta[name="pv-bridge"]')&&location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);
const ticket=()=>crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0');

export function aiDialog({read,ready,dialog,close,flash},preview,submit){
 const bar=$('request');
 return function open(){
  if(!ready())return;
  const board=read();let context;
  try{context=describe(board)}catch(e){flash(e.message,5000);return}
  dialog('AI 整理打印要求',`<section id="aiPanel">
   <label for="aiText">打印要求</label><textarea id="aiText" rows="3" maxlength="3000" placeholder="例如：每位组员一套报告，我们组有三人。封面背后空着，评分表只交一张。"></textarea>
   <details id="aiMaterials"><summary></summary><div class="aiLegend">本机原名与页数 <span>发给 AI 的简称 · 可改</span></div><div id="aiNames"></div></details>
   <div class="aiHint">只提供要求、简称、页数、任务参数和随机单号。请删去要求里的个人信息。原文件与正文留在本机。</div>
   <div id="aiModes"><button id="aiManual">复制给 AI</button><button id="aiDirect">豆包直连</button></div>
   <div id="copyPath"><button class="dark" id="aiCopy">1　复制要求与材料清单</button>
   <textarea id="aiFallback" readonly hidden aria-label="手动复制提示词"></textarea>
   <label for="aiReply">2　发给豆包，再粘贴完整回复</label><textarea id="aiReply" maxlength="20000" rows="2" placeholder="在豆包或其他 AI 应用中发送，复制回复到这里"></textarea>
   <button class="orange" id="aiPreview">检查并预览排法</button></div>
   <div id="directPath" hidden><div id="aiAccess"></div><button class="orange" id="aiSend" disabled>发送给豆包并预览</button></div>
   <div id="aiFeedback" role="status"></div><button id="aiLocal">改用本地规则整理</button>
  </section>`);
  const panel=$('aiPanel'),text=$('aiText'),reply=$('aiReply'),send=$('aiSend'),access=$('aiAccess');
  const alive=()=>panel.isConnected&&$('dialog').open;
  const feedback=(msg='',warn=false)=>{if(alive()){$('aiFeedback').textContent=msg;$('aiFeedback').classList.toggle('warn',warn)}};
  let id=ticket(),controller;
  text.value=bar.value.trim()||board.message||'';
  const aliases=context.tasks.flatMap(task=>task.parts);
  function describeNames(){panel.querySelector('summary').textContent=aliases.length+' 段材料 · '+aliases.slice(0,4).map(p=>p.label).join('、')+(aliases.length>4?'…':'')}
  describeNames();
  function update(){id=ticket();reply.value='';$('aiFallback').hidden=true;feedback();bar.value=text.value}
  text.oninput=update;
  for(const item of aliases){
   const row=document.createElement('label'),name=document.createElement('span'),alias=document.createElement('input');
   name.textContent=`${item.id}. ${context.parts[item.id-1].file} · ${item.pages} 页`;name.title=name.textContent;
   alias.value=item.label;alias.maxLength=40;alias.oninput=()=>{item.label=alias.value.trim();describeNames();update()};
   row.append(name,alias);$('aiNames').append(row);
  }
  function input(){return validateRequest({ticket:id,request:text.value.trim(),tasks:context.tasks,focus:context.focus})}
  function mode(direct){
   $('copyPath').hidden=direct;$('directPath').hidden=!direct;
   $('aiManual').setAttribute('aria-pressed',!direct);$('aiDirect').setAttribute('aria-pressed',direct);feedback();
  }
  $('aiManual').onclick=()=>mode(false);$('aiDirect').onclick=()=>mode(true);
  mode(false);
  function connection(state){
   send.disabled=state!=='ready';send.hidden=send.disabled;
   const hint={offline:'双击版支持复制。直连请从项目目录启动本机服务。',missing:'本机未配置方舟 API Key。可直接使用复制模式。',unconfirmed:'尚未确认安心体验模式，直连已锁定。',paused:'方舟用量达限，请改用复制或本地整理。',ready:'已配置豆包 Seed 2.0 Mini。每次点击发送一次，消耗方舟额度。纸境无法查询余额，未开启安心体验可能扣费。'};
   access.textContent=hint[state]||hint.offline;
   if(state!=='ready')access.append(document.createElement('br'),'请从完整项目启动豆包版，在本机设置页确认方舟「安心体验模式」并配置密钥。');
  }
  connection('offline');
  if(local)fetch(api,{headers,cache:'no-store'}).then(r=>r.json()).then(({state})=>{if(alive()){
   connection(state);
  }}).catch(()=>{});
  $('aiLocal').onclick=()=>{bar.value=text.value;close();submit()};
  $('aiCopy').onclick=async()=>{
   let prompt;
   try{prompt=instructions+'\n输入 JSON：\n'+JSON.stringify(input())}catch(e){return feedback(e.message,true)}
   try{await navigator.clipboard.writeText(prompt);feedback('已复制。发送给 AI 后，把完整回复粘回来。');reply.focus()}
   catch{if(!alive())return;const fallback=$('aiFallback');fallback.value=prompt;fallback.hidden=false;fallback.select();feedback('浏览器限制剪贴板，请按 Ctrl+C 复制选中内容。')}
  };
  function propose(request,plan,source){
   if(!alive()||id!==request.ticket)return;
   const result=materialize(board,request,plan);
   bar.value=request.request;preview({...result,source},open);
  }
  $('aiPreview').onclick=()=>{try{const request=input();propose(request,parseReply(reply.value,request),'粘贴的 AI 方案')}catch(e){feedback(e.message,true)}};
  $('dialog').addEventListener('close',()=>controller?.abort(),{once:true});
  send.onclick=async()=>{
   if(controller)return;
   let request;try{request=input()}catch(e){return feedback(e.message,true)}
   controller=new AbortController();
   const controls=panel.querySelectorAll('button,input,textarea');controls.forEach(e=>e.disabled=true);
   const timer=setTimeout(()=>controller?.abort(),30000);
   feedback('豆包正在整理材料… 关闭可停止等待。');
   try{
    const res=await fetch(api,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(request),signal:controller.signal});
    const data=await res.json();if(!res.ok)throw Error(data.error||'服务不可用，请改用复制。');
    propose(request,data.plan,'豆包直连'+(data.tokens?' · '+data.tokens+' tokens':''));
   }catch(e){feedback((e.name==='AbortError'?'等待超时':e.message)+' 原排法已保留。',true)}
   finally{clearTimeout(timer);controller=null;controls.forEach(e=>e.disabled=false)}
  };
  text.focus();
 };
}
