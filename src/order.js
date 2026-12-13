// Stable ids travel with content; slot numbers refer to positions after binding.
export const examples=[12,13,14,16,17];
export const sizes={A5:[148.5,210,'A4'],A4:[210,297,'A3'],A6:[105,148.5,'A5']};
export function plan(n,move=false,protect=true){
  if(!Number.isInteger(n)||n<2||n>64)throw new RangeError('请选择 2–64 页的小册子');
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
 if(p.binding==='duplex')return Array.from({length:p.sheets},(_,i)=>[[p.slots[2*i]],[p.slots[2*i+1]]]);
 return p.binding?p.slots.map(s=>[[s]]):imposed(p);
}
export function locateSlot(sheets,number){
 for(const [sheet,faces] of sheets.entries())for(const [face,pair] of faces.entries()){
  const col=pair.findIndex(s=>s.slot===number);
  if(col>=0)return {sheet,face,col};
 }
 throw new RangeError('找不到该页所在的纸张');
}
