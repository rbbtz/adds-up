"""Reads the text of the insurers' own PDFs into data/filings.csv.

Save each PDF, run pdftotext -layout on it, and put the text in one folder: uhc.txt, aetna.txt, hum/*.txt and cen/*.txt, with cen/urls.txt.
Then: python3 scripts/read_filings.py folder. The links are in the last column of data/filings.csv.
Cigna and Georgia fit on one line each, so I typed those in.
"""
import sys
OUT=str(__import__("pathlib").Path(__file__).resolve().parent.parent/"data/filings.csv")
import os
os.chdir(sys.argv[1])
import re,glob,csv,json,os
num=lambda s:float(s.replace(',','').replace('%',''))
rows=[]
def row(**k):
    base=dict(payer='',plan='',line='',kind='',total=None,approved=None,denied=None,approved_pct=None,denied_pct=None,appeals=None,overturned=None,overturned_pct=None,upheld=None,mean=None,mean_unit='',median=None,median_unit='',url='');base.update(k);rows.append(base)
# UHC
t=open('uhc.txt').read();c=None;blk=[]
U='https://www.uhc.com/content/dam/uhcdotcom/en/Legal/PDF/CMS-Interoperability-Medicare-Advantage-2025.pdf'
R=re.compile(r'(Expedited|Standard)\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)%\s+([\d,]+)\s+([\d.]+)%\s+([\d,]+)\s+([\d.]+%|NaN)\s+([\d,]+)\s+([\d.]+)%\s+(\S+)\s+(\S+)')
pend,c,bad=[],None,0
for l in t.splitlines():
    h=re.search(r'\b([A-Z]\d{4})\b',l)
    if h:c=h[1]
    if re.search(r'\b(Expedited|Standard)\b\s+[\d,]+\s',l):
        m=R.search(l)
        if m:pend.append(m.groups())
        else:bad+=1;print('UHC?',l.strip()[:200])
    # The contract number sits on any line of its block, and every block ends with a total.
    if re.match(r'\s+Total\s+[\d,]+',l):
        for g in pend:
            row(payer='UnitedHealthcare',plan=c,line='Medicare Advantage',kind=g[0].lower(),total=num(g[1]),approved=num(g[2]),approved_pct=float(g[3]),denied=num(g[4]),denied_pct=float(g[5]),appeals=0 if g[7]=='NaN' else None,overturned=num(g[6]),overturned_pct=None if g[7]=='NaN' else num(g[7]),mean=float(g[10]) if g[10]!='N/A' else None,mean_unit='days',median=float(g[11]) if g[11]!='N/A' else None,median_unit='days',url=U)
        pend=[]
print('uhc',len(rows),bad)
# Aetna
A='https://www.aetna.com/content/dam/aetna/pdfs/wwwaetnamedicarecomSSL/individual/website/2025_PA_Metric_Report.pdf'
t=open('aetna.txt').read();n0=len(rows)
for b in re.split(r'(?=Reporting Period: 2025)',t)[1:]:
    c=re.search(r'Contract:\s*(\S+)',b);p=re.search(r'Product:\s*(.+)',b)
    s,_,r=b.partition('Expedited (urgent) Prior Authorization Requests');e,_,tm=r.partition('Time Between')
    g=lambda k,x:(lambda m:float(m[1]) if m else None)(re.search(k+r'\s+([\d.]+)%',x))
    T=re.findall(r'([\d.]+)\s*(day|hour)\(s\)\s+([\d.]+)\s*(day|hour)\(s\)',tm)
    for i,(k,x) in enumerate((('standard',s),('expedited',e))):
        q=T[i] if len(T)>i else None
        if g('Request approved',x) is None:continue  # N/A: the plan had no requests of this kind.
        row(payer='Aetna',appeals=0 if re.search(r'after appeal\s+N/A',x) else None,plan=c[1] if c else '?',line=p[1].strip() if p else '',kind=k,approved_pct=g('Request approved',x),denied_pct=g('Request denied',x),overturned_pct=g('approved after appeal',x),mean=float(q[0]) if q else None,mean_unit=q[1]+'s' if q else '',median=float(q[2]) if q else None,median_unit=q[3]+'s' if q else '',url=A)
print('aetna',len(rows)-n0)

# Humana
n0=len(rows)
for f in sorted(glob.glob('hum/*.txt')):
    t=open(f).read();c=os.path.basename(f)[:-4]
    m0=re.search(r'Standard \(Non-Urgent\)',t,re.I);t=t[m0.start():]
    m1=re.search(r'Expedited \(Urgent\) Prior',t,re.I);s,r=t[:m1.start()],t[m1.start():];e,_,tm=r.partition('Time Between')
    def g3(k,x):
        m=re.search(k+r'\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)%',x);return [num(q) for q in m.groups()] if m else [None]*3
    T=re.findall(r'([\d.]+)\s*(day|hour)\(s\)\s+([\d.]+)\s*(day|hour)\(s\)',tm)
    for i,(k,x) in enumerate((('standard',s),('expedited',e))):
        a,d,o,u=g3('Request approved',x),g3('Request denied',x),g3('approved only after appeal',x),g3('denied after appeal',x);q=T[i] if len(T)>i else None
        if a[0] is None or not q:print('HUM?',c,k,a,q)
        row(payer='Humana',plan=c,line='Medicare Advantage' if re.match(r'[HR]\d',c) else 'Medicaid',kind=k,total=a[1],approved=a[0],approved_pct=a[2],denied=d[0],denied_pct=d[2],appeals=o[1],overturned=o[0],overturned_pct=o[2],upheld=u[0],mean=float(q[0]) if q else None,mean_unit=q[1]+'s' if q else '',median=float(q[2]) if q else None,median_unit=q[3]+'s' if q else '',url=f'https://assets.humana.com/is/content/humana/Humana_{c}_Prior_Auth_Metrics_PlanYear2025pdf')
print('humana',len(rows)-n0);n0=len(rows)
urls={u.strip().split('/')[-1]:u.strip() for u in open('cen/urls.txt')}
for f in sorted(glob.glob('cen/*.txt')):
    if f.endswith('urls.txt'):continue
    t=open(f).read();h=re.search(r'Metrics Summary - (\w+) : (.+?) : (\S+)',t);t=t[h.start():]
    s,_,e=t.partition('Expedited Prior Authorizations:')
    for k,x in (('standard',s),('expedited',e)):
        g=lambda n:(lambda m:[num(q) for q in m.groups()] if m else [None]*3)(re.search(n+r'\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)%',x))
        a,d,o=g('Requests Approved'),g('Requests Denied'),g('Only After Appeal');q=re.search(r'Prior Authorization Requests\s+([\d.]+) days\s+([\d.]+) days',x)
        if a[0] is None or not q:print('CEN?',f,k,a,q)
        ln={'MarketPlace':'Marketplace','Medicare':'Medicare Advantage','Medicaid':'Medicaid'}[h[1]]
        row(payer='Centene',plan=h[3],line=ln,kind=k,total=a[1],approved=a[0],approved_pct=a[2],denied=d[0],denied_pct=d[2],appeals=o[1],overturned=o[0],overturned_pct=o[2],mean=float(q[1]) if q else None,mean_unit='days',median=float(q[2]) if q else None,median_unit='days',url=urls[os.path.basename(f)[:-4]+'.pdf'])
print('centene',len(rows)-n0)
C='https://www.cigna.com/static/www-cigna-com/docs/cms-annual-prior-authorization-statistics-2025.pdf'
row(payer='Cigna',plan='Marketplace',line='Marketplace',kind='standard',approved_pct=73,denied_pct=27,overturned_pct=16,mean=3.95,mean_unit='days',median=0,median_unit='',url=C)
row(payer='Cigna',plan='Marketplace',line='Marketplace',kind='expedited',approved_pct=78,denied_pct=22,mean=1.53,mean_unit='days',median=0,median_unit='',url=C)
G='https://dch.georgia.gov/document/document/georgia-medicaid-prior-authorization-metrics-cy2025/download'
row(payer='Georgia Medicaid',plan='State program',line='Medicaid',kind='standard',total=719590,approved=702508,approved_pct=97.626,denied=16276,denied_pct=2.261,appeals=598537,overturned=4430,overturned_pct=0.740,upheld=3693,mean=3.09,mean_unit='days',median=3.5,median_unit='days',url=G)

cols=['payer','plan','line','kind','total','approved','denied','approved_pct','denied_pct','appeals','overturned','upheld','overturned_pct','mean','mean_unit','median','median_unit','url']
f=lambda v:'' if v is None else int(v) if isinstance(v,float) and v==int(v) else v
with open(OUT,'w',newline='') as o:
    w=csv.writer(o);w.writerow(cols)
    for r in rows:w.writerow([f(r[c]) for c in cols])

