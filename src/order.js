// A slot is one side in reading order. The folding rule applies to this self-cover booklet only.
export const examples=[12,13,14,16,17];
export function plan(n,move=false) {
  if(!examples.includes(n)) throw new RangeError('未知示例');
  const sheets=Math.ceil(n/4), total=sheets*4, extra=total-n;
  const fixed=move && extra>0;
  const slots=Array.from({length:total},(_,i)=>{
    const slot=i+1;
    const source=slot<n ? slot : slot===(fixed?total:n) ? n : null;
    const id=source || (fixed ? slot+1 : slot);
    return {id,slot,source,kind:!source?'blank':source===n?'back':slot===1?'front':'body'};
  });
  return {n,sheets,total,extra,fixed,slots,valid:slots.at(-1).source===n,back:fixed?total:n};
}
export function ticket(p,confirmed) {
  if(!p.valid || confirmed!==true) return null;
  return {name:'山海之间 · 社团纪念册', binding:'左侧骑马钉 · 双面 · 同纸自封面',size:'A5',original:p.n,sheets:p.sheets,total:p.total,back:p.back,blanks:p.slots.filter(s=>!s.source).map(s=>s.slot)};
}
