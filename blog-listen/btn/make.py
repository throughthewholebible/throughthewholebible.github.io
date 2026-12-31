"""Blog: clear version buttons. Pages kjv-/bsb-/web-: a bar of three buttons that stays on the screen, the open one marked, then the versions on Bible Gateway.
Daily posts: the three buttons in the readings card. Plan pages: 'Read here' and 'On Bible Gateway'. Reads ../ver, writes here."""
import re,json,hashlib,datetime,sys
from src import P,css
V='/home/claude/blog/ver/'; U='https://throughthewholebible.wordpress.com/'
SHORT={'KJV':'King James','BSB':'Berean Standard','WEB':'World English'}; FULL={'KJV':'King James Version','BSB':'Berean Standard Bible','WEB':'World English Bible'}
out={}
def save(n,c): open(n+'.html','w').write(c); out[n]=hashlib.sha256(c.encode()).hexdigest()
def bar(dt,on='',extra=''):
    b=''
    for v in SHORT:
        o=v==on; bg,fg=('#121729','#FFFFFF') if (o or not on) else ('#FFFFFF','#121729')
        b+=(f'<!-- wp:button {{{chr(34)+"className"+chr(34)+":"+chr(34)+"is-on"+chr(34)+"," if o else ""}"style":{{"color":{{"background":"{bg}","text":"{fg}"}},"border":{{"radius":"14px"}}}}}} -->\n'
            f'<div class="wp-block-button{" is-on" if o else ""}"><a class="wp-block-button__link has-text-color has-background wp-element-button" href="{U}{v.lower()}-{dt}/" style="border-radius:14px;color:{fg};background-color:{bg}"><strong>{"✓ " if o else ""}{v}</strong><br>{SHORT[v]}</a></div>\n<!-- /wp:button -->\n')
    return f'<!-- wp:buttons {{"className":"ttwb-vbar{extra}","layout":{{"type":"flex"}}}} -->\n<div class="wp-block-buttons ttwb-vbar{extra}">{b}</div>\n<!-- /wp:buttons -->\n'
para=lambda t,c='':(f'<!-- wp:paragraph {{"className":"{c}"}} -->\n<p class="{c}">' if c else '<!-- wp:paragraph -->\n<p>')+t+'</p>\n<!-- /wp:paragraph -->\n'
SND='https://throughthewholebible.github.io/sound/day/'; DAY={v:json.load(open(f'/home/claude/rec/day-{v}.json')) for v in('kjv','bsb','web')}
def mins(s): m=round(s/60); return 'less than a minute' if s<45 else '1 minute' if m<=1 else f'{m} minutes'
def sound(v,dt,k=None,cap=None,anchor=''):
    r=DAY[v.lower()][dt]; a,z=(None,None) if k is None else r[k][1:]
    fr='' if k is None else f'#t={a:g},{z:g}'
    cap=cap or (f'Listen to all of today’s readings ({mins(r[-1][2])})' if k is None else f'Listen to {r[k][0]} ({mins(z-a)})')
    at=('"anchor":"'+anchor+'",' if anchor else '')
    return f'<!-- wp:audio {{{at}"className":"ttwb-hear"}} -->\n<figure class="wp-block-audio ttwb-hear"{" id="+chr(34)+anchor+chr(34) if anchor else ""}><audio controls src="{SND}{v.lower()}-{dt}.mp3{fr}" preload="none"></audio><figcaption class="wp-element-caption">{cap}</figcaption></figure>\n<!-- /wp:audio -->\n'
LINE=re.compile(r'<!-- wp:paragraph(?: \{[^\n]*?\})? -->\n<p[^>]*><strong>Read all in:</strong> (.*?)</p>\n<!-- /wp:paragraph -->\n?',re.S)
def split(line):
    a=re.findall(r'<a [^>]*>[^<]*</a>',line); here=[x for x in a if U in x]; out_=[x for x in a if 'biblegateway' in x]; assert len(out_)==7,len(out_); return here,out_
gate=lambda l:para('<strong>Other versions, on Bible Gateway:</strong> '+' '.join(l),'ttwb-vers')
def bible(name,v,dt):
    c=open(V+name+'.html').read(); m=LINE.search(c); here,gw=split(m[1])
    i=re.search(r'(</h1>\n<!-- /wp:heading -->\n+)(<!-- wp:paragraph(?: \{[^\n]*?\})? -->\n<p[^>]*>'+FULL[v]+r'\. .*?</p>\n<!-- /wp:paragraph -->\n*)',c,re.S); assert i,name
    tip='<strong>Tap a verse number</strong> to see that verse in other versions. '+(f'To repeat a reading, or to listen to verses that you choose, <a href="https://throughthewholebible.github.io/#hear-{dt}-all">open the player in our app</a>.' if v=='KJV' else 'You will hear Barry Hays, reading the Berean Standard Bible.' if v=='BSB' else '')
    top=para(f'You are reading the <strong>{FULL[v]} ({v})</strong>. Tap a button to change the version.','ttwb-vnow')+bar(dt,v)+gate(gw)+sound(v,dt,anchor='listen')+para(tip.strip())
    links=' '.join(f'<a href="{U}{w.lower()}-{dt}/">{w}</a>' for w in SHORT if w!=v)
    end=para(f'<strong>Read these again in:</strong> {links}','ttwb-vers')
    d=c[:i.start(2)]+top+c[i.end(2):]; k=LINE.search(d); d=d[:k.start()]+end+gate(gw)+d[k.end():]
    d=re.sub(r'<!-- wp:buttons \{"className":"ttwb-hear".*?<!-- /wp:buttons -->\n','',d,flags=re.S)
    n=[0]
    def put(m): k=n[0]; n[0]+=1; assert re.sub('<[^>]+>','',m[1])==DAY[v.lower()][dt][k][0]; return m[0]+sound(v,dt,k)
    d=re.sub(r'<!-- wp:heading \{[^\n]*"anchor":"r\d+"[^\n]*-->\n<h2[^>]*>(.*?)</h2>\n<!-- /wp:heading -->\n',put,d); assert n[0]==len(DAY[v.lower()][dt]),(name,n)
    # the Scripture itself must be exactly as before
    vs=lambda x:re.findall(r'<p[^>]*><sup>.*?</p>|<p><em>.*?</p>|<h[23].*?</h[23]>',x,re.S); assert vs(c)==vs(d),name
    save('n-'+name,d)
days=[('2026-12-30',153,121),('2026-12-31',154,122)]+[((datetime.date(2027,1,1)+datetime.timedelta(i)).isoformat(),164+i,None) for i in range(31)]
for dt,k,_ in days:
    bible(f'k{k}','KJV',dt); bible(f'bsb-{dt}','BSB',dt); bible(f'web-{dt}','WEB',dt)
A1='Today’s readings, the King James Bible, audio, highlights and your own notes are together in our free app. The readings and the KJV open even when you have no internet.'
A2='Today’s readings, the whole Bible, audio, highlights and your own notes are together in our free app. The readings and the Bible in three versions, KJV, BSB and WEB, open even when you have no internet.'
for i in list(range(121,130))+list(range(204,228)):
    c=open(f'{V}p{i}.html').read(); dt=re.search(r'kjv-(\d{4}-\d\d-\d\d)/#r1',c)[1]
    n=re.match(r'<!-- wp:paragraph -->\n<p>(.*?) Tap any reading to read it in the KJV on our blog, or tap a version to open them all together\.</p>\n<!-- /wp:paragraph -->\n<!-- wp:buttons .*?<!-- /wp:buttons -->\n',c,re.S); assert n,(i,c[:300])
    c=para(f'{n[1]} Choose a Bible version to read them all, or tap one reading to open it in the KJV.')+c[n.end():]
    m=LINE.search(c); _,gw=split(m[1]); c=c[:m.start()]+gate(gw)+c[m.end():]
    g=re.search(r'<div class="wp-block-group[^>]*>',c); assert c.index('#r1')>g.end()
    c=c[:g.end()]+para('<strong>Choose a version to read all of today’s scriptures:</strong>','ttwb-vlabel')+bar(dt)+c[g.end():]
    m=re.search(r'<strong>Listen:</strong> <a [^>]*>all the readings, one after another</a><br>',c); assert m,i; c=c.replace(m[0],'')
    w=re.search(r'<!-- wp:buttons \{"className":"ttwb-share".*?<!-- /wp:buttons -->\n',c,re.S); assert w,i
    c=c[:w.end()]+para('<strong>Listen to all of today’s scriptures:</strong>','ttwb-vlabel')+''.join(sound(x,dt,cap=f'{x}: {FULL[x]} ({mins(DAY[x.lower()][dt][-1][2])})') for x in SHORT)+c[w.end():]
    assert c.count(A1)==1,i; c=c.replace(A1,A2); save(f'n-p{i}',c)
def plan(c):
    def f(m):
        h,g=split(m[1]); return (para('<strong>Read here:</strong> '+' '.join(h),'ttwb-vers')+gate(g)) if h else m[0]
    c=LINE.sub(f,c)
    return re.sub(r'<strong>Listen:</strong> <a href="[^"]*#hear-(\d{4}-\d\d-\d\d)-all"[^>]*>all the readings, one after another</a>',lambda m:'<strong>Listen here to all the readings:</strong> '+' · '.join(f'<a href="{U}{x.lower()}-{m[1]}/#listen">{x}</a>' for x in SHORT) if m[1] in DAY['kjv'] else m[0],c)
W1='tap any reading to read it in the KJV on this blog, or tap a version to open all the readings for that day.'
W2='tap any reading to open it in the KJV, or choose a version button (KJV, BSB or WEB) to read all of that day’s readings here on the blog. The other versions open on Bible Gateway.'
for n in ('c28','c490','c80','c7'):
    c=plan(open(V+n+'.html').read()); assert n not in('c28','c7') or c.count(W1)==1; c=c.replace(W1,W2); print(n,c.count('Read here:'),c.count('Read all in')); save('n-'+n,c)
def one(k,name,a,b): c=P[k]; assert c.count(a)==1,(k,c.count(a)); P[k]=c.replace(a,b); save(name,P[k])
one('5:home','n-home','The readings, the whole King James Bible, audio, highlights and notes, all in one place on your phone. It is free, it is small, and the KJV opens without internet.','The readings, the whole Bible in three versions (KJV, BSB and WEB), audio, highlights and notes, all in one place on your phone. It is free, it is small, and the Bible opens without internet.')
one('18:reading-plan','n-plan','Tap any reading to open it in the KJV. Choose another version to read on Bible Gateway.','Tap any reading to open it in the KJV. In December and January, you can also read here in the Berean Standard Bible (BSB) and the World English Bible (WEB). The other versions open on Bible Gateway.')
one('pub/ipsum//single','n-single','The daily readings and the whole King James Bible are on your phone, even without internet.','The daily readings and the whole Bible in three versions (KJV, BSB and WEB) are on your phone, even without internet.')
one('10:copyright','n-copy','Scripture quotations are from the King James Version. Cross','Scripture quotations are from the King James Version. The Berean Standard Bible (BSB, berean.bible) and the World English Bible (WEB, ebible.org) are in the public domain, and their words are not changed. Cross')
json.dump(out,open('h.json','w')); print(len(out))
