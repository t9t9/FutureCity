"""Rebuild the bundled audio assets from the CC0 recordings in build/audio.
Python 3, NumPy, FFmpeg with libopus. See ../CREDITS.md for the sources.
No network access or downloads at build time.
"""
from pathlib import Path
import subprocess, math, re
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
IN, OUT = ROOT/'build/audio', ROOT/'Audio'
OUT.mkdir(exist_ok=True)
SR = 32000
BEAT = .6
BAR = BEAT*4
N = round(SR*BAR*32)
T = np.arange(N)/SR
TAU = 2*np.pi
rng = np.random.default_rng(3469)


def decode(name, stereo=False):
    raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(IN/name),
        '-ac',str(2 if stereo else 1),'-ar',str(SR),'-f','f32le','-'])
    data = np.frombuffer(raw,dtype='<f4').copy()
    if stereo:
        return data.reshape(-1,2).T
    return data


def encode(name,data,kbps,db,filters='anull'):
    # Integrated loudness is measured on the whole stem. Use a fixed trim
    # rather than a normaliser that could alter the loop point or envelope.
    args=['ffmpeg','-y','-nostats','-f','f32le','-ar',str(SR),'-ac',str(1 if data.ndim==1 else 2),'-i','-']
    raw = data.T.astype('<f4').tobytes()
    info=subprocess.run(args+['-af',filters+',ebur128=peak=true:framelog=quiet','-f','null','-'],
        input=raw, stderr=subprocess.PIPE,check=True).stderr.decode()
    loudness=float(re.findall(r'I:\s+(-?[.0-9]+) LUFS',info)[-1])
    peak=float(re.findall(r'Peak:\s+(-?[.0-9]+) dBFS',info)[-1])
    trim=min(db-loudness,-2-peak)
    dest=OUT/(name+'.ogg')
    subprocess.run(args+['-loglevel','error','-af',filters+f',volume={trim}dB','-c:a','libopus',
        '-b:a',str(kbps)+'k','-vbr','constrained','-compression_level','10',str(dest)],input=raw,check=True)
    print(f'{name:15} {loudness+trim:5.1f} LUFS {peak+trim:5.1f} dB   {dest.stat().st_size//1024} KiB',flush=True)


def loop(audio,seconds):
    n=round(seconds*SR)
    a=audio[...,n:].copy()
    v=np.linspace(0,np.pi*.5,n)
    a[...,-n:]=a[...,-n:]*np.cos(v)+audio[...,:n]*np.sin(v)
    return a


def trim(name,start,duration,stereo=False):
    return decode(f'{name}.mp3',stereo)[...,round(start*SR):round((start+duration)*SR)]


def sfx():
    for name,sound,offset,duration in [('peep',349922,0,.51),('double',66586,0,1.08),('honk',185479,0,.53)]:
        clip=trim(sound,offset,duration)
        clip[:96]*=np.linspace(0,1,96)
        clip[-640:]*=np.linspace(1,0,640)
        encode(name,clip,64,-15,'highpass=f=230,lowpass=f=6300')
    encode('drive',loop(trim(162510,.03,4.62),.184),56,-17,'highpass=f=46,lowpass=f=2500')
    encode('idle',loop(trim(522225,3.2,5.39),.222),56,-17,'highpass=f=38,lowpass=f=2200')
    encode('bus',loop(trim(325809,.06,1.88),.154),48,-17,'highpass=f=35,lowpass=f=1800')
    # Stereo crowd layer and a decorrelated second market in the distance.
    shanghai=trim(347020,13,32,True)
    xian=trim(474569,2.52,11,True)
    a=loop(shanghai,2.3)
    b=loop(xian,1.1)
    mixed=a/np.std(a)+.31*np.tile(b[::-1],(1,3))/np.std(b)
    encode('market',mixed,60,-19,'highpass=f=160,lowpass=f=5800')
    encode('rain',loop(trim(607228,26,22.72,True),2.2),64,-19,'highpass=f=320,lowpass=f=9400')
    # Band-limited spray and aerodynamic turbulence. Ring modulation creates
    # the moving spinner's ducted fan without a repeating sample transient.
    t=np.arange(4*SR)/SR
    air=rng.normal(0,.11,len(t))
    flutter=np.sin(TAU*8*t)*.47+np.cos(TAU*14.25*t)*.26
    encode('spray',air*(1+.14*flutter),40,-17,'highpass=f=750,lowpass=f=6700')
    fan=.31*np.sin(TAU*63*t+.39*flutter)+.14*np.sin(TAU*188.25*t+flutter)+.052*np.sin(TAU*316*t+flutter)
    encode('turbine',air*(2+flutter)+fan,48,-17,'highpass=f=44,lowpass=f=1190')


def tone(note):
    return 440*2**((note-69)/12)


def add(stem,start,voice,pan=0):
    off=round(start*SR)%N
    n=min(len(voice),N-off)
    for i,sgn in enumerate([-1,1]):
        level=math.sqrt(.5+.5*sgn*pan)
        stem[i,off:off+n]+=voice[:n]*level
        if n<len(voice): stem[i,:len(voice)-n]+=voice[n:]*level


def halo(x,send,decay):
    # A virtual hall with late, diffuse tails wrapped across the loop point.
    for ch in [0,1]:
        t=np.arange(N)/SR
        h=(1-np.exp(-t*28))*np.exp(-decay*t)*rng.normal(size=N)
        h=np.cumsum(h)-np.roll(np.cumsum(h),7)
        h[:round(.065*SR)]=0
        h/=np.linalg.norm(h)
        x[ch]+=np.fft.irfft(np.fft.rfft(send[ch])*np.fft.rfft(h))*1.4


def music():
    # Last Tram, 100 BPM, B minor. The lower deck is an arrangement of Streets
    # After Midnight. The second deck carries a new upper-register counterline.
    original=decode('streets.flac',True)
    assert original.shape==(2,N)
    road=np.zeros((2,N))
    sky=np.zeros((2,N))
    lead=np.zeros((2,N))
    # Keep low register open around the traffic, voice the ninth above the pad.
    chords={'b':[47,54,57,62,73],'e':[40,52,55,59,66],'a':[45,52,59,61,64],
            'g':[43,50,54,59,69],'d':[42,50,52,57,62],'f':[42,49,52,59,64]}
    change='bbdbebgb'+'eabbeaga'+'bdbbebgf'+'eagbeagb'
    for bar,symbol in enumerate(change):
        chord=chords[symbol]
        at=bar*BAR
        drum=.32 if bar in (7,15,22,23,30) else .88
        for beat in [0,1.5,2,3.5] if bar%4==3 else [0,1,2,3]:
            t=np.arange(round(.43*SR))/SR
            kick=np.sin(TAU*(48*t+1.76*(1-np.exp(-t*44))))*np.exp(-t*13)*(1-np.exp(-t*720))
            add(road,at+beat*BEAT,kick*drum*(.31 if beat==0 else .228))
        for beat in [1,3]:
            t=np.arange(round(.29*SR))/SR
            snare=(np.sin(174*t*TAU)*np.exp(-24*t)*.66+rng.normal(size=t.size)*np.exp(-21*t))
            add(road,at+beat*BEAT+.007,snare*drum*.059,rng.uniform(-.1,.1))
        for k in [0,3,4,6,8,10,11,14]:
            t=np.arange(round(.296*SR))/SR
            phase=t*TAU*tone(chord[0]-12)
            body=np.sin(phase)+.55*np.sin(2*phase)+.23*np.sin(3*phase)
            bass=np.tanh(body*1.36)*np.exp(-t*10)*(1-np.exp(-220*t))
            add(road,at+k*BEAT/4,bass*(.052 if k%4==0 else .103))
        for i,note in enumerate(chord):
            t=np.arange(round(SR*BAR*1.88))/SR
            env=(1-np.exp(-t*3.65))*np.exp(-3.3*np.maximum(0,t-BAR+.236))
            for side in [-1,1]:
                phase=TAU*tone(note)*(1+side*.00287)*t+.17*np.sin(TAU*t*.84)+rng.uniform(0,TAU)
                wave=sum(np.sin(j*phase)/j**1.53 for j in range(1,7))
                add(sky,at-.32+i*.054,wave*env*(.03 if i<4 else .021),side*(.79-i*.057))
        seq=[1,3,2,3,4,3,2,3] if bar%2==0 else [2,3,1,3,2,4,3,2]
        if bar not in (6,7,15,23,31):
            for k,idx in enumerate(seq):
                t=np.arange(round(.54*SR))/SR
                phase=tone(chord[idx]+(12 if 16<=bar<24 else 0))*TAU*t
                p=np.sin(phase+1.9*np.sin(phase*2.008)*np.exp(-t*14))
                gain=.045 if bar<8 else .068
                add(sky,at+(k*.5+.022*(k%2))*BEAT,p*gain*(1-np.exp(-210*t))*np.exp(-t*8.7),.47*(-1)**k)
    # Foreground bell motif, answered by a bowed, gently bending synth.
    phrases=[
      [(0,71,1.3),(1.5,73,.5),(2,74,3),(6,69,1.3),(7.5,66,3),(11,62,.8),(12,64,2)],
      [(0,67,2.4),(3,66,.9),(4,64,2.6),(7.5,59,1),(8.5,62,2.4),(12,61,.8),(13,59,2.1)],
      [(1,64,1),(2,67,2),(5,69,2.5),(8,66,1.4),(10,62,.8),(11,66,2.2),(14,71,1.7)],
      [(0,71,2),(2.5,69,1),(4,76,3),(8,74,2),(11.5,69,.8),(12.5,73,2)],
      [(0,66,1.2),(1.5,69,1.3),(3,71,2.6),(6,73,1),(7,74,3.8),(12,78,2.1)],
      [(0,76,3.2),(5,71,1),(6,69,1),(7,66,1),(8,62,3),(11.5,64,1),(13,61,2.3)],
      [(0,64,1.3),(1.5,66,.5),(2,67,2),(5,69,1),(6,73,1.7),(8,74,2.3),(11,69,.5),(12,71,3)],
      [(0,76,1.4),(2,74,.8),(3,71,3),(7,69,.5),(7.5,66,3),(11,62,.7),(12,61,1.5)]]
    for part,phrase in enumerate(phrases):
        for beat,note,duration in phrase:
            hold=duration*BEAT
            t=np.arange(round((hold+1.15)*SR))/SR
            phase=TAU*tone(note)*t+.13*np.sin(TAU*5.2*t)+2*np.exp(-33*t)
            env=(1-np.exp(-52*t))*np.exp(-.83*t-5*np.maximum(t-hold,0))
            v=np.sin(phase+.73*np.sin(3.013*phase)*np.exp(-t*7))+.26*np.sin(2.002*phase)
            if part>=3:
                v+=np.sin(phase*.996)*(1-np.exp(-3*t))*.68
            add(lead,(part*16+beat)*BEAT+.018,env*v*.128,.17*np.sin(part))
    echo=np.roll(lead[::-1],round(.45*SR),1)*.42+np.roll(lead,round(.9*SR),1)*.19
    sky+=lead+echo
    halo(sky,lead*.39+sky*.164,2.43)
    pulse=1-.23*np.exp(-np.remainder(T,BEAT)*9)
    sky*=pulse
    road+=original*.47
    encode('street',road,86,-16,'highpass=f=32,lowpass=f=8550')
    encode('sky',sky,88,-16,'highpass=f=72,lowpass=f=9100')


if __name__=='__main__':
    sfx()
    music()
