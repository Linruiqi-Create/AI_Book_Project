import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {arkService} from '../ark.mjs';
import {validateRequest,parseReply,validatePlan} from '../src/aiProtocol.js';
import {describe,materialize} from '../src/aiPlan.js';
const a={file:'王同学2026_报告.pdf',runs:[{text:'正文不可外传'}]},b={file:'登记表.pdf'};
const board={focus:0,jobs:[{items:[a,b,{...a}],size:'A4',binding:'loose',q:1,selected:1}]};
const {tasks,focus}=describe(board);
const ticket='abcdef01',input={tasks,focus,ticket,request:'把两段报告合并打两份，表格一份'};
const group={parts:[1,3],size:'A4',binding:'duplex',copies:2,coverBlank:false};
const plan={ticket,groups:[group,{...group,binding:'loose',parts:[2],copies:1}],review:[]};
test('仅提供材料简称，分段与重组保持页面身份，原稿不变',()=>{
 assert.doesNotMatch(JSON.stringify(validateRequest(input)),/王同学|\.pdf|正文不可外传/);
 assert.throws(()=>validateRequest({...input,body:'extra text'}));
 const result=materialize(board,input,parseReply('```json\n'+JSON.stringify(plan)+'\n```',input));
 assert.equal(result.jobs[0].items[1],board.jobs[0].items[2]);assert.equal(result.jobs[1].items[0],b);
 assert.equal(board.jobs[0].items[1],b);assert.equal(result.after,3);
});
test('旧回复、越界、伪造、漏件和重复材料不能生成可应用的排法',()=>{
 for(const invalid of [{ticket:'abcdef02'},{groups:[group]},{action:'print'},{review:[{}]},
  ...[{parts:[1,3,3]},{parts:[1,3,4]},{copies:0},{copies:1000},{binding:'unknown'},{size:'B7'},{binding:'two',coverBlank:true}].map(patch=>({groups:[{...group,...patch},plan.groups[1]]}))]){
  assert.throws(()=>validatePlan({...plan,...invalid},input));
 }
 assert.throws(()=>materialize(board,input,{ticket,groups:[],review:['请指明材料']}),/请指明材料/);
});
async function service(t,opts){
 const server=http.createServer(arkService(opts));server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 return async (value,source=origin)=>{
  const r=await fetch(origin+'/api/plan',{method:value?'POST':'GET',headers:{'X-Paperverse':'plan',Origin:source,'Content-Type':'application/json'},body:JSON.stringify(value)});
  return {status:r.status,data:await r.json()};
 };
}
test('未配密钥、未确认安心体验或来源不符时不调用上游',async t=>{
 let calls=0;
 for(const [key,confirmed,state] of [['',true,'missing'],['fixture',false,'unconfirmed']]){
  const request=await service(t,{key,confirmed,send:async()=>{calls++}});
  assert.equal((await request()).data.state,state);assert.equal((await request(input)).status,503);
  assert.equal((await request(input,'null')).status,403);
 }
 assert.equal(calls,0);
});
test('本机 HTTP 对接模拟方舟，校验请求与回复，达到限额后停止且不重试',async t=>{
 const calls=[],send=async(url,init)=>{
  calls.push({url,init});
  if(calls.length===3)return Response.json({error:{code:'SetLimitExceeded',message:'private'}},{status:429});
  const response=calls.length===1?plan:{...plan,groups:[group]};
  return Response.json({choices:[{message:{content:JSON.stringify(response)},finish_reason:'stop'}],usage:{total_tokens:122}});
 };
 const request=await service(t,{key:'fixture',confirmed:true,send});
 assert.equal((await request({...input,other:'wrong'})).status,400);
 assert.deepEqual((await request(input)).data,{plan,tokens:122});assert.equal(calls[0].url,'https://ark.cn-beijing.volces.com/api/v3/chat/completions');
 const msg=JSON.parse(calls[0].init.body);assert.deepEqual(JSON.parse(msg.messages[1].content),input);assert.equal(msg.response_format.type,'json_object');
 assert.equal((await request(input)).status,422);
 const exhausted=await request(input);assert.equal(exhausted.status,429);assert.doesNotMatch(exhausted.data.error,/private/);
 assert.equal((await request()).data.state,'paused');assert.equal((await request(input)).status,503);assert.equal(calls.length,3);
});
