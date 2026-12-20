import test from 'node:test';
import assert from 'node:assert/strict';
import {stockSheets} from '../src/order.js';
import {paperPlan} from '../src/materials.js';
import {spans,selectSheets,recipe,referenceGuard,jobSheet,differentTiles} from '../src/sheets.js';
import {deliveryZip} from '../src/deliveryZip.js';
const stock={paper:'双胶纸',weight:80,bleed:3};
const defaultPlan={...paperPlan(16,false,true,'book'),...stock};
const select=(t,m='slot',plan=defaultPlan)=>selectSheets(t,m,stockSheets(plan),plan.total);
test('骑马钉第七页取第四张，保留同纸四页，重复输入去重',()=>{
 assert.deepEqual(select('7'),[3]);assert.deepEqual(select('10、7-9，7'),[3]);
 assert.deepEqual(stockSheets(defaultPlan)[3].map(a=>a.map(s=>s.slot)),[[10,7],[8,9]]);
 assert.deepEqual(select('4 1，1 - 2','sheet'),[0,1,3]);
});
test('校验范围，拒绝零、倒序、溢出和小数',()=>{
 for(const expr of ['0','4-2','17','1.5','1-99','3,','7a','', '1e9','1--2','-2'])assert.throws(()=>select(expr));
 assert.throws(()=>select('5','sheet'));
 assert.deepEqual(select('1至4、6～8,2-7','sheet',paperPlan(16,false,false,'duplex')),[0,1,2,3,4,5,6,7]);
 assert.equal(spans([1,2,3,5,8,9]),'1–3、5、8–9');
});
test('胶装奇数页保留补白背面，打孔只选一面',()=>{
 for(const mode of ['duplex','sewn','glue']){
  const p=paperPlan(5,false,false,mode);assert.deepEqual(select('5、6','slot',p),[2]);
  assert.equal(stockSheets(p)[2][1][0].source,null);
 }
 for(const mode of ['two','three','loose'])assert.deepEqual(select('2、5','slot',paperPlan(5,false,false,mode)),[1,4]);
});
test('骑马钉修复后按成册页位找到封底与补白',()=>{
 const p=paperPlan(13,true,true,'book');
 assert.deepEqual(select('16','slot',p),[0]);assert.equal(stockSheets(p)[0][0][0].source,13);
 assert.equal(stockSheets(p)[3][1][0].slot,8);
});
test('印刷参数变更不可按原纸直接补印，非打孔留边不参与',()=>{
 const r=recipe(defaultPlan,'A5',12);assert.equal(r.w,303);assert.equal(r.h,216);assert.equal(r.margin,0);
 assert.equal(referenceGuard(r,{...r}),'');assert.match(referenceGuard(r,null),/核实/);
 for(const key of Object.keys(r))assert.throws(()=>referenceGuard(r,{...r,[key]:null}));
 assert.equal(recipe({...defaultPlan,binding:'two'},'A5',12).margin,12);
});
test('像素对比捕获末端细小差异并合并相邻区域',()=>{
 const a=new Uint8Array(65*40*4),b=a.slice();assert.deepEqual(differentTiles(a,b,65,40),[]);
 b[b.length-2]=1;b[b.length-8]=10;
 assert.deepEqual(differentTiles(a,b,65,40),[[32,32,33,8]]);
 assert.throws(()=>differentTiles(a,b,12,12));
});
test('交付工单区分印刷份数、封面及内页',()=>{
 const job={...stock,q:20,size:'A5',binding:'book',cover:{separate:true},items:Array.from({length:16},(_,i)=>({file:'稿件.pdf',origin:i+1}))};
 const txt=jobSheet(job,defaultPlan,'骑马钉', '册子','已检查');
 assert.match(txt,/共 80 张内页，另印 20 张封面/);assert.match(txt,/正面 10  \|  7/);assert.match(txt,/短边翻转/);
});
test('交付 ZIP 文件头、UTF-8 标记和文件数正确',async()=>{
 const blob=deliveryZip([['工单.txt','测试'],['稿.pdf',new Uint8Array([1,2,3])]]);
 const view=new DataView(await blob.arrayBuffer());
 assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint16(6,true),2048);
 assert.equal(view.getUint16(view.byteLength-12,true),2);
 assert.throws(()=>deliveryZip([['空.pdf',new Uint8Array()]]));
});

