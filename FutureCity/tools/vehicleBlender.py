"""Build the original Veloce GT for Future City with Blender 5.2.
blender -b -t 4 --factory-startup --python tools/vehicleBlender.py
All design stations use metres: +Z forward, +Y up. Convert once to Blender Z-up.
"""
import bpy, math, struct, sys
from pathlib import Path
from math import sin, cos, pi, sqrt, atan2, exp
from mathutils import Vector

dest=Path(__file__).resolve().parents[1]/'Models'/'Vehicles'
dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
scene.world=bpy.data.worlds.new('Rainy evening')
scene.world.color=(.063,.075,.105)
TAU=2*pi
def lerp(a,b,t): return a+(b-a)*t
def mix(a,b,t): return tuple(lerp(x,y,t) for x,y in zip(a,b))
def clamp(a): return min(1,max(0,a))
def ease(a):
    x=clamp(a)
    return x*x*(3-2*x)
def sp(x,p): return math.copysign(abs(x)**p,x)
def axis(v): return (v[0],-v[2],v[1])
def rev(v): return (v[0],v[2],-v[1])
def lin(rgb):
    return tuple(pow(int(rgb[i:i+2],16)/255,2.2) for i in (0,2,4))
def gauss(v): return exp(-v*v)

# Surface groups carry the PBR and emission IDs consumed by vehiclePaint.js.
palette=[]
def mat(name,hx,kind=0,energy=0):
    m=bpy.data.materials.new(name)

    rgb=lin(hx)
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1.)
    m.diffuse_color=(*rgb,1.)
    shader.inputs['Roughness'].default_value={1:.193,2:.076,3:.56,4:.221,5:.588,6:.47,7:.25}.get(kind,.36)
    shader.inputs['Metallic'].default_value={1:.442,4:.83,6:.65,7:.28}.get(kind,.037)
    if kind==2:
        shader.inputs['Transmission Weight'].default_value=.82
        shader.inputs['IOR'].default_value=1.49
    if kind==1:
        shader.inputs['Coat Weight'].default_value=1.
        shader.inputs['Coat Roughness'].default_value=.087
    if energy:
        shader.inputs['Emission Color'].default_value=(*rgb,1.)
        shader.inputs['Emission Strength'].default_value=energy
    palette.append((m,hx,kind,energy))
    return len(palette)-1
paint=mat('Saffron metallic clearcoat','f87505',1)
glass=mat('Neutral solar glass','657782',2)
coal=mat('Ceramic black','11161d',0)
black=mat('Black weatherstripping','070a0f',3)
rubber=mat('Rain tyre compound','191c1f',5)
rim=mat('Machined aluminium','b6bbc1',4)
alloy=mat('Tungsten spoke','545d65',4)
rotor=mat('Ceramic disc','707377',4)
vent=mat('Black hexagonal mesh','36414c',6)
carbon=mat('Clear coated carbon fibre','252a2e',7)
leather=mat('Cognac nappa','613e30',3)
suede=mat('Anthracite alcantara','27252a',3)
red=mat('Vermilion calipers','bc2613')
lens=mat('Red light pipe','b41008',0,.41)
brake=mat('Stop LED','ff2902',0,8.4)
hot=mat('Copper core','ff690c',0,5.4)
white=mat('Matrix headlamp','ddf6ff',0,3.56)
strip=mat('Daylight blade','c4eeff',0,1.94)
amber=mat('Side marker','ff810d',0,1.85)
blue=mat('Instrument light','8ac5ff',0,1.12)
titanium=mat('Heat coloured titanium','a68a73',4)
mirror=mat('Cold mirror','7794a9',4)
plaque=mat('Titanium plate','bfc7c6',4,.19)

# Use named editable objects and ordinary quad strips. Only the packed web
# mesh is triangulated. Each parametric patch is one UV island.
groups={}
group='Tub'
axle=0.
def grid(rows,m,aim=None,reverse=False):
    key=(group,axle)
    if key not in groups:groups[key]=([],[],[],[])
    verts,faces,ids,uvs=groups[key]
    k=len(verts)
    h=len(rows);w=len(rows[0])
    if aim is not None:
        a=rows[h//2-1][w//2-1]; b=rows[h//2-1][w//2];c=rows[h//2][w//2-1]
        normal=(Vector(b)-Vector(a)).cross(Vector(c)-Vector(a))
        reverse=normal.dot(Vector(aim))<0
    for j,row in enumerate(rows):
        for i,p in enumerate(row):
            verts.append(axis(p));uvs.append((i/(w-1),j/(h-1)))
            if j and i:
                a=k+j*w+i
                face=(a-w-1,a-w,a,a-1)
                faces.append(face[::-1] if reverse else face);ids.append(m)
def surf(fn,n,r,m,aim):
    grid([[fn(i/n,j/r) for i in range(n+1)] for j in range(r+1)],m,aim)
def rail(pts,r,m,n=6):
    vec=list(map(Vector,pts));rows=[]
    up=Vector((0,1,0)) if abs((vec[1]-vec[0]).normalized().y)<.88 else Vector((1,0,0))
    for i,p in enumerate(vec):
        d=(vec[min(i+1,len(vec)-1)]-vec[max(0,i-1)]).normalized()
        side=d.cross(up).normalized();up=side.cross(d).normalized()
        radius=r[i] if isinstance(r,list) else r
        rows.append([tuple(p+radius*(up*cos(j*TAU/n)+side*sin(j*TAU/n))) for j in range(n+1)])
    grid(rows,m)
def line(fn,n,r,m,N=6):rail([fn(i/n) for i in range(n+1)],r,m,N)
def box(x,y,z,a,b,c,m):
    for k in range(3):
        for s in [-1,1]:
            pts=[]
            for t in [-1,1]:
                row=[]
                for u in [-1,1]:
                    v=[x,y,z];r=[a/2,b/2,c/2]
                    for i,side in enumerate((s,u,t)):
                        j=(i+k)%3;v[j]+=side*r[j]
                    row.append(v)
                pts.append(row)
            grid(pts,m,reverse=s<0)
def egg(x,y,z,a,b,c,m,n=12,r=6,p=.82):
    def point(u,v):
        I=TAU*u;J=pi*(v-.5)*.9998
        return x+a*sp(cos(I)*cos(J),p),y+b*sp(sin(J),p),z+c*sp(sin(I)*cos(J),p)
    surf(point,n,r,m,(-1,0,0))
def body_line(data,z):
    n=len(data);i=1
    while i<n-1 and data[i][0]<z:i+=1
    a,b=data[i-1],data[i];q=data[max(0,i-2)];r=data[min(n-1,i+1)]
    dz=b[0]-a[0];t=clamp((z-a[0])/dz);t2=t*t;t3=t2*t
    return tuple(lerp(x,y,t2*(3-2*t))+(y-Q)*dz/(b[0]-q[0])*(t3-2*t2+t)+(R-x)*dz/(r[0]-a[0])*(t3-t2) for x,y,Q,R in zip(a[1:],b[1:],q[1:],r[1:]))
def samples(a,b,num):return [lerp(a,b,i/num) for i in range(num+1)]

# Continuous side sections form pronounced wheel haunches and a drawn-in waist.
# z / half width / centreline / shoulder / door scallop / lower flange
stations=[
 (-2.337,.902,.823,.772,.014,.213),(-2.254,.976,.85,.797,.022,.169),
 (-2.046,1.022,.808,.832,.025,.137),(-1.598,1.035,.788,.899,.016,.119),
 (-1.225,1.024,.799,.863,.014,.118),(-.97,1.004,.782,.794,.049,.12),
 (-.712,.968,.771,.762,.083,.121),(-.21,.936,.742,.725,.074,.127),
 (.226,.937,.711,.701,.047,.126),(.637,.946,.69,.69,.018,.124),
 (.911,.972,.674,.725,.012,.121),(1.392,1.009,.631,.842,.009,.114),
 (1.665,1.002,.567,.812,.013,.109),(1.999,.965,.473,.676,.023,.11),
 (2.175,.921,.419,.522,.026,.133),(2.324,.808,.394,.393,.021,.181)]
AFT,FORE=stations[0][0],stations[-1][0]
hubs=(-1.427,1.428)
def profile(z):
    w,top,h,dent,bottom=body_line(stations,z)
    dist=min(abs(z-a) for a in hubs)
    R=.386
    floor=.352+sqrt(max(0,R*R-dist*dist)) if dist<=R else lerp(.352,bottom,ease((dist-R)/.037))
    gap=h-floor; ridge=ease((floor-.15)*6.2)
    # A little plan-view curvature through each bumper.
    t=ease((z-1.87)/.454); q=ease((-z-1.93)/.407)
    pts=[(0,top),(.216*w,top-.007),(.441*w,top-.021),(.542*w,top-.024+.024*t),
         (.587*w,top-.011),(.635*w,lerp(top,h,.28)),(.71*w,lerp(top,h,.71)),
         (.805*w,h+.004),(.869*w,h+.005),(.925*w,h-.009),(.965*w,h-.034*gap-.016),
         (.991*w,h-.08*gap-.019),(w,h-.152*gap),(w-.011,h-.183*gap),
         (w-.018-.11*dent,h-.262*gap),(w-.017-.55*dent,h-.498*gap),
         (w-.016-dent*(1-ridge),h-.716*gap),(w-.014-.76*dent*(1-ridge),h-.876*gap),
         (w-.019+.017*ridge,floor+.016),(w-.022+.017*ridge,floor+.004),(w-.042,floor)]
    cabin=ease((z+1.29)/.2)*ease((1.24-z)/.29)
    return [(x,y-cabin*.193*(1-ease((i-5)/3)),z+(.074*t-.047*q)*(1-(x/w)**2)-.109*t*(x/w)**6+.057*q*(x/w)**6) for i,(x,y) in enumerate(pts)]
def side(s,p):return (p[0]*s,p[1],p[2])
def pnt(s,z,i):
    r=profile(z);j=min(int(i),len(r)-2)
    return side(s,mix(r[j],r[j+1],i-j))
def build_body():
    global group
    group='01 • Body in white'
    box(0,.173,0,1.361,.106,4.469,black)
    shape=set(s[0] for s in stations)
    for a,b in zip(stations,stations[1:]):
        shape.update(samples(a[0],b[0],4 if high else 1))
    for a in hubs:
        n=34 if high else 12
        for i in range(n+1):shape.add(a+.386*cos(pi*i/n))
        for sign in (-1,1):
            for i in (0.406,0.425):shape.add(a+sign*i)
    sections=[profile(z) for z in sorted(shape)]
    for s in (-1,1):
        group='01 • Flank '+str(s)
        rows=[[side(s,p) for p in row] for row in sections]
        # Drop the centre pressing into a dark cockpit tub.
        grid([a[6:] for a in rows],paint,reverse=s>0)
        for i in range(len(rows)-1):
            grid([r[:7] for r in rows[i:i+2]],suede if -1.282<rows[i][0][2]<1.156 else paint,reverse=s>0)
        inner=[]
        for row in rows:
            x,y,z=row[-1]
            inner.append([(x,y,z),(x-.07*s,y+.005,z),(.684*s,y+.008,z),(.68*s,.135,z)])
        grid(inner,black,reverse=s>0)
        for a in hubs:
            arch=[r[19] for r in rows if abs(a-r[-1][2])<.409]
            rail(arch,.007,paint,5)
            rail([(x-.024*s,y-.004,z) for x,y,z in arch],.009,black,5)
        rail([pnt(s,z,4.46) for z in samples(.818,2.326,21)],.0028,coal,4)
        rail([pnt(s,z,12.93) for z in samples(-.991,1.02,21)],.0031,coal,4)
        # Slant the door shut-line into the side recess and the bottom skirt.
        for end in (-1,1):
            seam=[]
            for t in samples(0,1,18):
                z=(-.875+.285*t-.083*sin(t*pi)) if end<0 else (.77+.117*sin(t*pi)-.025*t)
                x,y,z=pnt(s,z,9+9*t)
                seam.append((x+.0008*s,y,z))
            rail(seam,.0034,black,5)
        rockers=[]
        for z in samples(-.998,1.011,22):
            w=profile(z)[18][0]
            rise=.129*(1-ease((z+1.)/.56))
            rockers.append([(s*(w-.047),.157+rise,z),(s*(w+.019),.126+rise*.47,z),
                            (s*(w+.045),.108+rise*.11,z),(s*(w+.039),.089,z),(s*.743,.093,z)])
        grid(rockers,carbon,reverse=s>0)
        rail([r[1] for r in rockers],.008,paint,5)
        # Side air duct curves around a real inner dark throat and vanes.
        duct=[]
        for t in samples(0,1,17 if high else 8):
            z=lerp(-1.02,-.173,t)
            x=.883+.113*(1-t)**2; h=.657-.396*t-.119*sin(t*pi); lo=.178+.083*t
            duct.append([(s*x,lo,z),(s*(x-.004),lerp(lo,h,.49),z),(s*(x+.004),h,z)])
        grid(duct,vent,(s,0,0))
        rail([r[2] for r in duct],.012,paint)
        rail([duct[0][0],duct[0][1],duct[0][2]],.018,carbon)
        rail([r[0] for r in duct],.014,carbon)
        rail([r[1] for r in duct],.007,alloy)
        x,y,z=pnt(s,-.581,13.67)
        egg(x+s*.004,y,z,.011,.017,.086,black)
        egg(x+s*.01,y+.002,z,.012,.01,.065,alloy)
        # Standing mirrors with separate smoked faces.
        rail([(s*.817,.699,.658),(s*.907,.76,.623),(s*.99,.8,.577)],.017,coal,7)
        egg(s*1.005,.815,.576,.113,.045,.084,carbon,16,8)
        egg(s*1.005,.838,.583,.11,.029,.084,paint,16,7)
        egg(s*1.005,.818,.512,.093,.028,.006,mirror)
        line(lambda t:(s*(.951+.138*t),.817,.653-.024*t),6,.004,strip,4)
    # Aft and front closing surfaces.
    for z in (AFT,FORE):
        row=profile(z);sgn=1 if z>0 else -1
        ext=[side(-1,p) for p in row[:0:-1]]+row
        chain=[(x*.979,.167,q-.049*sgn) for x,y,q in ext]
        grid([ext,chain],coal if z<0 else paint,(0,0,sgn))


def cabin():
    global group
    group='02 • Laminated screens'
    # Canopy width narrows towards the roof. Shallow rear glass sits between two
    # flying buttresses, leaving the rear deck, intake and spoiler in view.
    def edge(a,t):
        z=lerp(-1.235+.597*t,1.106-.842*t,a)
        x=lerp(.801,.582,t)+.018*sin(pi*t)+.048*sin(pi*a)
        low=lerp(.832,.682,a)+.021*sin(pi*a)
        y=lerp(low,1.105+.023*sin(pi*a)+a*.004,t)+.029*sin(pi*t)
        return x,y,z
    def wrap(a,u,v):
        x,y,z=edge(a,v)
        b=2*u-1
        return b*x,y+(.026+.021*v)*(1-b*b),z+(2*a-1)*(.139-.076*v)*(1-b*b)
    for a in (0,1):
        fn=lambda u,v:wrap(a,u,v)
        surf(fn,28 if high else 12,10 if high else 4,glass,(0,1,2*a-1))
        line(lambda u:fn(u,0),20,.022,black)
        line(lambda u:fn(u,1),20,.022,coal)
        if high and a:
            for s in (-1,1):
                line(lambda t:fn(.51+s*(.025+.425*t),.078+.016*sin(pi*t)),12,.007,black,5)
                line(lambda t:fn(.51+s*(.05+.23*t),.032+.055*t),7,.005,alloy,5)
    group='03 • Canopy and sills'
    def roof(u,v):
        x,y,z=mix(wrap(0,u,1.),wrap(1,u,1.),v)
        return x*(1+.068*sin(pi*v)),y+.025+.035*sin(pi*v),z
    surf(roof,24 if high else 12,13 if high else 5,paint,(0,1,0))
    surf(lambda u,v:tuple(a-(.022 if i==1 else 0) for i,a in enumerate(roof(u,v))),12,4,suede,(0,-1,0))
    for s in (-1,1):
        surf(lambda u,v:side(s,edge(u,v)),20 if high else 8,8 if high else 3,glass,(s,0,0))
        line(lambda t:side(s,edge(t,0)),24,.018,coal)
        line(lambda t:side(s,edge(t,1)),24,.028,paint)
        line(lambda t:side(s,edge(1,t)),17,.034,paint,9)
        line(lambda t:side(s,edge(.982,t)),17,.012,black)
        line(lambda t:side(s,edge(.273+.037*t,t)),8,.019,black)
        line(lambda t:side(s,edge(0,t)),21,.047,paint,8)
        # Fair each side window into the rising shoulder.
        def belt(t,j):
            p=side(s,edge(t,0));q=pnt(s,p[2],9)
            return mix(p,q,j)
        surf(belt,29 if high else 14,2,paint,(0,1,0))
        line(lambda t:belt(t,.185),21,.0062,alloy,5)
        rows=[]
        for t in samples(0,1,23 if high else 10):
            x,y,z=edge(0,t)
            h=.817+.323*ease(t)
            last=(-1.976+.64*t+.689*t*t)
            rows.append([(s*x,y,z),(s*(x-.049),y+.032,z-.027),
             (s*(x-.176),h+.017,last+.083),(s*(x-.218),h,last+.055),
             (s*(x-.226),h-.059,last+.038)])
        grid(rows,paint,(0,1,0))
        grid([[a[-1],(s*.422,.794,a[-1][2])] for a in rows],carbon,(-s,0,0))
        # Hidden hard edge of the rear window and engine bay.
        line(lambda t:side(s,edge(0,t)),15,.019,coal)
        rail([r[3] for r in rows],.008,coal)
        rail([r[2] for r in rows],.006,paint)
    group='04 • Induction cover'
    def lid(u,v):
        x=(2*u-1)*(.381+.214*v)
        return x,.86+.155*(1-v)**3+.024*abs(2*u-1),-.887-1.263*v
    surf(lid,14,12,carbon,(0,1,0))
    for j in range(7 if high else 5):
        q=.219+j*.103
        surf(lambda u,v:(lerp(-.381,.381,u),lid(u,q)[1]+.021*v+.008,lid(u,q)[2]-.064*v),
            8,2,alloy if j%3==1 else coal,(0,1,0))
    for s in (-1,1):
        line(lambda u:lid((s+1)/2,u),17,.012,rim,6)
        # Long raised deck nacelles over rear wheel arches.
        for i in range(3 if high else 1):
            pts=[pnt(s,z,6.77+i*.682) for z in samples(-2.074,-1.401,16)]
            rail([(x,y+.009,z) for x,y,z in pts],.007,coal)
    group='05 • Interior'
    box(0,.601,0,1.359,.046,2.263,suede)
    for s in [-1,1]:
        box(.712*s,.653,-.004,.099,.108,1.88,black)
        line(lambda t:side(s,edge(t,.014)),23,.009,carbon)
        surf(lambda u,v:mix(side(s,edge(u,1)),roof((s+1)*.5,u),v),18,2,paint,(s,1,0))
        line(lambda u:roof((s+1)*.5,u),16,.012,paint)
    egg(0,.688,.758,.723,.064,.28,suede,22,9,.506)
    rail([(-.68,.724,.582),(0,.756,.571),(.68,.724,.582)],.008,carbon)
    box(0,.766,.639,.351,.175,.056,black)
    box(0,.766,.605,.321,.145,.011,blue)
    if high:
        for i in range(6):box(.05,.812-i*.013,.598,.154,.005,.003,coal)
    box(0,1.026,.312,.247,.068,.052,coal)
    box(0,1.07,.331,.024,.079,.023,black)
    for s in (-1,1):
        egg(s*.38,.845,-.382,.21,.237,.112,suede,16,9,.57)
        egg(s*.38,.995,-.41,.133,.098,.083,leather,14,8,.66)
        for off in (-1,1):
            egg(s*.38+off*.15,.825,-.322,.065,.147,.132,leather)
        rail([(s*.56,.751,-.222),(s*.39,.907,-.239),(s*.274,1.022,-.351)],.018,carbon)
    if high:
        line(lambda u:(.394+.148*cos(u*TAU),.821+.14*sin(u*TAU),.435-.049*sin(u*TAU)),30,.016,coal)
        egg(.394,.745,.741,.191,.103,.151,black)
        line(lambda u:(.394+.128*cos(u*TAU),.75+.074*sin(u*TAU),.578),22,.0027,mirror)
        box(.394,.814,.417,.162,.07,.043,black)

def tail():
    global group
    group='06 • Rear valance'
    # Concave rear panel with a thick painted upper lip.
    def aft(x):return -2.388+.091*x*x+.024*x**6
    def panel(x,h):return x,h,aft(x)
    def along(y,w=.865,d=0,curve=0):
        return [(x,y+curve*x*x,aft(x)-d) for x in samples(-w,w,28 if high else 12)]
    grid([along(.28,.773,.009),along(.478,.911,.019),along(.697,.922,.035),
          along(.753,.904,.036),along(.783,.891,.015)],black,(0,0,-1))
    grid([along(.501,.782,.034),along(.747,.81,.043)],vent,(0,0,-1))
    if high:
        for j in range(5):
            rail(along(.533+.036*j,.733,.044),.0037,carbon,4)
    # Two buttress supports descend into the engine cover.
    for s in (-1,1):
        egg(.488*s,.819,-1.782,.078,.042,.366,coal,14,7,.558)
        egg(.446*s,.817,-2.109,.129,.047,.182,paint,14,7,.551)
        # Rounded corner return closes the gap behind the light pipe.
        egg(.834*s,.643,-2.286,.089,.114,.077,coal,16,9,.735)
    grid([along(.748,.885,.029),along(.756,.909,.049),along(.775,.908,.067),
          along(.817,.889,.068),along(.841,.859,.043),along(.851,.799,-.043),
          along(.828,.802,-.163)],paint,(0,0,-1))
    rail(along(.76,.878,.061),.0075,carbon)
    rail(along(.848,.795,.029),.0055,paint)
    # Engine deck folds into raised rear wing supports.
    for s in (-1,1):
        group='06 • Rear valance'
        surf(lambda u,v:mix(pnt(s,-2.196+.782*u,8),(.411*s,.859+.05*u,-2.196+.782*u),v),9,5,paint,(0,1,0))
        rows=[]
        for t in samples(0,1,19 if high else 8):
            x=.537+.411*t
            rows.append([(s*x,.79+.062*sin(t*pi),-2.349+.098*t*t),
                (s*x,.838+.082*sin(t*pi),-2.208+.067*t*t),
                (s*x,.864+.041*sin(t*pi),-1.83+.093*t*t),
                (s*x,.842+.034*sin(t*pi),-1.503+.081*t*t)])
        grid(rows,paint,(0,1,0))
        for i in (0,-1):
            edge=rows[i]
            grid([edge,[(x-.012*s,y-.069,z) for x,y,z in edge]],paint,(s*(1 if i else -1),0,0))
        # Vertical tail blades with small staggered optics.
        group='07 • Tail lighting'
        def blade(t,delta=0):
            x=.747+.082*t-.019*t*t+delta
            return s*x,.745-.193*t,aft(x)-.049
        line(lambda t:blade(t),10,.039,lens,8)
        for offset in [-.014,.014]:
            line(lambda t:(blade(t,offset)[0],blade(t,offset)[1],blade(t,offset)[2]-.026),
                 12 if high else 5,.013,brake,7)
        line(lambda t:(blade(t)[0],blade(t)[1],blade(t)[2]-.03),10,.013,hot,6)
        for j in (-1,0,1):
            x=s*(.318+j*.044)
            box(x,.672,aft(x)-.061,.026,.012,.011,strip if j==0 else mirror)
        # Twin exhausts are inset in tall trapezoidal diffuser cutouts.
        group='08 • Titanium and carbon diffuser'
        def surround(u,v):
            a=TAU*u
            x=.421+(.196-.021*v)*sp(cos(a),.432)
            y=.309+(.178-.02*v)*sp(sin(a),.498)
            x+=.032*(.342-y)
            return s*x,y,aft(x)-.015-.038*v
        surf(surround,26 if high else 14,2,carbon,(0,0,-1))
        line(lambda t:surround(t,1),26 if high else 14,.008,titanium)
        surf(lambda u,v:mix(surround(u,1),(s*.421,.31,-2.411),v*.996),24,2,black,(0,0,-1))
        def pipe(u,r,z):
            t=TAU*u
            return s*(.412+.088*r*sp(cos(t),.713)),.393+.054*r*sp(sin(t),.746),z
        profiles=[(.79,-2.364),(1.,-2.44),(.995,-2.456),(.881,-2.46),(.823,-2.441),(.767,-2.351)]
        for j,(a,b) in enumerate(zip(profiles,profiles[1:])):
            surf(lambda u,v:mix(pipe(u,*a),pipe(u,*b),v),18 if high else 12,1,
                 [alloy,titanium,rim,alloy,black][j],(0,0,-1) if j in (1,2) else (-s if j<2 else s,0,0))
        box(.419*s,.391,-2.424,.169,.118,.008,black)
        rail([(.363*s,.321,-2.428),(.353*s,.247,-2.423),(.429*s,.247,-2.415)],.009,alloy)
        rail([(.742*s,.434,-2.364),(.832*s,.432,-2.335),(.909*s,.456,-2.296)],.009,lens)
        for x in (.079,.151,.289,.491,.584,.719):
            box(x*s,.174,-2.297,.014,.139,.309,carbon)
    grid([along(.134,.693,.042),along(.153,.832,.037),along(.239,.908,.022),along(.332,.914,.013)],carbon,(0,0,-1))
    rail(along(.145,.76,.039),.006,alloy)
    group='09 • Registration'
    box(0,.484,-2.434,.382,.173,.035,coal)
    box(0,.484,-2.455,.367,.152,.008,alloy)
    box(0,.484,-2.463,.354,.123,.008,black)
    if high:
        letters=['111100110100100','111100100100111','000000000000000','111001111100111','111101111101111','100100111101111','111001001001001']
        for i,a in enumerate(letters):
            for j,p in enumerate(a):
                if p=='1':box((6-i*2-(j%3-1)*.51)*.022,.484-(j//3-2)*.017,-2.468,.0109,.016,.004,plaque)
    else:box(0,.484,-2.473,.29,.082,.005,plaque)
    rail([(-.037,.72,-2.441),(0,.697,-2.445),(.037,.72,-2.441)],.006,rim)
    box(0,.577,-2.452,.106,.003,.009,blue)
    box(0,.202,-2.441,.012,.184,.028,titanium)



def nose():
    global group
    group='10 • Nose and ducts'
    # Upper nose slopes down over a black splitter. Sample the same planform as
    # the outer shell so a moving highlight continues around each corner.
    def front(x):return 2.401-.104*x*x-.221*x**6
    def arc(w,y,d=0,dy=0):
        return [(x,y+dy*(x/w)**4,front(x)+d) for x in samples(-w,w,36 if high else 16)]
    grid([arc(.917,.117,.004,.038),arc(.907,.154,.022,.031),arc(.872,.382,.013,.068),
          arc(.837,.391,-.001,.058),arc(.722,.415,-.116,.021)],paint,(0,0,1))
    grid([arc(.888,.089,.046,.064),arc(.936,.102,.048,.064),arc(.962,.119,.019,.035),
          arc(.948,.157,-.222,-.029)],carbon,(0,0,1))
    rail(arc(.934,.107,.049,.059),.006,alloy,5)
    # Angular main opening and two brake ducts with rolled metal edges.
    def inlet(x,w,y,h,tilt,bend):
        def ring(u,f,z):
            a=TAU*u;v=sp(sin(a),.486);t=sp(cos(a),.432)
            x0=x+w*t*f*(1+v*tilt)+bend*v
            return x0,y+h*v*f+.007*t,front(x0)+z
        specs=[(1.21,-.021),(1.098,.04),(1.021,.053),(.985,.052),(.914,.036),(.885,.027)]
        n=34 if high else 18
        for i,(a,b) in enumerate(zip(specs,specs[1:])):
            surf(lambda u,v:mix(ring(u,*a),ring(u,*b),v),n,1,[paint,paint,carbon,black,carbon][i],(0,0,1))
        # Parameterize from the bottom up so the aperture shading stays stable.
        grid([[ring(t,f,.027) for t in samples(0,1,n)] for f in (1.,.61,.01)],vent,(0,0,1))
    inlet(0,.406,.247,.091,-.206,0)
    for s in (-1,1):
        inlet(s*.67,.166,.24,.083,-.051,s*.012)
        for j in range(3):
            line(lambda t:(s*(.538+.253*t),.199+j*.039+.018*t,front(.538+.253*t)+.04),
                 7,.0057,alloy,5)
        # Tapered channels sunk into the front panel.
        def fin(t,i=0):
            z=1.052+.893*t
            q=pnt(s,z,2.31+.672*t+.5*i)
            return q[0],q[1]+.003,q[2]
        line(lambda t:fin(t,.42),16,.0036,coal,4)
        surf(lambda u,v:fin(u,v*sin(pi*u)*.75),18,2,carbon,(0,1,0))
        # Piercing high-mounted lamps sweep back towards the wheel arches.
        group='11 • Laser projectors'
        def head(t):
            x=.428+.489*t
            y=.413+.038*t+.153*t**3
            return x,y,front(x)+.021-.169*t**3
        def band(t,height,depth):
            x,y,z=head(t)
            return s*(x+depth*t),y+height*(.912-.557*t),z+depth*(1.-.7*t)
        shape=[(-.071,-.076),(-.069,.0),(-.046,.011),(.039,.011),(.051,-.038),(.024,-.094)]
        rows=[[band(t,y,d) for t in samples(0,1,22 if high else 10)] for y,d in shape]
        grid(rows,coal,(s*.55,.3,1))
        # Rolled painted cheek blends the outer lamp into the wheel arch.
        def cheek(u,v):
            x,y,z=band(u,-.062,-.011)
            return x-s*.012*v,y-.118*v,z-.096*v-.012*v*v
        surf(cheek,18,3,paint,(s*.55,0,1))
        surf(lambda u,v:mix(band(u,.041,-.024),band(u,.019,-.094),v),20,3,paint,(0,1,0))
        for j in (0,1):
            grid([[band(j,h,d) for h,d in shape[:3]],[band(j,h,d) for h,d in reversed(shape[3:])]],coal,(s*(2*j-1),0,0))
        rail([band(0,-.066,-.066),band(0,-.058,.014),band(0,.029,.014),band(0,.041,-.071)],.006,carbon)
        line(lambda t:band(t,.031,.016),22,.0068,strip,6)
        line(lambda t:band(.16+.824*t,-.049,.015),15,.0045,blue,5)
        line(lambda t:band(.807+.19*t,-.026,.028),9,.005,amber)
        for j in range(4 if high else 2):
            u=.159+j*.121
            x,y,z=band(u,-.005,.022)
            egg(x,y,z,.026,.018,.017,alloy,10,6,.435)
            egg(x,y,z+.011,.017,.012,.012,white,8,4,.501)
        group='10 • Nose and ducts'
    rail([(-.031,.39,2.428),(0,.373,2.428),(.031,.39,2.428)],.005,rim)

def wheels():
    global group,axle
    for sign in (-1,1):
        for centre in hubs:
            group=('12 • Fore' if centre>0 else '13 • Aft')+(' left' if sign<0 else ' right')
            w=.991 if centre>0 else 1.014
            axle=centre
            def hub(d,r,t):
                return (sign*(w-d),.352+r*cos(t),centre+r*sin(t))
            def turn(data,m,n=None):
                n=n or (48 if high else 20)
                grid([[hub(x,r,a) for a in samples(0,TAU,n)] for x,r in data],m,reverse=sign>0)
            turn([(.006,.269),(.0,.292),(.003,.312),(.012,.332),(.028,.345),(.045,.352),
                (.247,.352),(.269,.341),(.284,.315),(.287,.262)],rubber)
            turn([(.008,.256),(.003,.264),(.002,.27),(.009,.273),(.181,.27)],alloy)
            turn([(.005,.253),(.002,.26),(.003,.264)],rim)
            turn([(.007,.284),(.004,.286),(.007,.289)],black)
            turn([(.179,.267),(.192,.263),(.196,.082),(.191,.01)],black)
            turn([(.077,.015),(.077,.215),(.088,.221),(.112,.219)],rotor,30 if high else 16)
            turn([(.062,.009),(.063,.114),(.074,.131),(.083,.144)],alloy,26 if high else 12)
            if high:
                for j in range(36):
                    a=TAU*j/36
                    for r in (.173,.198):
                        x,y,z=hub(.076,r,a+.37*r)
                        grid([[(x,y+.0043*cos(b),z+.0043*sin(b)) for b in samples(0,TAU,6)],
                              [(x,y+.0002*cos(b),z+.0002*sin(b)) for b in samples(0,TAU,6)]],black,(sign,0,0))
            # The disc and staggered Y-spokes turn. The painted caliper stays put.
            for i in range(5):
                a=TAU*i/5+.09
                for b in (-1,1):
                    path=[(.048,.045,.0,.227),(.041,.099,.004*b,.136),(.029,.134,.061*b,.071),
                          (.017,.2,.13*b+.068,.046),(.009,.256,.183*b+.078,.031)]
                    blade=[[hub(d,r,a+t+k*l) for k in (-1,.17,1)] for d,r,t,l in path]
                    for row in blade:
                        q=row[1];row[1]=(q[0]+.004*sign,q[1],q[2])
                    grid(blade,rim if b>0 else alloy,(sign,0,0))
                    for k in (0,2):
                        grid([[(x,y,z),(x-.031*sign,y,z)] for x,y,z in (r[k] for r in blade)],coal,reverse=(k==0)==(sign<0))
                if high:
                    x,y,z=hub(.021,.056,a+.53)
                    egg(x,y,z,.009,.011,.011,rim,6,4)
            turn([(.009,.003),(.009,.036),(.013,.047),(.035,.074),(.051,.075)],carbon,20)
            turn([(.008,.029),(.007,.033),(.011,.036)],rim,16)
            axle=0.
            x,y,z=hub(.093,.177,1.55 if centre<0 else -1.55)
            egg(x,y,z,.038,.108,.041,red,14 if high else 7,6,.516)
            if high:box(x+.037*sign,y,z,.008,.081,.006,plaque)
            box(sign*.716,.357,centre,.312,.061,.059,coal)
            # Fixed deep drum seals the inside of each housing.
            turn([(.279,.284),(.299,.263),(.301,.061)],black,16)

def build_mesh(name,offset):
    global groups
    out=[]
    coll=bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    for (name,hub),(coords,faces,ids,uvs) in groups.items():
        data=bpy.data.meshes.new(name);data.from_pydata(coords,[],faces);data.update()
        obj=bpy.data.objects.new(name,data);coll.objects.link(obj)
        obj['Axle (m)']=hub
        obj['Runtime forward axis']='local -Y'
        obj.location=offset
        for m,_,_,_ in palette:data.materials.append(m)
        data.polygons.foreach_set('material_index',ids)
        data.polygons.foreach_set('use_smooth',[True]*len(faces))
        uv=data.uv_layers.new(name='Panel UV')
        uv.data.foreach_set('uv',[v for l in data.loops for v in uvs[l.vertex_index]])
        data.calc_loop_triangles()
        out.append(obj)
    groups={}
    return out,coll

def save_bin(objects,name):
    # Two draw ranges share the position format. Keep glass separate so it can
    # use sorted transmission. Preserve split normals from the panel boundaries.
    surfaces=[([],[]),([],[])]
    for o in objects:
        data=o.data;hub=o['Axle (m)']
        lut={}
        for tri in data.loop_triangles:
            idx=tri.material_index
            verts,indices=surfaces[int(idx==glass)]
            if tri.area<1e-10:continue
            for l in tri.loops:
                vi=data.loops[l].vertex_index;key=(vi,idx)
                if key not in lut:
                    v=data.vertices[vi];n=rev(v.normal)
                    if sum(i*i for i in n)<.1:n=rev(tri.normal)
                    uv=data.uv_layers.active.data[l].uv
                    lut[key]=len(verts)
                    verts.append(struct.pack('<hhhbbbBbbBB',*[round(c*10000) for c in rev(v.co)],
                        *[round(max(-1,min(1,c))*127) for c in n],idx,round(hub/1.427),0,*[round(255*q) for q in uv]))
                indices.append(lut[key])
    with open(dest/(name+'.bin'),'wb') as f:
        f.write(struct.pack('<4sI',b'VGT1',len(palette)))
        for i,(m,hx,kind,energy) in enumerate(palette):
            rgb=bytes.fromhex('ffffff' if i==paint else hx)
            f.write(rgb+struct.pack('<Bf',kind,energy))
        for V,I in surfaces:
            f.write(struct.pack('<II',len(V),len(I)))
            f.write(b''.join(V));f.write(struct.pack('<'+('H' if len(V)<65536 else 'I')*len(I),*I))
            print(name,'vertices',len(V),'triangles',len(I)//3)
    print('Wrote',dest/(name+'.bin'))
for high in (True,False):
    build_body();cabin();tail();nose();wheels()
    objects,collection=build_mesh('Veloce GT • '+('hero' if high else 'traffic'),(0,0,0))
    save_bin(objects,'Veloce' if high else 'VeloceTraffic')
    if not high:
        # One corner is shared between four positions on the street saloon.
        # Aft wheel, brake and liner get separate motion flags in the file.
        save_bin([o for o in objects if o.name.startswith('13 • Aft right')],'SaloonWheel')
        collection.hide_render=True;collection.hide_viewport=True

def point_at(o,pos=(0,0,.56)):
    o.rotation_euler=(Vector(pos)-o.location).to_track_quat('-Z','Y').to_euler()
for i,(loc,color,watts,size) in enumerate([((-2,-3,4),(1,.84,.64),600,4),((2,-2,3),(.38,.66,1),710,3),
    ((3,3,3),(1,.27,.09),400,4),((-2,2,3),(.33,.65,1),540,3)]):
    ld=bpy.data.lights.new('Softbox '+str(i),type='AREA');ld.energy=watts;ld.color=color;ld.shape='RECTANGLE';ld.size=size;ld.size_y=.66
    o=bpy.data.objects.new(ld.name,ld);scene.collection.objects.link(o);o.location=loc;point_at(o)
cam=bpy.data.cameras.new('Vehicle camera');obj=bpy.data.objects.new('Vehicle camera',cam)
scene.collection.objects.link(obj);scene.camera=obj;cam.lens=58;obj.location=(4.975,7.77,2.71);point_at(obj)
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.cycles.use_denoising=True
scene.render.resolution_x=1120;scene.render.resolution_y=630;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Veloce.blend'),compress=True)
if '--proof' in sys.argv:
    for angle,location in [('rear',(4.43,7.69,2.38)),('front',(4.44,-7.61,1.79))]:
        obj.location=location;point_at(obj);scene.render.filepath=str(dest.parents[1]/'build'/('carTestStudio_'+angle+'.png'))
        bpy.ops.render.render(write_still=True)
