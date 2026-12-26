// Dependency-free MCP stdio transport. One JSON-RPC message per line; stdout is protocol only.
import {createInterface} from 'node:readline';
import {tools,calculate} from './tools.mjs';

const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const send=m=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n');
const fail=(id,code,message)=>send({id,error:{code,message}});
let negotiated;
function handle(m){
  if(!m||m.jsonrpc!=='2.0'||typeof m.method!=='string')return fail(null,-32600,'Invalid request');
  if(!Object.hasOwn(m,'id'))return; // Notifications, including notifications/initialized.
  const {id,method,params}=m;
  if(typeof id!=='string'&&!Number.isInteger(id))return fail(null,-32600,'Invalid request id');
  const reply=result=>send({id,result});
  if(method==='ping')return reply({});
  if(method==='initialize'){
    if(typeof params?.protocolVersion!=='string')return fail(id,-32602,'Missing protocol version');
    negotiated=versions.includes(params.protocolVersion)?params.protocolVersion:versions[0];
    return reply({protocolVersion:negotiated,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'paperverse-print-planner',version:'1.0.0'},
      instructions:'仅用于 A5 无出血骑马钉整稿。页数包括封面、封底；末页作封底。不接收文件，不发送打印任务。'});
  }
  if(!negotiated)return fail(id,-32002,'Server not initialized');
  if(method==='tools/list')return reply({tools});
  if(method!=='tools/call')return fail(id,-32601,'Method not found');
  if(!tools.some(t=>t.name===params?.name))return fail(id,-32602,'Unknown tool');
  try{
    const data=calculate(params.name,params.arguments);
    const result={content:[{type:'text',text:JSON.stringify(data)}]};
    if(negotiated>='2025-06-18')result.structuredContent=data;
    reply(result);
  }catch(e){reply({isError:true,content:[{type:'text',text:e.message}]})}
}
const input=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false});
for await(const line of input){
  if(!line.trim())continue;
  let req;
  try{req=JSON.parse(line)}catch{fail(null,-32700,'Parse error');continue}
  handle(req);
}
