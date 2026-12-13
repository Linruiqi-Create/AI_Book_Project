import test from 'node:test';
import assert from 'node:assert/strict';
import {brief,parseBrief} from '../src/intent.js';
test('同一订单保留改口依据，不能把数量相加',()=>{
 const r=parseBrief(brief);assert.equal(r.state.copies,20);assert.equal(r.state.protect,true);assert.equal(r.state.size,'A5');assert.deepEqual(r.events.filter(e=>e.key==='copies').map(e=>e.value),[30,20]);assert.equal(r.review.length,0);
});
test('放弃保留封底时不能强制修复；多个材料交给店员',()=>{
 assert.equal(parseBrief('末页是封底。算了，封底留白。').state.protect,false);
 assert.ok(parseBrief('论文3份，报名表1份').review.length);assert.ok(parseBrief('改为黑白').review.length);
 assert.equal(parseBrief('下午取').state.protect,null);
});
