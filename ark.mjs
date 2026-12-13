import {instructions,validateRequest,parseReply} from './src/aiProtocol.js';
const endpoint='https://ark.cn-beijing.volces.com/api/v3/chat/completions';
const model='doubao-seed-2-0-mini-260428';
const limit=48*1024;
async function body(req){
 const chunks=[];let bytes=0;
 for await(const chunk of req){
  bytes+=chunk.length;if(bytes>limit)throw Error('请求过长。');chunks.push(chunk);
 }
 return validateRequest(JSON.parse(Buffer.concat(chunks).toString()));
}
export function arkService({key=process.env.ARK_API_KEY,confirmed=process.env.PAPERVERSE_ARK_SAFE==='1',send=fetch}={}){
 let busy=false,paused=false;
 const ready=()=>!key?.trim()?'missing':!confirmed?'unconfirmed':paused?'paused':'ready';
 return async function route(req,res){
  const json=(status,data)=>{
   if(res.destroyed)return;
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));
  };
  const fail=(status,error)=>json(status,{error});
  const origin='http://'+req.headers.host;
  if(!['127.0.0.1','localhost'].some(host=>req.headers.host===host+':'+req.socket.localPort)||
    (req.headers.origin&&req.headers.origin!==origin)||req.headers['x-paperverse']!=='plan')return fail(403,'请从本机工作台打开。');
  if(req.method==='GET')return json(200,{state:ready(),model});
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return fail(403,'请从本机工作台提交。');
  if(ready()!=='ready')return fail(503,'直连未启用或额度已暂停，请使用复制模式。');
  if(Number(req.headers['content-length'])>limit)return fail(413,'要求过长，请精简。');
  let input;
  try{input=await body(req)}catch{return fail(400,'材料清单或要求格式无效。')}
  if(busy||paused)return fail(429,'已有请求或服务已暂停。');
  busy=true;
  const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),25000);
  res.once('close',()=>cancel.abort());
  try{
   const upstream=await send(endpoint,{method:'POST',redirect:'error',signal:cancel.signal,
    headers:{Authorization:'Bearer '+key.trim(),'Content-Type':'application/json'},
    body:JSON.stringify({model,messages:[{role:'system',content:instructions},{role:'user',content:JSON.stringify(input)}],
     thinking:{type:'disabled'},response_format:{type:'json_object'},max_tokens:4096,stream:false})});
   const data=await upstream.json().catch(()=>null);
   if(!upstream.ok){
    if(['SetLimitExceeded','QuotaExceeded'].includes(data?.error?.code)){
     paused=true;return fail(429,'方舟用量已达上限，直连暂停。可改用复制或本地整理。');
    }
    if([401,403,404].includes(upstream.status))return fail(502,'请核对本机 API Key、模型权限和可用额度。');
    if(upstream.status===429)return fail(429,'方舟暂时限流，请稍后再试或改用复制。');
    return fail(502,'方舟未接受请求，请核对模型服务。');
   }
   const choice=data?.choices?.[0];
   if(choice?.finish_reason!=='stop')return fail(502,'回复不完整，请精简要求。');
   let plan;
   try{plan=parseReply(choice.message?.content,input)}catch(e){return fail(422,e.message)}
   const tokens=data.usage?.total_tokens;
   json(200,{plan,tokens:Number.isSafeInteger(tokens)&&tokens>0?tokens:null});
  }catch{fail(502,cancel.signal.aborted?'方舟响应超时，未重试。':'无法连接方舟，未重试。')}
  finally{busy=false;clearTimeout(timer)}
 };
}
