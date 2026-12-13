from pathlib import Path
from PIL import Image
import io,subprocess
from pypdf import PdfReader
base=Path('.checks')
def page(name,i):
 path=base/(name+'.pdf');out=subprocess.run(['pdftoppm','-png','-singlefile','-r','60','-f',str(i),'-l',str(i),str(path)],capture_output=True,check=True);return Image.open(io.BytesIO(out.stdout)).convert('RGB')
for i in range(3):
 path=base/f'only{i+1}.pdf';assert len(PdfReader(path).pages)==2
 for j in range(2):assert page(f'only{i+1}',j+1).tobytes()==page('all7',2*i+j+1).tobytes(),(i,j)
assert len(PdfReader(base/'single7.pdf').pages)==1
im=page('single7',1);assert im.crop((0,0,26,im.height)).getextrema()==((255,255),)*3
print('PASS: 3 single-sheet downloads match 6 production sides exactly. Single-face gutter clear.')
assert len(PdfReader(base/'delta7.pdf').pages)==4
for k,n in enumerate([1,2,5,6]):assert page('delta7',k+1).tobytes()==page('revised7',n).tobytes()
print('PASS: merged sheets 1 and 3, both faces match changed document')
