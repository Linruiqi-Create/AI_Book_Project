import test from 'node:test';
import assert from 'node:assert/strict';
import {corners,proper,projection,rectify,paperEdges,describe,rankSheets,rotateFeature} from '../src/recognition.js';
import {checks,gauge} from '../src/calibrate.js';
import {recipe} from '../src/sheets.js';
const image=(width=256,height=256,color=255)=>{
 const data=new Uint8ClampedArray(width*height*4).fill(color);
 return {width,height,data};
};
function fill(im,x,y,w,h,v){
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)im.data.fill(v,(j*im.width+i)*4,(j*im.width+i)*4+3);
}
function profile(k,base=255,ink=30){
 const im=image(256,256,base);
 fill(im,k,20,64,47,ink);fill(im,k,84,38,120,ink);
 return describe(im);
}
test('四角交叉、越界和小面积无效',()=>{
 const q=corners();assert.ok(proper(q));
 assert.throws(()=>projection([q[0],q[2],q[1],q[3]]));
 assert.ok(!proper(q.map(([x,y])=>[x+.01,y])));
 assert.ok(!proper(q.map(([x,y])=>[x/10,y/10])));
});
test('透视变换从单位正方形精确映射到四个纸角',()=>{
 const q=[[.12,.15],[.9,.06],[.95,.84],[.2,.92]];
 const [a,b,c,d,e,f,g,k]=projection(q);
 corners().forEach(([x,y],i)=>{
  const t=1/(1+g*x+k*y);
  assert.ok(Math.abs(q[i][0]-t*(a*x+b*y+c))<1e-8);
  assert.ok(Math.abs(q[i][1]-t*(d*x+e*y+f))<1e-8);
 });
});
test('原图不裁切时保持像素，裁切后坐标正确',()=>{
 const im=image(64,64);fill(im,4,16,20,48,50);
 assert.deepEqual(rectify(im,corners(),image(64,64)),im);
 const roi=rectify(im,[[.125,.25],[.375,.25],[.375,.75],[.125,.75]],image(16,32));
 assert.equal(roi.data[0],50);assert.equal(roi.data.at(-2),50);
});
test('深色桌面找纸与低对比场景回退',()=>{
 const im=image(320,240,35);
 fill(im,20,30,270,180,245);fill(im,50,50,180,24,10);
 const q=paperEdges(im);assert.ok(proper(q));assert.equal(q[0][0],20/320);
 assert.ok(Math.abs(q[2][1]-210/240)<.008);assert.equal(paperEdges(image()),null);
});
test('横放、竖放和倒拿均能回到同一印张与印刷面',()=>{
 const a=profile(20),b=profile(156),c=profile(94);
 let input=profile(156,207,60);
 for(let n=0;n<4;n++){
  const r=rankSheets([[a,c],[c,b]],[input]);assert.equal(r.state,'likely');
  assert.equal(r.list[0].id,1);assert.equal(r.list[0].side,1);
  assert.equal(r.list[0].matches[0].turn,(4-n)%4);input=rotateFeature(input);
 }
});
test('相同正面不强判，另一面补拍后可区分',()=>{
 const a=profile(8),b=profile(92),c=profile(167);
 assert.equal(rankSheets([[a,b],[a,c]],[a]).state,'ambiguous');
 const r=rankSheets([[a,b],[a,c]],[a,rotateFeature(c)]);
 assert.equal(r.state,'likely');assert.equal(r.list[0].id,1);assert.equal(r.list[0].side,0);
});
test('拒绝空白图，候选均为空时不建议补印',()=>{
 const a=profile(26),b=describe(image());assert.equal(b.blank,true);
 assert.throws(()=>rankSheets([[a]],[b]),/空白/);
 assert.equal(rankSheets([[b]],[a]).state,'weak');
});
test('校准样张与印刷版共用纸型、出血和翻边参数',()=>{
 const book=recipe({binding:'book',bleed:3},'A5',0);
 assert.equal(book.w,303);assert.equal(book.h,216);assert.equal(gauge(book),100);assert.match(checks(book)[0],/短边/);
 const loose=recipe({binding:'two'},'A6',12);
 assert.equal(gauge(loose),50);assert.equal(checks(loose).length,3);assert.equal(loose.duplex,false);
 assert.match(checks(recipe({binding:'sewn'},'B5',0))[0],/长边/);
});
