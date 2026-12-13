const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out='.checks';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
  const p=await b.newPage({viewport:{width:1366,height:768},offline:true});p.setDefaultTimeout(8000);
  const err=[];p.on('pageerror',e=>err.push(e.message.slice(0,120)));p.on('console',e=>{if(e.type()==='error')err.push(e.text().slice(0,120))});
  const click=id=>p.click('#'+id),text=id=>p.textContent('#'+id),wait=ms=>p.waitForTimeout(ms),shot=name=>p.screenshot({path:`${out}/${name}.png`});
  const open=async f=>{await p.setInputFiles('#file',f);await p.waitForSelector('#progress',{state:'hidden',timeout:19000})};
  const save=async(id,name)=>{const event=p.waitForEvent('download',{timeout:15000});await click(id);const file=await event;await file.saveAs(path.join(out,name));return file};
  await p.goto(pathToFileURL('体验版/纸境.html').href);await p.waitForSelector('#pickFile');assert.equal(await p.locator('#film button').count(),0);assert.equal(await text('filename'),'');assert.ok(await p.isDisabled('#export'));await p.keyboard.press('ArrowRight');
  await open({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});assert.ok(await p.isVisible('#pickFile'));assert.match(await text('notice'),/标头/);
  await p.selectOption('#size','A6');await click('more');await click('more');
  const choose=p.waitForEvent('filechooser');await click('pickFile');await (await choose).setFiles('.checks/check4.pdf');await p.waitForSelector('#film button');assert.equal(await p.isVisible('#dialog'),false);assert.equal(await text('filename'),'check4.pdf');assert.match(await text('usage'),/3 张 A5/);assert.match(await text('issue'),/无需补白/);assert.match(await text('pageChecks'),/疑似空白第 3 页/);assert.match(await text('pageChecks'),/横向页面第 2 页/);
  await p.locator('#pageChecks button',{hasText:'第 2 页'}).click();await click('rotatePage');assert.doesNotMatch(await text('pageChecks'),/横向页面/);await click('restorePage');assert.match(await text('pageChecks'),/横向页面/);await click('rotatePage');await wait(550);await shot('rotated');await click('export');await save('readFile','rotated4.pdf');await save('printFile','rotatedPress.pdf');await click('close');
  await click('clearFile');assert.ok(await p.isVisible('#pickFile'));assert.equal(await text('filename'),'');assert.equal(await p.inputValue('#copies'),'1');assert.equal(await p.locator('#film button').count(),0);await click('trySample');await click('tryTide');await p.waitForSelector('#film button');await click('orderDialog');assert.match(await text('found'),/30 本 → 20 本/);assert.ok(await p.isDisabled('#applyOrder'));
  await p.fill('#messages','先来三十本。改成七本，A6。封底留白。');await click('applyOrder');assert.match(await text('usage'),/28 张 A5/);assert.ok(await p.isChecked('#protect')===false);
  await p.setViewportSize({width:390,height:844});await click('orderDialog');await shot('mobileOrder');await click('close');await p.setViewportSize({width:1366,height:768});
  await click('example');await click('tryTide');await p.waitForSelector('#progress',{state:'hidden'});await wait(520);
  await shot('newdesk');await p.mouse.move(605,366);await p.mouse.down();await p.mouse.move(355,393,{steps:12});await p.mouse.up();await wait(760);assert.match(await text('position'),/02/);
  await click('export');assert.equal(await p.isVisible('#dialog'),false);assert.ok(await p.isVisible('#fix'));assert.equal(await p.getAttribute('#bound','aria-pressed'),'true');await shot('warn');
  // Every change must be visible in the click task, before the next animation frame.
  const coverState=()=>p.evaluate(()=>{
    const el=id=>document.getElementById(id),snap=id=>{
      el(id).click();return [el('issue').textContent,el('mapping').textContent,el('amount').value,el('zoom').textContent,el('export').disabled];
    };
    return [snap('fix'),snap('undo'),snap('fix')];
  });
  const bound=await coverState();assert.deepEqual(bound.map(x=>x[0]),['封底已归位','封底将变成空白','封底已归位']);assert.ok(bound.every(x=>x[1]==='文稿 2 → 第 2 页'&&x[2]==='0'&&!x[4]));await shot('cleared');
  await click('undo');await click('locate');await p.waitForFunction(()=>document.getElementById('amount').value==='100');await click('plus');
  const grid=await coverState();assert.deepEqual(grid.map(x=>x[1]),['文稿 13 → 第 16 页','文稿 13 → 第 13 页','文稿 13 → 第 16 页']);assert.ok(grid.every(x=>x[2]==='100'&&x[3]==='110%'&&!x[4]));
  await p.waitForFunction(()=>document.querySelector('#labels .active')?.textContent.includes('封底 ✓'));await shot('fixedGrid');
    await click('impose');await wait(320);await shot('paper');await click('flip');await wait(800);assert.match(await text('pressHint'),/背面/);
  await click('export');await save('readFile','sampleRead.pdf');await save('printFile','samplePrint.pdf');await click('close');
  await open('.checks/proof11.pdf');assert.equal(await text('filename'),'proof11.pdf');assert.match(await text('count'),/11 页 · 补 1 页/);await click('more');await click('more');await p.selectOption('#size','A4');assert.match(await text('usage'),/9 张 A3/);await click('fix');await p.waitForFunction(()=>document.body.classList.contains('passed'));await click('export');
  await save('readFile','read11.pdf');await save('printFile','press11.pdf');await save('saveTicket','job.txt');await click('close');
  assert.ok(fs.readFileSync('.checks/job.txt','utf8').includes('9 张 A3'));
  await p.locator('.toggle').click();await p.waitForFunction(()=>!document.querySelector('#amount').disabled);await click('export');await save('readFile','tail11.pdf');await click('close');
  await open({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});assert.match(await text('notice'),/标头/);assert.equal(await text('filename'),'proof11.pdf');
  await p.selectOption('#size','A5');for(const n of [12,13,14,16,17]){await click('example');await p.locator('#examples button').getByText(`${n} 页`,{exact:true}).click();await p.waitForSelector('#progress',{state:'hidden'});assert.equal(await p.locator('#film button').count(),Math.ceil(n/4)*4);assert.equal(await p.locator('#film button.blank').count(),(4-n%4)%4);assert.equal(await p.isVisible('#locate'),n%4!==0)}
  await p.setViewportSize({width:390,height:844});await wait(480);await shot('narrow');await p.setViewportSize({width:1000,height:720});await wait(310);await shot('laptop');
  await open('.checks/proof11.pdf');await click('orderDialog');assert.equal(await p.inputValue('#messages'),'');assert.equal(await p.inputValue('#orderQty'),'1');await p.fill('#messages','新版印 3 本，A4，最后一页做封底。用最终版。');assert.ok(await p.isDisabled('#applyOrder'));await p.check('#verified');await click('applyOrder');assert.match(await text('usage'),/9 张 A3/);
  await click('impose');await click('flip');const sheet=await text('position');assert.match(await text('pressHint'),/背面.*左 原稿 2.*右 原稿 11/);await coverState();assert.equal(await text('position'),sheet);assert.match(await text('pressHint'),/背面.*左 原稿 2.*右 空白/);assert.equal(await p.getAttribute('#impose','aria-pressed'),'true');assert.match(await text('issue'),/归位/);
  await p.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:old.call(this,t,...a)}});await p.reload();await p.waitForSelector('#pickFile');await open('.checks/proof11.pdf');await p.waitForSelector('#flat canvas');await click('fix');await click('export');assert.equal(await p.isVisible('#dialog'),true);
  assert.deepEqual(err,[]);console.log('PASS: empty start, invalid/real first import, blank/landscape checks, rotation, close, manual sample, instant cover repair + undo in book, zoomed grid, imposition, mobile order, order update, offline imports, invalid files, drag, both back choices, 5 samples, 2 PDF formats, ticket, fallback');
 } finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,580),e.stack.split('\n').slice(-3));process.exitCode=1});
