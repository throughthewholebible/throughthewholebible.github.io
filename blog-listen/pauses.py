import subprocess,re,sys
def pauses(f,a,z):
    e=subprocess.run(['ffmpeg','-v','info','-ss',str(a),'-to',str(z),'-i',f,'-af','silencedetect=n=-38dB:d=0.3','-f','null','-'],capture_output=True,text=True).stderr
    return [(round(a+float(x)-float(y),2),round(a+float(x),2)) for x,y in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)',e)]
if __name__=='__main__':
    for f,a,z in [('20_008',62,92),('01_027',20,40),('01_010',18,36),('01_044',145,172),('02_016',145,160),('01_036',186,202),('40_020',0,1),('01_048',0,1),('02_007',0,1)]:
        print(f,[f'{x}-{y}' for x,y in pauses(f'gotbsb/{f}.mp3',a,z)])
