import {palm,palmPage} from './palm.js';
const notes=[
 ['掌状叶','从叶柄顶端向外，叶片像折扇一样展开。','每一道折痕都在改变阳光落下的方向。'],
 ['叶脉','沿着叶脉的走向，能看见细密的平行线。','水从这里抵达薄而长的叶尖。'],
 ['树影','午后的影子投在白墙上。','微风经过，墙上的线条也跟着移动。'],
 ['新叶','树冠中央立着一枚尚未展开的新叶。','它的绿色比周围更浅。'],
 ['雨后','雨珠在叶面短暂停留。','顺着折痕，滴落在潮湿的泥土里。'],
 ['晚风','风从林间穿过，扇叶轻轻摩擦。','合上笔记本，天色已晚。']
];
export async function tide(){
 const pages=Array.from({length:13},(_,i)=>{
  if(!i||i===12)return palmPage(i?3:0);
  const cv=palmPage(1,'双胶纸',900),g=cv.getContext('2d'),j=Math.floor((i-1)/2);
  g.fillStyle=i%2?'#ecf1dc':'#fafaf2';g.fillRect(0,0,900,1273);g.fillStyle='#173c30';g.font='bold 20px Arial';g.fillText('PALMS     /     0'+(j+1),60,78);
  g.fillText(String(i+1).padStart(2,'0'),790,78);
  if(i%2){palm(g,430,800,530,.42*j-.81,j+37)}
  else{g.font='bold 74px SimSun';g.fillText(notes[j][0],66,312);g.font='28px SimSun';notes[j].slice(1).forEach((v,t)=>g.fillText(v,66,406+57*t));palm(g,704,1200,596,-.68,93+j)}
  return cv;
 });
 return {name:'棕榈志 · 热带植物观察手记.pdf',pages,n:13,demo:true,tide:true};
}
