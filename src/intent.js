// A compact, local interpreter for one booklet order. Keep every override and its evidence.
export const brief=`摄影社的《潮汐》印 30 本，做成 A5 骑马钉。\n用最终版，前一版不用了。\n最后一页一定要做封底。\n等等，改成 20 本，下午来拿。`;
export function parseBrief(input,initial={copies:1,size:'A5',protect:null}){
 const state={...initial},events=[],review=[];
 const change=(key,value,phrase)=>{events.push({key,value,from:state[key],phrase});state[key]=value};
 for(const line of input.normalize('NFKC').split(/[。！!；;\n]+/).map(x=>x.trim()).filter(Boolean)){
   if(/单面|胶装|右侧装订|不要骑马钉|不做骑马钉|无线装订|黑白|彩印|彩色|删掉|不印|别印|不要印|印到第|海报|论文|报名表|册子之外|另加|分别|还是|或者|[?？]/.test(line))review.push(line);
   const nums=[...line.matchAll(/(\d{1,5})\s*(?:本|份|册)/g)];
   if(nums.length>1&&!/改|变成|不要/.test(line))review.push(line);
   for(const m of nums){if(+m[1]>0&&+m[1]<=999)change('copies',+m[1],line);else review.push(line)}
   const sizes=[...line.matchAll(/A\s*([0-9])/gi)];
   for(const m of sizes){if('456'.includes(m[1]))change('size','A'+m[1],line);else review.push(line)}
   if(/封底.{0,7}(空白|留白|别印|不要印)|空白.{0,6}封底|最后.{0,6}(空白|留白)|末尾.{0,6}(留白|补空白)|不.{0,3}(用|要).{0,5}(末页|最后一页).{0,5}封底/.test(line))change('protect',false,line);
   else if(/(末页|最后一页|最后那页|尾页).{0,12}封底|封底.{0,10}(末页|最后一页|不能空|不要空|别空)|保留.{0,5}封底/.test(line))change('protect',true,line);
   else if(/封底|份数|数量|成品尺寸/.test(line)&&!nums.length&&!sizes.length)review.push(line);
   if(/用.{0,8}(最终版|新版|终稿)|发错|上一个.{0,5}不用/.test(line))change('revision','请核对最终文件',line);
 }
 return {state,events,review:[...new Set(review)]};
}
