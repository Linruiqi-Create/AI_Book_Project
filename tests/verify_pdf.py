import subprocess, re, io
from pathlib import Path
from pypdf import PdfReader
from PIL import Image,ImageChops,ImageStat
base=Path('.checks')
def pages(stem):
    path=base/(stem+'.pdf');arr=[]
    for i in range(1,len(PdfReader(path).pages)+1):
        cmd=['pdftoppm','-r','26','-cropbox','-png','-singlefile','-f',str(i),'-l',str(i),str(path)]
        run=subprocess.run(cmd,check=True,capture_output=True)
        errors=[l for l in run.stderr.decode(errors='replace').splitlines() if 'No display font' not in l]
        assert not errors,(stem,i,errors)
        arr.append(Image.open(io.BytesIO(run.stdout)).convert('RGB'))
    return arr

def ids(stem):
    return [[int(p[1:]) for p in re.findall('P[0-9]{2}',x.extract_text())] for x in PdfReader(base/(stem+'.pdf')).pages]
assert ids('read11')==[[i] for i in range(1,11)]+[[],[11]]
assert ids('tail11')==[[i] for i in range(1,12)]+[[]]
assert ids('press11')==[[11,1],[2],[10,3],[4,9],[8,5],[6,7]]
print('Pages and pairings verified by pypdf')
for stem,count,width,height in [('press11',6,420,297),('samplePrint',8,297,210),('sampleRead',16,148.5,210)]:
    data=PdfReader(base/(stem+'.pdf'));assert len(data.pages)==count
    for page in data.pages:
        assert abs(float(page.mediabox.width)*25.4/72-width)<.05 and abs(float(page.mediabox.height)*25.4/72-height)<.05
samples=pages('sampleRead');press=pages('samplePrint');real=pages('read11');proof=pages('press11')
assert all(ImageStat.Stat(im).mean[0]>254.9 for im in samples[12:15]+[real[10]])
for sheet,faces in enumerate(press):
    ids2=([15-sheet,sheet] if sheet%2==0 else [sheet,15-sheet]);w=faces.width//2
    for j,idx in enumerate(ids2):
        side=faces.crop((w*j,0,w*(j+1),faces.height));error=sum(ImageStat.Stat(ImageChops.difference(side,samples[idx].resize(side.size))).mean)/3
        assert error<10,(j,idx,error)
print('Poppler verified all 16 halves, 4 blanks, all output sizes')
img=Image.new('RGB',(1440,1390),'#d2d2c9')
for idx,im in enumerate(samples):
    im.thumbnail((155,214));img.paste(im,(10+(idx%8)*180,10+(idx//8)*222))
for idx,im in enumerate(press):
    im.thumbnail((351,230));img.paste(im,(9+(idx%4)*360,456+(idx//4)*239))
for idx,im in enumerate(proof):
    im.thumbnail((308,214));img.paste(im,(10+(idx%3)*318,945+(idx//3)*220))
for idx in range(12):
    real[idx].thumbnail((102,140));img.paste(real[idx],(970+idx%4*115,945+idx//4*147))
img.save(base/'output-review.jpg',quality=95)

# The desk should rotate the chosen source, keep the genuine blank and preserve text.
original=PdfReader(base/'check4.pdf'); rotated=PdfReader(base/'rotated4.pdf')
assert [p.rotation for p in original.pages]==[0,0,0,0]
assert [p.rotation for p in rotated.pages]==[0,90,0,0]
assert [p.extract_text() for p in rotated.pages]==[p.extract_text() for p in original.pages]
preview=pages('rotated4'); faces=pages('rotatedPress')
assert len(preview)==4 and len(faces)==2 and ImageStat.Stat(preview[2]).mean[0]>254.9
# Check actual ink orientation in the left half of the second face.
left=faces[1].crop((0,0,faces[1].width//2,faces[1].height))
for image in [left,preview[1]]:
    box=image.convert('L').point(lambda n:255 if n<180 else 0).getbbox()
    assert box and box[3]-box[1]>3*(box[2]-box[0]), box
print('Rotated reading and imposed page, text and original blank verified')
