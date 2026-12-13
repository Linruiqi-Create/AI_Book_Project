import {test} from 'node:test';
import assert from 'node:assert/strict';
import {propose,stats,layout} from '../src/planner.js';
import {stockSheets} from '../src/order.js';
import {runInfo} from '../src/dispatch.js';
const report=()=>({name:'材料',items:['正文','正文','正文','正文','评分表'].map((file,i)=>({file:file+'.pdf',id:i,patches:[],flags:[]})),selected:3,q:1,binding:'book',protect:true,size:'A5'});
test('先说附件再说正文，归属和整单打印规格不依赖顺序',()=>{
 const base=report(),{jobs,review}=propose('评分表单独印一张，正文 A4 双面三份',[base],0);
 assert.deepEqual(review,[]);assert.deepEqual(jobs.map(j=>stats(j).count),[6,1]);assert.equal(runInfo(jobs).reason,'');assert.equal(base.items.length,5);
 const next=propose('评分表不用打印',jobs,0);assert.equal(next.jobs.length,1);assert.equal(next.jobs[0].q,3);
});
test('缺少附件、矛盾份数、否定删页不能直接作为执行依据',()=>{
 const base=report();assert.match(propose('双面，附件二单独印',[base],0).review[0],/找不到/);
 assert.throws(()=>propose('不要删除这页',[base],0));assert.throws(()=>propose('打印三份和两份',[base],0));assert.throws(()=>propose('双面三孔',[base],0));
});
test('指示词以真实选中页为准，双面奇数页保留末张空背面',()=>{
 const base=report();base.binding='duplex';const next=propose('这页移到第 1 页',[base],0).jobs[0];assert.equal(next.items[0].id,2);assert.equal(base.items[0].id,0);
 assert.deepEqual(stockSheets(layout(next)).map(f=>f.flat().map(s=>s.source)),[[1,2],[3,4],[5,null]]);
});
