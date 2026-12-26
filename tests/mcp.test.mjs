import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {calculate} from '../mcp/tools.mjs';

test('MCP stdio 完成握手、发现和实际调用，错误后仍能继续核对',()=>{
 const ask=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
 const call=(id,name,args)=>ask(id,'tools/call',{name,arguments:args});
 const input=[ask(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'paperverse-smoke',version:'1'}}),
  ask(undefined,'notifications/initialized'),ask(2,'tools/list',{}),call(3,'plan_print',{pages:16,copies:3}),
  call(4,'locate_sheet',{pages:16,sourcePage:7}),call(5,'resume_print',{pages:16,copies:3,copy:2,last:3}),
  call(6,'locate_sheet',{pages:16,sourcePage:17}),call(7,'plan_print',{pages:16,copies:1})];
 const res=spawnSync(process.execPath,[fileURLToPath(new URL('../mcp/server.mjs',import.meta.url))],
  {encoding:'utf8',windowsHide:true,timeout:8000,input:input.map(m=>JSON.stringify(m)).join('\n')+'\n'});
 assert.equal(res.status,0,res.stderr);
 const messages=res.stdout.trim().split('\n').map(s=>JSON.parse(s));
 assert.deepEqual(messages.map(m=>m.id),[1,2,3,4,5,6,7]);
 const [hello,list,plan,sheet,resume,bad,single]=messages.map(m=>m.result);
 assert.equal(hello.protocolVersion,'2025-06-18');assert.equal(list.tools.length,3);
 assert.deepEqual([plan.structuredContent.sample,plan.structuredContent.rest,plan.structuredContent.total],[4,8,12]);
 assert.deepEqual(JSON.parse(sheet.content[0].text),sheet.structuredContent);
 assert.deepEqual([sheet.structuredContent.sheet,sheet.structuredContent.front,sheet.structuredContent.back],[4,[10,7],[8,9]]);
 assert.equal(resume.structuredContent.left,5);assert.equal(bad.isError,true);assert.equal(single.structuredContent.rest,0);
});

test('末页作封底时按原稿定位；越界、非整张和重复续印均受约束',()=>{
 const last=calculate('locate_sheet',{pages:13,sourcePage:13});
 assert.equal(last.sheet,1);assert.equal(last.backSlot,16);assert.deepEqual(last.front,[13,1]);
 assert.throws(()=>calculate('resume_print',{pages:16,copies:2,copy:2,last:5}));
 assert.throws(()=>calculate('plan_print',{pages:16.5,copies:2}));
 assert.equal(calculate('resume_print',{pages:16,copies:2,copy:2,last:4}).left,0);
});
