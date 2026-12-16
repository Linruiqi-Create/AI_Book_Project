// A compact, local interpreter for one booklet order. Keep every override and its evidence.
export const brief=`植物社的《棕榈志》印 30 本，做成 A5 骑马钉。\n用最终版，前一版不用了。\n最后一页一定要做封底。\n等等，改成 20 本，下午来拿。`;
export function numberOf(raw){
 if(/^\d+$/.test(raw))return Number(raw);
 const part=raw.replaceAll('两','二').replaceAll('〇','零');
 if(!/^(?:[一二三四五六七八九]百零?)?(?:[一二三四五六七八九]?十)?[一二三四五六七八九]?$/.test(part))return NaN;
 let n=0,d=0;for(const c of part){if(c==='百'||c==='十'){n+=(d||1)*(c==='百'?100:10);d=0}else d='零一二三四五六七八九'.indexOf(c)}return n+d;
}
export function parseBrief(input,initial={copies:1,size:'A5',protect:null}){
 const state={...initial},events=[],review=[];
 const change=(key,value,phrase)=>{events.push({key,value,from:state[key],phrase});state[key]=value};
 for(const line of input.normalize('NFKC').split(/[。！!；;\n]+/).map(x=>x.trim()).filter(Boolean)){
   if(/不要A|别用A|取消|各印|两种|不同尺寸|单面|胶装|右侧装订|不要骑马钉|不做骑马钉|无线装订|黑白|彩印|彩色|删掉|不印|别印|不要印|印到第|海报|论文|报名表|册子之外|另加|分别|还是|或者|[?？]/.test(line))review.push(line);
   const nums=[...line.matchAll(/([0-9]+|[零〇一二两三四五六七八九十百千万]+)\s*(?:本|份|册)/g)];
   if(nums.length>1&&!/改|变成|不要/.test(line))review.push(line);
   for(const m of nums){const q=numberOf(m[1]);if(/(?:不要|别印|不用|取消|不印|[.\-])\s*$/.test(line.slice(0,m.index))||!(q>0&&q<=999))review.push(line);else change('copies',q,line)}
   const sizes=[...line.matchAll(/([AB])\s*([0-9]+)/gi)];
   if(sizes.length>1&&!/改|变成/.test(line))review.push(line);
   for(const m of sizes){if(/^(?:A[456]|B[56])$/i.test(m[1]+m[2]))change('size',m[1].toUpperCase()+m[2],line);else review.push(line)}
   if(/封底.{0,5}(不能|不要|不许|不可|别)(是|有|留)?(空|白)|封底.{0,5}不留白/.test(line))change('protect',true,line);
   else if(/封底.{0,7}(空白|留白|别印|不要印)|空白.{0,6}封底|最后.{0,6}(空白|留白)|末尾.{0,6}(留白|补空白)|不.{0,3}(用|要).{0,5}(末页|最后一页).{0,5}封底/.test(line))change('protect',false,line);
   else if(/(末页|最后一页|最后那页|尾页).{0,12}封底|封底.{0,10}(末页|最后一页|不能空|不要空|别空)|保留.{0,5}封底/.test(line))change('protect',true,line);
   else if(/封底|份数|数量|成品尺寸/.test(line)&&!nums.length&&!sizes.length)review.push(line);
   if(/用.{0,8}(最终版|新版|终稿)|发错|上一个.{0,5}不用/.test(line))change('revision','请核对最终文件',line);
 }
 return {state,events,review:[...new Set(review)]};
}
