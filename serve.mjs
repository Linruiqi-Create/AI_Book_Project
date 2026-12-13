import {arkService} from './ark.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',webp:'image/webp'};
const port=Number(process.argv[2]||4173);
const setup=process.argv.includes('--setup')?await (await import('./local-setup.mjs')).localSetup({legacy:!!process.env.ARK_API_KEY}):null;
const ark=arkService();
http.createServer(async(req,res)=>{
  let pathname;
  try{pathname=new URL(req.url,'http://localhost').pathname}catch{return res.writeHead(400).end()}
  if(setup&&(pathname==='/setup'||pathname==='/api/setup'||pathname==='/api/plan'))return setup(req,res,pathname);
  if(pathname==='/api/plan')return ark(req,res);
  res.setHeader('X-Frame-Options','DENY');
  const file=pathname==='/'?'index.html':pathname.slice(1);
  if(/^(index\.html|(?:src|vendor|assets)\/[\w.-]+\.(?:js|css|svg|png|woff2|webp))$/.test(file)) {
    try {
      const data=await readFile(fileURLToPath(new URL(file,import.meta.url)));
      res.writeHead(200,{'Content-Type':types[file.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-cache'});
      return res.end(data);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(port,'127.0.0.1',()=>console.log(`Paperverse  http://127.0.0.1:${port}/${setup?'setup':''}`));
