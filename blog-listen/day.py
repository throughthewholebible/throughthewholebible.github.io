"""One sound file for each day and version: the day's readings, one after another. Returns the second at which each reading begins and ends.
Cuts whole MP3 frames, so nothing is encoded a second time. day.py kjv|bsb|web"""
import json,re,sys,os,glob,subprocess,html
sys.path.insert(0,'/home/claude/blog/listen')
from go import parse,NM
LIVE='/home/claude/work/live/'; FR=.024
BR=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
def frames(path,rate):
    """The sound as a list of MP3 frames of 24 ms each."""
    d=open(path,'rb').read(); i=0; o=[]
    if d[:3]==b'ID3': i=10+((d[6]<<21)|(d[7]<<14)|(d[8]<<7)|d[9])
    while i+4<=len(d):
        if d[i:i+3]==b'TAG': break
        assert d[i]==0xFF and d[i+1]>>1==0x79 and (d[i+2]>>2)&3==1,(path,i,d[i:i+4].hex()) # MPEG2 layer 3, 24000 Hz
        n=72000*BR[d[i+2]>>4]//24000+((d[i+2]>>1)&1); x=d[i:i+n]; i+=n
        if len(x)==n and not (not o and (b'Info' in x or b'Xing' in x)): o.append(x)
    return o
def quiet(rate,sec):
    f=f'/tmp/q{rate}.mp3'; subprocess.run(['ffmpeg','-y','-v','error','-f','lavfi','-i',f'anullsrc=r=24000:cl=mono','-t','3','-b:a',str(rate),'-write_xing','0','-id3v2_version','0',f],check=True)
    return frames(f,rate)[8:8+int(sec/FR)]
ID="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()
if __name__=='__main__':
    v=sys.argv[1]
    if v=='kjv': rate=40000; A=json.load(open(LIVE+'audio/kjv.json'))['chapters']; src=lambda b,c:LIVE+'sound/ttwb/'+A[f'{b}.{c}'][0]; T=lambda b,c:A[f'{b}.{c}'][1]; early=.12
    if v=='web': rate=32000; A=json.load(open('/home/claude/rec/weball.json'))[0]; src=lambda b,c:'/home/claude/rec/gotweb/'+A[f'{b}.{c}'][0]; T=lambda b,c:A[f'{b}.{c}'][1]; early=.12
    if v=='bsb':
        rate=32000; src=lambda b,c:f'/home/claude/rec/gotbsb/{b:02}_{c:03}.mp3'; early=.2
        import numpy as np
        from hays import times
        early=0; memo={}
        def T(b,c):
            """Barry Hays: each verse begins in the quietest moment near the first word heard."""
            if (b,c) in memo: return memo[b,c]
            t=times(b,c,json.load(open(f'{LIVE}bible/bsb/{b:02}.json'))['chapters'][c-1])
            if t[0]!=0 or max(x or 0 for x in t[:-1])>0:
                w=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',src(b,c),'-f','s16le','-ar','8000','-ac','1','-'],capture_output=True).stdout,np.int16).astype(float); o=[]
                for x in t[:-1]:
                    if x is None: o.append(None); continue
                    p=np.arange(max(.15,x-1),x+.35,.02); e=[np.sqrt(np.mean(w[int((q-.12)*8000):int((q+.12)*8000)]**2)) for q in p]; o.append(float(p[int(np.argmin(e))]))
                t=o+[1e9]
            memo[b,c]=t; return t
    gap=quiet(rate,1.2); os.makedirs(LIVE+'sound/day',exist_ok=True); R={}; P=[]; tot=0
    for f in sorted(glob.glob('/home/claude/blog/ver/web-*.html')):
        dt=f[-15:-5]; refs=[re.sub('<[^>]+>','',x) for x in re.findall(r'<h2[^>]*id="r\d+"[^>]*>(.*?)</h2>',open(f).read())]; o=[]; r=[]
        for ref in refs:
            b,c1,v1,c2,v2=parse(ref); n=NM.index(b)+1; a0=len(o)
            for c in range(c1,c2+1):
                d=frames(src(n,c),rate); t=T(n,c); N=len(d)
                i=int(max(0,t[v1-1]-early)/FR) if c==c1 and v1 and v1>1 else 0
                z=min(N,int((t[v2]-early)/FR)) if c==c2 and v2 and v2<len(t)-1 else N
                assert z>i,(dt,ref,c,i,z); P.append((dt,n,c,v1 if c==c1 and v1 else 1,v2 if c==c2 and v2 else len(t)-1,len(o)*FR,i*FR,(len(o)+z-i)*FR,t)); o+=d[i:z]
            r.append([html.unescape(ref),round(a0*FR,1),round(len(o)*FR,1)]); o+=gap
        open(f'{LIVE}sound/day/{v}-{dt}.mp3','wb').write(b''.join(o)); R[dt]=r; tot+=sum(map(len,o))
    json.dump(R,open(f'/home/claude/rec/day-{v}.json','w'),ensure_ascii=False); print(v,len(R),'days',round(tot/1e6),'MB',R['2026-12-31'],[round(x[-1][2]/60) for x in R.values()])

    if v!='kjv':
        """For the app: every piece of a chapter in the day files, with the second at which each verse begins."""
        C={}
        for dt,b,c,a,z,o0,i0,e,t in P:
            x=[]
            for k in range(a,z+1):
                y=t[k-1]; x.append(None if y is None or y>=1e8 else round(o0+max(0,y-i0),2))
            for k in range(len(x)-1,-1,-1):
                if x[k] is None: x[k]=x[k+1] if k+1<len(x) else round(e-.3,2)
            x=[max(x[:i+1]) for i in range(len(x))]; assert 1 and x[-1]<e,(v,dt,b,c,x,e)
            C.setdefault(f'{b}.{c}',[]).append([f'{v}-{dt}.mp3',round(o0,2),a,x+[round(e-.05,2)]])
        for k in C: C[k].sort(key=lambda x:x[2])
        json.dump({'base':'sound/day/','chapters':C},open(f'{LIVE}audio/{v}.json','w'),separators=(',',':')); print(v,'pieces',sum(map(len,C.values())),'chapters',len(C))
