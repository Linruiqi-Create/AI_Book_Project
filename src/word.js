import {sizes} from './order.js';
// A small, uncompressed Open Packaging Conventions writer. No network or Office process.
function pack(parts){
 const enc=new TextEncoder(),files=[],directory=[];let offset=0,length=0;
 const bytes=(...values)=>Uint8Array.from(values.flat());
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[...u16(v),...u16(v>>>16)];
 for(const [path,content] of Object.entries(parts)){
  const name=enc.encode(path),body=typeof content==='string'?enc.encode(content):content;
  let sum=-1;for(const byte of body){sum^=byte;for(let n=0;n<8;n++)sum=(sum>>>1)^((sum&1)?0xedb88320:0)}
  const common=[...u16(20),...u16(0),...u16(0),...u16(0),...u16(33),...u32(~sum),...u32(body.length),...u32(body.length),...u16(name.length),...u16(0)];
  const header=bytes(u32(0x04034b50),common),entry=bytes(u32(0x02014b50),u16(20),common,u16(0),u16(0),u16(0),u32(0),u32(offset));
  files.push(header,name,body);directory.push(entry,name);offset+=header.length+name.length+body.length;length+=entry.length+name.length;
 }
 const count=directory.length/2;
 return new Blob([...files,...directory,bytes(u32(0x06054b50),u16(0),u16(0),u16(count),u16(count),u32(length),u32(offset),u16(0))]);
}
const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function wordFile(blocks,format){
 const [w,h]=sizes[format],twips=mm=>Math.round(mm*1440/25.4),unit=twips(w)/1120;
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const parts={'[Content_Types].xml':`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
 '_rels/.rels':`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`};
 const images=[];
 const paragraphs=blocks.map(b=>{
  if(b.image){
   const im=b.image,index=images.length+1,canvas=document.createElement('canvas'),cx=Math.round(b.width*unit*635),cy=Math.round(cx*im.height/im.width);
   canvas.width=im.width;canvas.height=im.height;canvas.getContext('2d').drawImage(im,0,0);
   parts[`word/media/p${index}.png`]=Uint8Array.from(atob(canvas.toDataURL().split(',')[1]),v=>v.charCodeAt(0));
   images.push(`<Relationship Id="rId${index}" Type="${rel}/image" Target="media/p${index}.png"/>`);
   return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${index}" name="图片 ${index}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${index}" name="p${index}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${index}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  const size=b.size||(b.title?47:30),font=xml(b.font||'Microsoft YaHei'),pt=Math.round(size*unit/10);
  return b.text.split('\n').map(t=>`<w:p><w:pPr><w:spacing w:before="0" w:after="${Math.round(6*unit)}" w:line="${Math.round(unit*size*(b.leading||1.55))}" w:lineRule="exact"/><w:jc w:val="${['center','right'].includes(b.align)?b.align:'left'}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}"/>${b.bold||b.title?'<w:b/>':''}<w:color w:val="${(b.ink||'#20202a').slice(1)}"/><w:sz w:val="${pt}"/></w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r></w:p>`).join('');
 }).join('');
 const side=Math.round(112*unit),edge=Math.round(106*unit);
 parts['word/_rels/document.xml.rels']=`<Relationships xmlns="${pkg}">${images.join('')}</Relationships>`;
 parts['word/document.xml']=`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="${twips(w)}" w:h="${twips(h)}"/><w:pgMar w:top="${edge}" w:bottom="${edge}" w:left="${side}" w:right="${side}" w:footer="0" w:header="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
 return pack(parts);
}
