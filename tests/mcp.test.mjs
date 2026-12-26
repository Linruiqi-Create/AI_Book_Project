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

import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('本地 HTTP 连接器隔离会话，拒绝跨站请求，仅记录有效工具输入',{timeout:12000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'paperverse-mcp-')),log=join(dir,'test.jsonl');
 const child=spawn(process.execPath,[fileURLToPath(new URL('../mcp/http.mjs',import.meta.url)),'--record',log],{windowsHide:true,env:{...process.env,PAPERVERSE_MCP_PORT:'0'}});
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,'exit')}await rm(dir,{recursive:true,force:true})});
 const url=(await once(child.stdout,'data'))[0].toString().trim().split(' ').at(-1);
 let sid={},id=0;
 const post=(method,params,headers={})=>fetch(url,{method:'POST',headers:{'content-type':'application/json',...sid,...headers},body:JSON.stringify({jsonrpc:'2.0',id:method.startsWith('notifications/')?undefined:++id,method,params})});
 assert.equal((await post('initialize',{}, {origin:'https://example.org'})).status,403);
 const hello=await post('initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'local-test'}});
 assert.ok(hello.headers.get('mcp-session-id'));sid={'mcp-session-id':hello.headers.get('mcp-session-id')};
 assert.equal((await post('notifications/initialized')).status,202);
 assert.equal((await (await post('tools/list')).json()).result.tools.length,3);
 const args={pages:16,sourcePage:7};
 const call=async a=>(await (await post('tools/call',{name:'locate_sheet',arguments:a})).json()).result;
 assert.equal((await call({...args,privateText:'omit-me'})).isError,true);
 assert.equal((await call(args)).structuredContent.sheet,4);
 assert.equal((await fetch(url,{method:'DELETE',headers:sid})).status,204);
 assert.equal((await post('tools/list')).status,404);
 const trace=await readFile(log,'utf8');assert.ok(!trace.includes('omit-me'));
 const entries=trace.trim().split('\n').map(v=>JSON.parse(v));assert.deepEqual(entries.map(v=>v.event),['initialize','tools/list','tools/call']);assert.deepEqual(entries[2].args,args);
});
