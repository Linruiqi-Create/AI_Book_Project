const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),{createHash}=require('crypto');
// Capture the unmodified shipping file. Every action goes through its public UI.
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  const size={width:1366,height:768},ctx=await browser.newContext({viewport:size,recordVideo:{dir:'.checks',size},offline:true});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));p.setDefaultTimeout(18000);
  const click=id=>p.click('#'+id),wait=t=>p.waitForTimeout(t),shot=async name=>{await wait(240);await p.screenshot({path:'体验版/'+name+'.png'})};
  const save=async(id,name)=>{const got=p.waitForEvent('download');await click(id);const file=await got;await file.saveAs('体验版/'+name)};
  const file='体验版/纸境.html',hash=()=>createHash('sha256').update(fs.readFileSync(file)).digest('hex'),start=hash();
  await p.goto(pathToFileURL(file).href);await p.waitForSelector('#pickFile');await wait(2350);await shot('01-空白工作台');
  await p.fill('#copies','20');await wait(660);const chosen=p.waitForEvent('filechooser');await click('pickFile');await (await chosen).setFiles('体验版/潮汐-原稿13页.pdf');
  await p.waitForSelector('#film button');await wait(2150);await shot('02-导入与检查');
  await p.mouse.move(606,336);await p.mouse.down();await p.mouse.move(310,353,{steps:26});await p.mouse.up();await p.waitForFunction(()=>document.getElementById('position').textContent.includes('02'));await wait(1100);
  await click('locate');await wait(1400);await shot('03-拆页定位');await wait(600);await click('studioReturn');await wait(1150);
  await click('compare');await wait(1200);const bar=await p.locator('#sweep').boundingBox();const y=bar.y+bar.height/2;
  await p.mouse.move(bar.x+9,y);await p.mouse.down();await p.mouse.move(bar.x+bar.width*.5,y,{steps:28});await shot('04-整单对比');await p.mouse.move(bar.x+bar.width-7,y,{steps:31});await p.mouse.up();await wait(1100);await click('secondary');await wait(600);
  await click('run');await p.waitForFunction(()=>document.getElementById('timeline').value==='633'&&document.getElementById('run').textContent.includes('修复'));await wait(480);await shot('05-拖动纠错');
  const a=await p.locator('#pickup').boundingBox(),d=await p.locator('#sink').boundingBox(),x=a.x+a.width/2,to=d.x+d.width/2;
  await p.mouse.move(x,a.y-116);await wait(400);await p.mouse.down();await p.mouse.move((x+to)*.5,a.y-138,{steps:29});await wait(290);await p.mouse.move(to,d.y-126,{steps:27});await p.mouse.up();
  await p.waitForFunction(()=>document.getElementById('timeline').value==='1000');await wait(620);await shot('06-修复合册');await wait(940);
  await click('toDesk');await wait(750);await p.mouse.move(597,342);await p.mouse.down();await p.mouse.move(314,354,{steps:27});await p.mouse.up();await p.waitForFunction(()=>document.getElementById('position').textContent.includes('02'));await wait(1500);await click('impose');await wait(740);await shot('07-双面拼版');await click('flip');await wait(1550);await click('flip');await wait(900);await click('export');await wait(1300);
  await save('printFile','潮汐-双面拼版A4.pdf');await wait(730);await save('readFile','潮汐-修复阅读版16页.pdf');await wait(600);await save('saveTicket','潮汐-装订工单.txt');await wait(900);await click('close');await wait(730);
  const video=p.video();await ctx.close();if(errors.length||hash()!==start)throw Error(errors[0]||'HTML changed during capture');fs.copyFileSync(await video.path(),'体验版/纸境-操作实录.webm');
  console.log('Recorded offline, sha256:',start);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,550));process.exitCode=1});
