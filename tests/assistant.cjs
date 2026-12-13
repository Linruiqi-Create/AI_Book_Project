const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});let p;
 try{
  p=await b.newPage({viewport:{width:1366,height:768},offline:true});p.setDefaultTimeout(8500);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message.slice(0,140));console.log('PAGE ERROR',errors.at(-1))});
  const click=id=>p.click('#'+id),text=id=>p.textContent('#'+id),shot=name=>p.screenshot({path:'.checks/assist-'+name+'.png'}),ready=()=>p.waitForSelector('#progress',{state:'hidden',timeout:22000});
  const save=async(id,file)=>{const done=p.waitForEvent('download',{timeout:18000});await click(id);await(await done).saveAs('.checks/'+file)};
  const command=async s=>{await p.fill('#request',s);await p.press('#request','Enter');if(await p.isVisible('#applyPlan'))await click('applyPlan')};
  await p.goto(pathToFileURL('体验版/纸境.html').href);await p.waitForSelector('#pickFile');await p.waitForTimeout(2200);await shot('welcome');
  const request='明天要交实验报告，封面和正文合在一起，打印三份，A4 双面，封面背面留白，评分表单独打出来一张。';
  await p.fill('#initialBrief',request);await p.setInputFiles('#file',['.checks/评分表.pdf','.checks/实验报告.pdf','.checks/封面.pdf']);await ready();await p.waitForSelector('#planJobs');await shot('plan');
  assert.match(await text('sumText'),/2 项任务 · 共 16 张/);assert.equal(await p.isVisible('#reviewed'),false);await click('applyPlan');assert.equal(await p.inputValue('#binding'),'duplex');assert.equal(await p.inputValue('#copies'),'3');
  assert.equal(await p.locator('#film button').count(),10);assert.match(await p.locator('#film button').first().getAttribute('title'),/封面.pdf/);await p.waitForTimeout(350);await shot('desk');
  await click('compareLayouts');assert.equal(await p.locator('#layoutChoices button').count(),3);await p.locator('#layoutChoices button').first().click();assert.match(await text('planJobs'),/单面/);await click('reviseRequest');assert.equal(await p.inputValue('#binding'),'duplex');
  await click('historyBack');assert.equal(await p.locator('#jobTabs button').count(),1);await click('historyNext');assert.match(await text('jobSummary'),/16 张/);
  await click('runAll');await shot('send');await save('bundlePDF','packet.pdf');await click('close');
  await p.click('#film [data-slot="3"]');await click('track');assert.match(await text('traceLocation'),/第 2 张 · 正面/);await click('traceReverse');await p.waitForTimeout(680);await shot('back');assert.match(await text('traceLocation'),/第 4 页 → 第 2 张 · 背面/);await save('tracePrint','duplexOnly.pdf');await click('traceClose');
  await p.fill('#request','这页单独印两份');await click('sendRequest');assert.match(await text('runNote'),/共 2 张纸/);await save('bundlePDF','pageOnly.pdf');await click('close');
  await p.fill('#request','这页不要了');await click('sendRequest');assert.match(await text('planNotes'),/删除第 3 页/);await click('reviseRequest');assert.equal(await p.locator('#film button').count(),10);
  await command('这页后面加一页空白');assert.equal(await p.locator('#film button').count(),12);await click('historyBack');await command('改成两份');assert.match(await text('jobSummary'),/11 张/);
  await click('taskFiles');const choose=p.waitForEvent('filechooser');await p.locator('.sourceLine',{hasText:'实验报告'}).getByText('替换').click();await(await choose).setFiles('.checks/报告新版.pdf');await ready();
  assert.equal(await p.inputValue('#copies'),'2');assert.match(await p.locator('#film button').nth(2).getAttribute('title'),/新版/);
  await p.click('[data-job="1"]');assert.equal(await p.inputValue('#copies'),'1');assert.equal(await p.inputValue('#binding'),'loose');await save('saveWork','task.paperverse');await ready();await click('clearFile');
  await p.setInputFiles('#projectFile','.checks/task.paperverse');await ready();await p.waitForSelector('#jobTabs button');assert.match(await text('jobSummary'),/11 张/);await p.click('[data-job="0"]');await click('runAll');await save('bundlePDF','restored.pdf');await click('close');
  await p.fill('#request','A4 双面，附件二单独打印');await click('sendRequest');assert.ok(await p.isDisabled('#applyPlan'));assert.match(await text('pending'),/附件二/);await click('reviseRequest');
  await p.setViewportSize({width:390,height:844});await shot('mobile');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  await click('clearFile');await p.waitForTimeout(2050);await shot('phoneStart');assert.deepEqual(errors,[]);console.log('PASS: split jobs, assistant undo, duplex, replace, archive, conditional review, mobile');
 }catch(e){console.error(e.message.slice(0,420),e.stack.split('\n').at(-1));await p?.screenshot({path:'.checks/assist-error.png'});process.exitCode=1}finally{await b.close()}
})();
