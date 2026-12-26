// Local planning only. All calculations use the same modules as the 2.0 workbench.
import {plan,stockSheets,locateSlot} from '../src/order.js';
import {recipe} from '../src/sheets.js';
import {pressPlan} from '../src/press.js';
import {passPlan} from '../src/passes.js';

const int=(description,minimum,maximum)=>({type:'integer',description,minimum,maximum});
const pages=int('整稿页数，含封面和封底，不含补白',2,4096);
const copies=int('订单总份数，含试印',1,999);
const spec=(name,description,properties)=>({name,description,
  inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}});
const scope='仅限 A5 骑马钉整稿、无出血、末页作封底。只返回计划，不下发打印。';
export const tools=[
  spec('plan_print','计算先试一本、余下份数及全部用纸张数。'+scope,{pages,copies}),
  spec('locate_sheet','按原稿页码找出需要补印的整张纸及正反面页序。'+scope,
    {pages,sourcePage:int('原稿页码，从 1 开始',1,4096)}),
  spec('resume_print','双面整张续印：先停原任务，人工核对最后合格张号。'+scope,
    {pages,copies,copy:int('卡纸时正在打印第几份',1,999),last:int('本份最后连续合格的印张号，尚未合格填 0',0,1024)})
];
export function calculate(name,args){
  const def=tools.find(t=>t.name===name);
  if(!def) throw Error('未知工具');
  const {properties}=def.inputSchema;
  if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(properties,k)))throw Error('只接受列出的整数参数。');
  for(const [key,rule] of Object.entries(properties)){
    if(!Number.isInteger(args[key])||args[key]<rule.minimum||args[key]>rule.maximum)
      throw Error(key+' 必须是 '+rule.minimum+' 至 '+rule.maximum+' 的整数。');
  }
  const {pages,copies,sourcePage,copy,last}=args;
  const p=plan(pages,true,true);
  const base={pages,sheetsPerCopy:p.sheets,blanksBeforeBack:p.extra,backSlot:p.back};
  const check=p.extra?'先在工作台确认封底归位，封底前补白 '+p.extra+' 页。':'';
  if(name==='plan_print'){
    const batch=mode=>pressPlan(recipe(p,'A5',0),{p,job:{q:copies}},mode).sheets;
    const sample=batch('sample'),rest=copies===1?0:batch('rest'),total=batch('full');
    return {...base,copies,sample,rest,total,note:check+'A4 横向，双面短边翻转。先试 1 份用 '+sample+' 张，余下 '+rest+' 张，共 '+total+' 张。打印中心的按份 PDF 在系统中选 1 份。'};
  }
  if(name==='locate_sheet'){
    if(sourcePage>pages)throw Error('原稿页码超过文稿总页数。');
    const position=p.slots.find(s=>s.source===sourcePage),stock=stockSheets(p);
    const {sheet,face}=locateSlot(stock,position.slot);
    const [front,back]=stock[sheet].map(pair=>pair.map(s=>s.source??'空白'));
    return {...base,sourcePage,sheet:sheet+1,side:face?'背面':'正面',front,back,
      note:check+'用原稿页码标注。核对第 '+(sheet+1)+' 张，正面 '+front.join('｜')+'，背面 '+back.join('｜')+'。在「打样与补印」按印张号选这一张。'};
  }
  const {left,files}=passPlan({kind:'whole',sheets:p.sheets,copies,copy,last});
  const batches=files.map(f=>({fromCopy:f.start,copies:f.count,firstSheet:f.ids[0],lastSheet:f.ids.at(-1)}));
  return {...base,copy,last,copies,left,batches,note:check+(left?'先停止原队列并核对实物，从第 '+batches[0].fromCopy+' 份第 '+batches[0].firstSheet+' 张开始，还需 '+left+' 张。':'全部完成，无需续印。')};
}
