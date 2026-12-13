const {chromium}=require('playwright'),{pathToFileURL}=require('url'),fs=require('fs'),{createHash}=require('crypto');
// Record the same offline file delivered to users, through its visible controls.
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  const size={width:1366,height:768},ctx=await browser.newContext({viewport:size,recordVideo:{dir:'.checks',size},offline:true});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));p.setDefaultTimeout(14000);
  const click=id=>p.click('#'+id),wait=t=>p.waitForTimeout(t),shot=async name=>{await wait(260);await p.screenshot({path:'体验版/'+name+'.png'})};
  const save=async(id,name)=>{const got=p.waitForEvent('download');await click(id);await (await got).saveAs('体验版/'+name)};
  const file='体验版/纸境.html',hash=()=>createHash('sha256').update(fs.readFileSync(file)).digest('hex'),start=hash();
  await p.goto(pathToFileURL(file).href);await p.waitForSelector('#pickFile');await wait(2250);await shot('01-空白工作台');
  const chosen=p.waitForEvent('filechooser');await click('pickFile');await (await chosen).setFiles(['体验版/潮汐-原稿13页.pdf','体验版/潮汐-观察记录.txt']);
  await p.waitForSelector('#film button');await wait(1800);await shot('02-混合导入');await click('exploded');await wait(1380);
  const pos=async n=>{const r=await p.locator('#labels .flag').nth(n-1).boundingBox();return [r.x+r.width/2,r.y-36]};
  const a=await pos(14),b=await pos(2);await p.mouse.move(...a);await p.mouse.down();await wait(250);
  await p.mouse.move(a[0]+70,(a[1]+b[1])/2,{steps:21});await wait(180);await p.mouse.move(...b,{steps:27});await wait(350);
  if(!(await p.innerText('#dragLabel')).includes('第 2 页'))throw Error('Drag missed: '+await p.innerText('#dragLabel'));
  await shot('03-三维拖页');await p.mouse.up();await wait(1150);
  if(!(await p.innerText('#identity')).includes('观察记录'))throw Error('Wrong source after reorder');
  await click('insert');await wait(680);await click('blankInsert');await wait(1350);await click('historyBack');await wait(1050);
  await click('findText');await wait(380);await p.fill('#query','南们');await wait(1000);await click('matches button');await wait(950);
  await p.fill('#replacement','观测地点：海洋馆南门');await wait(700);await shot('04-查找修字');await click('saveEdit');await wait(1200);
  await p.selectOption('#binding','three');await p.click('#film [data-slot="1"]');await wait(680);
  const slider=await p.locator('#margin').boundingBox();await p.mouse.click(slider.x+2,slider.y+slider.height/2);await wait(1100);
  if(!(await p.innerText('#issue')).includes('打穿'))throw Error('Expected hole conflict');
  await shot('05-孔位风险');await click('fix');await wait(1300);await shot('06-三孔留边');await click('export');await wait(1160);
  await save('printFile','潮汐-三孔印刷版14页.pdf');await save('saveTicket','潮汐-三孔工单.txt');await wait(550);await click('close');
  await p.selectOption('#binding','book');await wait(930);await click('fix');await p.waitForFunction(()=>document.body.classList.contains('passed'));await wait(770);await click('impose');await wait(800);await shot('07-重新拼版');await click('flip');await wait(1200);await click('export');await wait(980);
  await save('printFile','潮汐-混合拼版A4.pdf');await save('readFile','潮汐-混合阅读版16页.pdf');await save('saveTicket','潮汐-混合装订工单.txt');await wait(700);await click('close');await wait(450);
  const video=p.video();await ctx.close();if(errors.length||hash()!==start)throw Error(errors[0]||'HTML changed during capture');fs.copyFileSync(await video.path(),'体验版/纸境-操作实录.webm');
  console.log('Recorded offline, sha256:',start);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,550));process.exitCode=1});
