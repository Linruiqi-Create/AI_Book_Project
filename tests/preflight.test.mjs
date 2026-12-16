import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkJob,limits,placement,report} from '../src/preflight.js';
import {scanPage} from '../src/scan.js';
// Test against the same vendored UMD build as the offline app.
const mod={exports:{}};
new Function('module','exports',readFileSync(new URL('../vendor/pdf-lib.min.js',import.meta.url),'utf8'))(mod,mod.exports);
globalThis.PDFLib=mod.exports;
const {PDFDocument,StandardFonts,grayscale,cmyk,rgb}=PDFLib;
const stock={size:'A5',binding:'glue',bleed:3,n:2,weight:80};
const rect={x:0,y:0,w:148.5,h:210};
const bleed={x:-3,y:-3,w:154.5,h:216};
const scan={crop:bleed,trim:rect,bleed,rotation:0,images:[],text:[],fonts:[],colors:[]};
const source=(data={})=>({file:'F.pdf',origin:1,turn:0,scan:{...scan,...data},patches:[]});
const run=(s,job={},config={},slot=1)=>checkJob({...stock,...job},[s],[{source:1,slot}],config);
const has=(r,key)=>r.issues.some(i=>i.key===key);
test('出血按成品缩放，成品比例变化也会触发复核',()=>{
 assert.equal(has(run(source()),'bleed'),false);
 assert.equal(has(run(source({bleed:rect})),'bleed'),true);
 assert.equal(has(run(source({trim:null})),'bleed'),true);
 assert.equal(has(run(source(),{size:'A6'}),'bleed'),true);
 assert.equal(has(run(source({trim:null}),{bleed:0}),'bleed'),false);
});
test('骑马钉无中缝出血，保留外侧检查',()=>{
 const s=source({bleed:{x:0,y:-3,w:151.5,h:216}});
 assert.equal(has(run(s,{binding:'book'}),'bleed'),false);
 assert.equal(has(run(s,{binding:'book'},{},2),'bleed'),true);
});
test('胶装内侧随实体页序切换，散页不加胶装距离',()=>{
 const s=source({text:[{x:5,y:80,w:8,h:6}],fonts:[{family:'A',embedded:true}]});
 assert.equal(has(run(s),'safe'),true);
 assert.equal(has(run(s,{}, {},2),'safe'),false);
 assert.equal(has(run(s,{binding:'loose'}),'safe'),false);
 assert.equal(has(run(s,{binding:'sewn'},{gutter:5}),'safe'),false);
 assert.equal(has(run({...s,turn:2}, {}, {},2),'safe'),true);
});
test('位置映射补偿裁切原点、顺时针旋转及打孔缩放',()=>{
 const box={x:10,y:20,w:200,h:100};
 assert.deepEqual(placement(box,90,100,200).map({x:10,y:20,w:4,h:6}),{x:0,y:0,w:6,h:4});
 assert.deepEqual(placement(box,270,100,200).map({x:10,y:20,w:4,h:6}),{x:94,y:196,w:6,h:4});
 assert.deepEqual(placement(box,0,200,100,20).map(box),{x:20,y:5,w:180,h:90});
});
test('同一位图多次放置，以实际分辨率最低的一次预警',()=>{
 const img={width:600,height:600,w:25.4,h:25.4,box:{x:20,y:20,w:25.4,h:25.4}};
 const s=source({images:[img,{...img,w:76.2}]});
 const i=run(s).issues.find(i=>i.key==='image');
 assert.match(i.title,/200 PPI/);assert.equal(i.boxes.length,1);
 assert.equal(has(run(s,{},{ppi:200}),'image'),false);
});
test('图片使用原始像素与导出画布较低值，未读取文字时要求人工复核',()=>{
 const img={file:'x.png',origin:1,pixels:[297,420],base:{width:1400,height:1980},patches:[],turn:0};
 const r=run(img);assert.equal(r.pages[0].notes.image,'最低 50.8 PPI');assert.equal(has(r,'safe'),true);
 assert.equal(has(r,'fonts'),false);assert.equal(has(r,'color'),true);
 assert.equal(has(run({...img,pixels:[9000,12000]},{},{rgb:false}),'color'),false);
 assert.equal(has(run({...img,pixels:[9000,12000]}),'image'),true);
});
test('多色空间识别与未嵌入字体，忽略文字内容里的伪操作符',async()=>{
 const d=await PDFDocument.create(),p=d.addPage(),font=await d.embedFont(StandardFonts.Helvetica);
 p.drawText('1 0 0 rg (rgb) /Illustration Do',{x:10,y:120,size:12,font,color:grayscale(.3)});
 p.drawRectangle({x:10,y:50,width:30,height:10,color:cmyk(1,.1,.2,0)});
 const doc=await PDFDocument.load(await d.save());
 const data=scanPage(doc.getPage(0),{items:[]});
 assert.equal(data.partial,false);
 assert.deepEqual(data.colors,['灰度','CMYK']);assert.deepEqual(data.fonts,[{family:'Helvetica',embedded:false}]);
 const r=run(source(data));assert.equal(has(r,'fonts'),true);assert.equal(has(r,'color'),false);
});
test('嵌套的 PDF 表单继承矩阵并追踪实际用色',async()=>{
 const sourceDoc=await PDFDocument.create(),p=sourceDoc.addPage([100,200]);
 p.drawRectangle({x:0,y:0,width:100,height:200,color:rgb(.3,.4,.5)});
 const png=await sourceDoc.embedPng('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=');
 p.drawImage(png,{x:5,y:20,width:20,height:30});
 const d=await PDFDocument.create(),im=await d.embedPdf(await sourceDoc.save());
 d.addPage().drawPage(im[0],{x:10,y:20,xScale:2,yScale:3});
 const doc=await PDFDocument.load(await d.save()),data=scanPage(doc.getPage(0),{items:[]});
 assert.equal(data.partial,false);assert.ok(data.colors.includes('RGB'));assert.deepEqual(data.images[0].box,{x:20,y:80,w:40,h:90});
});
test('已嵌入字体、未知数据、手动空白页与安全参数',()=>{
 assert.equal(has(run(source({fonts:[{family:'Sim',embedded:true}]})),'fonts'),false);
 assert.ok(has(run(source({partial:true})),'fonts'));
 assert.equal(run({manual:true,origin:1,file:'空白',patches:[]}).issues.length,0);
 assert.deepEqual(limits({safe:-8,gutter:99,ppi:0,rgb:'false'}),limits());
});
test('独立封面只检查要印的面，单页稿缺出血，整幅图按含出血尺寸放置',()=>{
 const cover={style:'upload',separate:true,bleed:3},file={name:'封面.png'};
 const page={width:1485,height:2100};
 const j={...stock,cover,jacket:{file,spread:false,pages:[page,page,page,page]}};
 assert.equal(checkJob(j,[],[],{}).pages.length,2);
 assert.equal(checkJob({...j,cover:{...cover,inside:true}},[],[],{}).pages.length,4);
 assert.equal(has(checkJob(j,[],[],{}),'bleed'),true);
 const spread=checkJob({...j,jacket:{file,spread:true,pages:[{width:3031,height:2160}]}},[],[],{});
 assert.equal(has(spread,'bleed'),false);
 assert.match(report(spread,'作品','胶装'),/封面外侧/);
});

