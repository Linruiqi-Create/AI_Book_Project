import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import http from 'node:http';
import {localSetup} from '../local-setup.mjs';

test('首次配置必须在本机明确确认；重启沿用且无法通过接口回读或改写密钥',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'paperverse-'));
 const fixture='fixture-only-not-a-real-key';let sent=0;
 const send=async()=>{sent++;throw Error('test: no upstream')};
 let handler=await localSetup({folder,send});
 const server=http.createServer((req,res)=>handler(req,res,req.url));
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(async()=>{server.close();await unlink(join(folder,'ark.json'));await rmdir(folder)});
 const base='http://127.0.0.1:'+server.address().port;
 const setup=(confirmed,origin=base)=>fetch(base+'/api/setup',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'X-Paperverse':'setup'},body:JSON.stringify({key:fixture,confirmed})});
 const state=async()=>{const res=await fetch(base+'/api/plan',{headers:{'X-Paperverse':'plan'}});const text=await res.text();assert.ok(!text.includes(fixture));return JSON.parse(text).state};
 assert.equal(await state(),'missing');assert.equal((await setup(true,'null')).status,403);assert.equal((await setup(false)).status,400);
 assert.equal((await setup(true)).status,201);assert.equal(await state(),'ready');
 handler=await localSetup({folder,send});assert.equal(await state(),'ready');
 assert.equal((await setup(true)).status,409);assert.equal((await fetch(base+'/api/setup')).status,403);
 assert.equal(sent,0);
});
