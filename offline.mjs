import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
// The standalone build uses import maps; it needs neither a file server nor a CDN.
const text=file=>readFileSync(file,'utf8');
const data=(file,type)=>`data:${type};base64,${readFileSync(file).toString('base64')}`;
const imports={};
for(const path of ['vendor/three.core.min.js','vendor/three.module.min.js','src/order.js','src/art.js','src/book.js','src/icons.js','src/main.js']){
  const source=text(path).replace(/(['"])(?:\.\/|\.\.\/vendor\/)([\w.-]+\.js)\1/g,"'pv/$2'");
  imports['pv/'+path.split('/').at(-1)]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
const html=text('index.html').replaceAll('./src/mark.svg',data('src/mark.svg','image/svg+xml'))
  .replace('<link rel="stylesheet" href="./src/style.css">',()=>`<style>${text('src/style.css').replace('grain.png',data('src/grain.png','image/png'))}</style>`)
  .replace('<script type="module" src="./src/main.js"></script>',()=>`<!-- ${text('vendor/THREE-LICENSE.txt')} -->\n<script type="importmap">${JSON.stringify({imports})}</script><script type="module">import 'pv/main.js'</script>`);
mkdirSync('体验版',{recursive:true});writeFileSync('体验版/纸境.html',html);
