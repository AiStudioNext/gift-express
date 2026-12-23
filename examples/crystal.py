from pathlib import Path
from struct import pack
from math import cos,sin,pi
import json
root=Path(__file__).resolve().parent
attrs=[];views=[];meshes=[];mats=[];nodes=[];b=bytearray()
def gem(sections,sides,emit,roughness,translation):
 verts=[];tris=[]
 for y,r in sections:
  for i in range(sides):
   theta=(i+.5)*2*pi/sides
   verts.append((r*cos(theta),y,r*sin(theta)))
 for i in range(len(sections)-1):
  for j in range(sides):
   a=i*sides+j;d=i*sides+(j+1)%sides;u=a+sides;v=d+sides
   tris.extend((verts[k] for k in [a,u,d,d,u,v]))
 n=len(views)
 data=b''.join(pack('<3f',*p) for p in tris)
 views.append({'buffer':0,'byteOffset':len(b),'byteLength':len(data)})
 b.extend(data)
 attrs.append({'bufferView':n,'componentType':5126,'count':len(tris),'type':'VEC3',
            'min':[min(t[k] for t in tris) for k in range(3)],'max':[max(t[k] for t in tris) for k in range(3)]})
 mats.append({'pbrMetallicRoughness':{'baseColorFactor':emit+[1.],'metallicFactor':.26,'roughnessFactor':roughness},'emissiveFactor':[.063*x for x in emit]})
 meshes.append({'primitives':[{'attributes':{'POSITION':n},'material':n}]})
 nodes.append({'mesh':n,'translation':translation})
for x,z,s,shade in [(0,0,1,[.017,.76,.57]),(-.65,.26,.59,[.037,.48,.9]),(.73,.11,.49,[.23,.83,.93]),(.05,.64,.38,[.08,.92,.82])]:
 gem([(0,.01),(.28,.67*s),(2.59*s,.56*s),(3.16*s,.001)],7,shade,.42,[x,.34,z])
gem([(0,.01),(0,1.24),(.12,1.37),(.32,1.35),(.4,1.28),(.4,0)],16,[1,.521,.034],.35,[0,0,0])
gem([(.14,1.376),(.28,1.367)],16,[.14,.051,.02],.45,[0,0,0])
d={'asset':{'version':'2.0'},'buffers':[{'byteLength':len(b)}],'accessors':attrs,'bufferViews':views,'meshes':meshes,'materials':mats,'nodes':nodes,'scenes':[{'nodes':list(range(len(nodes)))}],'scene':0}
txt=json.dumps(d,separators=(',',':')).encode()
txt+=b' '*(-len(txt)%4)
glb=pack('<4s4I',b'glTF',2,len(txt)+len(b)+28,len(txt),0x4e4f534a)+txt+pack('<I4s',len(b),b'BIN\0')+b
(root/'crystal.glb').write_bytes(glb)
