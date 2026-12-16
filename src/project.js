import {coverSettings} from './structure.js';
import {readJacket} from './jacket.js';
import {fresh,importSet,newBlank} from './materials.js';
import {stockOf,sizes} from './order.js';
import {names,layout} from './planner.js';
// Project files carry PDF originals, editable content and local resources, never server URLs.
const bytes=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
function png(image){
 let cv=image;
 if(!cv.toBlob){cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height;cv.getContext('2d').drawImage(image,0,0)}
 return new Promise((ok,no)=>cv.toBlob(v=>v?ok(bytes(v)):no(Error('无法保存纸面'))));
}
const decode=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
export async function archive(board,focus,message){

 const sources=[],seen=new Map(),jobs=[];
 for(const job of board){
  const {items,reserve=[],q,margin,size,binding,protect,fixed,name,selected,orderMessage}=job;
  const pages=[];
  for(const item of items.concat(reserve)){
   const {file,origin,turn,patches,edited,continued,manual,coverBlank}=item;
   const key=item.inputFile||item.base;
   if(!seen.has(key)){
    seen.set(key,sources.length);
    if(item.inputFile)sources.push({name:file,data:await bytes(item.inputFile)});
    else if(manual)sources.push({blank:true});
    else{
     const blocks=[];
     for(const b of item.blocks||[])blocks.push({...b,image:b.image?await png(b.image):undefined});
     sources.push({surface:await png(item.base),blocks,runs:item.runs,ratio:item.ratio,flow:item.flow});
    }
   }
   pages.push({file,origin,turn,patches,edited,continued,coverBlank,padding:item.padding,ref:seen.get(key)});
  }
  const jacket=job.jacket?.file;
  jobs.push({flightConfig:job.flightConfig,cover:coverSettings(job.cover),jacket:jacket?{name:jacket.name,type:jacket.type,data:await bytes(jacket)}:null,...stockOf(job),active:items.length,pages,q,margin,size,binding,protect,fixed,name,selected,orderMessage});
 }
 const data=JSON.stringify({format:'Paperverse/1',jobs,sources,focus,message});
 if(data.length>160*1024**2)throw Error('工程超过 160 MB，请分开保存。');return data;
}
function ensure(ok){if(!ok)throw Error('工程内容不完整或版本不兼容。')}
async function canvas(data){
 const image=await createImageBitmap(new Blob([decode(data)],{type:'image/png'}));ensure(image.width*image.height<=18000000);
 const cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height;cv.getContext('2d').drawImage(image,0,0);image.close();return cv;
}
export async function unarchive(file,progress){
 if(file.size>160*1024**2)throw Error('工程超过 160 MB。');
 const x=JSON.parse(await file.text());ensure(x.format==='Paperverse/1'&&Array.isArray(x.jobs)&&x.jobs.length&&x.jobs.length<=64&&Number.isInteger(x.focus)&&x.jobs[x.focus]);
 const cache=new Map(),jobs=[];
 for(const j of x.jobs){
  ensure(Array.isArray(j.pages)&&j.pages.length&&Object.hasOwn(names,j.binding)&&Object.hasOwn(sizes,j.size)&&Number.isInteger(j.q)&&j.q>0&&j.q<=999&&typeof j.name==='string'&&Number.isInteger(j.margin)&&j.margin>=0&&j.margin<=22);
  const active=j.active??j.pages.length;ensure(Number.isInteger(active)&&active>0&&active<=j.pages.length);
  const items=[];
  for(const t of j.pages){
   const {file,origin,turn,patches,ref,edited,continued,coverBlank}=t;
   ensure(typeof file==='string'&&Number.isInteger(origin)&&origin>0&&[0,1,2,3].includes(turn)&&Array.isArray(patches)&&patches.every(z=>typeof z.text==='string')&&Number.isInteger(ref));
   const f=x.sources[ref];ensure(f);
   if(!cache.has(ref)){
    if(f.data){const doc=await importSet([new File([decode(f.data)],f.name)],progress);cache.set(ref,doc.items)}
    else if(f.blank)cache.set(ref,[newBlank()]);
    else{
     const blocks=[];for(const b of f.blocks)blocks.push({...b,image:b.image?await canvas(b.image):undefined});
     cache.set(ref,[fresh({base:await canvas(f.surface),blocks,runs:f.runs,ratio:f.ratio,flow:f.flow,hasImages:blocks.some(b=>b.image)})]);
    }
   }
   const base=cache.get(ref)[f.data?origin-1:0];ensure(base);
   const {id,...props}=base;items.push(fresh({...props,file,origin,turn,patches,edited,continued,coverBlank,padding:!!t.padding,rendered:null}));
  }
  const jacket=j.jacket?await readJacket(new File([decode(j.jacket.data)],j.jacket.name,{type:j.jacket.type})):null;
  const job={flightConfig:j.flightConfig,cover:coverSettings(j.cover),jacket,...stockOf(j),reserve:items.splice(active),name:j.name,items,q:j.q,margin:j.margin,size:j.size,binding:j.binding,fixed:!!j.fixed,protect:!!j.protect,orderMessage:String(j.orderMessage||''),selected:j.selected};
  ensure(Number.isInteger(j.selected)&&layout(job).slots[j.selected-1]);jobs.push(job);
 }
 return {jobs,focus:x.focus,message:String(x.message||'')};
}
