import {parseBrief} from './intent.js';

export function editOrder({dialog,close,name,message,size,copies,protect,apply}){
  const $=id=>document.getElementById(id);
  dialog('核对订单',`<p id="fileCheck"></p><textarea id="messages" aria-label="打印要求" placeholder="粘贴同一份小册子的打印要求，例如：A5 印 30 本。改成 20 本，末页做封底。"></textarea><p id="found"></p>
   <label class="row">印刷份数<input type="number" min="1" max="999" id="orderQty"></label><label class="row">成品尺寸<select id="orderSize"><option>A4</option><option>A5</option><option>A6</option><option>B5</option><option>B6</option></select></label>
   <label class="row">原末页作封底<input type="checkbox" id="orderBack"></label><label id="needCheck"><input type="checkbox" id="verified"> 我已核对当前文件和待确认要求</label>
   <button id="applyOrder" class="dark">应用到这份原稿</button><p>本地规则提取，按消息顺序更新。仅处理一份小册子的份数、尺寸和封底，其他要求请另行核对。</p>`);
  $('fileCheck').textContent=name;
  $('messages').value=message;
  const initial={size,copies,protect};
  function parse(keepSettings=false){
    const {state,events,review}=parseBrief($('messages').value,initial);
    const values=keepSettings?initial:state;
    $('orderQty').value=values.copies;
    $('orderSize').value=values.size;
    $('orderBack').checked=values.protect;
    const route=events.filter(e=>e.key==='copies').map(e=>e.value+' 本').join(' → ');
    const need=!!(review.length||state.revision);
    $('needCheck').hidden=!need;
    $('verified').checked=false;
    $('applyOrder').disabled=need;
    $('found').textContent=[route,state.revision,review.length?'需人工核对：'+review.join('；'):''].filter(Boolean).join('　·　')||'请直接核对下方设置。';
  }
  parse(true);
  $('messages').oninput=()=>parse();
  $('verified').onchange=()=>$('applyOrder').disabled=!$('verified').checked;
  $('orderQty').required=true;
  $('applyOrder').onclick=()=>{
    if(!$('orderQty').reportValidity())return;
    apply($('messages').value,+$('orderQty').value,$('orderSize').value,$('orderBack').checked);
    close();
  };
}
