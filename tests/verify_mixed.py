"""Independent checks on downloads from the mixed document session."""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat, ImageOps
from pypdf import PdfReader
import io, subprocess
base = Path('.checks')
def render(name, page, resolution=92):
    result = subprocess.run(['pdftoppm','-png','-singlefile','-cropbox','-f',str(page),'-l',str(page),'-r',str(resolution),str(base/(name+'.pdf'))], check=True, capture_output=True)
    warnings={b"Syntax Error: No display font for 'Symbol'",b"Syntax Error: No display font for 'ArialUnicode'"}
    errors=set(result.stderr.splitlines())-warnings
    assert not errors,(name,page,errors)
    return Image.open(io.BytesIO(result.stdout)).convert('RGB')

def bounds(image):
    return image.convert('L').point(lambda v:255 if v<210 else 0).getbbox()

read, press, book, edited = ('mixedRead','mixedPress','mixedBook','corrected')
for name, count in [(read,10),(press,10),(book,6),(edited,1)]:
    pages = PdfReader(base/(name+'.pdf')).pages
    assert len(pages)==count
    if name in [press,book]:
        for page in pages:
            assert abs(float(page.mediabox.width)*25.4/72-(297 if name==book else 148.5))<.05
            assert abs(float(page.mediabox.height)*25.4/72-210)<.05
    if name in [read,press]:
        assert [p.extract_text().strip() for p in pages[5:]]==['User page 1','ONE PAGE','User page 2','','User page 4']

original=[render(read,i) for i in range(1,11)]
printed=[render(press,i) for i in range(1,11)]
for images in (original,printed):
    assert [i+1 for i,im in enumerate(images) if not bounds(im)]==[2,9]
first=printed[0]
assert abs(bounds(first)[0]*25.4/92-12)<.6
assert not bounds(first.crop((0,0,38,first.height))) # no printed hole guide
assert bounds(original[0])[0]<2
before=render('beforeFix',3,180);after=render(read,3,180)
change=ImageChops.difference(before,after).getbbox()
assert change and change[1]>before.height*.11 and change[3]<before.height*.155,change
assert bounds(after.crop(change))
assert not PdfReader(base/'corrected.pdf').pages[0].extract_text().strip()
assert bounds(render(edited,1)) and bounds(render(edited,1))[1]>120
# Each imposed half should have the ink in the same place as the edited reading copy.
for i,pair in enumerate([(10,1),(2,None),(None,3),(4,9),(8,5),(6,7)]):
    spread=render(book,i+1);w=spread.width//2
    for col,index in enumerate(pair):
        actual=spread.crop((col*w,0,(col+1)*w,spread.height))
        if index in [2,9,None]:
            assert not bounds(actual);continue
        expected=ImageOps.pad(original[index-1],actual.size,color='white')
        assert bounds(actual) and all(abs(a-b)<4 for a,b in zip(bounds(actual),bounds(expected))), (i,index,bounds(actual),bounds(expected))
        assert max(ImageStat.Stat(ImageChops.difference(expected,actual)).mean)<3,(i,index)
ticket=(base/'mixed.txt').read_text(encoding='utf-8-sig')
assert all(x in ticket for x in ['三孔','12 mm','10 张','2 ← 手动空白页','7 ← one.pdf'])
print('PASS: mixed order, two blanks, corrected ink, 12 mm gutter, 12 booklet halves and ticket')
