import {sizes,isGlue} from './order.js';
import {structure} from './structure.js';
import {spreadRect,usesSpread,panelIndex,zones} from './jacket.js';
import {bounds} from './scan.js';

export const groups={bleed:'出血',safe:'安全区',fonts:'字体',image:'清晰度',color:'色彩'};
export function limits(raw={}){
 const n=(key,min,max,def)=>Number.isFinite(raw?.[key])&&raw[key]>=min&&raw[key]<=max?raw[key]:def;
 return {safe:n('safe',0,30,3),gutter:n('gutter',0,40,8),ppi:Math.round(n('ppi',50,2400,300)),rgb:raw?.rgb!==false};
}
const round=v=>+v.toFixed(2);
const edges=['左','上','右','下'];
const whole=(w,h)=>({x:0,y:0,w,h});
const dist=({x,y,w,h},W,H)=>[x,y,W-x-w,H-y-h];
const okBox=b=>b&&b.w>0&&b.h>0&&[b.x,b.y,b.w,b.h].every(Number.isFinite);
const intersect=(b,c)=>b.x<c.x+c.w&&c.x<b.x+b.w&&b.y<c.y+c.h&&c.y<b.y+b.h;
// Map unrotated PDF user coordinates (bottom left) into output mm (top left).
export function placement(box,angle,w,h,margin=0){
 const turn=((angle%360)+360)%360;
 const k=Math.min(w/(turn%180?box.h:box.w),h/(turn%180?box.w:box.h))*(1-margin/w);
 function xy(x,y){
  const dx=(x-box.x-box.w/2)*k,dy=(y-box.y-box.h/2)*k;
  const [a,b]=turn===90?[dy,dx]:turn===180?[-dx,dy]:turn===270?[-dy,-dx]:[dx,-dy];
  return [(w+margin)/2+a,h/2+b];
 }
 const map=({x,y,w,h})=>bounds([xy(x,y),xy(x+w,y),xy(x,y+h),xy(x+w,y+h)]);
 return {k,map};
}
export function checkJob(job,items,slots,options){
 const config=limits(options),[W,H]=sizes[job.size],pages=[],issues=[];
 const j=structure(job),bySource=new Map(slots.filter(v=>v.source).map(v=>[v.source,v.slot]));
 const glue=isGlue(job.binding),punch=['two','three'].includes(job.binding);
 function check(data){
  const {w,h,b,scan,slot,cover,spread,base,turn=0,item}=data;
  const add=(key,severity,title,advice,boxes=[])=>{
   const issue={key,severity,title,advice,boxes,page:data};issues.push(issue);return issue;
  };
  pages.push(data);
  const pad=config.safe,inside=glue&&!cover?Math.max(pad,config.gutter):pad;
  const safe=[slot%2?inside:pad,pad,slot%2?pad:inside,pad];
  const margin=cover||!punch?0:job.margin||0;
  data.safe=safe;data.notes={};data.art=whole(w,h);
  const note=data.notes;
  if(data.problem){add('bleed',2,'封面文件待确认',data.problem);return}
  if(item?.manual&&!item.patches?.length){note.safe='手动空白页，跳过内容检查';return}
  const vector=!!scan&&!item?.patches?.length&&okBox(scan.crop);
  let text=[],images=[],unknownText=false;
  let colors=[],fonts=[],partial=false;
  const raw=vector&&b&&!cover&&okBox(scan.trim);
  const frame=raw?scan.trim:vector?scan.crop:whole(w,h);
  const ext=raw&&okBox(scan.bleed)?scan.bleed:frame;
  const angle=(scan?.rotation||0)+90*turn;
  if(vector){
   const {k,map}=placement(frame,angle,w,h,margin);
   data.art=map(scan.crop);data.clip=map(ext);data.rotate=turn;
   const visible=r=>intersect(r,ext);
   text=scan.text.filter(visible).map(map);
   images=scan.images.filter(im=>visible(im.box)).map(im=>({box:map(im.box),ppi:25.4*Math.min(im.width/im.w,im.height/im.h)/k}));
   partial=scan.partial;fonts=scan.fonts;colors=scan.colors;
   unknownText=scan.textPartial||images.length>0&&!text.length||fonts.length>0&&!text.length;
   if(scan.trim&&!okBox(scan.trim)||raw&&!okBox(scan.bleed))partial=true;
  }else if(base){
   const scale=1-margin/w;
   data.art={x:margin,y:h*(1-scale)/2,w:w*scale,h:h*scale};
   const corrected=item?.original&&item.patches.length;
   const width=corrected?Math.round(w*240/25.4):base.width;
   const height=corrected?Math.round(width*Math.SQRT2):base.height;
   const ppi=25.4*Math.min(width/data.art.w,height/data.art.h);
   let effective=ppi;
   if(item?.pixels){
    const [x,y]=turn%2?[...item.pixels].reverse():item.pixels;
    effective=Math.min(ppi,25.4/Math.min(data.art.w/x,data.art.h/y));
   }
   if(cover&&!data.template){
    const fit=Math.min(w/base.width,h/base.height);
    data.art={x:(w-fit*base.width)/2,y:(h-fit*base.height)/2,w:fit*base.width,h:fit*base.height};
    effective=25.4/fit;
   }
   if(data.template)effective=25.4*Math.min(5700,Math.ceil(w*300/25.4))/w;
   images=[{box:data.art,ppi:effective}];
   if(corrected&&scan?.images?.length&&okBox(scan.crop)){
    const fit=placement(scan.crop,angle,w,h,margin);
    for(const im of scan.images)images.push({box:fit.map(im.box),ppi:25.4*Math.min(im.width/im.w,im.height/im.h)/fit.k});
   }
   if(item?.flow){
    for(const part of item.blocks||[]){
     if(part.image&&part.width)images.push({box:data.art,ppi:25.4*part.image.width*1120/part.width/data.art.w});
    }
   }
   colors=['RGB'];unknownText=!item?.flow||item.hasImages||item.patches.length||turn;
   if(item?.flow&&!turn&&!item.patches.length)text=(item.runs||[]).map(r=>({x:margin+r.x/1120*w*scale,y:data.art.y+r.y/1584*h*scale,w:r.w/1120*w*scale,h:r.h/1584*h*scale}));
   if(corrected)note.fonts='局部修字后整页转为图片，需目视复核字形';
  }else{partial=true;unknownText=true}
  if(data.full){
   // Full-spread placement uses the bleed-inclusive rectangle as its target.
   for(const box of new Set([data.art,data.clip,...text,...images.map(i=>i.box)].filter(Boolean))){
    box.x-=b;box.y-=b;
   }
  }
  if(b){
   const outer=dist(data.clip||data.art,data.trimW||w,data.trimH||h).map(x=>-x);
   const relevant=[0,1,2,3].filter(i=>cover||job.binding!=='book'||i!==(slot%2?0:2));
   const bad=relevant.filter(i=>outer[i]+.02<b);
   note.bleed='要求 '+b+' mm · '+relevant.map(i=>edges[i]+round(Math.max(0,outer[i]))).join(' / ')+' mm';
   if(bad.length){
    const thin=Math.max(0,Math.min(...bad.map(i=>outer[i])));
    const source=cover?'请提供含出血的横向整幅稿。':raw?'请检查原稿出血框和成品比例。':'满版稿需在源 PDF 中设置裁切框和出血框。';
    add('bleed',1,'出血不足 · 最窄 '+round(thin)+' mm',bad.map(i=>edges[i]).join('、')+'侧不足 '+b+' mm。'+source+'白边设计可忽略。');
   }
  }else note.bleed='未要求出血';
  const W0=data.trimW||w,H0=data.trimH||h;
  if(text.length){
   const risks=[];let min=Infinity,edge=0;
   for(const r of text){
    const mm=dist(r,W0,H0);
    let hit=false;
    for(let i=0;i<4;i++){
     if(mm[i]<safe[i]-.005){hit=true;if(mm[i]<min){min=mm[i];edge=i}}
    }
    if(hit)risks.push(r);
   }
   note.safe='已核对 '+text.length+' 个文字区域';
   if(risks.length)add('safe',min<0?2:1,min<0?'文字可能被裁切':'文字靠近'+edges[edge]+'边',
    '距'+edges[edge]+'边约 '+round(min)+' mm，目标 '+safe[edge]+' mm。请将标记的 '+risks.length+' 处文字向内移。',risks);
  }else note.safe='未提取到可测文字';
  if(unknownText||partial)add('safe',1,'文字位置需目视复核','图片、转曲或未能解析的内容无法准确量距，请对照虚线查看。');
  if(spread&&!data.template)add('safe',1,'核对书脊与折线','请在封面展开图中核对折线，确认文字未压在书脊或勒口上。');
  if(fonts.length){
   const missing=fonts.filter(f=>!f.embedded).map(f=>f.family);
   note.fonts=fonts.map(f=>f.family+(f.embedded?' 已嵌入':' 未嵌入')).join('、');
   if(missing.length)add('fonts',2,'字体未嵌入 · '+missing.join('、'),'请在排版软件中嵌入字体后重新导出 PDF，避免替换字形。');
  }else note.fonts??=vector?'未识别到在用字体':'图像输出，无需嵌入字体';
  if(partial||vector&&text.length&&!fonts.length)add('fonts',1,'字体信息不完整','请用原稿核对字体嵌入状态。');
  if(images.length){
   const min=images.reduce((n,img)=>Math.min(n,img.ppi),Infinity);
   const low=images.filter(i=>i.ppi+.01<config.ppi);
   note.image='最低 '+round(min)+' PPI';
   if(low.length)add('image',min<config.ppi/2?2:1,'清晰度偏低 · '+round(min)+' PPI',
    '目标 '+config.ppi+' PPI。'+(vector?'请替换 '+low.length+' 处低清图片，或减小放置尺寸。':'按原图与输出画布较低值估算。建议改用高分辨率 PDF。'),low.map(i=>i.box));
  }else note.image='未识别到位图';
  if(partial)add('image',1,'部分图像无法测量','请在原文件中核对内联图像或复杂图层。');
  note.color=colors.join(' / ')||'未识别到用色';
  if(config.rgb&&colors.some(c=>c.includes('RGB')))add('color',1,'含 RGB 内容','请向印厂确认是否接受 RGB。需要 CMYK 时，请按印厂色彩配置转换。');
  if(partial||colors.some(c=>!['RGB','灰度','CMYK','ICC RGB','ICC 灰度','ICC CMYK'].includes(c)))add('color',1,'色彩需人工复核',note.color+'。请核对专色、图案或未解析的颜色空间。');
 }
 items.forEach((item,i)=>check({slot:bySource.get(i+1)||i+1,item,base:item.rendered||item.base,scan:item.scan,turn:item.turn,
  label:'第 '+(bySource.get(i+1)||i+1)+' 页',source:item.file+' · 原稿第 '+item.origin+' 页',w:W,h:H,b:job.bleed||0}));
 if(j.separate){
  const {c,bleed:b}=j,pack=job.jacket,source=pack?.file.name||'独立封面';
  const common={cover:true,w:j.width,h:j.h,source,b,slot:0};
  if(j.error||c.style==='upload'&&!pack)check({...common,label:'封面',problem:j.error||'请上传封面文件。'});
  else if(c.style==='plain'&&!c.title)check({...common,label:'封面',problem:'已选择空白版式，请确认封面是否需要印刷内容。'});
  else for(let i=0;i<=(c.inside?1:0);i++){
   const label=i?'封面内侧':'封面外侧';
   if(c.style!=='upload'){
    if(i&&c.style==='plain')continue;
    check({...common,label,side:i,template:true,base:{width:j.fullW,height:j.fullH},source:c.style==='palm'?'棕榈志样式':'书脊文字',w:j.fullW,h:j.fullH,full:true,trimW:j.width,trimH:j.h});
   }else if(usesSpread(job)){
    const base=pack.pages[i];
    if(!base){check({...common,side:i,label,problem:'没有对应的内侧原稿，请确认是否需要印刷内侧。'});continue}
    const [,,w,h]=spreadRect(j,base);
    check({...common,base,w,h,full:w>j.width,trimW:j.width,trimH:j.h,spread:true,label,side:i,scan:pack.scans?.[i]});
   }else for(const panel of zones(j,!!i)){
    const n=panelIndex(job,panel.side),base=pack.pages[n];
    if(base)check({...common,w:W,base,scan:pack.scans?.[n],side:i,label:panel.label,source:source+' · 原稿第 '+(n+1)+' 页'});
    else if(i)check({...common,w:W,side:i,label:panel.label,problem:'没有对应的内侧原稿，请确认是否需要印刷内侧。'});
   }
  }
 }
 issues.sort((a,b)=>b.severity-a.severity);
 return {job,config,pages,issues,errors:issues.filter(i=>i.severity===2).length};
}
export function summary(r){
 return !r.pages.length?'等待导入文件':r.issues.length?r.errors+' 项风险 · '+(r.issues.length-r.errors)+' 项复核':'已查范围未见异常';
}
export function report(r,title,binding){
 const {config:c,job:j}=r;
 return ['纸境 1.3  ·  印前检查报告',title,binding+' · '+j.size+' · 内页出血 '+j.bleed+' mm',
  '安全边距 '+c.safe+' mm · 胶装内侧 '+c.gutter+' mm · 图片 '+c.ppi+' PPI · '+(c.rgb?'提示 RGB':'接受 RGB'),
  summary(r),'','检查清单',...r.issues.map(i=>'['+(i.severity===2?'风险':'复核')+'] '+i.page.label+' · '+groups[i.key]+' · '+i.title+'。'+i.advice+'（'+i.page.source+'）'),
  '','逐页记录',...r.pages.flatMap(p=>[p.label+' · '+p.source,...Object.keys(groups).filter(k=>p.notes[k]).map(k=>'  '+groups[k]+'  '+p.notes[k])]),
  '','按当前印刷版几何估算。出血仅核对可用范围，需目视检查底图是否铺满。文字框及颜色识别可能不完整。请另核对页序、打孔、折线和印厂要求。'].join('\r\n');
}

