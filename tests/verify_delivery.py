"""Check the actual captured downloads against independently verified browser fixtures."""
from pathlib import Path
import subprocess
from pypdf import PdfReader

out = Path('docs/历史版本/V5-混合组稿')

def pixels(path, page):
    task = subprocess.run(['pdftoppm','-r','46','-cropbox','-singlefile','-f',str(page),'-l',str(page),str(path)], capture_output=True, check=True)
    assert task.stdout.startswith(b'P6') and b'Syntax Error' not in task.stderr, (path,page)
    return task.stdout

for stem, ref, length in [('潮汐-双面拼版A4', 'samplePrint',8), ('潮汐-修复阅读版16页','sampleRead',16), ('潮汐-原稿13页','sampleRead',13)]:
    path=out/(stem+'.pdf')
    assert len(PdfReader(path).pages)==length
    for page in range(1,length+1):
        reference = 16 if length==13 and page==13 else page
        assert pixels(path,page)==pixels(Path('.checks')/(ref+'.pdf'),reference), (stem,page)
    print(stem,length,'pages match')
ticket=(out/'潮汐-装订工单.txt').read_text(encoding='utf-8-sig')
assert all(term in ticket for term in ('封底：原稿 13','20 份','80 张 A4','13、14、15'))

# Mixed TXT + PDF recorded with the archived 0.5 workflow.
from PIL import Image, ImageChops, ImageStat
from io import BytesIO

def images(stem, count):
    path=out/(stem+'.pdf')
    assert len(PdfReader(path).pages)==count
    return [Image.open(BytesIO(pixels(path,i+1))).convert('RGB') for i in range(count)]

def distance(a,b):
    return max(ImageStat.Stat(ImageChops.difference(a,b.resize(a.size))).mean)

mixed=images('潮汐-混合阅读版16页',16)
loose=images('潮汐-三孔印刷版14页',14)
sheets=images('潮汐-混合拼版A4',8)
source=images('潮汐-原稿13页',13)
assert [i for i,img in enumerate(mixed) if min(ImageStat.Stat(img).mean)>254.95]==[13,14]
for i,img in enumerate(source):
    assert distance(mixed[0 if i==0 else 15 if i==12 else i+1],img)==0
for i,img in enumerate(loose):
    w,h=img.size;left=round(12*w/148.5);top=round(h*6/148.5)
    assert min(ImageStat.Stat(img.crop((0,0,left-2,h))).mean)>254.9
    content=img.crop((left,top,w,h-top))
    assert distance(content,mixed[i if i<13 else 15])<10,(i,'punched')
for i,img in enumerate(sheets):
    w=img.width//2
    for col,page in enumerate([i,15-i] if i%2 else [15-i,i]):
        assert distance(img.crop((w*col,0,w*(col+1),img.height)),mixed[page])<10,(i,page)
for name in ('潮汐-混合装订工单.txt','潮汐-三孔工单.txt'):
    data=(out/name).read_text(encoding='utf-8-sig');assert '2 ← 潮汐-观察记录.txt' in data
print('Verified recorded files: 14 punched pages, 16 reading pages, 8 imposed sides and two tickets')
contact=Image.new('RGB',(1440,1620),'#403d54')
contact.paste(Image.open('.checks/film.jpg'),(0,0))
for i,im in enumerate(mixed+loose+sheets):
    im.thumbnail((138,124));contact.paste(im,((i%10)*144,1088+(i//10)*132))
contact.save('.checks/delivery5.jpg',quality=94)
