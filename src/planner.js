// A proposal never mutates the open document. Page numbers refer to visible slots.
import {numberOf} from './intent.js';
import {paperPlan,newBlank,fresh,shifted,revised} from './materials.js';
import {sizes,stockOf,stockName,stockText} from './order.js';
export const layout=j=>({...paperPlan(j.items.length,!j.cover?.separate&&j.fixed,!j.cover?.separate&&j.protect,j.binding),...stockOf(j)});
export const names={glue:'无线胶装 · 双面',sewn:'锁线胶装 · 双面',book:'骑马钉 · 短边翻转',duplex:'双面 · 长边翻转',loose:'单面',two:'双孔 · 单面',three:'三孔 · 单面'};
export function stats(j){
 const p=layout(j),stock=stockName(j.size,p.binding,p.bleed);
 return {stock,valid:p.valid,count:p.sheets*j.q,label:`${stock} · ${names[j.binding]} · ${j.q} 份 · ${p.sheets*j.q} 张 · ${stockText(j)}`};
}
export const files=j=>[...new Set(j.items.filter(r=>!r.manual).map(r=>r.file))];
const stem=f=>f.replace(/\.[^.]*$/,'');
const clean=s=>s.normalize('NFKC').replace(/[\s_-]/g,'').toLowerCase();
const findFile=(s,all)=>{
 const text=clean(s),exact=all.filter(f=>text.includes(clean(f)));if(exact.length)return exact;
 const list=all.filter(f=>text.includes(clean(stem(f)))&&clean(stem(f)).length>1);
 if(list.length)return list;
 const role=text.match(/评分表|报名表|承诺书|签到表|申请表|登记表|附[件录][零一二三四五六七八九十0-9]*|封面|正文|实验报告|报告|论文/);
 if(!role)return [];
 const norm=s=>clean(s).replace(/[一二三四五六七八九十]+/g,x=>numberOf(x));
 return all.filter(f=>norm(stem(f)).includes(norm(role[0])));
};
const fail=msg=>{throw Error(msg)};
function check(j){
 if(!j.items.length)fail('这项任务需要至少一页。');

 if(j.items.length===1&&j.binding==='book'&&!j.cover?.separate)j.binding='loose';
 j.selected=Math.min(layout(j).total,Math.max(1,j.selected||1));
}
export function replaceFile(j,file,items){
 const i=j.items.findIndex(r=>r.file===file);if(i<0)fail('找不到要替换的材料');
 const keep=j.items.filter(r=>r.file!==file);keep.splice(i,0,...items);
 const next={...j,reserve:(j.reserve||[]).filter(r=>r.file!==file),items:keep,selected:i+1,fixed:j.fixed&&j.items.at(-1)===keep.at(-1),name:files(j).length===1?items[0].file:j.name};
 if(next.items.some(x=>x.coverBlank)&&i===0&&items.length!==1)fail('新封面请使用单页文件，或先取消封面留白。');
 check(next);return next;
}
function pageAction(text,j,notes){
 const target=text.match(/这[一张]?页|当前页|选中页|最后一页|首页|本页|第?([零〇两一二三四五六七八九十百\d]+)页/);
 if(/(?:第.+页|这页)(?:到|至|和|与)第?.+页/.test(text))fail('请一次指定一页，例如「删除第 2 页」。');
 if(!target||!/不要了|删|去掉|移到|放到|挪到|移至|调到|复制|旋转|转向|转动|空白|留白|单独印|单独打/.test(text))return false;
 const p=layout(j),n=target[0]==='最后一页'?p.total:target[0]==='首页'?1:target[1]?numberOf(target[1]):j.selected;
 const i=p.slots[n-1]?.source-1;
 if(!(i>=0))fail('第 '+n+' 页不存在或属于自动补白。请先选中一页文稿。');
 const a=j.items,r=a[i],before=a.at(-1);let selected=i;
 if(/删除|删掉|去掉|不要了|删去|删第/.test(text)){
  if(a.length===1)fail('不能删掉任务的最后一页。');a.splice(i,1);notes.push(`删除第 ${n} 页`);
 }else if(/空白|留白/.test(text)){
  const pos=i+Number(!/页(?:之|的)?前/.test(text));
  const count=j.binding==='duplex'&&/一张(?:空白)?纸/.test(text)?2:1;
  a.splice(pos,0,...Array.from({length:count},()=>newBlank()));selected=pos;notes.push(`在第 ${pos+1} 页插入 ${count} 个空白页位`);
 }else if(/复制/.test(text)){
  const {id,...copy}=r;a.splice(i+1,0,fresh(copy));selected++;notes.push(`复制第 ${n} 页`);
 }else if(/旋转|转向|转动/.test(text)){
  const deg=Number(text.match(/(\d+)度/)?.[1]||90);if(![90,180,270].includes(deg))fail('可旋转 90、180 或 270 度。');
  a[i]=revised(r,{turn:(r.turn+4+(/逆时针|左转/.test(text)?-1:1)*deg/90)%4});notes.push(`第 ${n} 页${/逆时针|左转/.test(text)?'逆时针':'顺时针'}旋转 ${deg}°`);
 }else{
  const at=text.match(/(?:移到|放到|挪到|移至|调到)(?:第)?([两一二三四五六七八九十\d]+)页/);
  const to=at?numberOf(at[1]):/封面后/.test(text)?2:/最前|首页|开头/.test(text)?1:/末尾|最后/.test(text)?a.length:0;
  if(!(to>0&&to<=a.length))fail('请说明要移动到哪一页，例如「把这页移到第 2 页」。');
  j.items=shifted(a,i,to-1);selected=to-1;notes.push(`第 ${n} 页移至文稿第 ${to} 页`);
 }
 if(j.items.at(-1)!==before)j.fixed=false;
 check(j);j.selected=layout(j).slots.find(s=>s.source===Math.min(selected+1,j.items.length)).slot;return true;
}
export function propose(input,board,focus){
 const jobs=board.map(j=>({...j,items:j.items.slice()})),notes=[],review=[],main=jobs[focus];
 const msg=input.normalize('NFKC').replace(/[\t ]+/g,'').trim();let j=main,cover=null,changed=false;
 if(!msg)fail('先写下要做的事，比如「A4 双面印三份」。');
 const index=jobs.flatMap((job,i)=>files(job).map(file=>({file,i})));
 const scopeSizes=new Set(msg.match(/(?:A[456]|B[56])/gi)?.map(x=>x.toUpperCase()));
 const defaultPaper=scopeSizes.size===1?[...scopeSizes][0]:null;
 const lines=msg.replace(/(份|本|册|双面|单面|留白)(?=(?:评分表|报名表|承诺书|附件[一二三四五六七八九十0-9]*|签到表).{0,5}(?:单独|另印|另打))/g,'$1，').split(/[,，、;；。!\n]+/).filter(Boolean);
 for(const line of lines){
  const namesInLine=findFile(line,index.map(x=>x.file));
  const split=/单独|分开|另印|另打|独立/.test(line);
  const role=line.match(/评分表|承诺书|签到表|报名表|附件[一二三四五六七八九十0-9]*|登记表|申请表/);
  const exclude=/(不用|不要|不需要|取消|别|不再)(?:打印|印|打)$|(?:附件|表)不印了?$/.test(line);
  if(exclude&&namesInLine.length===1){
   const target=index.find(x=>x.file===namesInLine[0]),owner=jobs[target.i];
   owner.items=owner.items.filter(r=>r.file!==target.file);owner.fixed=false;
   if(!owner.items.some(r=>!r.coverBlank))owner.items=[];
   else check(owner);
   notes.push('从本次任务移除 '+target.file+'，可撤销');changed=true;j=main;continue;
  }
  if(/不删|不要删|不用删|别删|不要动|不要旋转|不要移|不要改|不(?:需要|用|要)?(?:打|印|双面|单面|单独)|不做|不要A|取消打印|别印|不再印|分别|各印|或者|还是用|[?？]/.test(line)){review.push('请单独确认：'+line);continue}
  if((role||split)&&!namesInLine.length&&!/这页|第.+页/.test(line)){
   review.push(`找不到「${role?.[0]||line}」对应的文件，请添加材料或按文件名指定。`);continue;
  }
  if(split&&namesInLine.length>1){review.push('有多个候选文件，请指定完整文件名：'+line);continue}
  const hit=namesInLine.length===1?index.find(x=>x.file===namesInLine[0]):null;
  if(hit)j=jobs[hit.i];else if(/报告|正文|主任务|主文稿/.test(line))j=jobs[0];
  if(hit&&j===main&&!split&&role&&files(j).length>1&&/(?:打印|印|打|改成).*(?:份|本|张)/.test(line)){
   review.push('未更改整套份数。请写明「'+role[0]+'单独印几份」。');continue;
  }
  if(split&&!hit){review.push('请用完整文件名指定要单独打印的材料。');continue}
  if(split&&hit){
   const items=j.items.filter(r=>r.file===hit.file);
   if(!items.length)fail('找不到材料，请重新选择。');
   if(items.length!==j.items.length){
    j.items=j.items.filter(r=>r.file!==hit.file);j.fixed=false;check(j);
    const sub={...j,cover:undefined,jacket:null,reserve:[],items,name:hit.file,size:defaultPaper||(j.binding==='book'&&/双面|单面/.test(msg)?'A4':j.size),q:1,binding:'loose',fixed:false,baseline:null,selected:1,orderMessage:''};
    if(jobs.length===64)fail('每个工程最多 64 项任务。');
    jobs.push(sub);hit.i=jobs.length-1;j=sub;
   }
   notes.push(stem(hit.file)+' 单独打印');changed=true;
  }
  if(/(?:改|换)成(?:横向|纵向)|彩色|彩印|黑白|左侧装订|右侧装订|订书|签[字名]|盖章|缩印|装订线|页码|最终版|最新|替换|删除文件/.test(line))review.push('需要手动核对：'+line);
  if(/(?:不要|不用|不必)留白/.test(line)&&/封面/.test(line)){cover=false;continue}
  if(/封面(?:的)?(?:背面|反面)?(?:不留白|取消留白|也印)|取消封面.{0,4}留白/.test(line)){cover=false;continue}
  const isCover=/封面.{0,8}(?:单面|背面留白|反面留白|背面空白|留空|背面空着|留白)|单面封面/.test(line);
  if(isCover)cover=true;
  let matched=split||isCover;
  if(!isCover&&!split&&pageAction(line,j,notes)){matched=changed=true}
  const q=[...line.matchAll(/([\d零〇一二两三四五六七八九十百千万]+)(份|本|册|张)/g)].filter(m=>m[2]!=='张'||!/(空白|插|加)/.test(line));
  if(q.length){const k=numberOf(q.at(-1)[1]);if(!(k>=1&&k<=999)||/[.\-]\d/.test(line))fail('份数必须是 1 到 999 的整数。');
   if(q.length>1&&!/改成|改为/.test(line))fail('有多个份数，请分开写明每份材料各印几份。');
   j.q=k;matched=changed=true;
  }
  const format=line.match(/[AB]\d+/i);if(format){if(!Object.hasOwn(sizes,format[0].toUpperCase()))fail('目前支持 A4、A5、A6、B5、B6。');j.size=format[0].toUpperCase();matched=changed=true}
  if(/双面|正反面|两面/.test(line)&&/三孔|两孔|双孔/.test(line))fail('暂不支持双面打孔，请选择双面散页或单面打孔。');
  if(/双面|正反面|两面/.test(line)&&/单面/.test(line)&&!isCover)fail('同一句里有两种单双面要求，请写明分别对应哪份材料。');
  const b=/锁线胶装|锁线装/.test(line)?'sewn':/无线胶装|胶装/.test(line)?'glue':/骑马钉|小册子/.test(line)?'book':/三孔/.test(line)?'three':/两孔|双孔/.test(line)?'two':/双面|正反面|两面/.test(line)?'duplex':!isCover&&/单面|散页/.test(line)?'loose':null;
  if(b){j.binding=b;if(!format&&!['book','glue','sewn'].includes(b)&&board[focus].binding==='book'&&j.size==='A5'&&!/A5/i.test(msg))j.size='A4';matched=changed=true}
  if(/末页.*封底|最后一页.*封底|修复封底|封底归位/.test(line)){j.binding='book';j.protect=true;j.fixed=true;matched=changed=true}
  if(/封底留白|封底空白/.test(line)){j.binding='book';j.fixed=j.protect=false;matched=changed=true}
  if(/^(?:今天|明天|后天|这周|下周)?(?:我)?(?:需要|要|得)?(?:交|提交|上交)?(?:实验报告|报告|论文|作业|正文|材料)$/.test(line))matched=true;
  if(!matched&&!/合在一起|合并|打印要求|各位同学/.test(line)&&!review.some(x=>x.includes(line)))review.push('未自动处理：'+line);
 }
 if(cover!==null){
  const a=main.items.filter(r=>!r.coverBlank);
  if(cover){
   if(main.binding==='book'&&!/骑马钉|小册子/.test(msg)){main.binding='duplex';if(!/(?:A[456]|B[56])/i.test(msg))main.size='A4'}
   if(main.binding!=='duplex')fail('封面单面、正文双面需要普通双面排版。请写明「正文双面，封面背面留白」。');
   const ids=a.map((r,i)=>/封面|cover/i.test(r.file)?i:-1).filter(i=>i>=0);
   if(ids.length===1&&ids[0]!==0){a.unshift(...a.splice(ids[0],1));notes.push('已把封面文件移到最前面')}
   if(!ids.length||ids.length>1)review.push('以第一张文稿页作封面，请核对。');
   if(!(a[1]&&!a[1].patches.length&&(a[1].manual||a[1].flags.includes('blank'))))a.splice(1,0,{...newBlank(),coverBlank:true,file:'封面背面留白'});
   notes.push('第 2 页留白，正文从下一张纸开始');
  }else notes.push('取消自动封面留白');
  main.items=a;main.selected=1;changed=true;
 }
 const live=jobs.filter(x=>x.items.length);if(!live.length)fail('操作后没有可打印的内容。');

 for(const x of live){
  if(x.binding!=='duplex')x.items=x.items.filter(r=>!r.coverBlank);
  if(x.binding!=='book')x.fixed=false;
  check(x);
  const previous=board[jobs.indexOf(x)],sources=files(x);
  if(previous&&sources.length&&sources.length!==files(previous).length)x.name=sources.length===1?sources[0]:`合并文稿 · ${sources.length} 个文件`;
  if(!layout(x).valid)review.push('小册子封底待处理，请在印前检查中确认。');
 }
 if(!changed)fail(review.join('；')||'没有可应用的操作。试试「A4 双面印三份」或「这页移到第 2 页」。');
 return {jobs:live,focus:Math.max(0,live.indexOf(main)),notes,review:[...new Set(review)],message:input};
}
