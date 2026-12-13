from pathlib import Path
from docx import Document
from PIL import Image,ImageDraw
from docx.shared import Inches
from reportlab.pdfgen import canvas
base=Path('.checks');base.mkdir(exist_ok=True)
im=Image.new('RGB',(640,905),'#23345e');d=ImageDraw.Draw(im);d.ellipse([86,230,554,698],fill='#d1bdff');d.ellipse([190,334,450,594],fill='#23345e');im.save(base/'cover.png')
a=Document();a.add_heading('摄影社 · 城市夜行',0);a.add_paragraph('集合地点：图书馆西们');a.add_paragraph('集合时间：周五 18:30');a.add_picture(str(base/'cover.png'),width=Inches(1.5));a.add_page_break();a.add_heading('路线与分工',1);a.add_paragraph('按原定路线出发。');a.save(base/'brief.docx')
(base/'note.txt').write_text('联络方式\n如遇下雨，活动顺延。',encoding='utf-8')
c=canvas.Canvas(str(base/'one.pdf'),pagesize=(420,594));c.drawString(60,450,'ONE PAGE');c.showPage();c.save()
