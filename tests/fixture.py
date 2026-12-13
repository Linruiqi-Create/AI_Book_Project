from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from pypdf import PdfReader,PdfWriter
from io import BytesIO
root=Path('.checks');buf=BytesIO();c=Canvas(buf)
for i in range(1,12):
    w,h=(600,395) if i in (3,6) else (420,594)
    c.setPageSize((w,h));c.setFillColorRGB(.98,.96,.85);c.rect(0,0,w,h,fill=1,stroke=0)
    c.setFillColorRGB(.1,.15,.13);c.setFont('Helvetica-Bold',54);c.drawCentredString(w/2,h/2,'P%02d'%i);c.setFont('Helvetica',17);c.drawString(26,h-40,'TOP / Proof %02d'%i);c.setFillColorRGB(.85,.24,.12);c.circle(40,42,18,fill=1);c.showPage()
c.save();buf.seek(0);read=PdfReader(buf);writer=PdfWriter()
for i,page in enumerate(read.pages,1):
    if i in (3,4,6):page.rotate({3:90,4:180,6:270}[i])
    if i==9:page.cropbox.lower_left=(19,17);page.cropbox.upper_right=(401,550)
    writer.add_page(page)
writer.write(root/'proof11.pdf')
# A genuine blank and an unrotated landscape page, for non-destructive preflight.
buf=BytesIO();c=Canvas(buf,pagesize=(420,594))
for i in range(1,5):
    c.setPageSize((594,420) if i==2 else (420,594))
    if i!=3:c.setFont('Helvetica',48);c.drawString(25,180,'User page '+str(i))
    c.showPage()
c.save();(root/'check4.pdf').write_bytes(buf.getvalue())
