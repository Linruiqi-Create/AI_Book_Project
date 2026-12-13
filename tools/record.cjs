const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),{createHash}=require('crypto');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  const size={width:1366,height:768},ctx=await browser.newContext({viewport:size,recordVideo:{dir:'.checks',size},offline:true});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));p.setDefaultTimeout(17000);
  const click=id=>p.click('#'+id),wait=t=>p.waitForTimeout(t),shot=async name=>{await p.mouse.move(100,300);await wait(260);await p.screenshot({path:`体验版/${name}.png`})};
  const file='体验版/纸境.html';await p.goto(pathToFileURL(file).href);await p.waitForSelector('#film button');await wait(1100);await shot('01-合拢');
  await p.setInputFiles('#file',{name:'花事-原稿.pdf',mimeType:'application/pdf',buffer:fs.readFileSync('.checks/flower.pdf')});await p.waitForFunction(()=>document.querySelector('#filename').textContent==='花事-原稿.pdf');await wait(2650);
  await p.mouse.move(560,342);await p.mouse.down();await p.mouse.move(281,364,{steps:34});await p.mouse.up();await wait(1900);await click('locate');await wait(1400);await shot('02-错位');await wait(1800);await click('fix');await p.waitForFunction(()=>document.body.classList.contains('passed'));await wait(650);await shot('03-修复');await wait(2100);await click('seeBack');await wait(2200);await click('impose');await wait(950);await shot('04-拼版');await wait(1200);await click('flip');await wait(1800);await click('flip');await wait(1200);await click('export');await wait(1550);
  const got=p.waitForEvent('download');await click('printFile');const dl=await got;await dl.saveAs('.checks/recorded.pdf');await wait(1900);await click('close');await wait(980);
  const video=p.video();await ctx.close();if(errors.length)throw Error(errors[0]);fs.copyFileSync(await video.path(),'体验版/纸境-操作实录.webm');console.log('Recorded local HTML, sha256:',createHash('sha256').update(fs.readFileSync(file)).digest('hex'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1});
