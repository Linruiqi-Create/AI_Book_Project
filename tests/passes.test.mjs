import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import {passPlan,passIndices,passPDF,groupKey,defaults,settingsOnly,passTicket,fileName,runLabel} from '../src/passes.js';
import {stockSheets,plan} from '../src/order.js';
import {recipe} from '../src/sheets.js';
import {subjectTag} from '../src/compare.js';

runInThisContext(readFileSync(new URL('../vendor/pdf-lib.min.js',import.meta.url),'utf8'));
const sheet=plan(16),stock=stockSheets(sheet),r=recipe(sheet,'A5',0);
const order=(kind,p={})=>passPlan({kind,sheets:4,copies:20,...p});
const ids=p=>p.files.map(f=>f.ids);
test('两张试印始终只用两张，背面顺序独立',()=>{
 const a=order('trial',{reverse:true});assert.equal(a.copies,1);
 assert.deepEqual(ids(a),[[1,2],[2,1]]);
 assert.deepEqual(passIndices(a.files[1],true),[3,1]);
});
test('手动双面仅排一份，无跨份倒序',()=>{
 const a=order('split',{reverse:true});assert.deepEqual(ids(a),[[1,2,3,4],[4,3,2,1]]);
 assert.ok(a.files.every(x=>x.count===1));assert.match(runLabel(a),/20 份/);
 assert.deepEqual(passIndices(a.files[0],true),[0,2,4,6]);
 assert.deepEqual(passIndices(a.files[1],true),[7,5,3,1]);
});
test('倒序续背以最后合格张号为准，只有背面',()=>{
 const a=order('back',{copy:7,last:3,reverse:true});
 assert.deepEqual(ids(a),[[2,1]]);assert.equal(a.later,13);assert.equal(a.left,2);
 assert.deepEqual(passIndices(a.files[0],true),[3,1]);
 assert.deepEqual(ids(order('back',{last:1,reverse:true})),[]);
 assert.deepEqual(ids(order('back',{last:0,reverse:true})),[[4,3,2,1]]);
 assert.deepEqual(ids(order('back',{last:2})),[[3,4]]);
});
test('续正面保留合格正面，第二次覆盖整份背面',()=>{
 const a=order('front',{copy:3,last:2,reverse:true});
 assert.deepEqual(ids(a),[[3,4],[4,3,2,1]]);assert.equal(a.later,17);
 assert.deepEqual(ids(order('front',{last:4})),[[1,2,3,4]]);
});
test('整张续印分离本份尾张和余下整份，份数相加准确',()=>{
 const a=order('whole',{copy:7,last:3});
 assert.deepEqual(ids(a),[[4],[1,2,3,4]]);assert.equal(a.left,53);
 assert.match(fileName(a.files[1],1),/第8至20份.*打印13份/);
 assert.deepEqual(passIndices(a.files[0],true),[6,7]);
 assert.equal(order('whole',{copy:7,last:4}).files[0].start,8);
 assert.equal(order('whole',{copy:20,last:4}).files.length,0);
 assert.equal(order('whole',{last:0}).files.length,1);
});
test('单面打孔只输出未完成的单面，拒绝拆背面',()=>{
 const a=order('whole',{duplex:false,last:2,copy:20});
 assert.deepEqual(passIndices(a.files[0],false),[2,3]);
 for(const kind of ['split','back','front','trial'])assert.throws(()=>order(kind,{duplex:false}));
});
test('非法断点、未知工序、超过订单的份号均拒绝',()=>{
 for(const last of [-1,5,NaN,2.5,'3'])assert.throws(()=>order('back',{last}));
 for(const copy of [0,21,NaN,1.5])assert.throws(()=>order('whole',{copy}));
 assert.throws(()=>order('unknown'));
});
test('正反序和首尾边界逐项核对，每张只出现一次',()=>{
 for(let sheets=1;sheets<=19;sheets++)for(let i=0;i<=sheets;i++)for(const reverse of [true,false]){
  const a=order('whole',{copy:5,last:i,sheets,reverse});
  assert.equal(a.left,16*sheets-i);
  const list=Array.from({length:sheets},(_,j)=>reverse?sheets-j:j+1);
  const back=order('back',{sheets,reverse,last:list[i-1]||0});
  assert.deepEqual(ids(back).flat(),list.slice(i));
 }
});
test('仅记录摆纸参数，横竖和纸型不共用',()=>{
 assert.deepEqual(settingsOnly({...defaults,job:'私稿'}),defaults);
 assert.equal(settingsOnly({...defaults,edge:'__proto__'}),null);
 assert.equal(settingsOnly({...defaults,up:'false'}),null);
 assert.notEqual(groupKey(r),groupKey({...r,w:r.h,h:r.w}));
 assert.notEqual(groupKey(r),groupKey({...r,w:r.w+6}));
});
test('手动双面顺序表按印张列出对应成册页位并标明独立封面',()=>{
 const text=passTicket(order('split',{reverse:true}),{...r,separate:true},{...defaults,reverse:true},{job:{name:'棕榈志',q:20},label:'骑马钉'},stock);
 assert.match(text,/正面 10  \|  7/);assert.match(text,/背面 8  \|  9/);
 assert.match(text,/首张进纸为第 4 张/);assert.match(text,/封面请另印/);
});
test('PDF 保留补白、裁切框、出血框及原有旋转，只旋转背面',async()=>{
 const {PDFDocument,degrees,PDFName}=globalThis.PDFLib;
 const doc=await PDFDocument.create();
 for(let i=0;i<6;i++){
  const page=doc.addPage([450,615]);page.setTrimBox(9,9,432,597);page.setBleedBox(0,0,450,615);
  if(i!==5)page.drawText('sheet '+i);
  page.setRotation(degrees(i===3?90:0));
 }
 const [a,b]=order('split',{sheets:3,reverse:true}).files;
 for(const part of [a,b]){
  const bytes=await passPDF(doc,part,r,true),out=await PDFDocument.load(bytes);
  assert.equal(out.getPageCount(),3);
  assert.equal(JSON.parse(out.getSubject().slice(subjectTag.length)).subset,true);
  assert.deepEqual(out.getPage(0).getTrimBox(),doc.getPage(0).getTrimBox());
  assert.deepEqual(out.getPage(0).getBleedBox(),doc.getPage(0).getBleedBox());
  assert.deepEqual(out.getPages().map(p=>p.getRotation().angle),part===a?[0,0,0]:[180,270,180]);
  if(part===b)assert.equal(out.getPage(0).node.get(PDFName.of('Contents')),undefined);
 }
 assert.equal(doc.getPage(3).getRotation().angle,90);
 await assert.rejects(passPDF(doc,{side:'back',ids:[4]},r));
});

