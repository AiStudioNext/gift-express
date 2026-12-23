/* All shot transforms are evaluated from absolute time. A jump to frame n
   uses exactly the same function as an uninterrupted 30 fps render. */
(() => {
  'use strict';
  const T=THREE,{PI,sin,cos,min,max,pow}=Math, tau=PI*2;
  const mix=(a,b,k)=>a+(b-a)*k;
  const clip=(x,a=0,b=1)=>max(0,min(1,(x-a)/(b-a)));
  const ease=x=>x*x*(3-2*x);
  const S=(x,a,b)=>ease(clip(x,a,b));
  const pop=x=>1+2.6*(x-1)**3+1.6*(x-1)**2;
  const seq=multi=>multi?[0,226,424,579,787]:[0,120,240,360];
  const guest=id=>['boy','girl','cat'].includes(id);
  const giftScale={car:.78,plane:.75,atm:.85,gpu:.74,box:.7,cat:.64,custom:1,boy:1.08,girl:1.08};
  const heading={car:-.52,plane:-.65,gpu:-.18,atm:-.22,box:-.24};
  function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function paintText(c,str,w,y,size,color){
    c.save();c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+size+'px "Microsoft YaHei",sans-serif';
    c.fillText(str,0,y,w);c.restore();
  }
  function imageCard(item,pic){
    const g=new T.Group(), cv=canvas(768), c=cv.getContext('2d');
    c.translate(384,384);
    if(pic){
      c.shadowBlur=18;c.shadowColor='#10204859';c.shadowOffsetY=10;
      c.beginPath();c.roundRect(-360,-360,720,720,40);c.clip();
      c.drawImage(pic,-360,-360,720,720);
    }else{
      c.fillStyle='#ae1c33';c.beginPath();c.roundRect(-367,-244,734,488,38);c.fill();
      c.fillStyle='#fff5ce';c.beginPath();c.roundRect(-360,-246,720,477,34);c.fill();
      c.strokeStyle='#bd803d';c.lineWidth=4;c.setLineDash([13,10]);
      c.beginPath();c.roundRect(-338,-223,676,431,20);c.stroke();
      c.fillStyle='#d6363d';c.beginPath();c.arc(0,-119,56,0,tau);c.fill();
      paintText(c,'★',88,-115,62,'#ffe79e');
      paintText(c,item.name||'神秘礼物',608,28,Math.min(116,610/Math.max(1,[...item.name].length)),'#133e38');
      paintText(c,'G I F T    V O U C H E R',550,145,31,'#aa572e');
    }
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const tile=new T.Mesh(new T.PlaneGeometry(2.72,2.72),new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,alphaTest:.08}));
    tile.position.y=pic?1.32:1.22;g.add(tile);
    if(!pic){
      const stand=Gifts.create('box');stand.scale.set(.68,.16,.56);g.add(stand);tile.position.z=.08;
    }
    return g;
  }
  function makeGift(item,pic){
    if(item.glb)return pic.clone(true);
    if(item.id==='custom')return imageCard(item,pic);
    if(['boy','girl'].includes(item.id))return Cast.create(item.id,pic);
    return Gifts.create(item.id);
  }
  function lights(scene,shadows=false){
    const hemi=new T.HemisphereLight(0xfffaf2,0xb7bbdf,1.78);
    const key=new T.DirectionalLight(0xffecd2,2.14);key.position.set(4,8,6);
    const rim=new T.DirectionalLight(0xbde7ff,1.83);rim.position.set(-5,4,-4);
    if(shadows){
      key.castShadow=true;
      Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:27});
      key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0004;key.shadow.normalBias=.021;
    }
    scene.add(hemi,key,rim);
    return indoor=>{
      hemi.groundColor.set(indoor?0xffcdbf:0xb7bbdf);
      rim.color.set(indoor?0xffce80:0xbde7ff);
    };
  }
  function shadow(){
    const cv=canvas(128),c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,.55],[.4,.39],[.72,.17],[1,0]])g.addColorStop(p,'rgba(19,21,55,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
    const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false}));
    m.rotation.x=-PI/2;return m;
  }
  function dispose(g){
    g.removeFromParent();
    const seen=new Set();
    g.traverse(obj=>{
      for(const x of [obj.geometry,...Object.values(obj.material||{}).filter(v=>v?.isTexture),obj.material])
        if(x && !seen.has(x)){x.dispose();seen.add(x);}
    });
  }
  function textureCoord(g){return new T.Box3().setFromObject(g).getSize(new T.Vector3());}
  function Director(){
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(), light=lights(scene,true), camera=new T.PerspectiveCamera(48,1,.1,100);
    const street=Winter.scenery(false),roof=Winter.scenery(true),room=Room.create();
    for(const set of [roof,street])set.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
    room.traverse(o=>{
      if(o.geometry?.type==='CircleGeometry'&&o.material.map){
        const old=o.material;o.material=new T.MeshLambertMaterial({map:old.map,color:0xdccfcf});
        old.dispose();o.receiveShadow=true;
      }
    });
    const sleigh=Fleet.sleigh(),heli=Fleet.heli(),box=Gifts.create('box');
    const sa=shadow(),sb=shadow(),sg=shadow(),ss=shadow();
    const rope=new T.Group();
    for(let i=0;i<4;i++){
      const bar=new T.Mesh(new T.CylinderGeometry(.016,.016,1,6),new T.MeshBasicMaterial({color:0xe9c185}));
      rope.add(bar);
    }
    const bills=new T.Group(),rnd=Winter.rng(108);
    for(let i=0;i<28;i++){
      const bill=new T.Mesh(new T.BoxGeometry(.34,.016,.17),new T.MeshPhongMaterial({color:i%2?0x34c77c:0x87e2a5}));
      const stripe=new T.Mesh(new T.BoxGeometry(.07,.018,.17),new T.MeshBasicMaterial({color:0xfff1bd}));
      bill.add(stripe);bill.userData=[rnd()-.5,rnd(),rnd()];bills.add(bill);
    }
    scene.add(street,roof,room,sleigh,heli,rope,box,bills,sa,sb,sg,ss);
    const photo=new Map(),models=new Map();
    let sky,project;
    function model(slot,item,gift=false){
      const old=models.get(slot);
      const id=item.id+(item.id==='custom'&&!item.image?item.name:'');
      if(old?.id===id && old.photo===(item.glb||item.image))return old.group;
      if(old)dispose(old.group);
      const img=photo.get(item.glb||item.image);
      const group=gift?makeGift(item,img):Cast.create(item.id,img);
      group.userData.size=textureCoord(group);
      scene.add(group);models.set(slot,{id,photo:item.glb||item.image,group});return group;
    }
    async function load(p,extra=[]){
      const items=[p.a,p.b,...p.gifts,...extra];
      const required=new Set(items.map(o=>o.glb||o.image).filter(Boolean));
      await Promise.all([...required].map(async url=>{
        if(photo.has(url))return;
        if(items.some(o=>o.glb===url)){photo.set(url,await loadGiftGLB(url));return;}
        const img=new Image();img.src=url;await img.decode();photo.set(url,img);
      }));
      for(const url of photo.keys())if(!required.has(url))photo.delete(url);
      for(const [key,val] of models)if(val.photo&&!required.has(val.photo)){dispose(val.group);models.delete(key);}
      project=p;
    }
    function thumbnail(item,isGift=false,pixels=200){
      const sc=new T.Scene();lights(sc);
      const obj=isGift?makeGift(item,photo.get(item.glb||item.image)):Cast.create(item.id,photo.get(item.glb||item.image));
      sc.add(obj);
      const cam=new T.OrthographicCamera(-1,1,1,-1,.1,40);
      if(isGift){
        obj.rotation.y=item.glb?(item.angle||0)*PI/180:heading[item.id]||-.17;
        const dim=textureCoord(obj),k=1.78/max(dim.x,dim.y+.18*dim.z);
        obj.scale.setScalar(k);obj.position.y=-dim.y*k*.48;
        cam.position.set(0,2.9,10);
      }else{
        obj.scale.setScalar(1.49);obj.position.y=-2.43;cam.position.set(0,.16,9);
      }
      cam.lookAt(0,0,0);renderer.setSize(pixels,pixels,false);renderer.render(sc,cam);
      const out=renderer.domElement.toDataURL();dispose(obj);return out;
    }
    function place(obj,x,y,z,scale,angle=0,tilt=0){
      obj.position.set(x,y,z);obj.scale.setScalar(max(.00001,scale));
      obj.rotation.set(0,angle,tilt,'YXZ');obj.visible=scale>.0001;
    }
    function shade(mesh,obj,w,d,k=1){
      mesh.visible=obj.visible && k>0;
      mesh.position.set(obj.position.x,.029,obj.position.z);
      mesh.scale.set(w,d,1);mesh.material.opacity=k;
    }
    function sling(g,h){
      const up=new T.Vector3(0,1,0),p=heli.position.clone();p.y+=.07;
      const b=g.userData.size;
      rope.children.forEach((c,i)=>{
        const local=new T.Vector3(b.x*(i%2?.37:-.37),b.y*.19,b.z*(i>1?.38:-.38));
        const q=local.multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position);
        q.lerp(p,h);
        const d=p.clone().sub(q);
        c.scale.y=d.length();c.position.copy(q).lerp(p,.5);c.quaternion.setFromUnitVectors(up,d.normalize());
      });
    }
    function shot(ctx,t){
      const p=project,multi=p.multi,cut=seq(multi),f=t*30+.00001;
      let j=0;while(j<cut.length-2 && f>=cut[j+1])j++;
      const k=multi?j:[0,1,3][j], local=t-cut[j]/30,span=(cut[j+1]-cut[j])/30;
      const v=max(0,min(span,local)),item=p.gifts[multi?j:0],hue=item.id;
      const indoors=k===0||k===2;
      const W=ctx.canvas.width,H=ctx.canvas.height,ar=W/H;
      if(!sky||sky.width!==W||sky.height!==H)sky=Winter.sky(W,H);
      if(renderer.domElement.width!==W||renderer.domElement.height!==H)renderer.setSize(W,H,false);
      ctx.drawImage(sky,0,0);
      light(indoors);room.visible=indoors;roof.visible=k===1;street.visible=k===3;
      scene.fog=indoors?null:(scene.userData.fog??=new T.Fog(0x6d79ab,12.5,34));
      for(const {group} of models.values())group.visible=false;
      for(const m of [heli,sleigh,rope,box,ss,bills])m.visible=false;
      const a=model('a',p.a),b=model('b',p.b),g=model('gift'+(multi?j:0),item,true);
      const gs=giftScale[hue],rot=item.glb?(item.angle||0)*PI/180:heading[hue]||0;
      let width=7.14,camX=.45,camY=3.45,focus=1.52,depth=10.4,shake=0;
      let ma='give',mb='idle',mg='wave',hit=0,mark=0;
      if(k===0){
        const impact=multi?1.45:1.5,dt=v-impact;
        const opening=S(v,0,impact),landing=S(dt,.12,multi?1.62:.82);
        hit=dt;
        room.userData.breakWall(dt,!multi||guest(hue));
        shake=(dt>0?Math.exp(-5*dt)*sin(64*dt):0)*.18;
        width=mix(6.84,7.57,landing)-.35*S(v,span-1.5,span);
        camX=mix(-1.05,1.03,v/span);camY=mix(3.38,2.93,v/span);
        if(!multi||guest(hue)){
          const open=clip(dt,0,.65);
          const size=(.57+.039*opening*sin(v*25))*(1-S(dt,0,.45));
          place(box,0,Math.abs(.076*sin(v*14))*opening,0,size,v*.47,.074*sin(v*28)*opening);
          shade(ss,box,3,1.89,.98);
          place(g,0,.38*sin(open*PI),.24,gs*pop(open),rot+(1-open)*.87);
        }else{
          const flight=clip(dt,.31,1.3);
          place(g,0,1.12*sin(PI*flight),mix(-6.3,.29,1-pow(1-flight,2)),dt>.31?gs:0,
            mix(hue==='plane'?-1.43:-.16,rot,landing),.085*sin(flight*PI));
        }
        const show=multi?S(v,3.4,4.74):1;
        place(a,-2.15,.02,mix(-1.1,.07,show),1.04,.45-.26*show);
        if(multi&&v<4.6)ma=v>3.4?'walk':'give';else ma=dt>.82?'wave':'give';
        place(b,2.18+.17*sin(landing*PI),.035+.2*sin(landing*PI),.16,1,-.5+landing*.21);
        if(multi&&!guest(hue)&&dt<.03){
          place(g,1.96,1.07+.05*sin(v*3),.69,.21*gs*(1-S(dt,-.22,.03)),rot+.23*sin(v*3));
        }
        mb=multi&&dt<-.24?'give':dt<-.24?'idle':dt<1.45?'surprise':'cheer';mark=impact+.23;
      }else if(k===1){
        const dt=v-(multi?3.07:2.5),land=clip(v,.37,multi?3.07:2.5);
        const descent=1-land*land,exit=S(dt,.05,1.57);
        const lift=3.29*descent+.23*Math.abs(sin(13*max(0,dt)))*Math.exp(-4*max(0,dt));
        const ground=1-S(dt,-.05,.96);
        hit=dt;mark=multi?3.48:2.82;
        width=7.38+3.98*ground;depth=10.2+ground*3;
        focus=1.5+ground*1.1;camY=3.12+ground*1.36;camX=mix(-1.85,1.7,v/span);
        shake=dt>0?.16*Math.exp(-4.5*dt)*sin(49*dt):0;
        const inCabin=guest(hue);
        const floatX=descent*.32*sin(3*v);
        if(inCabin){
          place(box,floatX,lift,.12,.64*(1-S(dt,.04,.46)),rot);
          place(g,0,.12*sin(PI*clip(dt,0,.58)),.1,gs*pop(clip(dt,.04,.59)),rot);
        }else{
          place(g,floatX,lift,.11,gs,rot-.22*descent,.07*descent*sin(3*v));
        }
        const load=inCabin?box:g;
        const base=gs*g.userData.size.y;
        place(heli,.14+.19*sin(v*2)+exit*4.45,3.35+max(.1,base-1.92)+lift+.067*sin(v*7)+exit*5.4,-.19,1.15,-.14,.065*cos(v*4)+.23*exit);
        heli.userData.pose(t);rope.visible=dt<.51;
        if(rope.visible){
          if(inCabin)box.userData.size??=new T.Vector3(2.82,3.23,2.37);
          sling(load,S(dt,.01,.51));
        }
        place(a,-2.37,.02,.04,1.04,.34);place(b,2.28,.018,.14,1,-.39);
        ma=dt<-.25?'cheer':dt<.53?'surprise':'wave';mb=dt<.5?'surprise':'cheer';
        if(inCabin)shade(ss,box,3,1.7,1-lift/6);
      }else if(k===2){
        const dt=v-1.67,d=S(v,0,1.62);
        room.userData.breakWall(-1,true);mark=1.86;hit=dt;
        camX=mix(1.7,-.77,v/span);width=7.67-.64*v/span;
        const wideItem=!guest(hue)&&gs*g.userData.size.x>2.58;
        const x=-(wideItem?.42:1.09)*(1-d),height=(1-S(v,1.2,1.67))*(.71+.07*cos(v*12));
        place(g,x,guest(hue)?0:height,.28,gs,rot-.26*(1-d),-.095*(1-d));
        place(a,x-mix(wideItem?2.05:1.47,wideItem?2.27:2.03,S(dt,-.29,.55)),.034,.09,1.01,1.23-.89*S(dt,-.12,.94));
        place(b,2.2,.03,.17,1,-.4);
        ma=dt<.13?(guest(hue)?'walk':'give'):dt<.73?'surprise':'wave';mg=dt<0?'walk':'wave';
        mb=dt<.58?'idle':dt<1.6?'surprise':'cheer';
        bills.visible=hue==='atm'&&dt>.89;
        if(bills.visible)bills.children.forEach((bill,i)=>{
          const age=dt-.89-i*.076,[dx,jump,dz]=bill.userData;
          const u=clip(age,0,.65+.22*dz);
          bill.visible=age>=0;
          bill.position.set(-.17+dx*2.47*u,.06+.48*(1-u)+(jump+.23)*1.7*u*(1-u)+i*.001,1+(.42+dz*1.79)*u);
          bill.rotation.set(sin(u*tau)*1.55,dx*7*u,dx*2*sin(u*PI));
        });
      }else{
        const pass=multi?2.3:1.5,dt=v-pass,incoming=S(v,-.13,pass),flee=multi?S(v,4.85,6.94):0;
        const reveal=pop(clip(dt,-.34,.65)),body=S(dt,-.54,.62);
        hit=dt;mark=pass+.12;
        const x=mix(-1.84,-2.04,incoming)+flee*4.97;
        const z=mix(-4.3,-.43,incoming)-5.8*flee;
        const y=.032+(1-incoming)*(ar>1?1.12:1.89)+flee*4.8+.056*(1-incoming+flee)*sin(v*9);
        const turn=-.64-.18*(1-incoming)+flee*1.03;
        place(sleigh,x,y,z,.88,turn,.12*(1-incoming)+.22*flee);sleigh.userData.pose(t);
        const seat=new T.Vector3(.1,.45,0).multiplyScalar(.88).applyQuaternion(sleigh.quaternion).add(sleigh.position);
        place(a,seat.x,seat.y,seat.z,.96,turn+.87);a.rotation.z=sleigh.rotation.z;
        shade(ss,sleigh,3.6,2.07,(1-flee)*incoming*.8);
        place(b,2.16,.01,.41,1.04,-.56+.24*body);
        place(g,mix(x+1.12,.02,1-(1-body)**2),mix(y+.86,.016,body)+sin(PI*body)*.18,mix(z+.58,1.08,body),
          gs*(.13+.82*reveal)*(ar>1?.91:1),rot-.31*(1-body)+.068*sin(dt*2.25),.08*sin(PI*body));
        ma=dt<.49?'give':'wave';mb=dt<.48?'surprise':'cheer';mg='cheer';
        camY=3.45+.38*body;camX=mix(-1.44,.44,incoming)-1.48*flee;
        width=7.05+1.04*(1-incoming)+.66*flee;focus=1.42+.64*flee;
      }
      a.userData.pose(t,ma);b.userData.pose(t+.82,mb);g.userData.pose?.(hue==='atm'&&k===2?v-2.59:t,mg);
      shade(sa,a,1.85,1.12,k===3?0:.85);shade(sb,b,1.8,1.18,.87);
      shade(sg,g,g.userData.size.x*g.scale.x*1.44+.42,max(1.12,g.userData.size.z*g.scale.x*1.22),.92/(1+g.position.y*.87));
      const wide=ar>1;
      if(wide && k===1){const travel=1-S(hit,-.08,1.26);focus+=travel*1.24;width+=travel*2;}
      width*=wide?1.32:1;
      const elevation=focus+(wide?.04:ar<.7?.83:.49);
      camera.position.set(camX,camY+shake,depth);
      camera.aspect=ar;camera.fov=360/PI*Math.atan(width/(2*depth*ar));
      camera.lookAt(0,elevation+shake*.4,0);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0);
      Overlay.draw(ctx,{t,p,item,k,indoors,hit,v,span,mark});
    }
    return {load,draw:shot,thumbnail,renderer};
  }
  window.Director=Director;
})();
