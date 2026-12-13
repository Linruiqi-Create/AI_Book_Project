from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader
import sys
root=Path('.checks')
if len(sys.argv)==1:
 for title,tag,n in [('封面','COVER',1),('实验报告','REPORT',8),('评分表','SCORE',1),('报告新版','REVISED',7)]:
  c=Canvas(str(root/(title+'.pdf')),pagesize=A4)
  for i in range(n):
   c.setFillColorRGB(.22,.16,.47);c.rect(35,718,525,80,fill=1,stroke=0);c.setFillColorRGB(1,1,1);c.setFont('Helvetica-Bold',32);c.drawString(58,744,tag+' '+str(i+1));c.setFillColorRGB(.2,.2,.24);c.setFont('Helvetica',14);c.drawString(58,668,'PAPERVERSE    /    LOCAL PRINT VERIFICATION');c.showPage()
  c.save()
else:
 for filename,expected in [('packet',(['COVER 1','']+['REPORT '+str(i+1) for i in range(8)])*3+['SCORE 1','']),('restored',(['COVER 1','']+['REVISED '+str(i+1) for i in range(7)]+[''])*2+['SCORE 1','']),('duplexOnly',['REPORT 1','REPORT 2']),('pageOnly',['REPORT 1','REPORT 1'])]:
  doc=PdfReader(root/(filename+'.pdf'));actual=[(p.extract_text().strip().split('\n'))[0] for p in doc.pages];assert actual==expected,(filename,actual);assert all(abs(float(p.mediabox.width)-A4[0])<.1 for p in doc.pages);print('OK',filename,len(actual),'faces',actual[:4])
