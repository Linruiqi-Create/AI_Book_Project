import {readBook} from './pdf.js';
import {sizes,plan,isDuplex} from './order.js';
const make=(w=1120)=>{const a=document.createElement('canvas');a.width=w;a.height=Math.round(w*Math.SQRT2);const c=a.getContext('2d');c.fillStyle='white';c.fillRect(0,0,a.width,a.height);return a};
let serial=0;
export const fresh=data=>({id:++serial,turn:0,flags:[],ratio:Math.SQRT1_2,patches:[],...data});
export function records(data){return data.items||data.pages.map((base,i)=>fresh({base,scan:data.scans?.[i],file:data.name,origin:i+1,original:data.original,ratio:data.ratios?.[i]||Math.SQRT1_2,flags:data.flags?.filter(f=>f.page===i+1).map(f=>f.kind)||[],runs:data.runs?.[i]||[],notes:data.notes}))}
export function paperPlan(n,fixed,protect,binding){
 if(binding==='book'&&(n>1||!protect))return plan(n,fixed,protect);
 if(isDuplex(binding)){
  const total=n+n%2;
  return {binding,n,total,sheets:total/2,extra:total-n,back:n,fixed:false,protect:false,valid:true,
   slots:Array.from({length:total},(_,i)=>({source:i<n?i+1:null,id:i+1,slot:i+1,kind:i<n?'body':'blank'}))};
 }
 return {binding:binding==='book'?'loose':binding,n,total:n,sheets:n,extra:0,back:n,fixed:false,protect:false,valid:true,slots:Array.from({length:n},(_,i)=>({source:i+1,id:i+1,slot:i+1,kind:'body'}))};
}
export const isPunch=b=>b==='two'||b==='three';
export const holes=b=>b==='two'?[.32,.68]:b==='three'?[.16,.5,.84]:[];
// One transform for the printed safe area and the matching physical preview.
export function area(format,binding,margin){const [w,h]=sizes[format],left=isPunch(binding)?margin:0;return {x:left/w,y:left/w/2,k:1-left/w,w,h}}
export function printCanvas(cv,format,binding,margin,proof=false,risk=false){
 const a=make(cv.width),c=a.getContext('2d'),{x,y,k,w}=area(format,binding,margin);
 c.drawImage(cv,x*a.width,y*a.height,k*a.width,k*a.height);
 if(proof&&isPunch(binding)){
  const d=a.width/w;c.lineWidth=(risk ? .9 : .35)*d;c.strokeStyle=risk?'#ff6238':'#87849e';
  for(const fy of holes(binding)){
   c.beginPath();c.arc(6*d,fy*a.height,3*d,0,Math.PI*2);c.stroke();c.globalCompositeOperation='destination-out';c.fill();c.globalCompositeOperation='source-over';
  }
 }
 return a;
}
export function unsafe(cv,format,binding,margin){
 if(!isPunch(binding)||margin>=10)return false;
 const {x,y,k,w}=area(format,binding,margin),c=cv.getContext('2d'),r=cv.width*3.5/(w*k);
 for(const fy of holes(binding)){
  const cx=(6/w-x)*cv.width/k,cy=(fy-y)*cv.height/k;
  const d=c.getImageData(Math.floor(cx-r),Math.floor(cy-r),Math.ceil(2*r),Math.ceil(2*r));
  for(let j=0;j<d.height;j++)for(let i=0;i<d.width;i++){
   const o=(j*d.width+i)*4;if((i-r)**2+(j-r)**2<=r*r&&d.data[o+3]&&Math.min(d.data[o],d.data[o+1],d.data[o+2])<230)return true;
  }
 }return false;
}
export function paintPage(item,patches=item.patches){
 const {base,turn,ratio}=item;if(!turn&&!patches.length)return base;
 const temp=make(base.width),c=temp.getContext('2d'),{width:w,height:h}=temp;
 c.drawImage(base,0,0);for(const p of patches){
  c.save();c.beginPath();c.rect(p.x,p.y,p.w,p.h);c.clip();if(p.cover){c.fillStyle=p.bg;c.fillRect(p.x,p.y,p.erase||p.w,p.h)}
  const lines=p.text.split('\n'),pt=Math.min(p.size,p.h/(1.18*lines.length));
  c.fillStyle=p.ink;c.font=(p.bold?'bold ':'')+pt+'px '+p.font;c.textBaseline='middle';
  lines.forEach((line,i)=>c.fillText(line,p.x+1,p.y+p.h/2+(i-(lines.length-1)/2)*pt*1.18,p.w-2));c.restore();
 }
 if(!turn)return temp;
 const cv=make(w),ctx=cv.getContext('2d'),width=Math.min(w,h*ratio),height=width/ratio,scale=turn%2?Math.min(w/height,h/width):1;
 ctx.translate(w/2,h/2);ctx.rotate(turn*Math.PI/2);ctx.scale(scale,scale);ctx.drawImage(temp,-w/2,-h/2);return cv;
}
export function compose(items,meta){
 const edits=new Map(),flags=[],pages=[];
 items.forEach((item,i)=>{
  if(!item.rendered)item.rendered=paintPage(item);pages.push(item.rendered);
  if(item.turn)edits.set(i+1,{turn:item.turn});
  if(item.flags.includes('blank')&&!item.patches.length)flags.push({page:i+1,kind:'blank'});
  const ratio=item.turn%2?1/item.ratio:item.ratio;
  if(ratio>1)flags.push({page:i+1,kind:'landscape'});else if(Math.abs(ratio-Math.SQRT1_2)>.015)flags.push({page:i+1,kind:'fit'});
 });
 return {items,pages,n:items.length,edits,flags,fit:flags.some(f=>f.kind!=='blank'),name:meta.name,demo:meta.demo,tide:meta.tide,notes:items.some(x=>x.notes)};
}
export function revised(item,change){return {...item,...change,rendered:null}}
let emptySheet;
export function newBlank(){return fresh({base:emptySheet??=make(),file:'手动空白页',origin:1,manual:true})}
export function shifted(items,from,to){const next=items.slice();next.splice(to,0,...next.splice(from,1));return next}
export function imagePage(im,file,resolution=1400){
 const base=make(resolution),c=base.getContext('2d'),k=Math.min(base.width/im.width,base.height/im.height);
 c.drawImage(im,(base.width-im.width*k)/2,(base.height-im.height*k)/2,im.width*k,im.height*k);
 return fresh({base,file,pixels:[im.width,im.height],origin:1,ratio:im.width/im.height});
}
export async function importSet(files,report,capacity=Infinity){
 if(!files.length||files.length>capacity)throw Error('本次最多还可以加入 '+capacity+' 页。');
 if(files.reduce((a,f)=>a+f.size,0)>48*1024**2)throw Error('一次导入的文件合计不能超过 48 MB。');
 const items=[];
 for(const file of files){
  const start=items.length;
  const ext=file.name.split('.').pop().toLowerCase();report('正在排版 · '+file.name);
  if(ext==='pdf'||file.type==='application/pdf')items.push(...records(await readBook(file,report,capacity-items.length)));
  else if(['png','jpg','jpeg','webp','bmp'].includes(ext)){
   const im=await createImageBitmap(file).catch(()=>{throw Error('无法解码图片：'+file.name)});items.push({...imagePage(im,file.name),imageFile:file});im.close();
  }else if(['txt','md','docx'].includes(ext)){
   const blocks=ext==='docx'?await docx(file):(await file.text()).replace(/\r/g,'').split('\n').map(text=>({text}));
   items.push(...flow(blocks,file.name,capacity-items.length));
  }else throw Error('暂不支持 '+file.name+'。请用 DOCX、PDF、TXT 或图片。');
  for(let i=start;i<items.length;i++)items[i].inputFile=file;
  if(items.length>capacity)throw Error('合并后超过可用页数，请减少文件或先删页。');
 }
 return compose(items,{name:files.length===1?files[0].name:'合并文稿 · '+files.length+' 个文件'});
}
// Read only the requested OOXML parts from the central directory. Embedded links are never fetched.
async function packageReader(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),dv=new DataView(bytes.buffer),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true),utf=new TextDecoder();
 let e=bytes.length-22;while(e>=Math.max(0,bytes.length-65557)&&u32(e)!==0x06054b50)e--;
 if(e<0||u32(e)!==0x06054b50)throw Error('无法读取 DOCX，请将文档另存为未加密的 .docx。');
 const entries=new Map();let pos=u32(e+16),sum=0;
 for(let i=0;i<u16(e+10);i++){
  if(u32(pos)!==0x02014b50)throw Error('DOCX 文件结构不完整');
  const len=u16(pos+28),name=utf.decode(bytes.subarray(pos+46,pos+46+len));entries.set(name,{at:u32(pos+42),method:u16(pos+10),size:u32(pos+20),raw:u32(pos+24)});pos+=46+len+u16(pos+30)+u16(pos+32);
 }
 return async name=>{
  const entry=entries.get(name);if(!entry)return null;const {at,method,size,raw}=entry;
  if(raw>20*1024**2||![0,8].includes(method))throw Error('不支持此 DOCX 压缩格式或超大资源。');
  const start=at+30+u16(at+26)+u16(at+28);let stream=new Blob([bytes.subarray(start,start+size)]).stream();
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader=stream.getReader(),parts=[];let count=0;
  for(;;){const {done,value}=await reader.read();if(done)break;sum+=value.length;count+=value.length;if(count>raw||sum>60*1024**2){await reader.cancel();throw Error('DOCX 解压后超过上限')};parts.push(value)}
  if(count!==raw)throw Error('DOCX 部件不完整');return new Blob(parts);
 };
}
const all=(n,name)=>Array.from(n.getElementsByTagNameNS('*',name)),one=(n,name)=>all(n,name)[0],att=(n,key)=>Array.from(n?.attributes||[]).find(a=>a.localName===key)?.value;
async function docx(file){
 const get=await packageReader(file),parser=new DOMParser(),xml=async name=>{const b=await get(name);return b?parser.parseFromString(await b.text(),'application/xml'):null};
 const doc=await xml('word/document.xml'),body=doc&&one(doc,'body');if(!body)throw Error('未读到 Word 正文，请另存为 DOCX 或 PDF。');
 const rel=await xml('word/_rels/document.xml.rels'),images=new Map((rel?all(rel,'Relationship'):[]).map(n=>[att(n,'Id'),att(n,'Target')]));
 const blocks=[];for(const block of body.children){
  if(block.localName==='tbl'){
   for(const row of all(block,'tr'))blocks.push({text:all(row,'tc').map(c=>all(c,'t').map(t=>t.textContent).join('')).join('    │    ')});continue;
  }
  if(block.localName!=='p')continue;
  const sty=att(one(block,'pStyle'),'val')||'',align=att(one(block,'jc'),'val');
  const props={title:/heading|title|标题/i.test(sty),align,bold:!!one(block,'b')};let text='';
  const emit=()=>{blocks.push({text,...props});text=''};
  if(one(block,'pageBreakBefore'))blocks.push({break:true});
  for(const n of block.getElementsByTagName('*')){
   if(n.localName==='t')text+=n.textContent;
   if(n.localName==='tab')text+='    ';
   if(n.localName==='br'){if(text)emit();if(att(n,'type')==='page')blocks.push({break:true});else text+='\n'}
   if(n.localName==='blip'){
    const target=images.get(att(n,'embed'));if(!target?.startsWith('media/'))continue;
    const blob=await get('word/'+target);if(blob){const image=await createImageBitmap(blob).catch(()=>null);if(image){if(text)emit();const extent=one(block,'extent');blocks.push({image,width:extent?Number(att(extent,'cx'))/36000*1120/210:0})}}
   }
  }if(text||!one(block,'drawing')&&!one(block,'br'))emit();
 }
 if(!blocks.some(b=>b.text?.trim()||b.image))throw Error('没有识别到正文或支持的内嵌图片，请使用 PDF。');return blocks;
}
// Keep editable paragraphs and embedded illustrations alongside the print canvas.
export function flow(blocks,file,capacity=Infinity,density=1){
 const items=[];let base,c,y,runs,parts;
 function begin(){
  if(items.length>=capacity)throw Error('重排后超出可用页数，请缩短正文。');
  base=make(1120*density);c=base.getContext('2d');c.scale(density,density);y=106;runs=[];parts=[];
 }
 function end(){items.push(fresh({base,file,origin:items.length+1,runs,blocks:parts,flow:true,hasImages:parts.some(b=>b.image)}))}
 function next(){end();begin()}begin();
 for(const block of blocks){
  if(block.break){if(y>106)next();continue}
  if(block.image){
   const im=block.image,k=Math.min((block.width||892)/im.width,892/im.width,1240/im.height),w=im.width*k,h=im.height*k;
   if(y+h>1480)next();c.drawImage(im,(1120-w)/2,y,w,h);y+=h+16;parts.push({...block,width:w});continue;
  }
  const size=block.size||(block.title?47:30),bold=block.bold||block.title,lh=Math.round(size*(block.leading||1.55)),family=block.font||'Microsoft YaHei';
  const font=(bold?'bold ':'')+size+'px "'+family+'",sans-serif';
  for(const paragraph of block.text.split('\n')){
   let part,line='',width=0;
   const draw=text=>{
    if(y+lh>1480){next();part=null}
    if(!part){part={...block,text:''};parts.push(part)}
    c.fillStyle=block.ink||'#20202a';c.font=font;c.textBaseline='top';const w=c.measureText(text).width;
    const x=block.align==='center'?(1120-w)/2:block.align==='right'?1008-w:112;
    c.fillText(text,x,y);if(text)runs.push({x,y:y-2,w:w+4,h:lh-3,text,size,bold:!!bold,ink:block.ink||'#20202a',font:family,part:parts.length-1,offset:part.text.length});
    part.text+=text;y+=lh;
   };
   c.font=font;
   for(const ch of paragraph){const w=c.measureText(ch).width;if(width+w>894&&line){draw(line);line='';width=0}line+=ch;width+=w}
   draw(line);y+=6;
  }
 }
 end();return items;
}
