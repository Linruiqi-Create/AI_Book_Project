import {stockSheets} from './order.js';
// A revision keeps only lightweight keys, never a second set of original files or bitmaps.
const artwork=new WeakMap();let serial=0;
function signature(item){
 if(!item||(item.manual&&!item.patches.length))return '';
 if(!artwork.has(item.base))artwork.set(item.base,++serial);
 return JSON.stringify([artwork.get(item.base),item.turn,item.patches]);
}
export function capturePrint(src,plan,format,margin){
 const punched=['two','three'].includes(plan.binding);
 return {spec:[plan.binding||'book',format,punched?margin:0,plan.paper,plan.weight,plan.bleed].join('/'),
  sheets:stockSheets(plan).map(faces=>faces.map(pair=>pair.map(page=>signature(src.items[page.source-1]))))};
}
export function changedSheets(previous,src,plan,format,margin){
 const next=capturePrint(src,plan,format,margin),spec=next.spec!==previous.spec;
 const indices=[],slots=[];
 const stock=stockSheets(plan);
 next.sheets.forEach((faces,i)=>{
  let changed=false;
  faces.forEach((pair,f)=>pair.forEach((mark,col)=>{
   if(spec||mark!==previous.sheets[i]?.[f]?.[col]){slots.push(stock[i][f][col].slot);changed=true}
  }));
  if(changed)indices.push(i);
 });
 return {indices,slots,spec,removed:Math.max(0,previous.sheets.length-next.sheets.length)};
}
