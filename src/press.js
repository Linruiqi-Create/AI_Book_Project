import {proofPDF} from './calibrate.js';
import {makeFile} from './pdf.js';
import {packet} from './dispatch.js';
import {openProof,faceCanvas} from './compare.js';

export const sideLabel={single:'单面',short:'双面短边翻转',long:'双面长边翻转'};
const sideCode={single:'OneSided',short:'TwoSidedShortEdge',long:'TwoSidedLongEdge'};
export function pressPlan(r,state,mode){
 const gauge=mode==='gauge',q=state?.job.q||1;
 if(!['gauge','sample','rest','full'].includes(mode))throw Error('请选择打印范围。');
 if(!gauge&&!state)throw Error('请先导入原稿。');
 if(!gauge&&!state.p.valid)throw Error('请先将原稿末页移到封底。');
 if(mode==='rest'&&q<2)throw Error('本任务只有一份。');
 const copies=mode==='rest'?q-1:mode==='full'?q:1;
 const per=gauge?1:state.p.sheets;
 if(!Number.isInteger(copies)||copies<1||copies>999||!Number.isInteger(per)||per<1)throw Error('请检查印刷份数及页数。');
 const sheets=per*copies,side=!r.duplex?'single':r.binding==='book'?'short':'long';
 return {mode,w:r.w,h:r.h,side,copies,sheets,pages:sheets*(r.duplex?2:1)};
}
export function matchPaper(p,plan){
 if(!p||!(p.w>0&&p.h>0))return false;
 const a=[p.w,p.h].sort((x,y)=>x-y),b=[plan.w,plan.h].sort((x,y)=>x-y);
 return a.every((x,i)=>Math.abs(x-b[i])<=.600001);
}
export function checkDevice(entry,plan){
 const {device:d,paper=[],sides=[]}=entry;
 const size=paper.find(m=>matchPaper(m,plan));
 const flip=plan.side==='single'||sides.includes(sideCode[plan.side]);
 const reason=d.simulated?'虚拟设备请使用系统打印或下载 PDF。':d.blocked?'请先处理设备异常，再刷新状态。':
  !size?'驱动未列出所需纸型，请核对出血和实际纸张。':!flip?'驱动未确认该翻边模式，可使用手动双面。':
  plan.sheets>2000?'当前批次超过本机直印范围，请使用按份 PDF。':'';
 return {size,flip,reason};
}
const statusCodes={Paused:'已暂停',Error:'错误',Deleting:'删除中',Spooling:'正在排队',Printing:'打印中',Offline:'脱机',PaperOut:'缺纸',PaperJam:'卡纸',PaperProblem:'纸张异常',Blocked:'受阻',UserIntervention:'待处理',Printed:'已提交打印',Completed:'队列已处理',Retained:'已保留',Restarted:'已重启',Initializing:'初始化',WarmingUp:'预热中',DoorOpen:'机盖打开',Busy:'忙碌',NoToner:'缺墨粉',TonerLow:'墨粉不足',OutputBinFull:'出纸口已满',NotAvailable:'不可用',PendingDeletion:'等待删除',None:'未报告异常'};
export function statusText(value){
 return value?String(value).split(/,\s*/).map(s=>statusCodes[s]||s).join('、'):'未知';
}
export async function printFile(state,r,plan,report,one=false){
 if(plan.mode==='gauge')return proofPDF(r);
 const {source,p,job}=state;
 if(one||plan.copies===1)return makeFile(source,p,job.size,'print',job.margin);
 return packet([{...job,q:plan.copies}],report);
}
function prefix(n){
 const buf=new Uint8Array(4);
 new DataView(buf.buffer).setUint32(0,n,true);return buf;
}
const png=cv=>new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(Error('无法生成印刷面。')),'image/png'));
// Each face is rendered once. The local Windows paginator reuses those faces
// in complete copies, keeping automatic blank backs at the end of each copy.
export async function nativeData(data,plan,name,report){
 const header=new TextEncoder().encode(JSON.stringify({...plan,name}));
 const blocks=[prefix(header.length),header],reader=await openProof(data);
 try{
  if(reader.doc.numPages*plan.copies!==plan.pages)throw Error('印刷面数变化，请重新核对。');
  let bytes=header.length+4;
  const edge=Math.round(Math.max(plan.w,plan.h)*240/25.4);
  for(let n=1;n<=reader.doc.numPages;n++){
   if(!report('正在准备第 '+n+' / '+reader.doc.numPages+' 面…'))throw Error('已取消');
   const cv=await faceCanvas(reader.doc,n,edge,plan);
   try{
    const b=await png(cv);bytes+=b.size+4;
    if(bytes>160*1024**2||b.size>48*1024**2)throw Error('印刷数据较大，请下载 PDF 分批打印。');
    blocks.push(prefix(b.size),b);
   }finally{cv.width=cv.height=1}
  }
  return new Blob(blocks,{type:'application/octet-stream'});
 }finally{await reader.close()}
}
export function bridge(){
 const key=document.querySelector('meta[name="pv-bridge"]')?.content;
 if(!key||location.hostname!=='127.0.0.1')return null;
 return async (action,body='')=>{
  let res;
  try{
   res=await fetch('/device/'+action,{method:'POST',body,headers:{'X-Paperverse':key},cache:'no-store',
    signal:action==='submit'?undefined:AbortSignal.timeout(12000)});
  }catch{
   throw Error(action==='submit'?'未能确认提交结果，请核对 Windows 队列和实物，勿直接重发。':'无法读取本机打印服务，请重新打开 Windows 版或改用系统打印。');
  }
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'无法读取打印设备。');
  return data;
 };
}

