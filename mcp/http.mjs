// Optional loopback transport for local clients that take a Streamable HTTP URL.
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {createSession} from './session.mjs';
const sessions=new Map();
const logFile=process.argv[2]==='--record'?process.argv[3]:undefined;
const service=createServer(async(req,res)=>{
 const done=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(body?JSON.stringify(body):undefined)};
 if(req.headers.host!=='127.0.0.1:'+service.address().port||req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return done(403);
 if(req.url!=='/mcp')return done(404);
 let id=req.headers['mcp-session-id'];
 if(req.method==='DELETE')return done(sessions.delete(id)?204:404);
 if(req.method!=='POST'){res.setHeader('Allow','POST, DELETE');return done(405)}
 if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return done(415);
 let body='',m;req.setEncoding('utf8');
 try{for await(const part of req){body+=part;if(body.length>65536)return done(413)}m=JSON.parse(body)}catch{return done(400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
 for(const [key,s] of sessions)if(Date.now()-s.last>3600000)sessions.delete(key);
 if(m?.method==='initialize'){
  if(sessions.size>=128)return done(503);
  const handle=createSession(logFile),reply=handle(m);
  if(!reply?.result)return done(400,reply);
  id=randomUUID();sessions.set(id,{handle,last:Date.now()});res.setHeader('Mcp-Session-Id',id);return done(200,reply);
 }
 const session=sessions.get(id);if(!session)return done(id?404:400);
 session.last=Date.now();const reply=session.handle(m);return done(reply?200:202,reply);
});
service.listen(Number(process.env.PAPERVERSE_MCP_PORT||43127),'127.0.0.1',()=>console.log('Paperverse MCP: http://127.0.0.1:'+service.address().port+'/mcp'));
