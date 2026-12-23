/* Scenic pieces are batched by geometry so the town needs only a few draw calls. */
(() => {
  'use strict';
  const T=THREE, pi=Math.PI, tau=pi*2;
  function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);}
  function scenery(roof){
    const set=new T.Group(),r=rng(451),m=new T.Object3D(),batches={};
    const units={cube:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(1,10,7),
      fir:new T.CylinderGeometry(.05,1,1,13),rod:new T.CylinderGeometry(1,1,1,12),
      star:new T.OctahedronGeometry(1)};
    function part(shape,c,x,y,z,w,h,d,roll=0,pitch=0,yaw=0,glow=false){
      const key=shape+(glow?'*':'');
      const arr=(batches[key]??=[]);
      m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(pitch,yaw,roll,'YXZ');m.updateMatrix();
      arr.push([m.matrix.clone(),c]);
    }
    const box=(...a)=>part('cube',...a);
    const snow=0xbad5f4, spruce=0x075e59, ice=0x859dd1, wood=0x73313b, gold=0xffbc43;
    function bulb(x,y,z,q,c=0xffefa6){part('ball',c,x,y,z,q,q*1.17,q,0,0,0,true);}
    function pine(x,y,z,s,lit=false){
      part('rod',0x633238,x,y+.33*s,z,.115*s,.66*s,.115*s);
      part('ball',snow,x,y,z,.72*s,.18*s,.64*s);
      for(let i=0;i<4;i++){
        const radius=(1.01-i*.174)*s,cy=y+(.95+i*.67)*s;
        part('fir',[0x0b4d59,0x05615b,0x07675d,0x087265][i],x,cy,z,radius,1.27*s,radius);
        part('fir',snow,x,cy+.18*s,z,radius*.84,1.05*s,radius*.84);
        if(lit)for(let k=0;k<10-i;k++){
          const a=pi*(k/(9-i)-.5),dy=(k%2)*.114*s,rad=radius*(.982-dy/s*.83);
          const xx=x+Math.sin(a)*rad,zz=z+Math.cos(a)*rad;
          bulb(xx,cy-.57*s+dy,zz,.043*s,[0xffec8e,0xff8052,0xfffbcb][(i+k)%3]);
          if(k%2===0)part('ball',(k+i)%3?0xe72e39:gold,xx,cy-.68*s+dy,zz,.078*s,.085*s,.078*s);
        }
      }
      if(lit)for(const zrot of [0,pi*.5])part('star',0xffdb51,x,y+3.62*s,z,.092*s,.29*s,.12*s,zrot,0,0,true);
    }
    function windowAt(x,y,z,s){
      box(0x502839,x,y,z,1.15*s,1.55*s,.1*s);
      box(0xffc35c,x,y,z+.061*s,s,1.39*s,.04*s,0,0,0,true);
      box(0x924433,x,y,z+.12*s,.077*s,1.4*s,.085*s);
      box(0x924433,x,y+.126*s,z+.12*s,s,.08*s,.085*s);
      box(snow,x,y-.76*s,z+.14*s,1.23*s,.13*s,.24*s);
    }
    function cottage(x,y,z,s,c){
      box(c,x,y+1.5*s,z,3.6*s,3*s,2.6*s);
      box(c,x,y+2.88*s,z,2.47*s,2.47*s,2.605*s,pi/4);
      for(let j of [-1,1]){
        box(0x342e4b,x+j*.958*s,y+3.534*s,z,3.05*s,.33*s,3.15*s,-j*pi/4);
        box(snow,x+j*1.035*s,y+3.68*s,z,3.02*s,.24*s,3.24*s,-j*pi/4);
        windowAt(x+j*.94*s,y+1.55*s,z+1.32*s,.82*s);
        for(let k=0;k<9;k++)
          bulb(x+j*(.07+k*.226)*s,y+(4.43-k*.226)*s,z+1.6*s,.048*s);
      }
      windowAt(x,y+3.25*s,z+1.32*s,.57*s);
      box(0x7d3b43,x+s,y+3.7*s,z,.54*s,1.38*s,.61*s);
      box(snow,x+s,y+4.38*s,z,.64*s,.22*s,.74*s);
      part('ball',snow,x,y,z,2.3*s,.41*s,2.14*s);
    }
    const ground=roof?-5.9:0;
    box(ice,0,ground-.43,-5,70,.85,48);
    for(let j=-10;j<=10;j++){
      const s=.67+r()*.7;
      cottage(4.85*j,ground,-14-r()*6,s,[wood,0x96493f,0x385075,0x284359][Math.floor(r()*4)]);
      pine(j*3.6+1,ground,-10-r()*4,.64+r()*.72);
    }
    if(roof){
      box(wood,0,-4.32,-.2,8.45,8.06,5.8);
      for(let i=-2;i<=2;i++){
        windowAt(i*1.65,-1.8,2.74,.78);
        if(i!==0)windowAt(i*1.65,-4.04,2.74,.78);
      }
      box(0x5e2432,0,-3.02,2.79,8.47,.16,.18);
      box(snow,0,-2.94,2.85,8.52,.09,.31);
      box(0x17384d,0,-4.65,2.77,1.23,2.74,.21);
      box(0xffd989,0,-3.93,2.89,.87,.55,.09,0,0,0,true);
      part('ball',gold,.39,-4.82,2.95,.067,.067,.067);
      box(0x50344e,0,-.32,-.06,8.96,.31,6.02);
      box(snow,0,-.13,-.06,9,.26,6.08);
      for(let i=0;i<41;i++){
        const x=i*.215-4.3;
        part('ball',snow,x,-.132,2.97,.22,.121+r()*.17,.175);
        bulb(x,-.45-.1*Math.sin(i*pi/10)**2,3.01,.047,i%2?0xffcc50:0xfffbda);
      }
      for(let i=0;i<6;i++)for(let j=0;j<3;j++)
        box(i%2?0xaa4b42:0x8a3737,3.09+j*.345,.133+i*.27,-2,.337,.262,1);
      box(snow,3.43,1.63,-2,1.28,.19,1.24);
      for(let s of [-1,1])pine(5.4*s,ground,-3.2,2.25,true);
    } else {
      box(0xa2bfde,0,-.09,-2,40,.18,30);
      for(let a of [-1,1]){
        cottage(2.47*a,0,-7.4,.74,a>0?0x913c3c:0x405782);
        cottage(6.2*a,0,-5.7,1.08,a>0?0x47557c:0x853042);
        pine(a*3.74,0,-2.32,a>0?1.13:1.06,true);
        pine(a*4.67,0,-.54,.91,true);
        pine(a*5.36,0,1,.63);
        const x=a*2.66;
        part('rod',0x343650,x,1.5,-4,.055,3,.055);
        part('rod',0x343650,x,.31,-4,.12,.62,.12);
        part('ball',0xffdf8a,x,3.18,-4,.23,.34,.23,0,0,0,true);
        part('fir',0x413249,x,3.6,-4,.36,.38,.36);
        part('ball',snow,x,3.72,-4,.21,.118,.21);
        for(let i=0;i<18;i++){
          const z=r()*6-4;
          part('ball',snow,a*(2.98+r()*3),-.05,z,.56+r(),.09+r()*.22,.48+r());
        }
      }
    }
    const lit=new T.MeshLambertMaterial(),light=new T.MeshBasicMaterial();
    for(const [name,items] of Object.entries(batches)){
      const mesh=new T.InstancedMesh(units[name.replace('*','')],name.endsWith('*')?light:lit,items.length);
      items.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,new T.Color(c));});
      set.add(mesh);
    }
    return set;
  }
  function sky(w,h) {
    const out=document.createElement('canvas');out.width=w;out.height=h;
    const c=out.getContext('2d'),r=rng(965);
    const g=c.createLinearGradient(0,0,0,h);
    [[0,'#071736'],[.26,'#113870'],[.53,'#4476b6'],[.73,'#e7acaa'],[1,'#ffd5c7']].forEach(([k,v])=>g.addColorStop(k,v));
    c.fillStyle=g;c.fillRect(0,0,w,h);
    function mist(x,y,r,color){
      const grad=c.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,color);grad.addColorStop(1,'transparent');c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.globalCompositeOperation='screen';mist(.11*w,.39*h,w*.43,'#1c95b68a');mist(.92*w,.31*h,w*.42,'#98348f61');
    const radius=Math.min(w,h)*.048;
    mist(.86*w,.114*h,radius*3.7,'#ffe38597');
    c.fillStyle='#ffe6a2';c.beginPath();c.arc(.86*w,.114*h,radius,0,tau);c.fill();
    c.globalCompositeOperation='source-over';
    for(let i=0;i<210;i++){
      const x=r()*w,y=r()*h*.52,q=(.00035+r()*.0017)*w;
      c.fillStyle='rgba(253,238,198,'+(.16+r()*.83)+')';c.beginPath();c.arc(x,y,q,0,tau);c.fill();
      if(i%15===0)mist(x,y,q*9,'#ffdc9577');
    }
    for(let i=0;i<2;i++){
      c.fillStyle=i?'#405889':'#6482b4';
      c.beginPath();c.moveTo(0,h);
      for(let j=0;j<=24;j++)c.lineTo(w*j/24,h*(.56+i*.075-r()*.13));
      c.lineTo(w,h);c.fill();
    }
    return out;
  }
  window.Winter={scenery,sky,rng};
})();
