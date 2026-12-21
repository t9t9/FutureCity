"""Print the 8-shot Future City cinema mix. Uses only bundled Ogg assets.
Run from the project in Python 3 with NumPy, FFmpeg and ffprobe installed.
The film timeline is 16 bars at 100 BPM. All cue times are in seconds.
"""
from pathlib import Path
import functools
import math
import re
import subprocess as sp
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
CUT = 4.8
DURATION = CUT*8
N = round(DURATION*SR)
T = np.arange(N)/SR
TAU = 2*np.pi
rng = np.random.default_rng(207809)
out = ROOT/'build/film-score.wav'
out.parent.mkdir(exist_ok=True)
music, world, reverb = [np.zeros((2,N)) for _ in range(3)]


def db(x):
    return 10**(x/20)


def time(duration):
    return np.arange(round(SR*duration))/SR


def smooth(t,a,b):
    s=np.clip((t-a)/(b-a),0,1)
    return s*s*(3-2*s)


def levels(t,*points):
    """Equal slopes at edit points, including handles outside the cue."""
    a,c=map(np.array,zip(*points))
    i=np.clip(np.searchsorted(a,t)-1,0,len(a)-2)
    return c[i]+smooth(t,a[i],a[i+1])*(c[i+1]-c[i])


def f(note):
    return 440*2**((note-69)/12)


def normal(y):
    return y/max(1e-9,np.sqrt((y*y).mean()))


@functools.lru_cache(None)
def take(name):
    data=sp.check_output(['ffmpeg','-v','error','-i',str(ROOT/'Audio'/(name+'.ogg')),
                         '-ar',str(SR),'-ac','2','-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4').reshape(-1,2).T.astype(float)


def colour(x,low,high):
    # Offline zero-phase filter, used before the start/end envelopes.
    b=np.fft.rfftfreq(x.shape[-1],1/SR)
    mag=1/np.sqrt(1+(b/high)**6+(low/np.maximum(b,.1))**6)
    return np.fft.irfft(np.fft.rfft(x)*mag,n=x.shape[-1])


def wind(t,lo,hi):
    return normal(colour(rng.normal(size=len(t)),lo,hi))


def playback(name,t,rate=1.,offset=0):
    data=take(name).mean(axis=0)
    sample=t*rate*SR if np.ndim(rate)==0 else np.cumsum(rate)
    u=(sample+offset*SR)%len(data)
    i=u.astype(int)
    return data[i]*(1-(u-i))+data[(i+1)%len(data)]*(u-i)


def place(start,src,level,env,pan=0,send=.18,bus=world):
    # Constant power pan for single point emitters. Keep centre in mono for
    # the low-frequency components, pan high frequency reflections wider.
    offset=round(start*SR)
    stop=min(N,offset+len(src))
    count=stop-offset
    voice=src*db(level)*env
    for ch,side in enumerate((-1,1)):
        x=voice*np.sqrt((1+side*pan)*.5)
        bus[ch,offset:stop]+=x[:count]
        reverb[ch,offset:stop]+=x[:count]*send


def score():
    # The first phrase of the original two stems opens the city. Cut to
    # their final eight bars at the gateway, resolving to B on the temple.
    seam=N//2
    for name,points in [
        ('sky',[(0,.69),(2.2,.87),(4.8,.82),(7.4,.65),(9.6,.84),(16,.73),
                (19.2,.74),(22,.77),(24,.67),(27,.66),(30,.76),(33.6,.86),
                (35.8,.57),(36.5,.12),(37,.0)]),
        ('street',[(0,.06),(2,.15),(4.65,.17),(4.8,.6),(7.5,.62),(9.6,.89),
                   (15.6,.79),(18.65,.65),(19.2,.34),(23.9,.43),(24.1,.22),
                   (28.6,.21),(28.8,.44),(32,.48),(33.57,.13),(33.61,.5),
                   (35.4,.23),(36,.04),(36.2,0)])]:
        x=take(name)
        assert x.shape==(2,2*N)
        splice=smooth(T,seam/SR-.19,seam/SR+.012)
        music[:]+=(x[:,:N]*(1-splice)+x[:,N:]*splice)*levels(T,*points)
    # A restrained bowed low synth ties the freighter and temple together.
    for start,note,duration,amp in [(0,35,5.1,-24),(4.6,38,2.48,-27),
        (9.52,40,2.5,-26),(18.94,40,2.8,-27),(28.74,40,2.75,-27),
        (33.54,31,2.57,-24),(35.83,35,2.57,-23)]:
        t=time(duration)
        v=TAU*t*f(note)+.09*np.sin(t*6)+1.4*np.exp(-18*t)
        env=smooth(t,0,.32)*(1-smooth(t,duration*.55,duration))
        brass=np.sin(v)+.31*np.sin(2.001*v)+.22*np.sin(3*v)+.09*np.sin(6.009*v)
        place(start,normal(brass),amp,env,0,.17,music)


def bell(start,note,amp,pan,duration=3,metal=1):
    t=time(duration)
    env=(1-np.exp(-470*t))*(1-smooth(t,duration*.67,duration))
    body=np.zeros_like(t)
    for n,wid,level in [(1,1.46,1),(2.011,2.1,.46),(2.77,3.66,.22),
            (3.99,3.22,.1),(5.41,7.5,.18),(7.297,9,.12)]:
        angle=TAU*t*f(note)*n+.11*np.sin(t*18)+.46*np.exp(-22*t)
        body+=np.sin(angle)*np.exp(-t*wid)*level*(1 if n==1 else metal)
    place(start,body,amp,env,pan,.73,music)
    place(start+.29,body,amp-12,env,-pan,.37,music)


def transition(at,weight):
    # Filtered reversed air with a pitch-falling impact on the cut.
    rise=time(1.73)
    airy=wind(rise,290,3550)
    env=smooth(rise,0,1.32)**3*(1-smooth(rise,1.32,1.68))
    place(at-1.29,airy,-30+weight,env,-.41+.65*rise/1.72,.44)
    t=time(1.64)
    env=(1-np.exp(-280*t))*np.exp(-4.44*t)*(1-smooth(t,1.11,1.62))
    v=TAU*(46*t+2.38*(1-np.exp(-23*t)))
    place(at,np.sin(v)+.21*np.sin(2*v)+.35*wind(t,50,160),-12+weight,env,0,.37,music)


def flyby(at,side,peak,heavy=False):
    # Variable playback is the integral of a smoothed Doppler curve. A
    # second, delayed, wider air jet follows the visible vehicle body.
    size=2.6 if heavy else 1.62
    t=time(2*size)
    u=t-size
    pan=side*np.tanh(u/(1.44 if heavy else .45))
    pitch=(.68 if heavy else 1.58)*(1-.19*np.tanh(u/(1.32 if heavy else .26)))
    motor=playback('turbine',t,pitch,.34)
    if heavy:
        motor+=.085*np.sin(2.42*np.cumsum(pitch)*TAU*62/SR)+.056*np.sin(TAU*35*t)
    env=(1-smooth(abs(u),size*.68,size))/(1+(u/(1.8 if heavy else .51))**2)
    place(at-size,normal(motor),peak,env,pan*.64,.37)
    hiss=wind(t,130,1400 if heavy else 4400)
    place(at-size+.134,hiss,peak-5,env,pan*.92,.24)


def passcar(at,side,peak,beep=False):
    t=time(3.95)
    u=t-1.88
    pan=side*np.tanh(2.3*u)
    pitch=1-.074*pan*side
    env=(1-smooth(abs(u),1.2,1.84))/(1+(u/.67)**2)
    start=at-1.88
    engine=normal(playback('drive',t,pitch*(.85+.047*np.sin(3*t))))
    spray=normal(playback('spray',t,pitch*1.13,.3))
    place(start,engine,peak,env,pan*.83,.28)
    place(start+.057,spray,peak-4.5,env,pan*.91,.23)
    if beep:
        signal=take('peep').mean(axis=0)
        place(at-.64,signal,-6.8,1.,-side*.59,.56)


def undercarriage():
    t=time(10.55)
    env=levels(t,(0,0),(.54,.32),(2.8,.55),(5.4,.83),(6,.8),(9,.65),(10.3,0))
    pan=levels(t,(0,.06),(4.98,.0),(5.58,.45),(8.13,-.16),(10.2,-.58))
    # Slight throttle lift in the rear shot. Tyre tracks come from passing
    # cars only. The featured coupe stays in its parking bay.
    pitch=levels(t,(0,.93),(1,.95),(2.4,1.26),(2.83,1.37),(4,.92),(6,.9),
                 (7.64,.94),(10.2,.96))+.017*np.sin(9*t)
    idle=normal(playback('idle',t,pitch))
    phase=np.cumsum(pitch)*TAU*69/SR
    growl=np.sin(phase)+.52*np.sin(phase*2.003)+.25*np.sin(phase*.5)
    place(9.13,idle+.58*growl,-20,env,pan,.22)
    passcar(11.22,-1,-24.5)
    passcar(16.73,1,-22.5,True)


def drops(start,stop,count):
    # Raindrops strike the umbrella canopy. Each tap has a short membrane
    # tone and a sharper burst of spray, spread above the crowd in stereo.
    for at in rng.uniform(start,stop,count):
        t=time(.081)
        x=rng.uniform(-1,1)
        body=rng.uniform(410,1300)
        wave=wind(t,1050,5700)+np.sin(TAU*body*t)
        env=np.exp(-t*rng.uniform(96,196))*(1-np.exp(-1200*t))
        place(at,wave,rng.uniform(-36,-22),env,x,.06)


def step(at,pan,db_level,timber=False):
    t=time(.47)
    sole=wind(t,73,231)
    grit=wind(t,1250,6800)
    wetheel=(1-np.exp(-565*t))*np.exp(-44*t)
    scrape=smooth(t,.032,.071)*np.exp(-14*(t-.055))
    boot=sole*wetheel+.34*grit*scrape
    if timber:
        pitch=rng.uniform(.9,1.08)
        for hz,amp in [(119,.78),(217,.47),(336,.18),(649,.089)]:
            boot+=amp*np.sin(TAU*t*hz*pitch)*np.exp(-t*18)*(1-np.exp(-312*t))
    place(at,boot,db_level,1-smooth(t,.28,.46),pan,.28)


def ambience():
    # Keep rain continuous through all camera cuts. Crowds lead the archway
    # by half a second and recede beneath the wooden pedestrian bridge.
    roll=np.arange(N)
    wet=take('rain')
    bed=wet[:,roll%wet.shape[1]]
    world[:]+=bed*levels(T,(0,.064),(4.7,.088),(8.65,.13),(9.62,.35),(14,.31),
            (17.9,.33),(22,.27),(23.89,.26),(24.3,.49),(27.85,.45),(29,.22),
            (33,.18),(34,.086),(37.9,.05))
    crowd=take('market')
    party=crowd[:,(roll-round(18.6*SR))%crowd.shape[1]]
    world[:]+=party*levels(T,(0,0),(18.33,0),(19.6,.58),(23.72,.68),
        (24.76,.91),(26.57,.84),(28.39,.8),(29.12,.33),(31.7,.21),(34.2,0))
    for side in [-1,1]:
        slow=wind(T,124,880)
        env=levels(T,(0,.52),(4.4,.79),(8.61,.66),(9.6,.1),(27.5,.06),
                   (30.7,.41),(33.6,.68),(35.3,.84),(38.4,.4))
        place(0,slow,-30,env,side*.8,.06)
    drops(23.84,28.96,147)
    for i,at in enumerate([24.18,24.67,25.10,25.59,26.05,26.52,27.01,27.5,28.02]):
        step(at,-.79+i*.19,-20-abs(4-i)*2.6)
    for i,at in enumerate([29.27,29.85,30.41,30.95,31.48,32.07]):
        step(at,.57-.169*i,-17.3-abs(3-i)*1.5,True)
    # Timber tension, breathing across the two nearest footfalls.
    for at,pan in [(29.89,-.28),(31.57,.57)]:
        t=time(.61)
        pitch=249+45*np.sin(7*t)+8*np.sin(87*t)
        v=TAU*np.cumsum(pitch)/SR
        env=smooth(t,0,.082)*(1-smooth(t,.08,.59))
        place(at,.42*np.sin(v)+.21*np.sin(v*3.0)+.2*wind(t,560,1500),-31,env,pan,.14)


def temple():
    # A chord voiced like a metallic struck bowl at the gate. Answered by
    # smaller pentatonic chimes, then a rising spectral call over the dragon.
    bell(19.21,40,-13.9,-.22,4.5)
    for at,note,side in [(20.42,71,.44),(21.03,76,.6),(22.22,74,-.49),
                         (28.82,64,.43),(29.73,71,-.39),(31.21,74,-.63)]:
        bell(at,note,-21,side,2.1,.72)
    t=time(4.86)
    ph=TAU*np.cumsum(f(47)+(f(66)-f(47))*smooth(t,.16,2.58)+4*np.sin(10*t))/SR
    breath=wind(t,236,2410)
    cry=(np.sin(ph)+.35*np.sin(2.006*ph)+.17*np.sin(2.972*ph)+.79*breath)
    env=smooth(t,0,1.27)*(1-smooth(t,1.67,4.4))
    place(33.37,cry,-25.7,env,.72*np.tanh((t-1.9)*1.56),.66)
    for note,pan,amp in [(35,.0,-15.5),(47,-.24,-20),(54,.23,-21),(62,.39,-20),(71,-.24,-19)]:
        bell(36,note,amp,pan,2.4,.4)


def room():
    # Real (zero-padded) convolution. No tail from the ending can wrap to
    # the opening. Short stereo reflections suggest high walls and wet glass.
    t=time(2.17)
    nfft=1<<(len(t)+N-1).bit_length()
    for i in range(2):
        send=reverb[i]+.29*reverb[1-i]
        ir=wind(t,165,5300)*smooth(t,.023,.084)*np.exp(-t*3.9)
        ir*=.67/np.linalg.norm(ir)
        for at,level in [(.063+i*.021,.36),(.117-i*.011,.28),(.224+i*.019,.12)]:
            ir[round(SR*at)]+=level
        world[i]+=np.fft.irfft(np.fft.rfft(send,nfft)*np.fft.rfft(ir,nfft),nfft)[:N]


def render():
    score()
    flyby(2.69,1,-23.2,True)
    flyby(7.38,-1,-19.5)
    for at,amt in [(4.8,-5),(9.6,0),(19.2,-3),(28.8,-7),(33.6,-1)]:
        transition(at,amt)
    undercarriage()
    ambience()
    temple()
    room()
    master=colour(music+world,28,17000)
    master*=smooth(T,0,.51)*(1-smooth(T,36.94,DURATION-.01))
    # Master to one fixed gain after EBU R128 metering so the quieter opening
    # and the curve into the temple remain intact. Leave AAC intersample room.
    args=['ffmpeg','-y','-hide_banner','-nostats','-ar',str(SR),'-ac','2',
          '-f','f32le','-i','-']
    raw=master.T.astype('<f4').tobytes()
    meter=['-af','ebur128=peak=true:framelog=quiet','-f','null','-']
    info=sp.run(args+meter,input=raw,stderr=sp.PIPE,check=True).stderr.decode()
    loud=float(re.findall(r'I:\s+(-?[.0-9]+) LUFS',info)[-1])
    peak=float(re.findall(r'Peak:\s+(-?[.0-9]+) dBFS',info)[-1])
    trim=min(-16.9-loud,-2.0-peak)
    sp.run(args+['-v','error','-af',f'volume={trim}dB','-c:a','pcm_s24le',str(out)],
           input=raw,check=True)
    print('Mix trim',round(trim,2),'dB')
    print('Two-bar shot RMS dBFS',*[round(20*math.log10(np.sqrt(np.mean(x*x)))+trim,1)
        for x in np.array_split(master,8,axis=1)])
    check=sp.run(['ffmpeg','-nostats','-i',str(out)]+meter,stderr=sp.PIPE,check=True)
    print(check.stderr.decode().split('Summary:')[-1].strip())


if __name__=='__main__':
    render()
