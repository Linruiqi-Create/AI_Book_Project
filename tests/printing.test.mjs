import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stockSheets,sheetSize,estimate,stockOf} from '../src/order.js';
import {propose,layout} from '../src/planner.js';
import {runInfo} from '../src/dispatch.js';

const job=(n,binding='sewn')=>({binding,name:'试样',size:'B5',q:2,selected:1,weight:120,bleed:3,paper:'双胶纸',
 items:Array.from({length:n},(_,i)=>({file:'样本.pdf',origin:i+1,patches:[]}))});
test('两种胶装双面顺序连续，按份保留空白背面',()=>{
 for(const type of ['glue','sewn'])for(const n of [1,2,3,65,128,129,1001]){
  const j=job(n,type),p=layout(j),s=stockSheets(p),r=runInfo([j]);
  assert.equal(r.double,true);assert.equal(r.reason,'');assert.equal(s.length,Math.ceil(n/2));
  assert.equal(r.count,2*s.length);assert.equal(p.total,n+n%2);
  assert.deepEqual(s.flat(2).map(x=>x.source).filter(Boolean),j.items.map(x=>x.origin));
  assert.equal(BigInt(s.length),estimate(BigInt(n),type).sheets);
 }
});
test('出血按整张纸四周计算，无折缝重复留白',()=>{
 for(const [format,w,h] of [['A4',210,297],['A5',148.5,210],['A6',105,148.5],['B5',176,250],['B6',125,176]]){
  assert.deepEqual(sheetSize(format,'glue',2.5),[w+5,h+5]);
  assert.deepEqual(sheetSize(format,'book',3),[2*w+6,h+6]);
 }
});
test('识别纸型和胶装，避免把不同纸张合成一份',()=>{
 for(const [text,type] of [['B6 无线胶装','glue'],['B6 锁线胶装','sewn']]){
  const next=propose(text,[job(65)],0).jobs[0];
  assert.equal(next.size,'B6');assert.equal(next.binding,type);
 }
 assert.match(runInfo([job(5),{...job(5),paper:'哑粉纸'}]).reason,/材质/);
 assert.match(runInfo([job(5),{...job(5),bleed:2}]).reason,/纸型/);
 assert.equal(stockOf({}).weight,80);
 assert.equal(estimate(1234567890123456789n,'book').sheets,308641972530864198n);
});
