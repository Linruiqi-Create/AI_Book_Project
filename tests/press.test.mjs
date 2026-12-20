import test from 'node:test';
import assert from 'node:assert/strict';
import {pressPlan,matchPaper,checkDevice,statusText} from '../src/press.js';
import {recipe} from '../src/sheets.js';
import {paperPlan} from '../src/materials.js';

const p=paperPlan(16,false,true,'book'),state={p,job:{q:20}};
const r=recipe(p,'A5',0);
const device={name:'测试设备',simulated:false,blocked:false};
const detail={device,paper:[{w:210,h:297,label:'ISOA4'}],sides:['TwoSidedShortEdge']};
const plan=pressPlan(r,state,'sample');
test('打印中心使用实际展开纸面，试印仅一份',()=>{
 assert.deepEqual(plan,{mode:'sample',w:297,h:210,side:'short',copies:1,sheets:4,pages:8});
 assert.equal(checkDevice(detail,plan).reason,'');
});
test('试印加剩余份数恰好等于完整订单，支持 999 份',()=>{
 for(const q of [2,3,20,88,999]){
  const current={p,job:{q}},a=pressPlan(r,current,'rest'),b=pressPlan(r,current,'full');
  for(const key of ['pages','copies','sheets'])assert.equal(plan[key]+a[key],b[key]);
  assert.equal(a.copies,q-1);
 }
});
test('校准纸没有原稿时仍可打印，单面和双面面数正确',()=>{
 assert.equal(pressPlan(r,null,'gauge').pages,2);
 assert.equal(pressPlan({...r,duplex:false},null,'gauge').pages,1);
 assert.throws(()=>pressPlan(r,null,'full'));
});
test('拒绝零份续印、非法选择和未修复的骑马钉封底',()=>{
 assert.throws(()=>pressPlan(r,{p,job:{q:1}},'rest'));
 assert.throws(()=>pressPlan(r,state,'other'));
 assert.throws(()=>pressPlan(r,{p:paperPlan(13,false,true,'book'),job:{q:2}},'sample'));
});
test('胶装奇数页保留补白，双面翻长边，打孔单面',()=>{
 for(const type of ['glue','sewn','duplex','two','three','loose']){
  const doc=paperPlan(5,false,true,type),duplex=doc.sheets===3;
  const a=pressPlan(recipe(doc,'B5',12),{p:doc,job:{q:3}},'full');
  assert.equal(a.pages,duplex?18:15);assert.equal(a.side,duplex?'long':'single');
  assert.equal(a.sheets,duplex?9:15);
 }
});
test('匹配长短边尺寸，拒绝不同 B 系列和超出纸面的出血',()=>{
 assert.ok(matchPaper({w:148,h:210},{w:210,h:148.5}));
 assert.equal(matchPaper({w:182,h:257},{w:176,h:250}),false);
 assert.match(checkDevice(detail,{...plan,w:303,h:216}).reason,/纸型/);
 assert.match(checkDevice({...detail,paper:[]},plan).reason,/纸型/);
});
test('打印前检查方向、设备状态与驱动能力',()=>{
 assert.match(checkDevice({...detail,sides:['TwoSidedLongEdge']},plan).reason,/翻边/);
 assert.match(checkDevice({...detail,device:{...device,blocked:true}},plan).reason,/异常/);
 assert.match(checkDevice({...detail,device:{...device,simulated:true}},plan).reason,/虚拟/);
 assert.equal(checkDevice({...detail,sides:[]},{...plan,side:'single'}).reason,'');
 assert.match(checkDevice(detail,{...plan,sheets:2001}).reason,/分|PDF/);
});
test('队列展示区分暂停、卡纸、脱机和未知驱动状态',()=>{
 assert.equal(statusText('Paused, PaperJam, Offline'),'已暂停、卡纸、脱机');
 assert.equal(statusText('VendorSpecific'),'VendorSpecific');
 assert.equal(statusText('Completed'),'队列已处理');
});

