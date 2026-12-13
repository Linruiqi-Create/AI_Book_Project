import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan,ticket} from '../src/order.js';
for(const [n,sheets,blanks] of [[12,3,0],[13,4,3],[14,4,2],[16,4,0],[17,5,3]]) {
  test(`${n} 页：${sheets} 张对折纸，补 ${blanks} 页，封底与确认条件`,()=>{
    const before=plan(n), after=plan(n,true);
    assert.equal(before.sheets,sheets);assert.equal(before.extra,blanks);
    assert.equal(before.slots[n-1].kind,'back');assert.equal(before.valid,!blanks);
    if(blanks) assert.equal(ticket(before,true),null);
    assert.equal(ticket(after,false),null);
    assert.deepEqual(after.slots.slice(0,n-1),before.slots.slice(0,n-1));
    assert.deepEqual(after.slots.filter(s=>s.source).map(s=>s.source),Array.from({length:n},(_,i)=>i+1));
    assert.equal(after.slots.at(-1).source,n);assert.equal(new Set(after.slots.map(s=>s.id)).size,sheets*4);
    assert.deepEqual(ticket(after,true).blanks,Array.from({length:blanks},(_,i)=>n+i));
  });
}
import {imposed} from '../src/order.js';
test('2 至 64 页的所有折帖均无漏页或重页，外侧是封底和封面',()=>{
 for(let n=2;n<=64;n++){
  const p=plan(n,true),pairs=imposed(p);
  assert.deepEqual(pairs[0][0].map(x=>x.source),[n,1]);
  assert.deepEqual(pairs.flat(2).map(x=>x.source).filter(Boolean).sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i+1));
  for(const [l,r] of pairs.flat())assert.equal(l.slot+r.slot,p.total+1);
 }
});
