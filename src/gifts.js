/* Original procedural miniatures for Gift Express. One design unit ≈ one metre.
   All surfaces are generated locally. The only textures are painted here. */
(() => {
  'use strict';
  const T = window.THREE;
  const {sin, cos, PI, min, max} = Math;
  const tau = PI * 2;
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const black=0x142033, rubber=0x111724, cream=0xfff6dc, snow=0xf7fbff;
  const gold=0xffc344, chrome=0xdce8ff, scarlet=0xe21734, cherry=0xb50b36;
  const blue=0x1954a8, glass=0x15375c, light=0x9defff;

  // Batch solid surfaces by their finish. A spinning fan, for example, keeps
  // its own pivot but all its individual blades become a single mesh.
  function workshop(){
    const root = new T.Group(), movers = [];
    const bins = new Map(), materials = new Map();
    let parent = root;
    function pivot(x,y,z,draw,pose){
      const outer=parent, group=new T.Group();
      parent=group;
      outer.add(group); group.position.set(x,y,z);
      draw(); movers.push(t=>pose(group,t)); parent=outer;
    }
    function ink(type) {
      if (type.isMaterial) return type;
      if (!materials.has(type)){
        const props={
          gloss:{shininess:60,specular:0x666666},
          satin:{shininess:26,specular:0x252525},
          steel:{shininess:72,specular:0xaaaaaa},
          silk:{shininess:26,specular:0x632833,side:T.DoubleSide},
          shell:{shininess:48,specular:0x444444,side:T.DoubleSide}
        };
        materials.set(type,type==='lit'?
          new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):
          new T.MeshPhongMaterial({vertexColors:true,...props[type]}));
      }
      return materials.get(type);
    }
    function add(g,color,kind='gloss',pos,rot){
      if(rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
      if(pos) g.translate(...pos);
      if(!bins.has(parent)) bins.set(parent,new Map());
      const table=bins.get(parent), mat=ink(kind);
      if(!table.has(mat)) table.set(mat,{p:[],n:[],c:[],i:[],uv:[]});
      const b=table.get(mat), offset=b.p.length/3, rgb=new T.Color(color);
      const a=g.attributes;
      b.p.push(...a.position.array); b.n.push(...a.normal.array);
      if(mat.map) b.uv.push(...a.uv.array);
      for(let k=0;k<a.position.count;k++) b.c.push(rgb.r,rgb.g,rgb.b);
      const count=g.index?g.index.count:a.position.count;
      for(let k=0;k<count;k++) b.i.push(offset+(g.index?g.index.getX(k):k));
      g.dispose();
    }
    function finish(){
      for(const [group,table] of bins){
        for(const [mat,b] of table){
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
          g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
          if(mat.vertexColors) g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
          if(mat.map) g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
          g.setIndex(b.i);
          const mesh=new T.Mesh(g,mat);
          mesh.castShadow=!mat.isMeshBasicMaterial;
          mesh.receiveShadow=mesh.castShadow;
          group.add(mesh);
        }
      }
      root.userData.pose = t => { for (const update of movers) update(t); };
      root.userData.pose(0);
      return root;
    }
    function sphere(color,pos,radii,kind='gloss',rot,n=16){
      const g=new T.SphereGeometry(1,n,max(6,n/2|0)).scale(...radii);
      add(g,color,kind,pos,rot);
    }
    function brick(color,pos,size,r=0,kind='gloss',rot){
      if(!r) return add(new T.BoxGeometry(...size),color,kind,pos,rot);
      r=min(r,...size.map(x=>x/2));
      const g=new T.BoxGeometry(2,2,2,5,5,5), p=g.attributes.position;
      // Remap the cube's six faces onto a smaller inset box plus a round bevel.
      for(let i=0;i<p.count;i++){
        const raw=[p.getX(i),p.getY(i),p.getZ(i)];
        const d=V(...raw.map(v=>Math.sign(v)*max(0,Math.abs(v)-.2))).normalize();
        p.setXYZ(i,...raw.map((v,k)=>Math.sign(v)*(size[k]/2-r)+r*d.getComponent(k)));
        g.attributes.normal.setXYZ(i,d.x,d.y,d.z);
      }
      add(g,color,kind,pos,rot);
    }
    function cylinder(color,pos,r,h,axis='z',kind='gloss',r2=r,n=24){
      const rot=axis==='x'?[0,0,-PI/2]:axis==='z'?[PI/2,0,0]:null;
      add(new T.CylinderGeometry(r,r2,h,n),color,kind,pos,rot);
    }
    function ring(color,pos,r,thick,kind='steel',axis='z'){
      const rot=axis==='x'?[0,PI/2,0]:axis==='y'?[PI/2,0,0]:null;
      add(new T.TorusGeometry(r,thick,8,32),color,kind,pos,rot);
    }
    function curve(pts){
      return new T.CatmullRomCurve3(pts.map(p=>V(...p)),false,'centripetal');
    }
    function line(color,pts,r=.02,kind='gloss',n=0){
      add(new T.TubeGeometry(curve(pts),n||max(5,pts.length*3),r,6),color,kind);
    }
    function sheet(color,rows,kind='shell'){
      const p=[],tri=[],w=rows[0].length;
      for(const row of rows) for(const v of row) p.push(...v);
      for(let j=1;j<rows.length;j++) for(let i=1;i<w;i++){
        const k=j*w+i;
        tri.push(k-w-1,k-w,k,k-w-1,k,k-1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setIndex(tri); g.computeVertexNormals();
      add(g,color,kind);
    }
    // A painted label is placed flat on a vertical, front-facing surface.
    function label(pos,w,h,draw,rot){
      const canvas=document.createElement('canvas');
      canvas.width=512; canvas.height=Math.round(512*h/w);
      const ctx=canvas.getContext('2d');
      draw(ctx,canvas.width,canvas.height);
      const texture=new T.CanvasTexture(canvas);
      texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=4;
      const material=new T.MeshBasicMaterial({map:texture});
      add(new T.PlaneGeometry(w,h),snow,material,pos,rot);
    }
    return {sphere,brick,cylinder,ring,line,sheet,curve,label,pivot,finish};
  }

  // Folded ribbon lofted along a centre line. The gold selvedge follows the
  // same curve so the loops stay coherent when viewed obliquely.
  function bow(p,x,y,z,size){
    const {sphere,brick,curve,line,sheet}=p;
    const place=(a,b,c)=>[x+size*a,y+size*b,z+size*c];
    for(const s of [-1,1]){
      const path=curve([[.02,.09,0],[.29,.38,-.05],[.62,.55,0],[.81,.40,.035],
        [.72,.18,.06],[.36,.085,.05],[.065,.09,0]].map(([a,b,c])=>place(s*a,b,c)));
      const rows=[];
      for(let i=0;i<=28;i++){
        const t=i/28, pt=path.getPoint(t), width=size*(.105+.109*sin(PI*t));
        rows.push([-1,-.51,0,.51,1].map(f=>[pt.x+f*size*.064*s*sin(t*PI),
          pt.y+size*(.031*(1-f*f)+.051*f*cos(t*tau)),pt.z+width*f]));
      }
      sheet(scarlet,rows,'silk');
      line(gold,rows.map(r=>r[4]),.009*size,'steel',28);
      line(cherry,rows.map(r=>r[0]),.013*size,'silk',28);
      const tail=curve([[.06,.07,.05],[.32,.075,.19],[.56,.14,.37],[.82,.035,.57]]
        .map(([a,b,c])=>place(s*a,b,c)));
      const flaps=tail.getPoints(14).map((pt,i)=>[-1,0,1].map(f=>[
        pt.x+(.085*f-(i===14 && !f ? .09 : 0))*size*s, pt.y+.026*size*f*f,
        pt.z-(f*.126+(i===14 && !f ? .08 : 0))*size]));
      sheet(cherry,flaps,'silk');
      line(gold,flaps.map(row=>row[0]),.008*size,'steel',14);
    }
    brick(scarlet,place(0,.165,0),[.32*size,.29*size,.37*size],.09*size,'silk',[0,0,-.08]);
    sphere(gold,place(0,.18,.18),[.095*size,.095*size,.054*size],'steel');
  }

  function car(p){
    const {sphere,brick,cylinder,ring,line,sheet}=p;
    const yellow=0xffb708, sun=0xffc315, tan=0xb75c36;
    // Longitudinal body sections: x, half-width, shoulder and centre height.
    const profile=[[-2.15,.71,.64,.72],[-2.06,.89,.80,.86],[-1.81,.97,.88,.93],
      [-1.40,1,.97,.94],[-1.04,.982,.91,.88],[-.66,.93,.79,.81],[-.05,.89,.74,.78],
      [.48,.91,.77,.80],[.99,.965,.86,.82],[1.35,.99,.91,.8],[1.65,.96,.84,.74],
      [1.94,.87,.70,.65],[2.12,.73,.56,.58],[2.16,.63,.47,.50]];
    const rows=profile.map(([x,w,h,c])=>[
      [x,.19,-w*.86],[x,.29,-w*.972],[x,h*.73,-w],[x,h*.932,-w*.987],
      [x,h,-w*.929],[x,h+.01,-w*.79],[x,c,-w*.59],[x,c,0],
      [x,c,w*.59],[x,h+.01,w*.79],[x,h,w*.929],[x,h*.932,w*.987],
      [x,h*.73,w],[x,.29,w*.972],[x,.19,w*.86],[x,.19,-w*.86]]);
    for(const i of [0,rows.length-1]){
      const r=rows[i], cap=r.map(()=>[r[0][0],.39,0]);
      sheet(yellow,[r,cap]);
    }
    sheet(sun,rows);
    brick(black,[0,.185,0],[4.18,.115,1.71],.052,'satin');
    brick(black,[2.126,.323,0],[.082,.222,1.055],.04,'satin');
    brick(black,[2.079,.192,0],[.2,.074,1.64],.036,'satin');
    for(let i=-3;i<=3;i++) brick(0x515765,[2.17,.325,.125*i],[.016,.149,.018]);
    for(const side of [-1,1]){
      const at=(x,y,z)=>[x,y,side*z];
      // Front optics, hood creases, sill and door seams.
      sphere(black,at(1.905,.724,.731),[.242,.043,.144],'gloss',[0,side*.11,-.49]);
      for(let i=0;i<3;i++) {
        const f=i*.079;
        line(0xf3ffff,[at(1.863+f,.799-f*.55,.656),at(1.833+f,.812-f*.55,.82)],.016,'lit');
      }
      line(yellow,[at(.78,.804,.52),at(1.31,.837,.62),at(1.79,.734,.58),at(2.08,.59,.51)],.019);
      brick(black,at(.027,.202,.929),[1.83,.108,.134],.045,'satin');
      line(0xffdb45,[at(-.88,.28,.957),at(.07,.277,.952),at(.87,.351,.957)],.031);
      sheet(black,[[at(-1.03,.741,.977),at(-.536,.696,.948)],
        [at(-.846,.309,.966),at(-.69,.389,.95)]]);
      line(0x7a481f,[at(-.70,.773,.927),at(-.5,.46,.942),at(-.32,.32,.952),
        at(.556,.32,.948),at(.7,.458,.954),at(.65,.77,.942)],.009,'satin');
      brick(0x343848,at(-.355,.688,.93),[.212,.033,.025],.012);
      // An open cabin with headrests, dashboard and steering wheel.
      brick(tan,at(-.402,.922,.377),[.202,.39,.456],.082,'satin',[0,0,.17]);
      brick(0x8a3525,at(-.459,1.135,.377),[.173,.209,.313],.081,'satin');
      line(cream,[at(-.305,.83,.51),at(-.34,1,.512),at(-.39,1.066,.47)],.012);
      line(black,[at(.46,.858,.716),at(.382,.944,.92),at(.402,.958,1.055)],.037);
      sphere(sun,at(.412,.964,1.045),[.142,.074,.122]);
      sphere(chrome,at(.329,.963,1.05),[.05,.047,.083],'steel');
      brick(black,at(2.072,.391,.681),[.101,.167,.23],.044,'satin',[0,.27*side,0]);
      brick(cherry,at(-2.14,.637,.555),[.053,.125,.418],.024,'lit');
      for(let i=0;i<3;i++) brick(0xff6640,at(-2.172,.644,.414+.122*i),[.031,.066,.072],.012,'lit');
      for(const x of [-1.369,1.345]){
        const y=.438;
        // Dark arch liner and tire tread; the outer shoulder rolls over the rim.
        cylinder(black,at(x,y,.91),.463,.206,'z','satin');
        cylinder(rubber,at(x,y,.97),.438,.226,'z','satin');
        ring(rubber,at(x,y,1.054),.366,.069,'satin');
        cylinder(0x263044,at(x,y,1.095),.317,.064,'z','satin');
        ring(chrome,at(x,y,1.115),.317,.018,'steel');
        ring(0x6e8093,at(x,y,1.129),.222,.02);
        brick(scarlet,at(x-.169,y,1.137),[.105,.237,.029],.014);
        for(let k=0;k<7;k++){
          const a=k*tau/7;
          for(const d of [-1,1]){
            const angle=a+d*.115;
            brick(d===1?chrome:0x92a5b3,at(x+.176*cos(angle),y+.176*sin(angle),1.155),
              [.259,.036,.03],0,'steel',[0,0,angle+d*.109]);
          }
        }
        cylinder(black,at(x,y,1.17),.093,.033,'z','gloss',.093,16);
        cylinder(gold,at(x,y,1.198),.047,.024,'z','steel',.047,12);
        const arch=Array.from({length:17},(_,i)=>at(x+.491*cos(i*PI/16),y+.491*sin(i*PI/16),.992));
        line(yellow,arch,.037,'gloss',24);
      }
    }
    // A deck hides the bare shell under the seats.
    brick(black,[-.116,.781,0],[1.416,.08,1.461],.037,'satin');
    for(const s of [-1,1]){
      brick(tan,[-.099,.833,s*.377],[.493,.068,.442],.028,'satin');
      cylinder(chrome,[-2.129,.287,s*.459],.082,.125,'x','steel');
      cylinder(black,[-2.192,.287,s*.459],.061,.014,'x','satin');
    }
    brick(black,[-2.149,.436,0],[.04,.208,.733],.017,'satin');
    brick(cream,[-2.175,.436,0],[.03,.121,.398],.009,'satin');
    brick(black,[.487,.819,0],[.295,.123,1.482],.057,'satin');
    ring(black,[.24,.983,.383],.148,.023,'satin','x');
    line(chrome,[[.24,.84,.383],[.24,.99,.383],[.24,1,.52]],.016);
    // Sculpted windscreen and fastback. Bright trim follows the glazing.
    const windows=[[-1.456,.902,.69],[-.902,1.293,.668],[-.715,1.374,.636],
      [-.446,1.438,.622],[-.065,1.419,.614],[.129,1.369,.628],[.82,.865,.747],[.897,.806,.747]];
    const cabin=windows.map(([x,h,w])=>[-1,-.823,0,.823,1].map(f=>[x,h+.052*(1-f*f),w*f]));
    sheet(glass,cabin.slice(0,3)); sheet(sun,cabin.slice(2,6)); sheet(glass,cabin.slice(5));
    for(const s of [-1,1]){
      sheet(glass,[[[-1.443,.91,s*.695],[-.749,1.373,s*.635]],
        [[-1.176,.884,s*.795],[-.596,.822,s*.817]]]);
      line(sun,windows.map(([x,h,w])=>[x,h,s*w]),.055);
      line(yellow,[[-.773,1.345,s*.646],[-.701,1.189,s*.703],[-.662,.829,s*.821]],.064);
      line(black,[[-.822,.871,s*.738],[-.16,.821,s*.742],[.847,.821,s*.746]],.029);
      line(0x84b6cc,[[.166,1.362,s*.53],[.543,1.102,s*.581],[.761,.929,s*.596]],.012);
      line(black,[[-1.853,.925,s*.629],[-1.944,1.043,s*.636]],.043);
    }
    brick(black,[-1.946,1.052,0],[.231,.057,1.869],.028,'satin',[0,0,-.128]);
    const ribbon=[...profile.filter(([x])=>x<-1.5).map(([x,w,h,c])=>[x,c+.012]),
      ...windows.map(([x,h])=>[x,h+.058]),
      ...profile.filter(([x])=>x>.9).map(([x,w,h,c])=>[x,c+.012])];
    sheet(scarlet,ribbon.map(([x,h])=>[[x,h,-.144],[x,h,.144]]),'silk');
    for(const s of [-1,1]){
      line(gold,ribbon.map(([x,h])=>[x,h,s*.141]),.008,'steel',46);
    }
    bow(p,-.343,1.493,0,1.106);
  }

  function plane(p){
    const {sphere,brick,cylinder,ring,line,sheet}=p;
    // A closed, tapered wing built from a stack of aerofoil sections.
    function wing(stations,side,color){
      const cross=[[0,0],[.11,.062],[.39,.081],[.85,.025],[1,0],[.85,-.016],[.17,-.031],[0,0]];
      sheet(color,stations.map(([x,y,z,w])=>cross.map(([u,v])=>[x-w*u,y+w*v,z*side])));
    }
    const fuselage=[[-2.133,1.264,.019],[-1.79,1.186,.191],[-1.21,1.005,.326],[-.685,.95,.397],
      [.019,.95,.407],[.988,.952,.397],[1.33,.944,.369],[1.59,.916,.315],
      [1.845,.854,.222],[2.046,.833,.152],[2.154,.821,.063],[2.17,.82,0]];
    function hull(pts,color,lo,hi,offset=0,count=10){
      sheet(color,pts.map(([x,y,r])=>Array.from({length:count+1},(_,i)=>{
        const a=lo+(hi-lo)*i/count;
        return [x,y+(r+offset)*sin(a),(r+offset)*cos(a)];
      })));
    }
    hull(fuselage,snow,0,tau,0,24);
    for(const side of [-1,1]){
      const at=(x,y,z)=>[x,y,side*z];
      const angle=side===1?0:PI;
      hull(fuselage.slice(1,-1),blue,angle-side*.635,angle-side*.245,.007,3);
      hull(fuselage.slice(1,-1),gold,angle-side*.218,angle-side*.154,.008,2);
      hull(fuselage.slice(6,9),glass,angle+side*.294,angle+side*1.11,.014,6);
      line(snow,[at(1.576,1.208,.146),at(1.604,1.001,.32)],.014);
      for(let i=0;i<7;i++){
        const x=1.093-.263*i, z=.381-.027*x*x;
        sphere(chrome,at(x,1.049,z),[.086,.119,.042],'steel');
        sphere(glass,at(x,1.049,z+.024),[.071,.096,.042]);
        sphere(light,at(x+.025,1.093,z+.057),[.023,.019,.008],'lit');
      }
      wing([[.814,.707,.248,1.337],[.552,.686,.692,1.003],[-.378,.862,1.623,.396],
        [-.497,1.111,1.71,.252],[-.522,1.131,1.722,.233]],side,snow);
      wing([[-1.417,1.167,.09,.619],[-1.798,1.223,.826,.308],[-1.811,1.223,.857,.265]],side,blue);
      line(chrome,[at(.705,.713,.312),at(.526,.689,.705),at(-.374,.866,1.626)],.019);
      line(blue,[at(-.408,.906,1.634),at(-.52,1.134,1.714),at(-.755,1.134,1.719)],.023);
      sphere(side>0?0xff3535:0x42efce,at(-.527,1.145,1.722),[.054,.041,.027],'lit');
      // Twin nacelles and turbine crowns with a blue centre spinner.
      brick(blue,at(-1.057,.972,.425),[.471,.138,.553],.036);
      cylinder(snow,at(-1.08,1.039,.622),.233,.742,'x','gloss',.158);
      cylinder(blue,at(-1.489,1.039,.622),.162,.107,'x','gloss',.128);
      ring(gold,at(-.756,1.039,.622),.229,.018,'steel','x');
      ring(chrome,at(-.711,1.039,.622),.217,.026,'steel','x');
      cylinder(black,at(-.695,1.039,.622),.195,.032,'x','satin');
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        brick(0x677987,at(-.669,1.039+.101*cos(a),.622+.101*sin(a)),
          [.019,.154,.029],0,'steel',[side*(a-.242),0,0]);
      }
      sphere(chrome,at(-.651,1.039,.622),[.088,.061,.061],'steel');
      // Landing gear and rubber tyres.
      line(black,[at(-.218,.683,.541),at(-.367,.19,.56)],.047);
      cylinder(rubber,at(-.373,.168,.563),.168,.146,'z','satin');
      cylinder(chrome,at(-.373,.168,.644),.09,.038,'z','steel');
      // Tail fin and painted flash.
      sheet(snow,[[at(-1.875,1.237,.096),at(-1.187,1.248,.091)],
        [at(-2.123,1.893,.042),at(-1.813,1.894,.042)]]);
      sheet(blue,[[at(-2.036,1.651,.069),at(-1.575,1.656,.069)],
        [at(-2.149,1.972,.043),at(-1.891,1.973,.043)]]);
      line(gold,[at(-2.051,1.66,.072),at(-1.597,1.669,.073)],.02);
    }
    line(snow,[[-1.254,1.218,0],[-1.887,1.935,0]],.058);
    line(blue,[[-1.889,1.953,0],[-2.141,1.951,0]],.047);
    line(chrome,[[1.341,.662,0],[1.496,.135,0]],.047);
    cylinder(rubber,[1.496,.149,0],.149,.167,'z','satin');
    cylinder(chrome,[1.496,.149,0],.072,.184,'z','steel');
    hull([[-.207,.95,.403],[.021,.95,.407],[.076,.95,.407]],scarlet,0,tau,.013,28);
    bow(p,-.082,1.367,0,1.034);
  }

  function atm(p){
    const {sphere,brick,cylinder,label,pivot}=p;
    const navy=0x152941, denim=0x264367, mint=0x44ebcb;
    brick(black,[0,.128,0],[1.92,.256,1.304],.072,'satin');
    brick(denim,[0,1.557,-.137],[1.843,2.881,1.028],.106,'satin');
    brick(navy,[0,.772,.081],[1.855,1.261,1.134],.08);
    brick(0x2e5276,[0,.711,.647],[1.647,.919,.06],.025,'satin');
    brick(black,[0,.71,.683],[1.137,.249,.099],.038,'satin');
    brick(mint,[0,.773,.738],[.968,.031,.034],.014,'lit');
    cylinder(chrome,[.661,.421,.69],.058,.052,'z','steel');
    brick(black,[.661,.421,.722],[.014,.061,.011]);
    for(const s of [-1,1]){
      brick(blue,[s*.84,2.133,.411],[.171,1.613,.25],.068);
      brick(light,[s*.84,2.122,.539],[.043,1.032,.011],0,'lit');
      brick(0x4b6a8e,[s*.93,.798,.052],[.018,.413,.417],.008);
      brick(mint,[s*.941,.798,.052],[.011,.268,.069],0,'lit');
      brick(mint,[s*.941,.798,.052],[.011,.069,.268],0,'lit');
      for(let i=0;i<7;i++) brick(black,[s*.924,2.34-.065*i,-.123],[.013,.032,.44]);
    }
    brick(black,[0,2.141,.418],[1.47,1.064,.22],.088);
    label([0,2.147,.533],1.307,.875,(c,w,h)=>{
      const grd=c.createLinearGradient(0,0,w,h);
      grd.addColorStop(0,'#0c5679');grd.addColorStop(1,'#0a2048');
      c.fillStyle=grd;c.fillRect(0,0,w,h);
      c.fillStyle='#64ffdb'; c.textAlign='center'; c.font='bold 31px sans-serif';
      c.fillText('HAPPY  BONUS',w/2,66);
      c.fillStyle='white'; c.font='bold 88px sans-serif';c.fillText('¥ 8888',w/2,178);
      c.fillStyle='#43ffd8'; c.fillRect(77,232,358,56);
      c.fillStyle='#0b324b';c.font='bold 27px sans-serif'; c.fillText('CASH  OUT',w/2,269);
    });
    brick(blue,[0,2.88,.044],[1.941,.465,1.391],.091);
    label([0,2.87,.744],1.251,.34,(c,w,h)=>{
      c.fillStyle='#15458d'; c.fillRect(0,0,w,h);
      c.fillStyle='#eefffe'; c.font='900 131px sans-serif'; c.textAlign='center';
      c.fillText('A T M',w/2,h*.846);
    });
    for(const s of [-1,1]) sphere(mint,[.792*s,2.874,.726],[.061,.061,.032],'lit');
    brick(denim,[0,1.365,.558],[1.864,.342,.656],.087,'satin',[.274,0,0]);
    brick(black,[-.286,1.512,.68],[.76,.074,.422],.03,'satin',[.274,0,0]);
    for(let i=0;i<12;i++){
      const dz=Math.floor(i/4)-1;
      brick(i%4===3?[scarlet,gold,mint][dz+1]:chrome,[-.539+(i%4)*.166,1.564-dz*.03,.69+dz*.115],
        [.127,.033,.091],.012,'satin',[.274,0,0]);
    }
    brick(black,[.456,1.533,.671],[.474,.051,.111],.02,'satin',[.274,0,0]);
    brick(mint,[.456,1.561,.677],[.367,.011,.047],0,'lit',[.274,0,0]);
    // Individually animated bundles, all driven by absolute time for scrubbing.
    for(let i=0;i<3;i++){
      pivot(0,.674,.707,()=>{
        brick(0x399974,[0,0,.209],[.855,.054,.439],.009,'satin');
        brick(0x9bf0ae,[0,.031,.209],[.842,.014,.423]);
        brick(0x3eaa70,[0,.04,.209],[.752,.008,.349]);
        cylinder(0x88de9b,[0,.049,.209],.129,.012,'y','satin');
        brick(cream,[0,.001,.214],[.142,.107,.453],.011,'satin');
      },(obj,t)=>{
        obj.visible=t>=0;
        const f=(max(0,t)*.57+i/3)%1;
        obj.rotation.x=.079+f*f*.773;
        obj.rotation.y=sin(i*4)*f*.206;
        obj.position.set(sin(i*4)*f*.112,.661-.441*f*f,.657+.536*f);
        obj.scale.setScalar(min(1,(1-f)*6,.54+f*4));
      });
    }
  }

  function gpu(p) {
    const {brick,cylinder,ring,line,sheet,label,pivot}=p;
    const steel=0x566682, edge=0xa1b2bc;
    brick(black,[0,.923,0],[4.209,1.711,.679],.124,'satin');
    brick(steel,[0,.933,.244],[4.238,1.749,.384],.125,'steel');
    brick(black,[0,.914,.401],[4.038,1.422,.166],.076,'satin');
    brick(edge,[-2.126,.927,-.056],[.085,1.854,.878],.034,'steel');
    brick(edge,[-2.126,1.806,-.128],[.092,.101,.655],.017,'steel');
    for(let k=0;k<4;k++) brick(0x0b1826,[-2.178,.337+k*.354,-.065],[.039,.236,.169]);
    brick(gold,[-.413,.072,-.223],[1.567,.144,.086],.018,'steel');
    for(let i=0;i<25;i++) brick(black,[-1.099+i*.058,.046,-.175],[.017,.084,.012]);
    for(let i=0;i<24;i++) brick(0x8794a8,[-1.664+i*.143,1.748,-.106],[.047,.093,.414],.015,'steel');
    for(const s of [-1,1]){
      for(let i=0;i<3;i++) {
        const d=.147*i;
        line([light,0x6efee0,0xab75ff][i],[[s*(1.831-d),.205,.514],[s*(1.683-d),.153,.515],
          [s*(1.376-d),.151,.515]],.023,'lit');
      }
      for(const y of [.229,1.589]){
        cylinder(chrome,[s*1.954,y,.478],.045,.061,'z','steel');
        brick(black,[s*1.954,y,.512],[.055,.011,.007]);
      }
    }
    for(let i=-1;i<=1;i++){
      const x=i*1.317, y=.891, r=i===0?.618:.591;
      cylinder(0x0b101a,[x,y,.492],r,.067,'z','satin');
      ring(edge,[x,y,.519],r+.013,.036);
      ring(0x63eeff,[x,y,.544],r-.02,.014,'lit');
      pivot(x,y,.544,()=>{
        for(let j=0;j<11;j++){
          const a=j*tau/11;
          const blade=(t,r,z)=>[cos(a+t)*r,sin(a+t)*r,z];
          const angles=[[0,.146],[-.064,.30],[.005,r*.788],[.159,r*.935]];
          const rows=angles.map(([b,d])=>[blade(b,d,-.003),blade(b+.19,d,.043),blade(b+.41,d,.062)]);
          sheet(0x475770,rows);
          line(0x9caebe,rows.map(r=>r[2]),.009,'steel',5);
        }
      },(obj,t)=>{obj.rotation.z=t*(i===0?-3.6:3.6);});
      cylinder(0x7f93aa,[x,y,.598],.198,.103,'z','steel');
      cylinder(black,[x,y,.644],.15,.033,'z','satin');
      const points=[[-.013,.11],[.072,.108],[-.006,0],[.056,0],[-.056,-.116],[-.023,-.019],[-.084,-.018],[-.013,.11]];
      line(gold,points.map(([dx,dy])=>[x+dx,y+dy,.667]),.015,'lit');
    }
    brick(black,[0,1.678,.482],[1.256,.297,.129],.053);
    label([0,1.678,.55],1.113,.243,(c,w,h)=>{
      c.fillStyle='#0f1620'; c.fillRect(0,0,w,h);
      c.fillStyle='#d6ff85'; c.font='900 italic 110px sans-serif'; c.textAlign='center';
      c.fillText('5090',w/2,h*.844);
    });
    for(let i=0;i<2;i++) brick(i?0x61efff:0xa4fff4,[2.099,.892,.287+i*.087],[.065,1.095,.037],.016,'lit');
  }

  function box(p) {
    const {brick,sphere}=p;
    brick(0x06786b,[0,1,0],[2.567,2,2.149],.116);
    brick(0x096257,[0,1.865,0],[2.599,.176,2.179],.052);
    brick(0x0db398,[0,2.104,0],[2.766,.452,2.314],.07);
    for(const s of [-1,1]){
      brick(scarlet,[0,.98,1.082*s],[.427,1.944,.046],.022,'silk');
      brick(scarlet,[1.291*s,.98,0],[.046,1.944,.427],.022,'silk');
      brick(scarlet,[0,2.104,1.163*s],[.465,.468,.041],.019,'silk');
      brick(scarlet,[1.39*s,2.104,0],[.041,.468,.465],.019,'silk');
      for(const y of [.152,1.621]){
        brick(gold,[0,y,s*1.077],[2.429,.045,.025],.011,'steel');
        brick(gold,[s*1.283,y,0],[.025,.045,2.05],.011,'steel');
      }
      for(const side of [-1,1]){
        for(let i=0;i<3;i++)for(let j=0;j<3;j++){
          const y=.412+i*.479;
          sphere(gold,[s*(.428+j*.302),y,side*1.077],[.044,.044,.017],'steel');
          sphere(gold,[side*1.287,y,s*(.36+j*.277)],[.017,.044,.044],'steel');
        }
      }
    }
    brick(scarlet,[0,2.333,0],[2.808,.045,.464],.022,'silk');
    brick(scarlet,[0,2.34,0],[.465,.045,2.358],.022,'silk');
    bow(p,0,2.365,0,1.473);
  }

  function cat(p){
    const {sphere,line,ring,sheet,pivot}=p;
    const orange=0xff992d, stripe=0xb75020, rose=0xff9190;
    sphere(orange,[0,.995,0],[.872,.982,.757],'satin',null,32);
    sphere(cream,[0,.862,.443],[.634,.763,.409],'satin',null,24);
    line(orange,[[.414,.411,-.243],[1.24,.214,-.011],[1.463,.621,.22],[1.309,.838,.32]],.183,'satin');
    sphere(cream,[1.313,.833,.318],[.183,.184,.181],'satin');
    for(const s of [-1,1]){
      const at=(x,y,z)=>[x*s,y,z];
      sphere(orange,at(.634,.446,.041),[.461,.434,.636],'satin');
      sphere(cream,at(.662,.203,.368),[.364,.203,.427],'satin');
      sphere(orange,at(.394,.819,.655),[.247,.633,.24],'satin',[0,0,-.197*s]);
      sphere(cream,at(.302,.238,.735),[.255,.237,.295],'satin');
    }
    ring(scarlet,[0,1.521,0],.754,.137,'satin','y');
    sphere(gold,[0,1.284,.897],[.185,.197,.183],'steel');
    line(black,[[0,1.19,1.061],[0,1.298,1.085]],.019,'satin');
    pivot(0,2.213,0,()=>{
      sphere(orange,[0,0,0],[1.126,.923,.898],'satin',null,40);
      for(const s of [-1,1]){
        const at=(x,y,z)=>[x*s,y,z];
        sphere(cream,at(.255,-.347,.752),[.439,.304,.182],'satin',null,24);
        sphere(black,at(.455,.026,.823),[.138,.189,.097],'gloss',null,24);
        sphere(snow,at(.42,.105,.903),[.048,.053,.035],'lit');
        sphere(rose,at(.753,-.202,.653),[.134,.063,.046],'satin',[0,.587*s,0]);
        line(stripe,[at(0,-.243,.934),at(.113,-.366,.946),at(.214,-.321,.94)],.018,'satin');
        for(let i=0;i<3;i++){
          line(cream,[at(.573,-.311-i*.057,.85),at(1.124,-.211-i*.181,.897)],.011,'satin');
          const y=.357-i*.126;
          const stroke=[1.253,1.133,1.025,.929].map((a,i)=>{
            const h=y-.025*i, radius=Math.sqrt(1-(h/.923)**2);
            return at(sin(a)*radius*1.121,h,cos(a)*radius*.891);
          });
          line(stripe,stroke,.037,'satin');
        }
        const ear=[[at(.342,.502,.348),at(.721,.39,.547),at(1.062,.28,.27)],
          [at(.684,.857,.286),at(.869,.776,.386),at(.985,.795,.244)],
          [at(.904,1.035,.178),at(.93,1.045,.193),at(.953,1.031,.162)]];
        sheet(orange,ear);sheet(orange,ear.map(row=>row.map(([x,y,z])=>[x,y,-z])));
        for(const i of [0,2]) sheet(orange,ear.map(row=>[row[i],[row[i][0],row[i][1],-row[i][2]]]));
        sheet(rose,[[at(.653,.609,.462),at(.793,.557,.522),at(.929,.514,.412)],
          [at(.828,.831,.345),at(.886,.913,.298),at(.918,.834,.349)]]);
        line(stripe,[at(.307,.795,.402),at(.273,.614,.631),at(.23,.529,.717)],.057,'satin');
      }
      line(stripe,[[0,.89,.26],[0,.713,.602],[0,.442,.793]],.073,'satin');
      sphere(rose,[0,-.212,.922],[.099,.065,.053],'satin');
    },(obj,t)=>{obj.rotation.y=.124*sin(t*1.86);obj.rotation.z=.066*sin(t*2.21);});
  }

  const designs={car,plane,atm,gpu,box,cat};
  function create(id){
    const p=workshop();
    (Object.hasOwn(designs,id)?designs[id]:box)(p);
    const model=p.finish(), group=new T.Group();
    group.name='gift-'+id;
    const b=new T.Box3().setFromObject(model), centre=b.getCenter(V());
    model.position.set(-centre.x,-b.min.y,-centre.z);
    group.add(model);
    group.userData.pose=model.userData.pose;
    return group;
  }
  window.Gifts={create};
})();
