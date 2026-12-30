import subprocess,time,sys
from playwright.sync_api import sync_playwright
s=subprocess.Popen(['python3','/home/claude/rec/rs.py'],stdout=-3,stderr=-3); time.sleep(1); U='http://localhost:8141/'
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required']); g=b.new_context(viewport={'width':390,'height':844},timezone_id='Africa/Kampala').new_page(); E=[]
    g.on('pageerror',lambda e:E.append(str(e)))
    g.add_init_script("const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.A=this;return P.call(this)}; const O=window.Audio; window.Audio=function(...a){const x=new O(...a);window.A=x;return x}")
    T=lambda:g.inner_text('.player .title'); W=lambda t=900:g.wait_for_timeout(t)
    st=lambda n:print(n,'|',T(),'|',g.evaluate("[A.paused,+A.currentTime.toFixed(1),A.src.split('/').pop()]"),'|',g.inner_text('.player .wait'))
    k=lambda x:(g.click(f'.player [data-kind={x}]'),W()); a=lambda x:(g.click(f'.player [data-after={x}]'),W(200))
    end=lambda:(g.evaluate("(()=>{const l=document.querySelector('.seek');l.value=1000;l.dispatchEvent(new Event('change'))})()"),W(2800))
    g.goto(U+'#hear-2027-01-05-1'); W(2500); st('blog link opens, waiting'); print(g.evaluate('location.hash')); g.screenshot(path='/tmp/p1.png')
    g.click('.player [data-p=toggle]'); W(1500); st('play'); k('chapter'); st('full chapters'); k('verses'); g.screenshot(path='/tmp/p2.png')
    g.select_option('[data-end=a]',index=2); W(); g.select_option('[data-end=z]',index=9); W(1200); st('verses 3 to 10')
    a('one'); end(); st('repeat at the end'); a('off'); end(); st('stop at the end')
    k('passage'); a('on'); end(); end(); st('keep going 1'); end(); st('keep going 2')
    g.goto(U+'#today'); W(1200); g.click('.quick [data-play]'); W(1200); st('all of the day'); print(g.eval_on_selector_all('.player [data-after]','x=>x.map(y=>y.textContent)')); a('all'); g.click('.player [data-p=next]');W(); g.click('.player [data-p=next]');W(); g.click('.player [data-p=next]'); W(1200); st('last reading'); g.screenshot(path='/tmp/p3.png'); end(); st('repeat all')
    g.click('.player [data-p=panel]'); W(300); g.screenshot(path='/tmp/p4.png'); g.click('.player [data-p=close]')
    g.goto(U+'#listen-2026-12-30'); W(); g.screenshot(path='/tmp/p5.png'); print('width',g.evaluate('document.documentElement.scrollWidth')); g.goto(U+'#listen-2027-02-01'); W(); print('errors',E)
finally: s.kill()
subprocess.run('montage /tmp/p1.png /tmp/p2.png /tmp/p3.png /tmp/p4.png /tmp/p5.png -tile 5x -geometry +6+6 -background "#777" /tmp/pp.png',shell=True)
