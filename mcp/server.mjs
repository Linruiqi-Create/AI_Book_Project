import {createInterface} from 'node:readline';
import {createSession} from './session.mjs';
const handle=createSession(process.argv[2]==='--record'?process.argv[3]:undefined);
const input=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false});
for await(const line of input){
  if(!line.trim())continue;
  let reply;
  try{reply=handle(JSON.parse(line))}catch{reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}}
  if(reply)process.stdout.write(JSON.stringify(reply)+'\n');
}
