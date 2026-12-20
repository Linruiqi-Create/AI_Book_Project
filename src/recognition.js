// Normalized image coordinates in clockwise order, starting at the upper left.
export const corners=()=>[[0,0],[1,0],[1,1],[0,1]];
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function proper(q){
 return Array.isArray(q)&&q.length===4&&q.every(p=>p?.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))&&
 q.every((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>.006)&&cross(q[0],q[1],q[2])+cross(q[0],q[2],q[3])>.07;
}
function hull(points){
 const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 function half(arr){
  const h=[];for(const p of arr){while(h.length>1&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}
  h.pop();return h;
 }
 return half(sorted).concat(half(sorted.reverse()));
}
// Detect a single sheet on a contrasting tabletop. Fallback to manual cropping
// when the foreground is small, curved, fragmented or touches the image edges.
export function paperEdges({width:w,height:h,data}){
 const border=[];
 for(let i=0;i<50;i++)for(const [x,y] of [[i/50,0],[i/50,1],[0,i/50],[1,i/50]]){
  const p=4*(Math.round(y*(h-1))*w+Math.round(x*(w-1)));border.push([data[p],data[p+1],data[p+2]]);
 }
 const med=[0,1,2].map(c=>border.map(v=>v[c]).sort((a,b)=>a-b)[100]);
 const dist=(r,g,b)=>Math.max(Math.abs(r-med[0]),Math.abs(g-med[1]),Math.abs(b-med[2]));
 const threshold=Math.max(32,Math.min(100,border.map(v=>dist(...v)).sort((a,b)=>a-b)[148]+20));
 const mask=new Uint8Array(w*h),queue=new Int32Array(w*h);
 for(let k=0;k<mask.length;k++)mask[k]=+(dist(data[k*4],data[k*4+1],data[k*4+2])>threshold);
 let best=[],count=w*h*.12;
 for(let i=0;i<w*h;i++){
  if(!mask[i])continue;
  let read=0,n=1;queue[0]=i;mask[i]=0;
  while(read<n){
   const k=queue[read++];
   for(const v of [k-w,k+w,k%w?k-1:-1,k%w<w-1?k+1:-1])if(mask[v]){queue[n++]=v;mask[v]=0}
  }
  if(n<=count)continue;
  count=n;
  const left=new Int32Array(h).fill(w),right=new Int32Array(h).fill(-1);
  for(let j=0;j<n;j++){
   const x=queue[j]%w,y=Math.floor(queue[j]/w);left[y]=Math.min(x,left[y]);right[y]=Math.max(x,right[y]);
  }
  best=[];
  for(let y=0;y<h;y++)if(right[y]>=0)best.push([left[y]/w,y/h],[(right[y]+1)/w,y/h]);
 }
 if(!best.length)return null;
 const poly=hull(best);
 while(poly.length>4){
  let k=0,min=Infinity;
  for(let i=0;i<poly.length;i++){
   const area=cross(poly.at(i-1),poly[i],poly[(i+1)%poly.length]);
   if(area<min){min=area;k=i}
  }
  poly.splice(k,1);
 }
 if(!proper(poly))return null;
 const area=.5*(cross(poly[0],poly[1],poly[2])+cross(poly[0],poly[2],poly[3]));
 if(area>.97||area<.13||count/(w*h*area)<.55||count/(w*h*area)>1.12)return null;
 const start=poly.reduce((j,p,i)=>p[0]+p[1]<poly[j][0]+poly[j][1]?i:j,0);
 return poly.slice(start).concat(poly.slice(0,start));
}
// A homography from a unit square onto a photographed quadrilateral.
export function projection(quad){
 if(!proper(quad))throw Error('请按顺序将四个点拖到纸角，避免交叉或过于靠近。');
 const [[x,y],[x1,y1],[x2,y2],[x3,y3]]=quad;
 const a=x1-x2,b=x3-x2,c=x-x1+x2-x3,d=y1-y2,e=y3-y2,f=y-y1+y2-y3;
 const z=a*e-b*d,g=(c*e-b*f)/z,h=(a*f-c*d)/z;
 return [x1-x+g*x1,x3-x+h*x3,x,y1-y+g*y1,y3-y+h*y3,y,g,h];
}
export function rectify(input,q,output){
 const {width:w,height:h,data:src}=input,{width:W,height:H,data:out}=output;
 const [a,b,c,d,e,f,g,k]=projection(q);
 for(let row=0,at=0;row<H;row++){
  const v=(row+.5)/H;
  for(let col=0;col<W;col++,at+=4){
   const u=(col+.5)/W,t=1/(1+g*u+k*v);
   const x=Math.max(0,Math.min(w-1,(a*u+b*v+c)*t*w-.5)),y=Math.max(0,Math.min(h-1,(d*u+e*v+f)*t*h-.5));
   const i=Math.floor(x),j=Math.floor(y),dx=x-i,dy=y-j;
   const l=(i+j*w)*4,r=l+(i+1<w?4:0),next=j+1<h?w*4:0;
   for(let channel=0;channel<3;channel++){
    out[at+channel]=(src[l+channel]*(1-dx)+src[r+channel]*dx)*(1-dy)+(src[l+next+channel]*(1-dx)+src[r+next+channel]*dx)*dy;
   }
   out[at+3]=255;
  }
 }
 return output;
}
const side=32;
function norm(values){
 let total=0,sum=0;
 for(const v of values)total+=v;
 const mean=total/values.length;
 for(let i=0;i<values.length;i++){values[i]-=mean;sum+=values[i]*values[i]}
 const len=Math.sqrt(sum);
 if(len)for(let i=0;i<values.length;i++)values[i]/=len;
 return len/Math.sqrt(values.length);
}
function shrink(a,n){
 const r=new Float32Array(n*n/4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)r[(y>>1)*(n/2)+(x>>1)]+=a[y*n+x]/4;
 return r;
}
function features(raw,edges,sd){
 const detail=raw.slice(),small=shrink(raw,side),medium=shrink(small,side/2);
 const contrast=norm(detail);norm(small);norm(medium);norm(edges);
 return {layers:[detail,small,medium,edges],blank:sd<4||contrast<1.3};
}
// Use luminance at three scales plus local ink contrast to tolerate different
// camera exposure. Each 8x8 tile yields a lightness mean and a deviation.
export function describe(pixels){
 const n=side*8,{data,width,height}=pixels;
 if(width!==n||height!==n)throw Error('采样尺寸错误。');
 const values=new Float32Array(side*side),squares=new Float32Array(side*side);
 let mean=0,ss=0;
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  const v=(data[i]*.3+data[i+1]*.59+data[i+2]*.11),at=(y>>3)*side+(x>>3);
  values[at]+=v/64;squares[at]+=v*v/64;mean+=v;ss+=v*v;
 }
 for(let i=0;i<values.length;i++)squares[i]=Math.sqrt(Math.max(0,squares[i]-values[i]*values[i]));
 return features(values,squares,Math.sqrt(Math.max(0,ss/(n*n)-(mean/(n*n))**2)));
}
export function rotateFeature(profile){
 return {blank:profile.blank,layers:profile.layers.map(a=>{
  const n=Math.sqrt(a.length),r=new Float32Array(a.length);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)r[x*n+(n-1-y)]=a[y*n+x];
  return r;
 })};
}
export function directions(profile){
 const views=[profile];
 while(views.length<4)views.push(rotateFeature(views.at(-1)));
 return views;
}
function similarity(a,b){
 if(a.blank||b.blank)return 0;
 let score=0,weight=0;
 for(let k=0;k<4;k++){
  const u=a.layers[k],v=b.layers[k];
  let sum=0,mag=0;
  for(let i=0;i<u.length;i++){sum+=u[i]*v[i];mag+=v[i]*v[i]}
  const coeff=[.3,.3,.18,.22][k];
  if(mag>.5){weight+=coeff;score+=coeff*sum}
 }
 return weight?Math.max(0,Math.min(1,score/weight)):0;
}
function best(views,face){
 let score=-1,turn=0;
 views.forEach((v,i)=>{const value=similarity(v,face);if(value>score){score=value;turn=i}});
 return {score,turn};
}
export function rankSheets(index,inputs){
 if(!inputs.length||inputs.length>2||inputs.some(v=>!v||v.blank))throw Error('照片接近空白，请换拍有文字或图案的一面。');
 const views=inputs.map(directions),list=[];
 for(const [id,faces] of index.entries()){
  if(faces.length<inputs.length)continue;
  for(let side=0;side<faces.length;side++){
   const matches=views.map((v,i)=>best(v,faces[i?1-side:side]));
   const min=Math.min(...matches.map(v=>v.score)),score=matches.reduce((a,v)=>a+v.score,0)/matches.length;
   list.push({id,side,matches,score:score*.8+min*.2,weak:min<.38});
  }
 }
 list.sort((a,b)=>b.score-a.score);
 const first=list[0],gap=first?first.score-(list[1]?.score||0):0;
 const state=!first||first.weak||first.score<.52?'weak':gap<.055||first.score<.73?'ambiguous':'likely';
 return {state,list,gap};
}

