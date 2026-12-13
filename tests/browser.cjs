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
  await p.goto(pathToFileURL('体验版/纸境.html').href);await p.waitForSelector('#film button');await wait(300);
  await shot('newdesk');await p.mouse.move(605,366);await p.mouse.down();await p.mouse.move(355,393,{steps:12});await p.mouse.up();await wait(760);assert.match(await text('position'),/02/);
  await click('export');assert.equal(await p.isVisible('#dialog'),false);await wait(1100);await shot('warn');
  await click('fix');await wait(410);await click('undo');await wait(450);assert.ok((await text('issue')).includes('空白'));
  await click('fix');await p.waitForSelector('#seeBack');await p.waitForFunction(()=>document.body.classList.contains('passed'));await wait(170);await shot('cleared');
  await click('impose');await wait(320);await shot('paper');await click('flip');await wait(800);assert.match(await text('pressHint'),/背面/);
  await click('export');await save('readFile','sampleRead.pdf');await save('printFile','samplePrint.pdf');await click('close');
  await open('.checks/proof11.pdf');assert.equal(await text('filename'),'proof11.pdf');assert.match(await text('count'),/11 页 · 补 1 页/);await click('more');await click('more');await p.selectOption('#size','A4');assert.match(await text('usage'),/9 张 A3/);await click('fix');await p.waitForFunction(()=>document.body.classList.contains('passed'));await click('export');
  await save('readFile','read11.pdf');await save('printFile','press11.pdf');await save('saveTicket','job.txt');await click('close');
  assert.ok(fs.readFileSync('.checks/job.txt','utf8').includes('9 张 A3'));
  await p.locator('.toggle').click();await p.waitForFunction(()=>!document.querySelector('#amount').disabled);await click('export');await save('readFile','tail11.pdf');await click('close');
  await open({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});assert.match(await text('notice'),/标头/);assert.equal(await text('filename'),'proof11.pdf');
  await p.selectOption('#size','A5');for(const n of [12,13,14,16,17]){await click('example');await p.locator('#examples button').getByText(`${n} 页`,{exact:true}).click();assert.equal(await p.locator('#film button').count(),Math.ceil(n/4)*4);assert.equal(await p.locator('#film button.blank').count(),(4-n%4)%4)}
  await p.setViewportSize({width:390,height:844});await wait(480);await shot('narrow');await p.setViewportSize({width:1000,height:720});await wait(310);await shot('laptop');
  await p.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:old.call(this,t,...a)}});await p.reload();await p.waitForSelector('#flat canvas');await click('fix');await click('export');assert.equal(await p.isVisible('#dialog'),true);
  assert.deepEqual(err,[]);console.log('PASS: offline imports, invalid files, drag, cancel, both back choices, 5 samples, 2 PDF formats, ticket, fallback');
 } finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,580),e.stack.split('\n').slice(-3));process.exitCode=1});
