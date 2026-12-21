"""Blender 5.2. Dimensions in metres, x = along wall, y = vertical, z = street.
Run from FutureCity with blender -b --factory-startup -P Models/Architecture/build.py
"""
import bpy, bmesh, math, os, struct
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
objects={}
colors={}
def mat(label,hexcode,metal=.5,rough=.37,emission=0.):
    c=tuple(pow(int(hexcode[j:j+2],16)/255,2.2) for j in [0,2,4])
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=(*c,1)
        p.inputs['Emission Strength'].default_value=emission
    m.diffuse_color=(*c,1)
    colors[m.name]=(c,metal,rough,emission)
    return m
slab=mat('Acid etched precast','8D939A',.04,.71)
enamel=mat('Painted galvanised steel','485969',.34,.42)
edge=mat('Anodised aluminium','A1B1BC',.86,.32)
body=mat('Pearl grey compressor','BFBEB3',.45,.46)
copper=mat('Old copper','94634C',.63,.38)
drain=mat('Drain iron','192432',.72,.42)
dark=mat('Air return','0B131B',.14,.89)
yellow=mat('Hazard marking','D98938',.15,.61)
strip=mat('Warm strip light','FFCA82',.03,.36,3.6)
ice=mat('Lift indicator','73DEFF',.03,.22,2.4)
leaf=mat('Shrub','395843',.0,.9)
wood=mat('Wet red cedar','713932',.02,.43)
def begin(name):
    global current
    current=bpy.data.collections.new(name)
    S.collection.children.link(current)
    objects[name]=[]
def at(x,y,z):return Vector((x,-z,y))
def finish(name,bm,where,m,b=0):
    if b:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=b,segments=2 if b>.041 else 1,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    ob=bpy.data.objects.new(name,me)
    current.objects.link(ob)
    ob.location=where
    objects[current.name].append(ob)
    # Physical, metre-scale box UVs. Do not stretch the concrete at the nose.
    uv=me.uv_layers.new(name='Surface metres')
    for p in me.polygons:
        major=max(range(3),key=lambda i:abs(p.normal[i]))
        a,b=((1,2),(0,2),(0,1))[major]
        for l in p.loop_indices:
            v=me.vertices[me.loops[l].vertex_index].co+where
            uv.data[l].uv=(v[a]/4,v[b]/4)
    return ob
def box(name,x,y,z,w,h,d,m,b=0,tilt=0):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        v.co.x*=w;v.co.y*=d;v.co.z*=h
    ob=finish(name,bm,at(x,y,z),m,b)
    ob.rotation_euler[0]=tilt
    return ob
def bar(name,u,v,r,m,sides=8):
    a,c=at(*u),at(*v)
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=sides,radius1=r,radius2=r,depth=(c-a).length)
    ob=finish(name,bm,(a+c)*.5,m)
    ob.rotation_mode='QUATERNION'
    ob.rotation_quaternion=(c-a).to_track_quat('Z','Y')
    for poly in ob.data.polygons:
        if len(poly.vertices)==4:poly.use_smooth=True
    return ob

begin('Recessed loggia')
box('Precast tray',0,0,.77,5.94,.284,1.76,slab,.052)
box('Steel nose',0,.086,1.65,5.93,.123,.117,enamel,.021)
box('Rain channel',0,-.14,1.54,5.82,.072,.073,drain,.009)
for u in [-2.89,-1.46,0,1.46,2.89]:
    box('Post base',u,.18,1.588,.145,.11,.149,edge,.012)
    box('Post',u,.669,1.588,.056,1.03,.064,edge)
for u in [-2.89,2.89]:
    bar('Handrail return',(u,1.177,.01),(u,1.177,1.57),.043,edge)
    box('Side screen',u,.627,.78,.045,.82,1.52,enamel,.009)
    bar('Cantilever brace',(u,-.159,1.45),(u,-.954,.0),.068,enamel)
    box('Cast attachment',u,-.817,.058,.155,.405,.102,edge,.019)
bar('Handrail',(-2.92,1.18,1.588),(2.92,1.18,1.588),.044,edge,12)
for y in [.246,.782,.939]:
    box('Horizontal rail',0,y,1.588,5.84,.034,.038,edge)
for i in range(4):
    x=1.45*(i-1.5)
    box('Louvred screen',x,.491,1.58,1.381,.45,.052,enamel,.009)
    for j in range(4):
        box('Rain blade',x,.346+j*.087,1.614,1.302,.037,.081,drain,0,-.29)
box('Lamp housing',0,-.159,1.13,1.898,.089,.22,drain,.016)
box('Diffuser',0,-.209,1.14,1.71,.027,.126,strip)
for j in [-1,1]:
    box('Planter',2.13*j,.41,1.108,1.25,.5,.54,slab,.033)
    box('Soil',2.13*j,.663,1.108,1.166,.038,.487,dark)
    for i in range(6):
        o=box('Broad leaves',2.13*j+sin(i*8.5)*.408,.741+.041*sin(i),1.098+.155*cos(i*3.11),.169,.311+.27*abs(sin(i*22)),.144,leaf,.056)
        o.rotation_euler[1]=cos(i*1.92)*.82

begin('Roof heat exchanger')
box('Case',0,.55,.426,1.68,1.024,.681,body,.045)
box('Insulated joint',.287,.55,.769,.016,.953,.01,drain)
box('Intake',-.304,.547,.78,.962,.901,.032,dark,.011)
for i in range(9):box('Slot',.537,.261+i*.053,.783,.324,.023,.036,drain)
box('Nameplate',.524,.893,.786,.33,.081,.028,enamel)
box('Status',.432,.885,.803,.069,.04,.021,ice)
for j in [0,1]:
    x=j*1.151-.552
    box('Mount',x,.025,.398,.114,.061,.809,enamel,.01)
    bar('Tieback',(x,-.046,.69),(x,-.491,.072),.035,edge)
for n in range(7):
    a=2*pi*n/7
    o=box('Impeller',-.308+.226*cos(a),.55+.226*sin(a),.817,.303,.133,.031,enamel,.014)
    o.rotation_euler[1]=-a+.33
bar('Rotor',(-.308,.55,.808),(-.308,.55,.889),.102,edge,16)
for r in [.403,.362,.242]:
    for i in range(16):
        def side(j):
            a=2*pi*j/16
            return (-.308+r*cos(a),.55+r*sin(a),.863)
        bar('Guard',side(i),side(i+1),.014 if r>.4 else .009,edge,5)
for a in [0,pi/4,pi/2,3*pi/4]:
    bar('Cross brace',(-.308-.4*cos(a),.55-.4*sin(a),.877),(-.308+.4*cos(a),.55+.4*sin(a),.877),.008,edge,5)
for j in range(2):
    y=.39+j*.219
    a=[(.76,y,.41),(.982,y,.41),(1.038,y-.077,.41),(1.038,y-.12,.192),(1.038,y-.132,-.041)]
    for u,v in zip(a,a[1:]):bar('Condenser pipe',u,v,.043-.018*j,[copper,drain][j])

begin('Service spine')
box('Spandrel',0,1.5,.112,1.01,2.998,.32,enamel,.034)
for j in [-1,1]:
    box('Expansion seam',.467*j,1.5,.307,.048,2.99,.112,edge)
    bar('Feed pipe',(.29*j,0,.389),(.29*j,3,.389),.068,edge)
    bar('Coupler',(.29*j,.582,.389),(.29*j,.822,.389),.089,drain)
box('Recess',0,1.49,.312,.362,2.95,.118,dark)
for k in range(17):box('Louvre',0,.092+k*.175,.423,.355,.056,.18,enamel,0,-.39)
box('Caution',0,2.6,.499,.34,.11,.068,yellow)
begin('Cedar rail')
box('Post',0,.518,0,.161,1.474,.163,wood,.016)
box('Top cap',0,1.296,0,.263,.114,.266,copper,.024)
box('Gold band',0,1.185,0,.199,.052,.201,copper,.012)
box('Iron joint',0,.231,0,.179,.34,.196,drain,.011)
for j in [-1,1]:
    bar('Rivet',(0,.247,0),(0,.247,.114*j),.033,copper)
bar('Finial',(0,1.318,0),(0,1.444,0),.071,copper,12)

# Layout for inspection in Blender. Export in module coordinates before layout.
bpy.context.view_layer.update()
out=bytearray()
for idx,(name,items) in enumerate(objects.items()):
    verts={};indices=[]
    for ob in items:
        me=ob.data;me.calc_loop_triangles()
        color,metal,rough,emit=colors[me.materials[0].name]
        M=ob.matrix_world
        for tri in me.loop_triangles:
            for li in tri.loops:
                v=M@me.vertices[me.loops[li].vertex_index].co
                n=M.to_3x3()@me.corner_normals[li].vector
                uv=me.uv_layers.active.data[li].uv
                rec=struct.pack('<5f3b6Bx',v.x,v.z,-v.y,uv.x,uv.y,*[round(127*w) for w in (n.x,n.z,-n.y)],*[round(255*w**.5) for w in color],round(metal*255),round(rough*255),round(emit*32))
                indices.append(verts.setdefault(rec,len(verts)))
    print(name,len(verts),len(indices)//3)
    out+=struct.pack('<II',len(verts),len(indices))
    out+=b''.join(verts.keys())+struct.pack('<%dH'%len(indices),*indices)
    if len(indices)%2:out+=bytes(2)
    for ob in items:ob.location.x+=[0,4.43,6.602,8.023][idx]
(root/'modules.bin').write_bytes(out)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Balconies.blend'),compress=True)
