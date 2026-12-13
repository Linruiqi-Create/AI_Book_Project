import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {arkService} from './ark.mjs';

// Only the explicit local setup launcher can load a saved key. No read-back API.
export async function localSetup({folder=join(homedir(),'.paperverse'),send,legacy=false}={}){
 const file=join(folder,'ark.json');
 const valid=k=>typeof k==='string'&&/^[a-zA-Z0-9_+=.\/-]{16,512}$/.test(k);
 let service=legacy?arkService({send}):null;
 if(!legacy)try{
  const saved=JSON.parse(await readFile(file,'utf8'));
  if(!valid(saved.key)||saved.confirmed!==true)throw Error();
  service=arkService({key:saved.key,confirmed:true,send});
 }catch(e){if(e.code!=='ENOENT')throw Error('本机配置不可用，请检查用户目录 .paperverse/ark.json。')}
 let writing=false;
 return async function route(req,res,path){
  const origin='http://127.0.0.1:'+req.socket.localPort;
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.host!==origin.slice(7))return res.writeHead(403).end();
  if(path==='/api/plan')return (service||arkService({key:'',confirmed:false}))(req,res);
  if(path==='/setup'&&req.method==='GET'){
   const page=await readFile(new URL('./setup.html',import.meta.url));
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
   return res.end(page);
  }
  const reply=(code,status)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify({status}));
  if(req.headers['x-paperverse']!=='setup'||req.headers.origin!==origin||req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(403,'blocked');
  if(service||writing)return reply(409,'configured');
  const len=Number(req.headers['content-length']);if(!Number.isInteger(len)||len<1||len>1024)return reply(400,'invalid');
  writing=true;
  try{
   let data;
   try{let raw='';for await(const c of req)raw+=c;data=JSON.parse(raw)}catch{return reply(400,'invalid')}
   if(!valid(data?.key)||data.confirmed!==true)return reply(400,'invalid');
   await mkdir(folder,{recursive:true,mode:0o700});
   await writeFile(file,JSON.stringify({key:data.key,confirmed:true}),{flag:'wx',mode:0o600});
   service=arkService({key:data.key,confirmed:true,send});
   return reply(201,'configured');
  }catch{return reply(500,'failed')}finally{writing=false}
 };
}
