import {tools,calculate} from './tools.mjs';
import {appendFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
export function createSession(logFile){
 const session=randomUUID();let negotiated,client;
 function audit(event,fields={}){
  if(!logFile)return;
  try{appendFileSync(logFile,JSON.stringify({at:new Date().toISOString(),session,client,event,...fields})+'\n',{mode:0o600})}
  catch{console.error('无法写入本地调用记录，请检查路径。')}
 }
 return function handle(m){
  const fail=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  if(!m||m.jsonrpc!=='2.0'||typeof m.method!=='string')return fail(null,-32600,'Invalid request');
  if(!Object.hasOwn(m,'id'))return; // Notifications, including notifications/initialized.
  const {id,method,params}=m;
  if(typeof id!=='string'&&!Number.isInteger(id))return fail(null,-32600,'Invalid request id');
  const reply=result=>({jsonrpc:'2.0',id,result});
  if(method==='ping')return reply({});
  if(method==='initialize'){
    if(typeof params?.protocolVersion!=='string')return fail(id,-32602,'Missing protocol version');
    negotiated=versions.includes(params.protocolVersion)?params.protocolVersion:versions[0];
    client=String(params.clientInfo?.name||'unknown').slice(0,80);
    audit('initialize',{protocolVersion:negotiated});
    return reply({protocolVersion:negotiated,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'paperverse-print-planner',version:'1.0.0'},
      instructions:'仅用于 A5 无出血骑马钉整稿。页数包括封面、封底；末页作封底。不接收文件，不发送打印任务。'});
  }
  if(!negotiated)return fail(id,-32002,'Server not initialized');
  if(method==='tools/list'){audit('tools/list');return reply({tools})}
  if(method!=='tools/call')return fail(id,-32601,'Method not found');
  if(!tools.some(t=>t.name===params?.name))return fail(id,-32602,'Unknown tool');
  try{
    const data=calculate(params.name,params.arguments);
    const args=Object.fromEntries(Object.keys(tools.find(t=>t.name===params.name).inputSchema.properties).map(k=>[k,params.arguments[k]]));
    audit('tools/call',{tool:params.name,args,data});
    const result={content:[{type:'text',text:JSON.stringify(data)}]};
    if(negotiated>='2025-06-18')result.structuredContent=data;
    return reply(result);
  }catch(e){return reply({isError:true,content:[{type:'text',text:e.message}]})}
};
}
