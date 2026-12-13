import {validateRequest,validatePlan} from './aiProtocol.js';
import {layout,stats,files} from './planner.js';
import {newBlank} from './materials.js';

// Treat consecutive pages as one material. An interleaved file must stay interleaved
// unless the requested order explicitly changes. Never serialize the backing objects.
export function describe(board){
 const parts=[];
 const tasks=board.jobs.map((job,index)=>{
  const runs=[];let last;
  for(const page of job.items){
   if(page.coverBlank){
    if(!page.manual||page.patches?.length||job.items.indexOf(page)!==1)throw Error('封面留白页有修改或已移动，请先手动核对。');
    continue;
   }
   if(!last||last.file!==page.file||last.manual!==page.manual){
    const id=parts.length+1;
    const role=page.manual?'手动空白页':page.file.match(/评分表|封面|封底|正文|实验报告|报告|论文|答题卡|报名表|作业|承诺书|签到表|申请表|登记表|附件[一二三四五六七八九十]?|附录|简历|试卷|答案|目录/)?.[0];
    last={index,id,file:page.file,manual:page.manual,pages:[],label:role||'材料'+id};
    parts.push(last);runs.push(last);
   }
   last.pages.push(page);
  }
  return {parts:runs.map(r=>({id:r.id,label:r.label,pages:r.pages.length})),size:job.size,binding:job.binding,copies:job.q,coverBlank:job.items.some(r=>r.coverBlank)};
 });
 return {parts,tasks,focus:board.focus+1};
}
export function materialize(board,input,response){
 validateRequest(input);validatePlan(response,input);
 if(!response.groups.length)throw Error(response.review.join('；'));
 const {parts}=describe(board),notes=[],review=[...response.review];
 const jobs=response.groups.map((g,i)=>{
  const runs=g.parts.map(id=>parts[id-1]);
  const old=board.jobs[runs[0].index];
  const items=runs.flatMap(r=>r.pages);
  if(g.coverBlank){
   if(!(items[1].manual&&!items[1].patches.length))items.splice(1,0,old.items.find(r=>r.coverBlank)||{...newBlank(),coverBlank:true,file:'封面背面留白'});
   else notes.push(`任务 ${i+1} 沿用原有空白背面`);
   if(runs[0].pages.length!==1||runs[0].manual)review.push(`任务 ${i+1} 用第一页作封面，请确认。`);
  }
  const intact=items.length===old.items.length&&items.every((r,n)=>r===old.items[n]);
  const job={...old,items,q:g.copies,size:g.size,binding:g.binding,fixed:g.binding==='book'&&old.fixed&&items.at(-1)===old.items.at(-1)};
  if(!intact){
   const sources=files(job);
   job.name=sources.length===1?sources[0]:sources.length?'合并文稿 · '+sources.length+' 个文件':'空白文稿';
   job.baseline=null;job.orderMessage='';
  }
  if(!intact||job.binding!==old.binding)job.selected=1;
  if(!layout(job).valid)review.push(`任务 ${i+1} 的小册子封底需在印前检查中核对。`);
  notes.push(`任务 ${i+1}：`+runs.map(r=>`${r.file}（${r.pages.length} 页）`).join(' → '));
  return job;
 });
 const active=new Set(input.tasks[input.focus-1].parts.map(p=>p.id));
 const focus=response.groups.findIndex(g=>g.parts.some(id=>active.has(id)));
 const sheets=list=>list.reduce((n,j)=>n+stats(j).count,0);
 return {jobs,focus,review,notes,message:input.request,before:sheets(board.jobs),after:sheets(jobs)};
}
