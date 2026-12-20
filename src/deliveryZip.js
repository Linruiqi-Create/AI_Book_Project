// Stored ZIP with UTF-8 names. The PDF files are already compressed.
const encoder=new TextEncoder();
const table=Uint32Array.from({length:256},(_,i)=>{
 let n=i;for(let bit=0;bit<8;bit++)n=n&1?(n>>>1)^0xedb88320:n>>>1;
 return n>>>0;
});
function crc32(data){
 let value=0xffffffff;
 for(let i=0;i<data.length;i++)value=(value>>>8)^table[(value^data[i])&255];
 return (value^0xffffffff)>>>0;
}
function record(size,fields){
 const buffer=new Uint8Array(size),view=new DataView(buffer.buffer);
 for(const [pos,n,wide] of fields)wide?view.setUint32(pos,n,true):view.setUint16(pos,n,true);
 return buffer;
}
export function deliveryZip(files,date=new Date()){
 const body=[],central=[];
 let offset=0,length=0;
 const time=(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1);
 const day=((date.getFullYear()-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();
 for(const [filename,raw] of files){
  const name=encoder.encode(filename),data=typeof raw==='string'?encoder.encode('\ufeff'+raw):raw;
  if(!data?.length||name.length>65535||offset+data.length>0xffffffff)throw Error('文件为空或过大，请分开导出。');
  const crc=crc32(data);
  const common=[[4,20],[6,2048],[10,time],[12,day],[14,crc,1],[18,data.length,1],[22,data.length,1],[26,name.length]];
  body.push(record(30,[[0,0x04034b50,1],...common]),name,data);
  central.push(record(46,[[0,0x02014b50,1],[4,20],...common.map(([p,...rest])=>[p+2,...rest]),[42,offset,1]]),name);
  offset+=30+name.length+data.length;length+=46+name.length;
 }
 return new Blob([...body,...central,record(22,[[0,0x06054b50,1],[8,files.length],[10,files.length],[12,length,1],[16,offset,1]])],{type:'application/zip'});
}

