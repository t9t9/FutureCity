"""Build the walkable crowd in Blender. Run from FutureCity, see ../BUILD.md."""
import bpy, bmesh, math, struct, json, sys, os
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

base=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('CITY_CROWD_OUT',base/'Models'/'People'))
out.mkdir(parents=True,exist_ok=True)
props=Path(os.environ.get('MINT_PEOPLE',base/'build'/'props'))
draft='--draft' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=85
names=[
    # garment, GLB source, anatomical height, overall width correction,
    # ankle separation, arm seam, crotch height, toe centre in GLB space.
    ('Bomber','chinese-man-in-casual-clothes',1.787,.926,.124,.218,.399,-.064),
    ('Knit','chinese-woman-in-casual-clothes',1.67,.917,.083,.205,.416,-.063),
    ('Shell','man-in-raincoat',1.802,.912,.138,.24,.372,-.051),
    ('Denim','woman-with-shopping-bags',1.708,.943,.085,.197,.437,-.048),
    ('Frog','chinese-man-in-tang-suit',1.749,.927,.104,.221,.359,-.049),
    ('Trench','man-holding-umbrella',2.021,.985,.117,.208,.31,-.057)
]

def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)
def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True);bpy.context.view_layer.objects.active=obj
def clean(obj,kind,centre,crotch):
    me=obj.data
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000019)
    # A few scans have continuous fabric between the ankles. Cut a vertical
    # slit up to the crotch, then cap and rejoin the left and right hems.
    if kind in ('Knit','Denim','Frog'):
        lo,hi=min(v.co.z for v in bm.verts),max(v.co.z for v in bm.verts)
        threshold=lo+(hi-lo)*crotch
        across=[e for e in bm.edges if max(v.co.z for v in e.verts)<threshold and
                (e.verts[0].co.x-centre)*(e.verts[1].co.x-centre)<0]
        if across:
            bmesh.ops.delete(bm,geom=across,context='EDGES')
            edges=[e for e in bm.edges if e.is_boundary and all(abs(v.co.x-centre)<.06 and v.co.z<threshold+.05 for v in e.verts)]
            if edges:
                bmesh.ops.holes_fill(bm,edges=edges,sides=0)
    if kind=='Knit':
        # The front and back of the right cuff meet at a tiny joined bridge.
        # After splitting it, add a ruled fabric panel across its inside rim.
        rim=[e for e in bm.edges if e.is_boundary and max(v.co.z for v in e.verts)<-.62]
        if rim:
            layer=bm.loops.layers.uv.active
            verts=list({v for e in rim for v in e.verts})
            centre=bm.verts.new(sum((v.co for v in verts),Vector((0,0,0)))/len(verts))
            centre.co.x-=.012
            for e in rim:
                u,v=e.link_loops[0].vert,e.link_loops[0].link_loop_next.vert
                face=bm.faces.new((v,u,centre))
                for loop in face.loops:
                    # Sample a single unbroken denim island for the inner lining.
                    donor=min(verts,key=lambda a:abs(a.co.z+.741)+abs(a.co.y+.01))
                    loop[layer].uv=donor.link_loops[0][layer].uv
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.normal_update();bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    me.update()
def fit(obj,kind,height,width,ankle,seam,crotch,toes):
    me=obj.data
    centre=.028 if kind=='Trench' else 0.
    clean(obj,kind,centre,crotch)
    lower=min(v.co.z for v in me.vertices)
    rawHeight=max(v.co.z for v in me.vertices)-lower
    scale=height/rawHeight
    weights=[obj.vertex_groups.new(name=name) for name in ('Arm L','Arm R','Leg L','Leg R','Garment','Shade')]
    def damp(a,b,x):return 1-smooth(a,b,x)
    for v in me.vertices:
        x,y,z=v.co; x-=centre; h=(z-lower)/rawHeight
        X=abs(x);s=1 if x>0 else -1
        # Below the sleeve seam the forearms must swing independently of the
        # waistband. Bag handles and fingers inherit the same shoulder group.
        leftLimit=seam-.021*smooth(.54,.749,h)
        sleeve=smooth(leftLimit-.018,leftLimit+.022,X)*smooth(.392,.426,h)*damp(.661,.797,h)
        if kind=='Denim' and h<.474:
            # The shopping bags must follow the hands all the way to their
            # lowest folded corner, rather than picking up the knee weights.
            sleeve=smooth(.165,.184,X) if h<.352 else smooth(.183,.221,X)
        if kind=='Frog':sleeve=0.
        if kind=='Trench':
            sleeve=smooth(.171,.199,x)*smooth(.358,.398,h)*damp(.55,.701,h)
        if kind=='Knit':
            sleeve=smooth(.212,.242,X)*smooth(.375,.42,h)*damp(.622,.79,h)
        leg=damp(crotch-.071,crotch+.091,h)*(1-sleeve)
        boundary=1-smooth(crotch-.111,crotch-.018,h)*(1-smooth(.004,.045,abs(x)))
        leg*=boundary
        if kind=='Trench':
            leg=damp(.231,.316,h)*damp(.163,.193,X)
        if kind=='Knit':
            leg*=damp(.115,.198,X)*smooth(.31,.433,h)+(1-smooth(.31,.433,h))
        shirt=smooth(.461,.478,h)*damp(.827,.858,h)
        if kind=='Shell':shirt=smooth(.397,.421,h)*damp(.861,.89,h)
        if kind=='Frog':shirt=smooth(.407,.431,h)*damp(.835,.861,h)
        if kind=='Knit':shirt*=1-smooth(.613,.759,h)*smooth(.018,.087,-y)*damp(-.04,.06,x)
        if kind=='Trench':
            shirt=max(smooth(.253,.28,h)*damp(.772,.806,h),smooth(.823,.875,h)*smooth(.12,.22,X))
        if kind=='Denim':shirt=smooth(.504,.559,h)*damp(.778,.836,h)
        # Reduce stance width and shoulder span. Preserve wrists and original heel offsets.
        x=x*width*scale
        x+=s*(.085-ankle*scale*width)*damp(.056,.439,h)*(1-sleeve)
        x-=s*sleeve*(.018 if kind not in ('Knit','Denim','Trench') else .006)*damp(.586,.756,h)
        y=-( -y-toes*damp(.079,.431,h))*scale
        z=h*height
        # Each glove, shoe and head follows its anatomical pivot, independent
        # of style. Narrow the jaw and soften the temple-to-hair transition.
        if kind!='Trench':
            t=smooth(.86,.919,h)
            x*=1-.052*t
            z-=.014*smooth(.858,.992,h)
            y-=.018*smooth(.47,.977,h)
        if kind=='Frog':z-=.017*smooth(.68,.845,h)
        if kind=='Trench' and h>.802:
            # Raise and broaden the canopy outside the head and ease the crown.
            wt=smooth(.152,.208,math.hypot(x,y+.013))*smooth(.77,.849,h)
            wt=max(wt,smooth(.931,.944,h))
            # Keep a distinct air gap above the crown of the carrier's head.
            if not draft:z-=.053*smooth(.844,.931,h)*(1.-wt)
            x*=1+.051*wt; y*=1+.051*wt; z+=(.037 if draft else .101)*wt
        if not draft:
            # Tailored clothing: gentle forward lean and compressed folds at
            # loaded elbows, sleeve cuffs and the knee, plus a heavier boot toe.
            y-=.028*smooth(.46,.863,h)
            if kind not in ('Frog','Trench'):
                z-=.018*smooth(.094,.213,abs(x))*smooth(.56,.746,h)*damp(.78,.863,h)
                y-=.017*sleeve*damp(.407,.617,h)
            if kind=='Denim': x+=s*sleeve*.009
            if kind=='Knit': x+=s*.009*damp(.042,.221,h)
            if kind=='Trench':
                # Lengthen the upper shaft and keep its centreline inside the grip.
                if x<-.055 and h>.76 and h<.837 and y<-.112: z+=.047*smooth(.76,.84,h)
                x*=1-.044*smooth(.784,.814,h)*damp(.853,.917,h)
            crease=math.exp(-((h-.261)/.045)**2)+.67*math.exp(-((h-.092)/.029)**2)
            crease*=leg
            crease+=.71*sleeve*math.exp(-((h-.600)/.047)**2)
            ripple=.0029*crease*math.sin(247*h+31*x+29*y)
            y+=ripple;x+=ripple*.49
            if h<.023:z=max(0,z-.005*damp(.012,.023,h))
        v.co=x,y,z
        for group,value in zip(weights,[sleeve if s<0 else 0,sleeve if s>0 else 0,
                                        leg if s<0 else 0,leg if s>0 else 0,shirt,
                                        .82+.18*smooth(.035,.74,h)]):
            if value>.001:group.add([v.index],value,'REPLACE')
    me.update()
    me.validate(verbose=True)
    obj['Height m']=height;obj['Source model']=kind
    if not draft:details(obj,kind)

def details(obj,kind):
    """Model the strap, adjusters, protective piping and wet hood cords."""
    props=[]
    # Use the garment surface itself as a dress form for the edging.
    shell=BVHTree.FromPolygons([tuple(v.co) for v in obj.data.vertices],[p.vertices[:] for p in obj.data.polygons])
    def surface(x,y,back=False,offset=.005):
        d=-1 if back else 1
        hit=shell.ray_cast((x,-.34*d,y),(0,d,0),.85)[0]
        if hit:return x,y,-hit.y+offset*d
        return x,y,0.
    def part(ob,code):
        ob.data.materials.append(materials3d[code])
        tag=ob.vertex_groups.new(name='Hardware'+str(code))
        tag.add([v.index for v in ob.data.vertices],1.,'REPLACE')
        props.append(ob)
    def box(name,center,diam,bevel,code):
        x,y,z=center
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
        ob=bpy.context.object;ob.name=name;ob.dimensions=diam[0],diam[2],diam[1]
        bpy.ops.object.transform_apply(location=True,scale=True,rotation=True)
        mod=ob.modifiers.new('Rolled edge','BEVEL')
        mod.width=bevel;mod.segments=4;mod.harden_normals=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        part(ob,code)
    def cord(name,points,r,code,n=6,flat=1):
        rows=[];faces=[]
        p=[Vector((a,-c,b)) for a,b,c in points]
        last=Vector((1,0,0))
        for j,point in enumerate(p):
            axis=(p[min(j+1,len(p)-1)]-p[max(0,j-1)]).normalized()
            if abs(axis.dot(last))>.98:last=Vector((0,1,0))
            last=(last-axis*last.dot(axis)).normalized()
            inward=axis.cross(last)
            for k in range(n):
                a=2*math.pi*k/n
                rows.append(point+r*math.cos(a)*last+r*math.sin(a)*flat*inward)
                if j>0:
                    s=(j-1)*n+k;t=(j-1)*n+(k+1)%n
                    faces.append((s,t,t+n,s+n))
        me=bpy.data.meshes.new(name)
        me.from_pydata(rows,[],faces);me.update()
        for poly in me.polygons:poly.use_smooth=True
        uv=me.uv_layers.new()
        for loop in me.loops:uv.data[loop.index].uv=(loop.vertex_index%n/n,(loop.vertex_index//n)/len(p))
        ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);part(ob,code)
    if kind=='Bomber':
        # Thin ballistic nylon camera pack with twin shoulder belts and an
        # exposed waterproof upper zip. The nearest belt stitches follow the mesh.
        box('Satchel shell',(0,1.156,-.205),(.307,.411,.138),.046,1)
        box('Satchel pocket',(0,1.086,-.272),(.252,.178,.064),.023,2)
        box('Pocket zip',(0,1.129,-.305),(.207,.006,.006),.002,3)
        box('Reflective webbing',(.026,1.224,-.276),(.134,.013,.008),.003,4)
        box('Pull tab',(-.083,1.115,-.312),(.012,.036,.005),.002,3)
        for side in (-1,1):
            pts=[surface(side*x,y,False,.009) for x,y in [(.153,1.055),(.148,1.097),(.13,1.173),(.118,1.239),(.115,1.306),(.119,1.359),(.122,1.392),(.124,1.424),(.125,1.45),(.126,1.473),(.123,1.486)]]
            pts += [(side*.123,1.5,.025),(side*.122,1.499,-.059),surface(side*.12,1.471,True,.012),surface(side*.119,1.431,True,.012),surface(side*.116,1.389,True,.012),(side*.113,1.329,-.192)]
            cord('Harness',pts,.024,2,10,.32)
            a,b,c=pts[4]
            box('Buckle',(a,b,c+.008),(.048,.036,.012),.005,3)
            box('Strap tongue',(a,b,c+.015),(.029,.024,.005),.002,1)
            cord('Waist strap',[pts[0],(side*.164,1.059,.061),(side*.176,1.064,-.026),(side*.169,1.073,-.118),(side*.133,1.083,-.205)],.016,1)
    if kind=='Shell':
        for side in (-1,1):
            pts=[surface(side*x,y,False,.007) for x,y in [(.083,1.492),(.088,1.454),(.079,1.418),(.074,1.369),(.079,1.334),(.086,1.311)]]
            cord('Hood cord',pts,.003,2)
            a,b,c=pts[-1]
            box('Drawcord aglet',(a,b,c),(.008,.024,.009),.003,3)
            seam=[surface(side*(.146-.041*u/9),.874+.114*u/9,False,.004) for u in range(10)]
            cord('Pocket binding',seam,.006,1)
        box('Transit ID',surface(0,1.32,True,.002),(.125,.017,.008),.003,4)
        cord('Taped zip',[surface(.002,.789+u*.033,False,.003) for u in range(22)],.003,1)
    if kind=='Knit':
        # A knitted watch cap has a rolled double edge. In the game a stable
        # per-person wardrobe seed selects the cap or uncovered hairstyle.
        rows=[(1.542,.094,.110),(1.548,.103,.121),(1.599,.105,.118),
              (1.604,.103,.116),(1.606,.097,.112),(1.65,.095,.1),
              (1.683,.076,.081),(1.705,.048,.053),(1.712,.016,.021),
              (1.712,.002,.002)]
        pts=[];faces=[]
        for j,(y,w,d) in enumerate(rows):
            for k in range(32):
                a=k*math.pi/16.
                ripple=.0018*math.cos(a*16.)
                pts.append(((w+ripple)*math.sin(a),-.049-(d+ripple)*math.cos(a),y+.012*math.cos(a)))
                if j:
                    u=(j-1)*32+k;v=(j-1)*32+(k+1)%32
                    faces.append((u,v,v+32,u+32))
        me=bpy.data.meshes.new('Rib knit')
        me.from_pydata(pts,[],faces);me.update()
        uv=me.uv_layers.new()
        for loop in me.loops:uv.data[loop.index].uv=(loop.vertex_index%32/32,(loop.vertex_index//32)/len(rows))
        for poly in me.polygons:poly.use_smooth=True
        ob=bpy.data.objects.new('Watch cap',me);bpy.context.collection.objects.link(ob);part(ob,1)
    if kind=='Trench':
        # Tailored yoke on the cape, fixed by the central press stud.
        pts=[surface(x*.011,1.255+.045*abs(x/12),True,.005) for x in range(-12,13)]
        cord('Storm flap',pts,.0037,1)
        a,b,c=pts[12]
        box('Vent snap',(a,b,c-.004),(.018,.018,.011),.005,3)
    if props:
        activate(obj)
        for ob in props:ob.select_set(True)
        bpy.ops.object.join()
        obj.data.update()

materials3d={}
for k,color in enumerate([(.008,.016,.027),(.027,.037,.040),(.25,.28,.29),(.53,.86,.88)],1):
    mat=bpy.data.materials.new('Trims '+str(k));mat.diffuse_color=(*color,1);mat.roughness=.43;mat.metallic=.54 if k==3 else .044
    mat.use_nodes=True
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=.47
    bs.inputs['Metallic'].default_value=.55 if k==3 else .033
    materials3d[k]=mat
def materials(src,kind):
    # Keep the original sRGB albedo alongside a filtered tangent normal and
    # a reduced roughness texture. Blender retains full original maps.
    b=src.read_bytes()
    j=json.loads(b[20:20+int.from_bytes(b[12:16],'little')])
    start=28+int.from_bytes(b[12:16],'little')
    for i,suffix in enumerate(['Color','Rough','Normal']):
        a=j['bufferViews'][j['images'][j['textures'][i]['source']]['bufferView']]
        pos=start+a.get('byteOffset',0)
        p=out/(kind+suffix+'.jpg')
        p.write_bytes(b[pos:pos+a['byteLength']])
        if i>0:
            im=bpy.data.images.load(str(p),check_existing=False)
            side=512 if i==1 else 1024
            im.colorspace_settings.name='Non-Color'
            im.scale(side,side)
            im.file_format='JPEG'
            im.save()
            bpy.data.images.remove(im)
def export(obj,p):
    me=obj.data;me.calc_loop_triangles()
    uv=me.uv_layers.active.data
    vis={};points=[];indices=[]
    for triangle in me.loop_triangles:
        for li in triangle.loops:
            v=me.vertices[me.loops[li].vertex_index]
            u,w=uv[li].uv; uu,vv=round(u*65535),round(w*65535)
            key=(v.index,max(0,min(65535,uu)),max(0,min(65535,vv)))
            k=vis.get(key)
            if k is None:
                k=vis[key]=len(points)
                x,y,z=v.co; nx,ny,nz=v.normal
                attr=[0.]*6
                for g in v.groups:
                    if g.group<6:attr[g.group]=g.weight
                    else:attr[4]=-(g.group-5)*.25
                data=struct.pack('<3h3b3b2H',*map(lambda a:round(a*13500),(x,z,-y)),
                    *map(lambda a:max(-127,min(127,round(a*127))),(nx,nz,-ny,attr[1]-attr[0],attr[3]-attr[2],attr[4])),key[1],key[2])
                points.append(data)
            indices.append(k)
    assert len(points)<65535 and len(indices)%3==0
    p.write_bytes(struct.pack('<II',len(points),len(indices))+b''.join(points)+struct.pack('<%dH'%len(indices),*indices))
    print(p.name,'v',len(points),'f',len(indices)//3,flush=True)
def lod(obj,kind):
    activate(obj)
    m=obj.modifiers.new('Street LOD','DECIMATE');m.ratio=.194
    m.use_collapse_triangulate=True
    mesh=bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    short=bpy.data.objects.new('LOD 1',mesh)
    export(short,out/(kind+'Street.bin'))
    bpy.data.objects.remove(short);bpy.data.meshes.remove(mesh);obj.modifiers.remove(m)
def look(obj,goal):
    obj.rotation_euler=(Vector(goal)-obj.location).to_track_quat('-Z','Y').to_euler()
def studio():
    bpy.ops.object.camera_add(location=(.95,-7.8,1.66))
    scene.camera=bpy.context.object
    scene.camera.data.type='ORTHO';scene.camera.data.ortho_scale=6.1;look(scene.camera,(0,0,1))
    for x,y,z,energy,color in [(-3,-4,4,410,(1,.68,.49)),(4,-3,3,225,(.54,.78,1)),(.4,2,3,530,(.31,.83,1))]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        light=bpy.context.object;light.data.energy=energy;light.data.color=color
        light.data.shape='DISK';light.data.size=3;look(light,(0,0,1))
    scene.world=bpy.data.worlds.new('City evening')
    scene.world.color=(.041,.056,.082)
    scene.render.engine='BLENDER_EEVEE'
    scene.render.resolution_x=1850;scene.render.resolution_y=730;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(out/('Study.png' if draft else 'Lineup.png'))
    scene.eevee.taa_render_samples=12
    bpy.ops.render.render(write_still=True)

for i,(kind,name,*params) in enumerate(names):
    src=props/(name+'.glb')
    bpy.ops.import_scene.gltf(filepath=str(src))
    obj=bpy.context.selected_objects[0];obj.name=kind;obj.data.name=kind+' / full'
    fit(obj,kind,*params)
    materials(src,kind)
    export(obj,out/(kind+'.bin'))
    lod(obj,kind)
    obj.location.x=(i-2.5)*.971
    obj['CC0']='https://mint.gg/free-3d-models/'+name
studio()
if not draft:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'NightMarket.blend'),compress=True)
