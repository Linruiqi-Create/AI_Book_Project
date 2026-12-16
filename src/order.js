// Stable ids travel with content; slot numbers refer to positions after binding.
export const examples=[12,13,14,16,17];
export const sizes={A5:[148.5,210,'A4'],A4:[210,297,'A3'],A6:[105,148.5,'A5'],B5:[176,250,'B4'],B6:[125,176,'B5']};
export function plan(n,move=false,protect=true){
  if(!Number.isInteger(n)||n<1||(n===1&&protect))throw new RangeError('请选择 至少 2 页的小册子');
  const sheets=Math.ceil(n/4),total=sheets*4,extra=total-n;
  const fixed=!!move&&extra>0,back=fixed?total:n;
  const slots=Array.from({length:total},(_,i)=>{
    const slot=i+1,source=slot<n?slot:slot===back?n:null,id=source||(fixed?slot+1:slot);
    return {slot,source,id,kind:!source?'blank':source===n?'back':slot===1?'front':'body'};
  });
  return {n,sheets,total,extra,fixed,back,slots,protect,valid:!protect||back===total};
}
export function imposed(p){
  return Array.from({length:p.sheets},(_,i)=>{
    const lo=2*i,hi=p.total-1-lo;
    return [[p.slots[hi],p.slots[lo]],[p.slots[lo+1],p.slots[hi-1]]];
  });
}
export function ticket(p,confirmed,settings={}){
  if(!p.valid||!confirmed)return null;
  return {original:p.n,total:p.total,sheets:p.sheets,back:p.back,blanks:p.slots.filter(s=>!s.source).map(s=>s.slot),...settings};
}

// One source of truth for the 3D proof, the page locator and the print download.
export function stockSheets(p){
 if(isDuplex(p.binding))return Array.from({length:p.sheets},(_,i)=>[[p.slots[2*i]],[p.slots[2*i+1]]]);
 return p.binding?p.slots.map(s=>[[s]]):imposed(p);
}
export function locateSlot(sheets,number){
 for(const [sheet,faces] of sheets.entries())for(const [face,pair] of faces.entries()){
  const col=pair.findIndex(s=>s.slot===number);
  if(col>=0)return {sheet,face,col};
 }
 throw new RangeError('找不到该页所在的纸张');
}

export const isGlue=b=>b==='glue'||b==='sewn';
export const isDuplex=b=>b==='duplex'||isGlue(b);
export const scaleFor=size=>({A4:1.06,A5:1,A6:.81,B5:1.035,B6:.9})[size];
export const papers=['双胶纸','铜版纸','哑粉纸','轻型纸','书写纸','米黄纸','牛皮纸','白卡纸'];
export function stockOf({paper,weight,bleed}={}){
 return {paper:papers.includes(paper)?paper:papers[0],weight:Number.isInteger(weight)&&weight>0&&weight<=2000?weight:80,
 bleed:Number.isFinite(bleed)&&bleed>=0&&bleed<=20?Math.round(bleed*10)/10:0};
}
export function stockText(j){
 const {paper,weight,bleed}=stockOf(j);
 return paper+' · '+weight+' g/m² · '+(bleed?'四周出血 '+bleed+' mm':'无出血');
}
export function sheetSize(size,binding,bleed=0){
 const [w,h]=sizes[size],spread=!binding||binding==='book';
 return [w*(spread?2:1)+2*bleed,h+2*bleed].map(x=>+x.toFixed(2));
}
export function stockName(size,binding,bleed=0){
 if(bleed)return sheetSize(size,binding,bleed).join(' × ')+' mm';
 return !binding||binding==='book'?sizes[size][2]:size;
}
export function estimate(n,binding){
 const per=binding==='book'?4n:isDuplex(binding)?2n:1n;
 const sheets=(n+per-1n)/per;
 return {sheets,extra:sheets*per-n};
}
