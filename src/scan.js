// Collect source evidence once. PDF.js converts colours for display, so inspect
// the original painting operators and image dictionaries before that conversion.
const name=s=>globalThis.PDFLib.PDFName.of(s);
const get=(d,s)=>d?.lookup?.(name(s));
const value=v=>v?.decodeText?.()||'';
const number=v=>v?.asNumber?.();
const pick=(r,kind,id)=>id?.startsWith('/')?get(get(r,kind),id.slice(1)):null;
const mul=([a,b,c,d,x,y],[A,B,C,D,X,Y])=>[a*A+c*B,b*A+d*B,a*C+c*D,b*C+d*D,a*X+c*Y+x,b*X+d*Y+y];
const unit=[1,0,0,1,0,0];
const point=([a,b,c,d,x,y],u,v)=>[x+a*u+c*v,y+b*u+d*v];
export function bounds(points){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}
const rect=({x,y,width,height})=>({x,y,w:width,h:height});
function space(obj,r,n=0){
 if(!obj||n>5)return '未知';
 const id=value(obj)||value(obj.lookup?.(0));
 if(id==='ICCBased')return 'ICC '+({1:'灰度',3:'RGB',4:'CMYK'}[number(get(obj.lookup(1)?.dict,'N'))]||'未知');
 if(id==='Indexed')return space(obj.lookup(1),r,n+1);
 if(['Separation','DeviceN','Pattern','Lab'].includes(id))return id;
 const simple={DeviceRGB:'RGB',RGB:'RGB',CalRGB:'RGB',DeviceCMYK:'CMYK',CMYK:'CMYK',DeviceGray:'灰度',CalGray:'灰度',G:'灰度'};
 if(Object.hasOwn(simple,id))return simple[id];
 return id?space(get(get(r,'ColorSpace'),id),r,n+1):'未知';
}
function fontInfo(f){
 const family=value(get(f,'BaseFont'))||value(get(f,'Name'))||'未命名字体';
 if(value(get(f,'Subtype'))==='Type3')return {family,embedded:!!get(f,'CharProcs')};
 const child=get(f,'DescendantFonts')?.lookup?.(0)||f;
 const d=get(child,'FontDescriptor');
 const embedded=['FontFile','FontFile2','FontFile3'].some(k=>get(d,k)?.getContentsSize?.()>0);
 return {family,embedded};
}
// Ignore literal strings, hex strings, comments and compound operands. Never
// interpret inline image bytes as text or as colour operators.
function* tokens(s){
 let i=0,group=0;
 const delimiter=/[\0\t\n\f\r ()<>[\]{}/%]/;
 while(i<s.length){
  const c=s[i++];
  if(/[\0\t\n\f\r ]/.test(c))continue;
  if(c==='%'){while(i<s.length&&!/[\r\n]/.test(s[i]))i++;continue}
  if(c==='('){
   let depth=1;
   while(i<s.length&&depth){const ch=s[i++];if(ch==='\\')i++;else if(ch==='(')depth++;else if(ch===')')depth--}
   if(depth)throw Error('string');
   continue;
  }
  if(c==='<'&&s[i]!=='<'){i=s.indexOf('>',i)+1;if(!i)throw Error('hex');continue}
  if(c==='['||c==='<'&&s[i]==='<'){if(c==='<')i++;group++;continue}
  if(c===']'||c==='>'&&s[i]==='>'){if(c==='>')i++;group--;continue}
  const start=i-1;
  while(i<s.length&&!delimiter.test(s[i]))i++;
  if(!group)yield s.slice(start,i);
 }
 if(group)throw Error('array');
}
function inspect(page,out){
 const colors=new Set(),fonts=new Map(),used=new Set();
 let budget=16000000,steps=0;
 function scan(streams,r,state,level=0){
  if(level>12)throw Error('depth');
  const parts=[];
  for(const stream of streams){
   if(!stream)continue;
   const reader=PDFLib.decodePDFRawStream(stream),decoder=new TextDecoder('latin1');
   let content='';
   for(;;){
    const chunk=reader.getBytes(32768);
    budget-=chunk.length;if(budget<0)throw Error('size');
    content+=decoder.decode(chunk);
    if(chunk.length<32768)break;
   }
   parts.push(content);
  }
  const stack=[],args=[];
  for(const t of tokens(parts.join('\n'))){
   if(++steps>500000)throw Error('complex');
   if(t.startsWith('/')||/^[+.\-\d]/.test(t)){if(args.length>=1000)throw Error('operands');args.push(t);continue}
   const last=args.at(-1);
   switch(t){
    case 'q':stack.push({...state});break;
    case 'Q':if(!stack.length)throw Error('state');state=stack.pop();break;
    case 'cm':{
     const m=args.slice(-6).map(Number);
     if(m.length!==6||!m.every(Number.isFinite))throw Error('matrix');
     state.ctm=mul(state.ctm,m);break;
    }
    case 'Tf':state.font=pick(r,'Font',args.at(-2));break;
    case 'Tr':state.mode=Number(last);break;
    case 'gs':{
     const gs=pick(r,'ExtGState',last),font=get(gs,'Font');
     if(font)state.font=font.lookup(0);
     if(get(gs,'SMask')?.dict)out.partial=true;
     break;
    }
    case 'Tj':case 'TJ':case "'":case '"':
     if(!state.font)out.partial=true;
     else if(!used.has(state.font)){
      used.add(state.font);const f=fontInfo(state.font);fonts.set(f.family+f.embedded,f);
     }
     if([0,2,4,6].includes(state.mode))colors.add(state.fill);
     if([1,2,5,6].includes(state.mode))colors.add(state.stroke);
     break;
    case 'rg':case 'RG':case 'k':case 'K':case 'g':case 'G':case 'cs':case 'CS':{
     const op=t.toLowerCase();
     state[t===op?'fill':'stroke']=op==='cs'?space(name(last?.slice(1)||''),r):({rg:'RGB',k:'CMYK',g:'灰度'})[op];
     break;
    }
    case 'f':case 'F':case 'f*':colors.add(state.fill);break;
    case 'S':case 's':colors.add(state.stroke);break;
    case 'B':case 'B*':case 'b':case 'b*':colors.add(state.fill);colors.add(state.stroke);break;
    case 'sh':{
     const shading=pick(r,'Shading',last);
     colors.add(space(get(shading?.dict||shading,'ColorSpace'),r));break;
    }
    case 'BI':throw Error('inline');
    case 'Do':{
     const obj=pick(r,'XObject',last),d=obj?.dict,kind=value(get(d,'Subtype'));
     if(kind==='Form'){
      const m=get(d,'Matrix');
      const matrix=m?Array.from({length:6},(_,i)=>number(m.lookup(i))):unit;
      if(!matrix.every(Number.isFinite))throw Error('form');
      scan([obj],get(d,'Resources')||r,{...state,ctm:mul(state.ctm,matrix)},level+1);
     }else if(kind==='Image'){
      const width=number(get(d,'Width')),height=number(get(d,'Height')),m=state.ctm;
      const w=Math.hypot(m[0],m[1]),h=Math.hypot(m[2],m[3]);
      const color=get(d,'ImageMask')?.asBoolean?.()?state.fill:space(get(d,'ColorSpace'),r);
      colors.add(color);
      if(w&&h&&width&&height){
       const box=bounds([[0,0],[1,0],[0,1],[1,1]].map(([x,y])=>point(m,x,y)));
       out.images.push({width,height,w,h,box});
      }else out.partial=true;
     }else out.partial=true;
     break;
    }
   }
   args.length=0;
  }
 }
 try{
  const content=page.node.Contents();
  if(content)scan(content.asArray?Array.from({length:content.size()},(_,i)=>content.lookup(i)):[content],page.node.Resources(),{ctm:unit,fill:'灰度',stroke:'灰度',mode:0});
 }catch{out.partial=true}
 out.colors=[...colors];out.fonts=[...fonts.values()];
}
export function scanPage(page,content){
 const out={images:[],fonts:[],colors:[],text:[],partial:false};
 try{
  out.crop=rect(page.getCropBox());out.rotation=(page.getRotation().angle%360+360)%360;
  out.trim=page.node.get(name('TrimBox'))?rect(page.getTrimBox()):null;
  out.bleed=rect(page.getBleedBox());
  inspect(page,out);
  if(!content){out.partial=true;return out}
  for(const t of content.items){
   if(!t.str?.trim())continue;
   const [a,b,c,d,x,y]=t.transform,style=content.styles[t.fontName],size=Math.hypot(a,b);
   if(!size||style?.vertical||!(t.width>0)){out.textPartial=true;continue}
   const ux=a*t.width/size,uy=b*t.width/size;
   const top=style?.ascent||.85,bottom=style?.descent||-.2;
   out.text.push(bounds([[0,top],[1,top],[0,bottom],[1,bottom]].map(([u,v])=>[x+u*ux+v*c,y+u*uy+v*d])));
  }
 }catch{out.partial=true}
 return out;
}

