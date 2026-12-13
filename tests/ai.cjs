// No external model: a fixed response exercises the actual UI and local planner.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 let p;
 try{
  p=await browser.newPage({viewport:{width:1366,height:768},offline:true});p.setDefaultTimeout(7500);
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message.slice(0,130)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  const click=id=>p.click('#'+id),shot=n=>p.screenshot({path:'.checks/ai-'+n+'.png'}),text=id=>p.textContent('#'+id);
  const files=['评分表','实验报告','封面'].map(s=>'体验版/校园试印/'+s+'.pdf');
  const request='我们组三个人，每人一套 A4 双面报告，封面反面别印东西，评分表只交一份。';
  const load=async()=>{await p.setInputFiles('#file',files);await p.waitForSelector('#jobTabs button');await p.fill('#request',request);await click('aiAssist')};
  const plan=ticket=>({ticket,groups:[{parts:[3,2],size:'A4',copies:3,binding:'duplex',coverBlank:true},{parts:[1],size:'A4',copies:1,binding:'loose',coverBlank:false}],review:[]});
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.testClip=t}}));
  await p.goto(pathToFileURL('体验版/纸境.html').href);await load();await shot('copy');
  await click('aiDirect');assert.ok(await p.isHidden('#aiSend'));await click('aiManual');await click('aiCopy');
  const prompt=await p.evaluate(()=>window.testClip);assert.doesNotMatch(prompt,/\.pdf|base64|inputFile|patches|校园光影地图/i);
  const input=JSON.parse(prompt.split('输入 JSON：\n').at(-1));assert.deepEqual(input.tasks[0].parts.map(r=>r.pages),[1,8,1]);
  const bad=plan(input.ticket);bad.groups.pop();await p.fill('#aiReply',JSON.stringify(bad));await click('aiPreview');assert.match(await text('aiFeedback'),/遗漏/);
  const ok=plan(input.ticket);ok.review.push('请手动签字');await p.fill('#aiReply',JSON.stringify(ok));await click('aiPreview');
  assert.match(await text('sumText'),/2 项任务 · 共 16 张/);assert.ok(await p.isDisabled('#applyPlan'));await click('reviewed');await shot('proposal');
  await click('applyPlan');assert.equal(await p.inputValue('#copies'),'3');assert.match(await p.locator('#film button').first().getAttribute('title'),/封面/);
  assert.match(await p.locator('#film button').nth(1).getAttribute('title'),/封面背面留白/);
  await shot('desk');
  const download=p.waitForEvent('download');await click('saveWork');await (await download).saveAs('.checks/ai.paperverse');
  await click('historyBack');assert.equal(await p.locator('#jobTabs button').count(),1);assert.equal(await p.inputValue('#copies'),'1');
  await p.setViewportSize({width:390,height:844});await click('aiAssist');await shot('phone');assert.ok(await p.locator('#dialog').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await p.fill('#aiText','A4 双面印两份');await click('aiLocal');await p.waitForSelector('#planJobs');assert.match(await text('planJobs'),/2 份/);assert.deepEqual(requests,[]);
  await click('close');await click('clearFile');await p.setInputFiles('#projectFile','.checks/ai.paperverse');await p.waitForSelector('#jobTabs button');
  await p.fill('#request','只把报告改成两份');await click('aiAssist');await click('aiCopy');
  const reopened=JSON.parse((await p.evaluate(()=>window.testClip)).split('输入 JSON：\n').at(-1));
  assert.equal(reopened.tasks[0].coverBlank,true);assert.equal(reopened.tasks[0].parts.length,2);
  const groups=reopened.tasks.map(t=>({...t,parts:t.parts.map(r=>r.id)}));groups[0].copies=2;
  await p.fill('#aiReply',JSON.stringify({ticket:reopened.ticket,groups,review:[]}));await click('aiPreview');
  assert.match(await text('sumText'),/共 11 张/);assert.match(await text('planJobs'),/第 2 面留白/);
  await click('applyPlan');assert.equal(await p.locator('#film button').count(),10);await click('runAll');
  const pdf=p.waitForEvent('download');await click('bundlePDF');await (await pdf).saveAs('.checks/ai-11.pdf');
  assert.deepEqual(requests,[]);
  await p.context().setOffline(false);await p.setViewportSize({width:1366,height:768});
  let posted=0;
  await p.route('http://127.0.0.1:4189/**',async r=>{
   const req=r.request();if(req.url().endsWith('/'))return r.fulfill({path:'index.html',contentType:'text/html'});
   if(!req.url().endsWith('/api/plan'))return r.abort();
   if(req.method()==='GET')return r.fulfill({json:{state:'ready'}});
   posted++;const body=req.postDataJSON();assert.deepEqual(body.tasks,input.tasks);
   return r.fulfill({json:{plan:plan(body.ticket),tokens:720}});
  });
  await p.goto('http://127.0.0.1:4189/');await load();await click('aiDirect');await p.waitForSelector('#aiSend');assert.equal(posted,0);
  await click('aiSend');await p.waitForSelector('#proposal');assert.equal(posted,1);assert.match(await text('sumText'),/16 张/);assert.match(await text('proposal'),/720 tokens/);
  assert.equal(await p.inputValue('#copies'),'1');await click('reviseRequest');assert.equal(await p.inputValue('#aiText'),request);
  assert.deepEqual(errors,[]);console.log('PASS: offline clipboard fixture, rejection, review, 16 sheets, undo, mobile, local fallback, mocked direct preview');
 }catch(e){console.error(String(e).slice(0,700),e.stack.split('\n').slice(-2));await p?.screenshot({path:'.checks/ai-error.png'});process.exitCode=1}finally{await browser.close()}
})();
