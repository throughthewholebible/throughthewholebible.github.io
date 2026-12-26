"""Makes every TTWB icon from the drawing in ic.py. Blue circle; the brown border is only on the phone icon."""
import base64,io
from ic import *; from PIL import Image
from playwright.sync_api import sync_playwright
R='./'
Bl='#0F62D6'; A=art((Bl,Bl),Y,Y,P,B,Y); BR='linear-gradient(#C08A5E,#9A5F3A)'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def shot(html,w,h=None,**k):
        g=b.new_page(viewport={'width':w,'height':h or w}); g.set_content('<style>body{margin:0;background:transparent}svg{display:block}</style>'+html); g.wait_for_timeout(200); d=g.screenshot(omit_background=True,**k); g.close(); return Image.open(io.BytesIO(d))
    sq=lambda pad,r:shot(f'<div style="width:1024px;height:1024px;background:{BR};border-radius:{r}px;display:grid;place-items:center">{svg(A,int(1024*(1-2*pad)))}</div>',1024)
    big=sq(.1,225).convert('RGBA'); full=sq(.115,0).convert('RGB'); circ=shot(svg(A,1024),1024).convert('RGBA'); L=Image.LANCZOS
    big.resize((512,512),L).save(R+'icons/ttwb-512.png'); big.resize((192,192),L).save(R+'icons/ttwb-192.png')
    full.resize((512,512),L).save(R+'icons/ttwb-maskable-512.png'); sq(.09,0).convert('RGB').resize((180,180),L).save(R+'icons/ttwb-apple.png')
    circ.resize((96,96),L).save(R+'icons/ttwb-favicon.png'); circ.resize((192,192),L).save(R+'icons/ttwb-logo.webp',quality=92)
    circ.resize((512,512),L).save('/home/claude/out/TTWB group picture.png'); circ.resize((600,600),L).save('/home/claude/work/icon/ttwb-logo-blue.png')
    f='data:font/woff2;base64,'+base64.b64encode(open(R+'fonts/stix-two-text-latin-wght-normal.woff2','rb').read()).decode()
    c=shot(f'''<style>@font-face{{font-family:S;src:url({f})}}.c{{width:1200px;height:630px;background:#262C42;color:#FFF8E9;font-family:S;display:flex;align-items:center;gap:56px;box-sizing:border-box;padding:0 72px;border-bottom:14px solid #FFD166}}h1{{font-size:76px;line-height:1.08;margin:0 0 22px;color:#FFD166}}p{{font-size:38px;line-height:1.3;margin:0}}</style><div class="c"><div>{svg(A,330)}</div><div><h1>Through The Whole Bible</h1><p>The whole Bible in one year,<br>read in season. Free app.</p></div></div>''',1200,630)
    c.convert('RGB').save(R+'share.jpg',quality=86)
