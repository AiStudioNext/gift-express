// A deliberately small, local GLB 2.0 reader for rigid gift models. No fetch,
// external buffers, image URLs, compressed geometry decoders or remote workers.
(() => {
  'use strict';
  const T=window.THREE, MiB=1024*1024;
  class FormatIssue extends Error {}
  function check(valid, message='文件结构不完整或数值超出范围') {
    if (!valid) throw new FormatIssue(message);
  }
  const whole=(x,max=12*MiB)=>Number.isSafeInteger(x) && x>=0 && x<=max;
  const number=(x,limit=1e8)=>Number.isFinite(x) && Math.abs(x)<=limit;
  function field(x) {
    check(x && typeof x==='object' && !Array.isArray(x));
    return x;
  }
  function vector(x,size,limit=1e8) {
    check(Array.isArray(x) && x.length===size && x.every(v=>number(v,limit)));
    return x;
  }
  function at(list,i) {
    check(whole(i,list.length-1),'资源编号超出范围');
    return list[i];
  }
  function parse(url) {
    check(typeof url==='string','请选择本地 .glb 文件');
    const comma=url.indexOf(',');
    check(comma>=0 && comma<128 && /^data:[^,]*;base64$/i.test(url.slice(0,comma)),'请使用本地单文件 GLB');
    const data=url.slice(comma+1);
    check(data.length<=16*MiB,'单个模型不能超过 12 MiB');
    check(data.length%4===0 && /^[A-Za-z0-9+/]+={0,2}$/.test(data),'文件编码不完整');
    const raw=atob(data),bytes=new Uint8Array(raw.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
    const dv=new DataView(bytes.buffer);
    check(bytes.length>=32 && dv.getUint32(0,true)===0x46546c67 && dv.getUint32(4,true)===2,'需要 GLB 2.0 格式');
    check(dv.getUint32(8,true)===bytes.length,'文件标记的长度与实际大小不符');
    const jsonLen=dv.getUint32(12,true),end=20+jsonLen;
    check(jsonLen%4===0 && jsonLen>0 && jsonLen<=2*MiB && end+8<=bytes.length &&
      dv.getUint32(16,true)===0x4e4f534a,'描述段无效或超过 2 MiB');
    const json=field(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,end))));
    check(json.asset?.version==='2.0','需要 glTF 2.0 数据');
    const binLen=dv.getUint32(end,true);
    check(binLen%4===0 && end+8+binLen===bytes.length && dv.getUint32(end+4,true)===0x004e4942,
      '需要一个内置二进制数据段');
    const stack=[json];
    let count=0;
    while(stack.length){
      const entry=stack.pop();
      for(const key of Object.keys(entry)){
        check(++count<=120000,'描述段过于复杂');
        check(key!=='uri','请将模型及 PNG、JPEG 贴图全部嵌入 GLB，不支持 URI 引用');
        const x=entry[key];
        if(x!==null && typeof x==='object')stack.push(x);
      }
    }
    check(Array.isArray(json.buffers) && json.buffers.length===1,'只支持单个内置缓冲区');
    const length=json.buffers[0]?.byteLength;
    check(whole(length) && length>0 && binLen>=length && binLen-length<=3,'二进制段长度不匹配');
    const supported=['KHR_materials_unlit','KHR_texture_transform','KHR_mesh_quantization'];
    const required=json.extensionsRequired??[];
    check(Array.isArray(required) && required.every(x=>supported.includes(x)),
      '请导出普通静态模型，关闭 Draco、Meshopt、KTX2 等压缩或特殊扩展');
    check(!json.skins?.length && !json.animations?.length,'请烘焙为静态网格，移除骨骼与动画轨道');
    return {json,bytes:bytes.subarray(end+8,end+8+length)};
  }

  // Read the dimensions before handing compressed image data to the browser.
  function dimensions(bytes,mime) {
    const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    if(mime==='image/png') {
      check(bytes.length>=33 && d.getUint32(0)===0x89504e47 && d.getUint32(4)===0x0d0a1a0a &&
        d.getUint32(8)===13 && d.getUint32(12)===0x49484452,'内嵌 PNG 的文件头无效');
      return [d.getUint32(16),d.getUint32(20)];
    }
    check(mime==='image/jpeg' && bytes[0]===255 && bytes[1]===216,'贴图只支持内嵌的 PNG 或 JPEG');
    let i=2;
    for(let j=0;j<2048 && i+4<=bytes.length;j++){
      check(bytes[i]===255,'JPEG 标记无效');
      while(bytes[i]===255)i++;
      const marker=bytes[i++];
      check(i+2<=bytes.length && marker!==218 && marker!==217,'JPEG 缺少尺寸');
      const n=d.getUint16(i);
      check(n>=2 && i+n<=bytes.length,'JPEG 数据不完整');
      if(marker===192 || marker===193 || marker===194) {
        check(n>=8);
        return [d.getUint16(i+5),d.getUint16(i+3)];
      }
      i+=n;
    }
    throw new FormatIssue('无法识别 JPEG 贴图');
  }

  async function read(url) {
    const {json,bytes}=parse(url);
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    function list(key,max) {
      const a=json[key]??[];
      check(Array.isArray(a) && a.length<=max,'资源数量过多，请简化模型后导出');
      for(const entry of a)field(entry);
      return a;
    }
    const accessors=list('accessors',2048),meshes=list('meshes',256),nodes=list('nodes',512);
    const scenes=list('scenes',64),materials=list('materials',256),textures=list('textures',64);
    const images=list('images',24),samplers=list('samplers',64);
    const views=list('bufferViews',2048).map(v=>{
      const offset=v.byteOffset??0,length=v.byteLength,stride=v.byteStride;
      check(v.buffer===0 && whole(offset) && whole(length) && length>0 && offset+length<=bytes.length,
        '网格或图片数据超出文件边界');
      check(stride===undefined || (whole(stride,252) && stride>=4 && stride%4===0),'顶点步长不正确');
      check(!v.extensions?.EXT_meshopt_compression,'请关闭 Meshopt 压缩');
      return {offset,length,stride};
    });
    const components=new Map([[5120,[1,'getInt8',127]],[5121,[1,'getUint8',255]],
      [5122,[2,'getInt16',32767]],[5123,[2,'getUint16',65535]],
      [5125,[4,'getUint32',4294967295]],[5126,[4,'getFloat32',1]]]);
    function attribute(index,shapes,limit,asIndex=false) {
      const a=at(accessors,index),v=at(views,a.bufferView);
      check(!a.sparse && shapes.includes(a.type) && components.has(a.componentType),
        '不支持稀疏顶点或此类顶点属性');
      check(whole(a.count,limit) && a.count>0,'顶点或索引过多，或属性数量不匹配');
      check(!asIndex || ([5121,5123,5125].includes(a.componentType) && !a.normalized && !v.stride),'无效的网格索引');
      const dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
      const [n,method,denom]=components.get(a.componentType);
      const off=a.byteOffset??0,step=v.stride??(dim*n);
      check(whole(off) && (v.offset+off)%n===0 && step>=dim*n && off+(a.count-1)*step+dim*n<=v.length,
        '顶点或索引越过缓冲区边界');
      const out=asIndex?new Uint32Array(a.count):new Float32Array(a.count*dim);
      let j=0;
      for(let i=0,p=v.offset+off;i<a.count;i++,p+=step) {
        for(let k=0;k<dim;k++) {
          const raw=dv[method](p+n*k,true);
          const value=a.normalized?Math.max(-1,raw/denom):raw;
          check(number(value),'顶点坐标超出可用范围');
          out[j++]=value;
        }
      }
      return new T.BufferAttribute(out,dim);
    }
    let sourcePixels=0, gpuPixels=0;
    const decoded=new Map(),maps=new Map(),materialCache=new Map();
    async function decode(index) {
      if(decoded.has(index))return decoded.get(index);
      const image=at(images,index),v=at(views,image.bufferView);
      const raw=bytes.subarray(v.offset,v.offset+v.length);
      const [w,h]=dimensions(raw,image.mimeType);
      sourcePixels+=w*h;
      check(w>0 && h>0 && w<=4096 && h<=4096 && sourcePixels<=16*MiB,
        '贴图单边上限 4096 像素，合计最多约 1677 万像素');
      const bitmap=await createImageBitmap(new Blob([raw],{type:image.mimeType}),
        {imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
      const c=document.createElement('canvas');
      try {
        check(bitmap.width===w && bitmap.height===h,'贴图尺寸不匹配');
        c.width=w;c.height=h;
        c.getContext('2d').drawImage(bitmap,0,0);
      } finally {bitmap.close();}
      decoded.set(index,c);
      return c;
    }
    async function mapFor(info,isColor,hasUV) {
      field(info);
      const desc=at(textures,info.index);
      const transform=field(info.extensions?.KHR_texture_transform??{});
      const channel=transform.texCoord??info.texCoord??0;
      check(whole(channel,1) && hasUV[channel],'贴图需要对应的第一或第二组 UV 坐标');
      const offset=vector(transform.offset??[0,0],2),scale=vector(transform.scale??[1,1],2);
      const rotation=transform.rotation??0;
      check(number(rotation));
      const key=[info.index,isColor,channel,...offset,...scale,rotation].join('/');
      if(maps.has(key))return maps.get(key);
      const img=await decode(desc.source);
      gpuPixels+=img.width*img.height;
      check(maps.size<48 && gpuPixels<=24*MiB,'贴图组合过多，请减少纹理数量');
      const tex=new T.CanvasTexture(img);
      tex.flipY=false;
      tex.colorSpace=isColor?T.SRGBColorSpace:T.NoColorSpace;
      tex.channel=channel;
      tex.offset.fromArray(offset);tex.repeat.fromArray(scale);tex.rotation=-rotation;
      const sampler=desc.sampler===undefined?{}:at(samplers,desc.sampler);
      const wrap=n=>n===33071?T.ClampToEdgeWrapping:n===33648?T.MirroredRepeatWrapping:T.RepeatWrapping;
      tex.wrapS=wrap(sampler.wrapS);tex.wrapT=wrap(sampler.wrapT);
      if(sampler.magFilter===9728)tex.magFilter=T.NearestFilter;
      const min={9728:T.NearestFilter,9729:T.LinearFilter,9984:T.NearestMipmapNearestFilter,
        9985:T.LinearMipmapNearestFilter,9986:T.NearestMipmapLinearFilter,9987:T.LinearMipmapLinearFilter};
      if(whole(sampler.minFilter) && Object.hasOwn(min,sampler.minFilter))tex.minFilter=min[sampler.minFilter];
      tex.needsUpdate=true;
      maps.set(key,tex);
      return tex;
    }
    async function material(index,vertices,hasUV) {
      const src=index===undefined?{}:at(materials,index);
      const key=[index,vertices,...hasUV].join('/');
      if(materialCache.has(key))return materialCache.get(key);
      const pbr=field(src.pbrMetallicRoughness??{});
      const color=vector(pbr.baseColorFactor??[1,1,1,1],4,1);
      const rough=pbr.roughnessFactor??1,metal=pbr.metallicFactor??1;
      check(color.every(x=>x>=0) && number(metal,1) && metal>=0 && number(rough,1) && rough>=0,'材质参数无效');
      const mode=src.alphaMode??'OPAQUE';
      const params={color:new T.Color().fromArray(color),side:src.doubleSided?T.DoubleSide:T.FrontSide,
        vertexColors:vertices,transparent:mode==='BLEND',depthWrite:mode!=='BLEND',opacity:mode==='OPAQUE'?1:color[3]};
      if(mode==='MASK'){
        params.alphaTest=src.alphaCutoff??.5;
        check(number(params.alphaTest,1) && params.alphaTest>=0);
      }
      if(pbr.baseColorTexture)params.map=await mapFor(pbr.baseColorTexture,true,hasUV);
      const flat=!!src.extensions?.KHR_materials_unlit;
      if(!flat) {
        params.roughness=rough;
        params.metalness=metal;
        params.emissive=new T.Color().fromArray(vector(src.emissiveFactor??[0,0,0],3,1));
        if(src.emissiveTexture)params.emissiveMap=await mapFor(src.emissiveTexture,true,hasUV);
        if(pbr.metallicRoughnessTexture)params.metalnessMap=params.roughnessMap=await mapFor(pbr.metallicRoughnessTexture,false,hasUV);
        if(src.normalTexture) {
          const factor=src.normalTexture.scale??1;
          check(number(factor,100));
          params.normalScale=new T.Vector2(factor,-factor);
          params.normalMap=await mapFor(src.normalTexture,false,hasUV);
        }
        if(src.occlusionTexture){
          params.aoMap=await mapFor(src.occlusionTexture,false,hasUV);
          params.aoMapIntensity=src.occlusionTexture.strength??1;
          check(number(params.aoMapIntensity,1));
        }
      }
      const m=flat?new T.MeshBasicMaterial(params):new T.MeshStandardMaterial(params);
      const used=new Set(Object.values(params).filter(x=>x?.isTexture));
      m.addEventListener('dispose',()=>{for(const tex of used)tex.dispose();});
      materialCache.set(key,m);
      return m;
    }
    let vertices=0,faces=0,draws=0;
    const group=new T.Group(),bounds=new T.Box3();
    async function primitive(p,world) {
      field(p);
      check(++draws<=256,'请将模型合并至 256 个绘制图元以内');
      const mode=p.mode??4;
      check([4,5,6].includes(mode) && !p.targets && !p.extensions?.KHR_draco_mesh_compression,
        '仅支持普通三角网格，请关闭 Draco 压缩和变形目标');
      const g=new T.BufferGeometry(),a=field(p.attributes);
      const pos=attribute(a.POSITION,['VEC3'],300000-vertices);
      vertices+=pos.count;
      g.setAttribute('position',pos);
      const hasUV=[a.TEXCOORD_0!==undefined,a.TEXCOORD_1!==undefined];
      for(const [semantic,key,shapes] of [['NORMAL','normal',['VEC3']],['COLOR_0','color',['VEC3','VEC4']],
        ['TEXCOORD_0','uv',['VEC2']],['TEXCOORD_1','uv1',['VEC2']]]) {
        if(a[semantic]===undefined)continue;
        const attr=attribute(a[semantic],shapes,pos.count);
        check(attr.count===pos.count,'网格各属性的顶点数必须相同');
        g.setAttribute(key,attr);
      }
      const remaining=240000-faces;
      const input=p.indices===undefined?null:attribute(p.indices,['SCALAR'],mode===4?remaining*3:remaining+2,true).array;
      const count=input?input.length:pos.count;
      check(count>=3 && (mode!==4 || count%3===0),'三角形索引数量不正确');
      const n=mode===4?count/3:count-2;
      faces+=n;
      check(faces<=240000,'最多支持 24 万个三角面');
      const indices=pos.count<65535?new Uint16Array(n*3):new Uint32Array(n*3);
      const mirrored=world.determinant()<0;
      for(let i=0;i<n;i++){
        let u=mode===4?i*3:mode===5?i:0, v=mode===4?i*3+1:i+1, w=v+1;
        if((mode===5 && (i%2===1))!==mirrored)[u,v]=[v,u];
        if(input){u=input[u];v=input[v];w=input[w];}
        check(u<pos.count && v<pos.count && w<pos.count,'网格索引超出顶点范围');
        indices[3*i]=u;indices[3*i+1]=v;indices[3*i+2]=w;
      }
      g.setIndex(new T.BufferAttribute(indices,1));
      if(!g.getAttribute('normal'))g.computeVertexNormals();
      g.applyMatrix4(world);
      g.computeBoundingBox();
      const limits=[...g.boundingBox.min,...g.boundingBox.max];
      check(limits.every(v=>number(v,1e12)),'变换后的坐标超出范围');
      bounds.union(g.boundingBox);
      const m=await material(p.material,!!g.attributes.color,hasUV);
      const obj=new T.Mesh(g,m);
      obj.castShadow=obj.receiveShadow=true;
      group.add(obj);
    }
    async function append(i,world) {
      const source=at(meshes,i);
      check(Array.isArray(source.primitives) && source.primitives.length>0 && source.primitives.length<=256,
        '没有可用的静态网格或图元数量过多');
      for(const p of source.primitives)await primitive(p,world);
    }
    // Validate the full forest first, including unused scenes. A node can have
    // one parent at most, and the tree cannot be deeper than 48 nodes.
    const parents=new Set(),visited=new Set();
    for(const node of nodes) {
      check(node.skin===undefined,'不支持带骨骼的模型');
      const children=node.children??[];
      check(Array.isArray(children) && children.length<=nodes.length);
      for(const i of children) {
        at(nodes,i);
        check(!parents.has(i),'节点有多个父节点');
        parents.add(i);
      }
    }
    const roots=nodes.map((_,i)=>i).filter(i=>!parents.has(i));
    function visit(i,level) {
      check(level<=48 && !visited.has(i),'节点存在循环或层级超过 48 层');
      visited.add(i);
      for(const child of nodes[i].children??[])visit(child,level+1);
    }
    for(const root of roots)visit(root,1);
    check(visited.size===nodes.length,'节点层级存在循环');
    async function place(i,parent) {
      const node=at(nodes,i),m=new T.Matrix4();
      if(node.matrix!==undefined) {
        const a=vector(node.matrix,16);
        check(a[3]===0 && a[7]===0 && a[11]===0 && a[15]===1,'节点变换必须为仿射矩阵');
        m.fromArray(a);
      } else {
        const q=new T.Quaternion().fromArray(vector(node.rotation??[0,0,0,1],4));
        check(q.lengthSq()>1e-10,'节点旋转值无效');
        m.compose(new T.Vector3(...vector(node.translation??[0,0,0],3)),q.normalize(),
          new T.Vector3(...vector(node.scale??[1,1,1],3)));
      }
      m.premultiply(parent);
      check(m.elements.every(v=>number(v,1e10)) && Math.abs(m.determinant())>1e-25,'模型包含无效缩放或变换');
      if(node.mesh!==undefined)await append(node.mesh,m);
      for(const j of node.children??[])await place(j,m);
    }
    const identity=new T.Matrix4();
    const selected=scenes.length?(at(scenes,json.scene??0).nodes??[]):roots;
    check(Array.isArray(selected) && selected.length<=nodes.length && new Set(selected).size===selected.length,'场景根节点无效');
    for(const i of selected) {
      check(!parents.has(i),'场景根节点不能同时是子节点');
      await place(i,identity);
    }
    if(!nodes.length && !scenes.length)for(let i=0;i<meshes.length;i++)await append(i,identity);
    check(!bounds.isEmpty() && draws,'场景中没有可显示的模型');
    const size=bounds.getSize(new T.Vector3()),mid=bounds.getCenter(new T.Vector3());
    const k=Math.min(3.4499/size.x,2.5399/size.y,2.5499/size.z);
    check(Number.isFinite(k) && k<1e8,'模型尺寸为空或过小');
    // Bake the fit into each mesh so the director can animate the root freely.
    for(const obj of group.children) {
      obj.geometry.translate(-mid.x,-bounds.min.y,-mid.z);
      obj.geometry.scale(k,k,k);
      obj.geometry.computeBoundingBox();obj.geometry.computeBoundingSphere();
    }
    group.name='GLB gift';
    return group;
  }
  window.loadGiftGLB=async function loadGiftGLB(dataURL) {
    try {return await read(dataURL);}
    catch(e) {
      const reason=e instanceof FormatIssue?e.message:'请检查文件内容、网格和内嵌贴图';
      throw new Error('无法读取 GLB。'+reason+'。');
    }
  };
})();
