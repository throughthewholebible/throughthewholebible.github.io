import json,sys,numpy as np,soundfile as sf
from faster_whisper import WhisperModel
def snd(p):
    a,r=sf.read(p,dtype='float32'); return np.interp(np.arange(0,len(a),r/16000),np.arange(len(a)),a).astype(np.float32)
m=WhisperModel('small.en',compute_type='int8'); R={}
for f in json.load(open('bsbhear/hear.json'))[int(sys.argv[1])]:
    s,_=m.transcribe(snd('snd/'+f),language='en',beam_size=1,word_timestamps=True,condition_on_previous_text=False)
    R[f]=[[w.word.strip(),round(w.start,2),round(w.end,2)] for x in s for w in x.words]; print(f,len(R[f]),flush=True)
json.dump(R,open(f'hear{sys.argv[1]}.json','w'))
# again
