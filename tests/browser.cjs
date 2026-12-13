require('node:fs').mkdirSync('.checks',{recursive:true});
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:1366,height:768}}),errors=[];p.on('pageerror',e=>errors.push(e));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});p.setDefaultTimeout(6000);
const click=s=>p.click('#'+s),sel=(s,v)=>p.selectOption('#'+s,String(v)),text=s=>p.textContent('#'+s),wait=t=>p.waitForTimeout(t),shot=name=>p.screenshot({path:'.checks/'+name+'.png'});
const ready=()=>p.waitForFunction(()=>!document.querySelector('#primary').disabled);
await p.goto('http://127.0.0.1:4173');await click('skip');await wait(240);await shot('cover2');
await p.mouse.move(640,379);await p.mouse.down();await p.mouse.move(704,414,{steps:12});await p.mouse.up();await p.mouse.wheel(0,-150);await wait(290);assert.notEqual(await text('zoom'),'100%');await click('reset');await wait(510);assert.equal(await text('zoom'),'100%');await p.mouse.click(672,348);await wait(960);assert.match(await text('caption'),/原稿 02/);console.log('开场跳过、旋转、缩放、复位、命中翻页通过');
await click('prev');await wait(955);await click('primary');await wait(995);
await p.mouse.click(757,513);assert.match(await text('caption'),/成册第 15 位/);
await click('primary');await wait(370);await click('undo');await ready();assert.equal(await text('issue'),'封底错位');assert.ok(await p.isDisabled('#blocked'));console.log('修复中途撤销通过');
const range=await p.locator('#separate').boundingBox();await p.mouse.move(range.x+range.width-4,range.y+10);await p.mouse.down();for(const percent of [.05,.7,.21,.89,.23,.52])await p.mouse.move(range.x+range.width*percent,range.y+9,{steps:4});await p.mouse.up();await wait(230);await shot('partial');await click('split');await wait(1490);await click('next');await wait(1200);await click('counter');await p.click('#picker button:first-child');await wait(1680);assert.match(await text('caption'),/原稿 01/);console.log('拆解往返及页面选择通过');
for(const [n,sheets,extra] of [[12,3,0],[13,4,3],[14,4,2],[16,4,0],[17,5,3]]){
 await sel('count',n);assert.equal(await text('sheets'),String(sheets));assert.equal(await text('slots'),String(n+extra));assert.equal(await p.locator('#diagram .empty').count(),extra);
 if(extra){assert.ok(await p.isDisabled('#blocked'));await click('primary');await wait(920);assert.equal(await p.locator('.flag:visible').count(),n+extra);if(n==17)await shot('twenty');await click('primary');await ready();assert.equal(await text('issue'),'封底已归位');assert.match(await text('caption'),new RegExp(`原稿 ${n} .*成册第 ${n+extra} 位`));if(n===13){await click('again');await wait(3550);await ready();assert.equal(await text('issue'),'封底已归位')}}
 await click('primary');assert.ok(await p.isVisible('#dialog'));assert.ok((await text('content')).includes(`原稿 ${n} → 成册 ${n+extra}`));await click('done');assert.equal(await text('primary'),'查看工单预览');await sel('size','A6');assert.equal(await text('primary'),'确认并预览工单');await sel('size','A5');await click('primary');await click('done');console.log(`样张 ${n} 页、${sheets} 张、补 ${extra} 页、确认及尺寸变更通过`);
}
await sel('count',13);assert.ok(await p.isDisabled('#blocked'));await sel('print','双面黑白');await wait(440);await shot('gray');await sel('print','双面彩印');
await p.setViewportSize({width:390,height:844});await wait(350);await shot('mobile');await p.setViewportSize({width:1280,height:720});await wait(350);await shot('small');
await p.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:old.call(this,t,...a)}});await p.reload();await wait(300);assert.equal(await p.locator('#flat button').count(),16);await click('primary');await click('primary');assert.ok(await p.isVisible('#dialog'));console.log('模拟无 WebGL 的二维版确认通过');assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
