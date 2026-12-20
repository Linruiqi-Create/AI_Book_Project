import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const text=file=>readFileSync(file,'utf8');
const data=(file,type)=>`data:${type};base64,${readFileSync(file).toString('base64')}`;
const imports={};
for(const path of ['vendor/three.core.min.js','vendor/three.module.min.js','vendor/pdf.min.js','src/press.js','src/center.js','src/passes.js','src/feed.js','src/studio.js','src/recognition.js','src/calibrate.js','src/reprint.js','src/sheets.js','src/compare.js','src/deliveryZip.js','src/scan.js','src/preflight.js','src/flightUI.js','src/structure.js','src/palm.js','src/jacket.js','src/order.js','src/art.js','src/book.js','src/icons.js','src/pdf.js','src/orderDialog.js','src/intent.js','src/tide.js','src/arrival.js','src/materials.js','src/correct.js','src/reader.js','src/word.js','src/editor.js','src/fold.js','src/revision.js','src/proof.js','src/dispatch.js','src/planner.js','src/project.js','src/aiProtocol.js','src/aiPlan.js','src/aiDialog.js','src/assistant.js','src/main.js']){
 const source=text(path).replace(/(['"])(?:\.\/|\.\.\/vendor\/)([\w.-]+\.js)\1/g,"'pv/$2'");
 imports['pv/'+path.split('/').at(-1)]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
const assets=Array.from({length:6},(_,i)=>data(`assets/flora${i}.webp`,'image/webp'));
const worker=readFileSync('vendor/pdf.worker.min.js').toString('base64');
const license=['THREE','PDFLIB','PDFJS'].map(s=>text('vendor/'+s+'-LICENSE.txt')).join('\n');
const html=text('src/workbench.html').replace('<link rel="stylesheet" href="./src/desk.css">','').replace('<link rel="stylesheet" href="./src/edit.css"><link rel="stylesheet" href="./src/proof.css">','').replace('<link rel="stylesheet" href="./src/assistant.css">','').replace('<link rel="stylesheet" href="./src/print.css">','').replace('<link rel="stylesheet" href="./src/flight.css">','').replace('<link rel="stylesheet" href="./src/reprint.css">','').replace('<link rel="stylesheet" href="./src/studio.css">','').replace('<link rel="stylesheet" href="./src/feed.css">','').replace('<link rel="stylesheet" href="./src/center.css">','').replaceAll('./src/mark.svg' ,data('src/mark.svg','image/svg+xml'))
 .replace('<link rel="stylesheet" href="./src/style.css">',()=>`<style>${(text('src/style.css')+text('src/desk.css')+text('src/edit.css')+text('src/proof.css')+text('src/assistant.css')+text('src/print.css')+text('src/flight.css')+text('src/reprint.css')+text('src/studio.css')+text('src/feed.css')+text('src/center.css')).replaceAll('grain.png',data('src/grain.png','image/png'))}</style>`)
 .replace('<script src="./vendor/pdf-lib.min.js"></script>',()=>`<script src="${data('vendor/pdf-lib.min.js','text/javascript')}"></script>`)
 .replace('<script type="module" src="./src/main.js"></script>',()=>`<!-- ${license} -->\n<script>window.paperArt=${JSON.stringify(assets)};window.paperWorker=URL.createObjectURL(new Blob([Uint8Array.from(atob('${worker}'),c=>c.charCodeAt(0))],{type:'text/javascript'}));</script><script type="importmap">${JSON.stringify({imports})}</script><script type="module">import 'pv/main.js'</script>`);
mkdirSync('体验版',{recursive:true});writeFileSync('体验版/纸境.html',html);

writeFileSync('index.html',html);
