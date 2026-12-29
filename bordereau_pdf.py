"""Small printable PDF bordereau for the local demonstration."""
import textwrap

def pdf_text(value):
    raw=str(value).encode('cp1252',errors='replace')
    return ''.join('\\'+chr(b) if b in (40,41,92) else chr(b) if 32<=b<127 else '\\%03o'%b for b in raw)

def render(b):
    rows=b['rows']
    club=rows[0][8] if rows else ''
    season=rows[0][9] if rows else ''
    widths=[42,140,82,84,80,70]
    labels=['N°','Nom et prénom','Naissance','Catégorie','Grade','Assurance']
    pages=[]
    commands=[]
    y=0
    def text(x,y,size,value,bold=False):
        commands.append(f'BT /{"F2" if bold else "F1"} {size} Tf 1 0 0 1 {x} {y} Tm ({pdf_text(value)}) Tj ET')
    def rect(x,y,w,h,color):
        commands.append(f'{color} rg {x} {y} {w} {h} re f 0 0 0 rg')
    def start():
        nonlocal y,commands
        commands=[]
        rect(0,754,595,88,'0.06 0.14 0.24')
        commands.append('1 1 1 rg')
        text(48,809,12,'FAVVD',True)
        text(48,780,21,'Bordereau de licences',True)
        commands.append('0 0 0 rg')
        text(48,730,11,'Bordereau n° '+str(b['number'])+'  |  '+b['date'])
        text(48,713,11,'Club : '+club[:75])
        text(48,697,11,'Saison : '+season)
        y=674
        rect(48,y-22,sum(widths),22,'0.88 0.92 0.96')
        x=48
        for width,label in zip(widths,labels):
            text(x+4,y-14,9,label,True);x+=width
        y-=22
    def finish():
        text(48,32,9,'FAVVD  |  '+str(len(rows))+' athlète(s)  |  Page '+str(len(pages)+1))
        pages.append('\n'.join(commands).encode('ascii'))
    start()
    for row in rows:
        values=[row[0],(str(row[1])+' '+str(row[2])).strip(),row[3],row[5],row[6],row[7]]
        wrapped=[textwrap.wrap(str(v),width=max(5,int((w-8)/4.8))) or [''] for v,w in zip(values,widths)]
        height=max(len(lines) for lines in wrapped)*12+10
        if y-height<55:
            finish();start()
        rect(48,y-height,sum(widths),height,'0.97 0.98 0.99')
        x=48
        for width,lines in zip(widths,wrapped):
            for i,line in enumerate(lines): text(x+4,y-13-i*12,9,line)
            x+=width
        y-=height
    finish()
    objects=[b'<< /Type /Catalog /Pages 2 0 R >>',
             ('<< /Type /Pages /Count '+str(len(pages))+' /Kids ['+' '.join(str(5+i*2)+' 0 R' for i in range(len(pages)))+'] >>').encode(),
             b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
             b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
    for i,stream in enumerate(pages):
        page=5+i*2; content=page+1
        objects.append(f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content} 0 R >>'.encode())
        objects.append(b'<< /Length '+str(len(stream)).encode()+b' >>\nstream\n'+stream+b'\nendstream')
    out=bytearray(b'%PDF-1.4\n')
    offsets=[0]
    for n,obj in enumerate(objects,1):
        offsets.append(len(out));out.extend(f'{n} 0 obj\n'.encode()+obj+b'\nendobj\n')
    xref=len(out)
    out.extend(f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode())
    for offset in offsets[1:]:out.extend(f'{offset:010d} 00000 n \n'.encode())
    out.extend(f'trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF'.encode())
    return bytes(out)
