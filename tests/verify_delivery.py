"""Check the actual captured downloads against independently verified browser fixtures."""
from pathlib import Path
import subprocess
from pypdf import PdfReader

out = Path('体验版')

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
