// Gift Express · the winter living room. Distances are in stage units.
(() => {
  'use strict';
  const T = window.THREE, {sin,cos,PI} = Math;
  const TAU=PI*2, width=4.35, height=3.6, wallZ=-3.5;
  const wood=0x663428, walnut=0x442024, amber=0xe89c43, brass=0xffca63;
  const spruce=0x105040, red=0xb91c38, cream=0xffebc8;
  const xyz=(x,y,z)=>new T.Vector3(x,y,z);

  function create() {
    const room = new T.Group();
    room.name = 'Winter living room';
    let seed = 7239;
    function rnd() {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      return seed/4294967296;
    }
    function texture(w,h,paint) {
      const surface=document.createElement('canvas');
      surface.width=w; surface.height=h;
      paint(surface.getContext('2d'),w,h);
      const tex=new T.CanvasTexture(surface);
      tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=4;
      return tex;
    }
    function mesh(g,m,x=0,y=0,z=0) {
      const o=new T.Mesh(g,m);
      o.position.set(x,y,z);
      room.add(o);
      return o;
    }
    // Batch static geometry in two passes, plus one for the soft lamp halos.
    const solids=[], lights=[], halos=[];
    function add(g,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,bin=solids) {
      g.scale(sx,sy,sz);
      if(rx)g.rotateX(rx);
      if(ry)g.rotateY(ry);
      if(rz)g.rotateZ(rz);
      g.translate(x,y,z);
      bin.push([g,new T.Color(c)]);
    }
    function batch(bin,material,uvs=false) {
      const pos=[], norm=[], colors=[], indices=[], uv=[];
      for(const [g,c] of bin) {
        const a=g.attributes, offset=pos.length/3;
        for(let i=0;i<a.position.count;i++) {
          pos.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
          norm.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
          colors.push(c.r,c.g,c.b);
          if(uvs)uv.push(a.uv.getX(i),a.uv.getY(i));
        }
        if(g.index)for(const i of g.index.array)indices.push(i+offset);
        else for(let i=0;i<a.position.count;i++)indices.push(i+offset);
        g.dispose();
      }
      bin.length=0;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if(uvs)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);
      return mesh(g,material);
    }
    function box(c,x,y,z,w,h,d,rz=0,bin=solids) {
      add(new T.BoxGeometry(),c,x,y,z,w,h,d,0,0,rz,bin);
    }
    function dot(c,x,y,z,r,sy=r,sz=r,rz=0,bin=solids) {
      add(new T.SphereGeometry(1,r>.14?14:9,r>.14?9:6),c,x,y,z,r,sy,sz,0,0,rz,bin);
    }
    function wire(c,r,pts) {
      const path=new T.CatmullRomCurve3(pts.map(p=>xyz(...p)));
      add(new T.TubeGeometry(path,Math.max(18,pts.length*2),r,6),c,0,0,0,1,1,1);
    }
    function glow(c,x,y,z,w,h=w,onFloor=false) {
      add(new T.PlaneGeometry(),c,x,y,z,w,h,1,onFloor?-PI/2:0,0,0,halos);
    }
    function lamp(x,y,z,c=0xffb343,r=.046) {
      dot(c,x,y,z,r,r*1.15,r,0,lights);
      dot(0xfff7d7,x-.007,y+.01,z+r*.81,r*.56,r*.6,r*.38,0,lights);
      glow(c,x,y,z+r*1.16,r*9);
    }

    const wallpaper=texture(256,384,(ctx,w,h)=>{
      ctx.fillStyle='#194236';ctx.fillRect(0,0,w,h);
      ctx.lineWidth=2;
      ctx.strokeStyle='#305347';
      for(let x=0;x<=w;x+=w/2)for(let y=0;y<=h;y+=h/2) {
        if((x/w+y/h)%1) continue;
        ctx.beginPath();
        ctx.moveTo(x,y-h/2);ctx.lineTo(x+w/2,y);ctx.lineTo(x,y+h/2);
        ctx.lineTo(x-w/2,y);ctx.closePath();ctx.stroke();
        ctx.fillStyle='#4b6044';
        ctx.save();ctx.translate(x,y);
        for(let i=0;i<4;i++){
          ctx.rotate(PI/2);
          ctx.beginPath();ctx.ellipse(0,12,3.5,8,0,0,TAU);ctx.fill();
        }
        ctx.restore();
      }
    });
    wallpaper.wrapS=wallpaper.wrapT=T.RepeatWrapping;
    const paper=new T.MeshBasicMaterial({map:wallpaper});
    function panel(x0,x1,base,top) {
      const g=new T.PlaneGeometry(x1-x0,top-base);
      const a=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<a.count;i++)uv.setXY(i,(a.getX(i)+(x1+x0)/2)/.73,(a.getY(i)+(base+top)/2)/1.095);
      mesh(g,paper,(x0+x1)/2,(base+top)/2,wallZ-.15);
    }
    panel(-12,-width/2,0,14);
    panel(width/2,12,0,14);
    panel(-width/2,width/2,height,14);
    for(const s of [-1,1]) {
      const edge=width/2;
      box(wood,s*(edge+4),.584,wallZ-.085,8,1.168,.13);
      for(let i=0;i<10;i++) {
        const x=s*(edge+.4+i*.8);
        box(walnut,x,.604,wallZ,.696,.878,.055);
        box(0x733e30,x,.604,wallZ+.015,.633,.821,.057);
      }
      for(const [y,h,c] of [[.087,.174,walnut],[.164,.022,amber],[1.121,.087,wood],[1.185,.064,walnut],[1.213,.017,amber]]) {
        box(c,s*(edge+4),y,wallZ+.049,8,h,.13);
      }
      box(walnut,s*(edge+.132),1.87,wallZ-.049,.264,3.74,.38);
      box(wood,s*(edge+.115),1.87,wallZ+.126,.2,3.74,.104);
      box(amber,s*(edge+.07),1.87,wallZ+.184,.026,3.74,.011);
    }
    box(walnut,0,height+.128,wallZ-.023,4.87,.256,.46);
    box(wood,0,height+.12,wallZ+.193,4.79,.154,.085);
    box(amber,0,height+.073,wallZ+.238,4.801,.024,.015);
    box(walnut,0,4.975,wallZ-.083,21,.16,.215);
    box(0x8c583d,0,4.889,wallZ-.03,21,.03,.136);

    const oak=texture(1024,1024,(ctx,w,h)=>{
      ctx.fillStyle='#512826';ctx.fillRect(0,0,w,h);
      for(let j=0;j<14;j++)for(let i=-1;i<4;i++){
        const x=(i+(j*.371)%1)*w/3, y=j*h/14, a=w/3-2, b=h/14-2;
        const value=35+rnd()*8;
        ctx.fillStyle='hsl(23,52%,'+value+'%)';ctx.fillRect(x,y,a,b);
        ctx.save();ctx.beginPath();ctx.rect(x,y,a,b);ctx.clip();
        ctx.strokeStyle='rgba(83,34,28,.19)';
        for(let k=0;k<21;k++) {
          ctx.lineWidth=.6+rnd()*1.6;
          const v=y+rnd()*b,u=x+rnd()*a;
          ctx.beginPath();ctx.moveTo(u-170,v);
          ctx.bezierCurveTo(u-27,v+rnd()*10,u+42,v-rnd()*15,u+231,v);ctx.stroke();
        }
        ctx.fillStyle='#ffc28166';ctx.fillRect(x,y,a,1.5);
        ctx.restore();
      }
    });
    oak.wrapS=oak.wrapT=T.RepeatWrapping;oak.repeat.set(3.25,2);
    const floor=mesh(new T.PlaneGeometry(24,14),new T.MeshPhongMaterial({map:oak,specular:0x2d1410,shininess:18}),0,0,wallZ+6.86);
    floor.rotation.x=-PI/2;floor.receiveShadow=true;
    const rug=texture(1024,1024,(ctx,w,h)=>{
      ctx.translate(w/2,h/2);
      const ring=(r,c,size)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.lineWidth=size;ctx.strokeStyle=c;ctx.stroke();};
      const gold='#efb865', shade='#681128';
      ctx.fillStyle='#9f2036';ctx.fillRect(-w/2,-h/2,w,h);
      ring(494,shade,38);ring(488,gold,7);ring(476,gold,2);ring(448,'#b5293b',49);
      ring(417,gold,5);ring(404,shade,9);ring(392,gold,2);
      for(let i=0;i<60;i++){
        ctx.rotate(TAU/60);
        ctx.fillStyle=i%2?shade:gold;
        ctx.beginPath();ctx.moveTo(0,427);ctx.lineTo(9,447);ctx.lineTo(0,467);ctx.lineTo(-9,447);ctx.fill();
        ctx.beginPath();ctx.arc(18,447,3,0,TAU);ctx.fill();
      }
      ctx.strokeStyle='#bb2d3e';ctx.lineWidth=17;ctx.lineCap='round';
      for(let i=0;i<8;i++) {
        ctx.rotate(TAU/8);
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,310);
        for(let j=0;j<2;j++)for(const s of [-1,1]) {
          ctx.moveTo(0,120+j*77);ctx.lineTo(s*66,177+j*77);
        }
        ctx.stroke();
      }
      for(let i=0;i<24000;i++){
        ctx.fillStyle=rnd()>.5?'#400f2030':'#ffdfad21';
        ctx.fillRect(rnd()*w-w/2,rnd()*h-h/2,1,2);
      }
    });
    const carpet=mesh(new T.CircleGeometry(3.03,96),new T.MeshBasicMaterial({map:rug}),0,.012,.104);
    carpet.rotation.x=-PI/2;
    const soft=texture(128,128,(ctx,w,h)=>{
      const gr=ctx.createRadialGradient(64,64,0,64,64,64);
      gr.addColorStop(0,'#fff');gr.addColorStop(.24,'#ffffff91');
      gr.addColorStop(.61,'#ffffff2e');gr.addColorStop(1,'#ffffff00');
      ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
    });
    const ao=new T.MeshBasicMaterial({map:soft,transparent:true,color:0x210f10,opacity:.87,depthWrite:false});
    function shadow(x,z,w,d) {
      const m=mesh(new T.PlaneGeometry(w,d),ao,x,.014,z);m.rotation.x=-PI/2;m.renderOrder=1;
    }
    shadow(-3.36,-2.18,3.99,2.56);shadow(3.44,-2.77,4.4,2.98);

    // Evergreen boughs use a scalloped profile and a dark turned-under lip.
    const treeX=-3.345, treeZ=-2.343;
    box(wood,treeX,.463,treeZ,.245,.841,.249);
    box(0x8d3b2b,treeX,.192,treeZ,.66,.386,.653);
    const layers=[
      [.563,1.112,1.671,0x105140],
      [1.203,.956,1.553,0x14654a],
      [1.788,.768,1.395,0x0d5b43],
      [2.326,.597,1.177,0x187252],
      [2.79,.443,1.016,0x15634b]
    ];
    layers.forEach(([base,r,tall,color],k)=>{
      const profile=[[0,.05],[.71,.005],[1,0],[.96,.069],[.701,.249],[.39,.536],[.161,.864],[0,1]];
      const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),60);
      const a=g.attributes.position;
      for(let j=0;j<a.count;j++) {
        const theta=Math.atan2(a.getX(j),a.getZ(j));
        const q=cos(theta*12+k*.96),v=a.getY(j);
        a.setXYZ(j,a.getX(j)*(1+q*.057),v-q*.034*(1-v)**4,a.getZ(j)*(1+q*.057));
      }
      g.computeVertexNormals();
      add(g,color,treeX,base,treeZ,r,tall,r);
      const strand=[];
      for(let j=0;j<=36;j++) {
        const angle=(j/36-.5)*PI*1.14;
        const f=.108+.052*(1-cos(angle*4+k));
        const radius=r*(1.119-1.28*f);
        const x=treeX+sin(angle)*radius, z=treeZ+cos(angle)*radius;
        strand.push([x,base+f*tall,z]);
        if(j%3===1)lamp(x,base+f*tall,z,[0xffbd55,0xff6451,0xffcf52,0x97f8bf][(k+j)%4],.033);
      }
      wire(0x9e6932,.012,strand);
      for(let j=0;j<7-k;j++) {
        const angle=((j+.43)/(7-k)-.5)*PI*1.08;
        const f=.264+.115*rnd(), distance=r*(1.082-f*1.154);
        const x=treeX+sin(angle)*distance,z=treeZ+cos(angle)*distance,y=base+tall*f;
        const radius=.111-k*.009;
        dot([0xf42a31,brass,cream,0xd7183b,0x76ccc3][(j+k)%5],x,y,z,radius);
        box(amber,x,y+radius,z,.053,.051,.055);
        dot(0xfff2c6,x+radius*.22,y+radius*.43,z+radius*.84,.016,.019,.01,0,lights);
      }
    });
    const star=new T.Shape();
    for(let i=0;i<10;i++) {
      const a=PI/2+i*TAU/10, r=i%2?.129:.273;
      if(i===0)star.moveTo(cos(a)*r,sin(a)*r);
      else star.lineTo(cos(a)*r,sin(a)*r);
    }
    star.closePath();
    add(new T.ExtrudeGeometry(star,{depth:.057,bevelSize:.011,bevelThickness:.017,bevelSegments:1}),
      0xffd66a,treeX,3.876,treeZ,1,1,1,0,0,0,lights);
    glow(0xffb248,treeX,3.873,treeZ+.086,1.24);
    function gift(x,z,s,c,ribbon) {
      const y=s*.36;
      box(c,x,y,z,s,y*2,s*.834);
      box(c,x,2*y,z,s*1.047,s*.161,s*.887);
      box(ribbon,x,y,z,.177*s,2.16*y,.902*s);
      box(ribbon,x,2.19*y,z,s*1.06,.036*s,.175*s);
      for(const side of [-1,1])dot(ribbon,x+side*.125*s,2.43*y,z,.169*s,.076*s,.072*s,side*.451);
      shadow(x,z,s*1.94,s*1.521);
    }
    gift(-3.689,-1.486,.776,red,brass);
    gift(-2.936,-1.425,.565,0x238579,cream);
    gift(-3.329,-1.077,.443,0xffcd70,red);

    // Ceramic fireplace, the hearth, a pine wreath, candles and knit stockings.
    const fx=3.402;
    box(walnut,fx,.87,-3.315,1.987,1.728,.326);
    box(0x301e23,fx,.762,-3.087,1.551,1.236,.226);
    box(0x794439,fx,.083,-2.847,2.311,.166,1.225);
    box(0xebb481,fx,.179,-2.842,2.372,.083,1.254);
    for(const s of [-1,1]) {
      box(cream,fx+s*.874,.886,-2.803,.311,1.352,.679);
      box(0xd99e68,fx+s*.874,.895,-2.453,.198,1.121,.039);
      box(cream,fx+s*.874,.895,-2.422,.149,1.063,.04);
      for(const y of [.315,1.421]) box(0xe6ae73,fx+s*.874,y,-2.793,.378,.151,.78);
    }
    box(cream,fx,1.587,-2.802,2.075,.334,.753);
    box(amber,fx,1.709,-2.78,2.166,.072,.874);
    box(wood,fx,1.818,-2.781,2.301,.154,.977);
    box(0xbd7a49,fx,1.883,-2.781,2.335,.031,1.007);
    glow(0xe34216,fx,.735,-2.917,2.412,1.88);
    for(let i=0;i<11;i++){
      const x=fx+(i-5)*.103, s=.208+rnd()*.324;
      dot(0xff611a,x,.343+s*.58,-2.811,.105,s,.064,(rnd()-.5)*.53,lights);
      dot(0xffc335,x,.379+s*.39,-2.729,.077,s*.633,.066,0,lights);
    }
    for(let i=0;i<3;i++)box(i===1?wood:walnut,fx,.33+i*.087,-2.53+i*.087,1.08,.157,.199,(i-1)*.21);
    glow(0xff8a25,fx,.795,-2.383,1.813,1.672);
    glow(0xff932d,fx,.018,-1.974,2.145,3.013,true);
    for(const s of [-1,1]) {
      const x=fx+.514*s;
      const color=s===1?red:0x008a68;
      box(color,x,1.363,-2.259,.234,.477,.099,-.19*s);
      dot(color,x+.061*s,1.137,-2.24,.185,.131,.079,.104*s);
      dot(cream,x+.179*s,1.137,-2.226,.108,.118,.079);
      box(cream,x+.019*s,1.572,-2.242,.307,.145,.155,-.19*s);
      for(let j=0;j<3;j++)box(cream,x,1.361,-2.202,.019,.134,.016,PI*j/3);
      wire(0x643226,.018,[[x,1.574,-2.284],[x,1.686,-2.237],[x,1.815,-2.329]]);
      for(let i=0;i<2;i++) {
        const cx=fx+s*(.721+i*.192), h=.247+.166*i;
        add(new T.CylinderGeometry(.078,.078,h,12),i?cream:red,cx,1.904+h/2,-2.814,1,1,1);
        lamp(cx,1.951+h,-2.814,0xffbc42,.05);
      }
    }
    add(new T.TorusGeometry(.482,.113,8,34),spruce,fx,2.961,-3.263,1,1,1);
    for(let i=0;i<34;i++) {
      const theta=i/34*TAU,x=fx+cos(theta)*.481,y=2.961+sin(theta)*.481;
      dot(i%2?0x12604b:0x207043,x,y,-3.167,.113,.177,.106,theta+.538);
      if(i%3===0)dot(i%2?brass:0xcc1a31,x,y,-3.064,.061);
    }
    for(const s of [-1,1]){
      dot(red,fx+s*.132,2.54,-3.042,.173,.109,.071,.265*s);
      box(red,fx+.098*s,2.348,-3.034,.114,.326,.047,.467*s);
    }
    dot(0xef3141,fx,2.526,-2.972,.098);

    const cable=[];
    for(let i=0;i<=64;i++){
      const x=(i-32)*.235,y=4.36-.287*cos(x*1.306);
      cable.push([x,y,-3.178]);
      if(i%2===0) {
        box(walnut,x,y-.046,-3.178,.054,.105,.066);
        lamp(x,y-.132,-3.18,[0xffcc49,0xfa4643,0xffd692,0x64e6be][i/2%4],.073);
      }
    }
    wire(0x32242a,.023,cable);
    batch(solids,new T.MeshPhongMaterial({vertexColors:true,shininess:18,specular:0x211714}));
    batch(lights,new T.MeshBasicMaterial({vertexColors:true}));
    const bloom=batch(halos,new T.MeshBasicMaterial({map:soft,vertexColors:true,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false}),true);
    bloom.renderOrder=2;

    // Each brick has a bevel and a recessed grout border. All bricks share one
    // instanced draw, so the aperture is genuinely empty once they have gone.
    const masonry=texture(192,96,(ctx,w,h)=>{
      ctx.fillStyle='#ffdfbe';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#572626';ctx.fillRect(3,3,w-6,h-6);
      ctx.fillStyle='#e4b29e';ctx.fillRect(4,4,w-9,h-9);
      ctx.fillStyle='#fff9ed';ctx.fillRect(6,6,w-12,h-12);
      for(let i=0;i<730;i++){
        ctx.fillStyle=i%2?'#70352017':'#612a2510';
        ctx.fillRect(rnd()*w,rnd()*h,rnd()*5+1,rnd()*2+1);
      }
    });
    const parts=[];
    const dx=width/7,dy=height/10;
    for(let j=0;j<10;j++)for(let i=-(j%2);i<7;i++) {
      const left=Math.max(0,(i+(j%2)*.5)*dx);
      const right=Math.min(width,(i+1+(j%2)*.5)*dx);
      const x=(right+left-width)*.5, y=(j+.5)*dy;
      const side=Math.abs(x)>.01?Math.sign(x):rnd()>.5?-1:1;
      const r=Math.hypot(x,y-1.434);
      parts.push({x,y,w:right-left,start:r*.049,
        vx:side*(3.441+rnd()*4.578),vy:(y-1.434)*2.1+rnd()*3.618+1.268,
        vz:1.142+rnd()*4.34,spin:rnd()-.5,twist:rnd()-.5});
    }
    const bricks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshPhongMaterial({map:masonry,
      specular:0x140c09,shininess:17}),parts.length);
    room.add(bricks);
    bricks.frustumCulled=false;
    bricks.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const brickColors=[0xac4832,0x9f402c,0xa94a36,0xba553a,0x993d2c,0xb24a3a];
    for(let i=0;i<parts.length;i++)bricks.setColorAt(i,new T.Color(brickColors[Math.floor(rnd()*brickColors.length)]));

    // The intact living room has a window over a panelled knee wall. Build it
    // after the masonry so it cannot change the seeded paths of the bricks.
    const windowSet=new T.Group();
    windowSet.name='Moonlit village window';
    room.add(windowSet);
    const village=texture(1100,600,(c,w,h)=>{
      function disk(x,y,r,paint) {
        c.fillStyle=paint;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
      }
      function polygon(points,paint) {
        c.fillStyle=paint;c.beginPath();
        for(const [x,y] of points)c.lineTo(x,y);
        c.closePath();c.fill();
      }
      function haze(x,y,r,col) {
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,col);g.addColorStop(1,'#fff0');
        disk(x,y,r,g);
      }
      function pine(x,y,s,paint,snow) {
        c.fillStyle=paint;c.fillRect(x-s*.023,y-s*.26,s*.046,s*.26);
        for(let k=0;k<4;k++) {
          const base=y-s*(.04+k*.19),r=s*(.294-k*.045);
          polygon([[x-r,base],[x,base-.425*s],[x+r,base]],paint);
          if(snow)polygon([[x-r*.67,base-.132*s],[x,base-.432*s],[x+r*.77,base-.105*s],
            [x+r*.148,base-.184*s],[x-r*.12,base-.146*s],[x-r*.34,base-.177*s]],snow);
        }
      }
      const sky=c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#0d2045');sky.addColorStop(.52,'#284c79');sky.addColorStop(1,'#6e91ac');
      c.fillStyle=sky;c.fillRect(0,0,w,h);
      for(let i=0;i<104;i++)disk(rnd()*w,rnd()*331,.7+1.86*rnd(),'#dfedff94');
      haze(198,203,146,'#ffe5a862');
      disk(198,203,52,'#ffedc2');
      disk(182,191,11,'#fce3b1');disk(217,219,7,'#ffe7b3');
      for(let i=0;i<14;i++) {
        const x=i*96-60,y=257+rnd()*134;
        polygon([[x-199,466],[x,y],[x+212,466]],'#355378');
        polygon([[x-53,y+51],[x,y],[x+61,y+56],[x+11,y+31],[x-5,y+42],[x-18,y+29]],'#6380a2');
      }
      for(let i=-1;i<63;i++)pine(i*18,458,37+93*rnd(),'#254566');
      c.fillStyle='#6e8baa';c.fillRect(0,431,w,170);
      for(let i=-1;i<10;i++) {
        const x=i*125+70,y=444+66*rnd(),r=45+22*rnd();
        c.save();c.translate(x,y);c.scale(r/55,r/55);
        c.fillStyle='#203750';c.fillRect(-48,-75,96,83);c.fillRect(18,-121,14,55);
        polygon([[-57,-69],[0,-126],[57,-69]],'#1c3452');
        polygon([[-63,-73],[0,-134],[63,-73],[57,-68],[0,-120],[-57,-68]],'#a0bad2');
        for(let k=-1;k<=1;k++) {
          if(rnd()<.19)continue;
          haze(k*28,-36,35,'#ffc56c64');
          c.fillStyle='#ffc670';c.fillRect(k*28-7,-49,14,24);
          c.fillStyle='#855344';c.fillRect(k*28-8,-38,16,2);
        }
        disk(0,-86,6,'#ffcf7f');
        c.restore();
      }
      c.fillStyle='#95adc7';c.beginPath();c.moveTo(0,542);c.quadraticCurveTo(282,442,556,515);
      c.quadraticCurveTo(944,416,w,496);c.lineTo(w,h);c.lineTo(0,h);c.fill();
      for(const [x,y,s] of [[52,561,321],[116,589,191],[276,591,130],[795,533,164],
        [874,554,218],[978,539,307],[1077,603,256]])pine(x,y,s,'#142e48','#8ba8c1');
      for(let i=0;i<157;i++)disk(rnd()*w,rnd()*h,1+rnd()*2.1,'#e8f1ffad');
      for(const x of [218,738]) {
        polygon([[x,0],[x+53,0],[x-196,h],[x-249,h]],'#d0e9ff0b');
        polygon([[x+68,0],[x+84,0],[x-165,h],[x-181,h]],'#d0e9ff0c');
      }
    });
    const sill=1.206;
    windowSet.add(mesh(new T.PlaneGeometry(width+.002,height-sill+.012),
      new T.MeshBasicMaterial({map:village}),0,(height+sill)/2,wallZ-.098));
    box(wood,0,.614,wallZ-.085,width,1.228,.129);
    for(let i=-2;i<=2;i++) {
      const x=i*width/5;
      box(walnut,x,.604,wallZ,.766,.878,.055);
      box(0x733e30,x,.604,wallZ+.015,.703,.821,.057);
    }
    for(const [y,h,c] of [[.087,.174,walnut],[.164,.022,amber],[1.121,.087,wood],
      [1.185,.064,walnut],[1.213,.017,amber]])box(c,0,y,wallZ+.049,width,h,.13);
    for(const x of [-2.13,-.772,.772,2.13]) {
      box(walnut,x,2.4,wallZ,.088,2.4,.154);
      box(0x94502e,x,2.4,wallZ+.081,.061,2.4,.04);
      box(0xd39251,x-.021,2.4,wallZ+.104,.009,2.4,.01);
    }
    for(const y of [1.255,3.127,3.568]) {
      box(walnut,0,y,wallZ,width,.071,.163);
      box(0x925031,0,y,wallZ+.079,width,.047,.037);
      box(0xbf7745,0,y+.017,wallZ+.101,width,.009,.011);
    }
    box(wood,0,1.257,wallZ+.119,width+.086,.081,.413);
    box(0xaf6844,0,1.303,wallZ+.123,width+.096,.022,.419);
    const hangers=[[-1.879,.38,.37],[-1.041,.652,.444],[1.127,.383,.34],[1.721,.737,.512]];
    for(const [x,drop,k] of hangers) {
      const y=height-drop;
      box(brass,x,height-drop/2,wallZ+.15,.012,drop,.01,0,lights);
      add(new T.ExtrudeGeometry(star,{depth:.047,bevelSize:.011,bevelThickness:.017,bevelSegments:1}),
        0xffce70,x,y,wallZ+.152,k,k,k,0,0,x*.09,lights);
      glow(0xffbd4b,x,y,wallZ+.18,k*1.01);
    }
    windowSet.add(batch(solids,new T.MeshPhongMaterial({vertexColors:true,shininess:15,specular:0x201512})));
    windowSet.add(batch(lights,new T.MeshBasicMaterial({vertexColors:true})));
    const glint=batch(halos,new T.MeshBasicMaterial({map:soft,vertexColors:true,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false}),true);
    glint.renderOrder=2;windowSet.add(glint);

    const temp=new T.Object3D();
    let previous;
    room.userData.breakWall=function breakWall(t=-1,windowMode=false) {
      const time=Math.max(0,Math.min(1,t));
      windowSet.visible=windowMode;
      bricks.visible=!windowMode && time<1;
      if(!bricks.visible || previous===time)return;
      previous=time;
      parts.forEach((p,i)=>{
        const dt=Math.max(0,time-p.start);
        const scale=1-Math.min(1,Math.max(0,(dt-.395)/.434));
        const y=p.y+dt*p.vy-12.94*dt*dt;
        const x=p.x+p.vx*dt;
        temp.position.set(x,Math.max(.061,y),wallZ-.069+p.vz*dt);
        temp.rotation.set(dt*p.spin*17,dt*p.twist*16,dt*p.spin*11);
        temp.scale.set(p.w+.001,dy+.001,.254).multiplyScalar(scale*Math.max(0,Math.min(1,(y+.19)*5.3)));
        temp.updateMatrix();
        bricks.setMatrixAt(i,temp.matrix);
      });
      bricks.instanceMatrix.needsUpdate=true;
    };
    room.userData.breakWall(-1);
    return room;
  }
  window.Room={create};
})();
