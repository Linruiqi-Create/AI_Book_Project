const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:870},offline:true});p.setDefaultTimeout(15000);const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,150)));
 await p.goto(pathToFileURL('体验版/纸境.html').href);await p.waitForSelector('#pickFile');
 const folder='体验版/校园试印/';await p.setInputFiles('#file',fs.readdirSync(folder).map(n=>folder+n));await p.click('#applyPlan');await p.waitForTimeout(2700);
 assert.match(await p.textContent('#jobSummary'),/16 张/);await p.screenshot({path:'.checks/campusStart.png'});
 await p.click('#runAll');await p.evaluate(()=>{window.printed=[];new MutationObserver(records=>{for(const r of records)for(const f of r.addedNodes)if(f.tagName==='IFRAME'&&f.contentWindow)f.contentWindow.addEventListener('beforeprint',()=>{const imgs=Array.from(f.contentDocument.images);window.printed.push({faces:imgs.length,loaded:imgs.every(i=>i.complete&&i.naturalWidth>0),style:f.contentDocument.head.textContent});})}).observe(document.body,{childList:true})});
 await p.click('#printNow');await p.waitForFunction(()=>!document.querySelector('#printNow').disabled,null,{timeout:50000});console.log('result',await p.textContent('#runState'),await p.evaluate(()=>window.printed),errors);const events=await p.evaluate(()=>window.printed);assert.equal(events[0].faces,32);assert.ok(events[0].loaded);assert.deepEqual(errors,[]);
 }finally{await b.close()}})().catch(e=>{console.error(e.message.slice(0,280));process.exitCode=1});
