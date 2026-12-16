import {test} from 'node:test';
import assert from 'node:assert/strict';
import {structure,structureTicket} from '../src/structure.js';
import {layout} from '../src/planner.js';
import {zones} from '../src/jacket.js';
const job={size:'A5',binding:'glue',n:200,q:10,weight:80,cover:{separate:true,inner:.1,caliper:.28,bleed:3}};
test('书脊及含出血的封面展开尺寸',()=>{
 const a=structure(job);assert.deepEqual([a.core,a.spine,a.thickness,a.width,a.fullW,a.fullH],[10,10,10.56,307,313,216]);
 assert.deepEqual(zones(a).map(p=>p.side),[3,0]);assert.deepEqual(zones(a,true).map(p=>p.side),[1,2]);
 assert.equal(a.mass,265.598);assert.equal(a.batch,2.656);
});
test('胶装奇数页、补偿、勒口和指定书脊',()=>{
 const c={...job.cover,offset:.3,flap:40},a=structure({...job,binding:'sewn',n:201,cover:c});
 assert.deepEqual([a.leaves,a.core,a.spine,a.fullW],[101,10.1,10.4,393.4]);
 assert.equal(structure({...job,cover:{...c,manual:11}}).fullW,394);
 assert.match(structure({...job,cover:{...c,flap:149}}).error,/勒口/);
});
test('骑马钉单独印封面，内页尾部补白，无书脊',()=>{
 const j={...job,binding:'book',n:13,items:Array(13).fill({}),protect:true,fixed:true};
 const a=structure(j),p=layout(j);assert.deepEqual([p.valid,p.fixed,p.total,a.spine,a.core,a.width],[true,false,16,0,.8,297]);
 assert.equal(p.slots[12].source,13);assert.match(structureTicket(j).join(' '),/独立封面/);
});
test('旧工程默认不增加封面，散页不计书脊',()=>{
 assert.equal(structure({...job,cover:undefined}).separate,false);
 const a=structure({...job,binding:'loose'});assert.equal(a.separate,false);assert.equal(a.spine,0);
});
