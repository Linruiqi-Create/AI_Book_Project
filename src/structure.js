import {sizes,isGlue,isDuplex,papers} from './order.js';
export const boundType=b=>isGlue(b)||b==='book';
export const round=n=>Math.round((n+Number.EPSILON*Math.max(1,Math.abs(n)))*1000)/1000;
export const units=n=>round(n)+' mm';
export const dimensions=(x,y)=>round(x)+' × '+round(y)+' mm';
const num=(x,min,max,fallback)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?round(x):fallback;
export function coverSettings(c={}){
 return {separate:c.separate===true,paper:papers.includes(c.paper)?c.paper:'铜版纸',
  weight:num(c.weight,1,2000,250),caliper:num(c.caliper,.001,5,.28),inner:num(c.inner,.001,5,.1),
  bleed:num(c.bleed,0,20,3),offset:num(c.offset,-50,50,0),manual:num(c.manual,0,500,null),
  flap:num(c.flap,0,200,0),title:typeof c.title==='string'?c.title.slice(0,80):'',
  direction:c.direction==='up'?'up':'down',finish:['无','哑膜','亮膜','触感膜'].includes(c.finish)?c.finish:'哑膜',
  style:['palm','plain','upload'].includes(c.style)?c.style:'plain',
  inside:!!c.inside};
}
export function structure(j){
 const c=coverSettings(j.cover),n=j.n??j.items?.length??1,b=j.binding||'book';
 const active=boundType(b),separate=active&&c.separate,glue=isGlue(b),saddle=b==='book';
 const [w,h]=sizes[j.size],sheets=Math.ceil(n/(saddle?4:isDuplex(b)?2:1));
 const leaves=sheets*(saddle?2:1),core=round(leaves*c.inner);
 const estimate=round(core+c.offset),spine=glue?Math.max(0,c.manual??estimate):0;
 const flap=glue&&separate?c.flap:0,bleed=separate?c.bleed:0;
 const width=round(2*w+spine+2*flap),height=h,fullW=round(width+2*bleed),fullH=round(height+2*bleed);
 const thickness=round((glue?spine:core)+(separate?2*c.caliper:0));
 const bodyMass=w*h*leaves*j.weight/1e6,jacketMass=separate?width*h*c.weight/1e6:0;
 const error=!active?'散页与打孔不使用包封。':glue&&spine<=0?'书脊宽度须大于 0，请核对补偿值。':flap>=w?'勒口宽度须小于成品宽度。':fullW>5000?'展开尺寸过大，请核对页数与纸厚。':'';
 return {c,active,separate,glue,saddle,n,sheets,leaves,w,h,core,spine,estimate,flap,width,height,fullW,fullH,bleed,thickness,
 mass:round(bodyMass+jacketMass),batch:round((bodyMass+jacketMass)*(j.q||1)/1000),error};
}
export function structureTicket(j){
 const a=structure(j),{c}=a;if(!a.active)return [];
 const lines=['内页单张纸厚 '+units(c.inner)+' · 书芯约 '+units(a.core),'成品厚度约 '+units(a.thickness)+' · 纸重约 '+a.mass.toFixed(1)+' g/本 · 整批 '+a.batch+' kg（不含胶、膜及包装）'];
 if(a.glue)lines.push('书脊 '+units(a.spine)+(c.manual==null?'（自动，工艺补偿 '+units(c.offset)+'）':'（手动指定）'));
 if(a.separate)lines.push('内页 '+a.n+' 页，另加独立封面 4P，共 '+j.q+' 张封面纸',
 '封面 '+c.paper+' '+c.weight+' g/m² · 纸厚 '+units(c.caliper)+' · 表面处理 '+c.finish,
 '封面展开 '+dimensions(a.width,a.height)+' · 含出血 '+dimensions(a.fullW,a.fullH)+' · 四边各 '+units(a.bleed),
 '左右勒口各 '+units(a.flap)+' · '+(c.inside?'双面，含封二封三':'仅印外侧，内侧留白'),
 '封面来源 '+(c.style==='palm'?'棕榈志样式':c.style==='upload'?(j.jacket?.file?.name||'待上传'):'空白版式'),
 ...(a.glue&&c.title&&!(c.style==='upload'&&j.jacket?.spread)?['书脊文字 '+c.title+' · '+(c.direction==='up'?'从下往上':'从上往下')]:[]),
 '封面单独输出，每本一张，开印前请用实测纸厚和印厂要求复核书脊。');
 return lines;
}
