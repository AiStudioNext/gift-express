(() => {
  'use strict';
  const {PI,sin,cos,min,max}=Math,tau=2*PI;
  const rng=Winter.rng(1257),flakes=Array.from({length:230},()=>[rng(),rng(),rng(),rng()]);
  const clamp=t=>min(1,max(0,t));
  function star(c,x,y,r,color,tilt=0){
    c.save();c.translate(x,y);c.rotate(tilt);c.beginPath();c.moveTo(0,-r);
    for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r*.72,0);c.rotate(PI/2);}
    c.closePath();c.fillStyle=color;c.fill();c.restore();
  }
  function sparkle(c,t,h,indoor){
    const v=c.createLinearGradient(0,0,0,h*.41);
    v.addColorStop(0,indoor?'rgba(44,11,16,.78)':'rgba(3,13,40,.33)');v.addColorStop(1,'transparent');
    c.fillStyle=v;c.fillRect(0,0,1000,h*.41);
    c.save();c.globalCompositeOperation='screen';
    for(let i=0;i<(indoor?29:184);i++){
      const [u,p,s,w]=flakes[i],x=u*1040-20+sin(t*.88+s*8)*22;
      const y=(p*(h+80)+t*(indoor?-17:38+s*52)+(h+80))%(h+80)-40;
      const z=indoor?.87:.87+w*w*3.6;
      c.globalAlpha=.28+w*.58;c.fillStyle=indoor?'#ffcb69':'#fffbf2';
      if(i%17===0){star(c,x,y,5+3*sin(3*t+u*8),'#ffde88',u);continue;}
      c.beginPath();c.arc(x,y,z,0,tau);c.fill();
    }
    c.restore();
  }
  function burst(c,d,h,snow){
    if(d<0||d>2.6)return;
    c.save();
    const x=500,y=h*.62;
    const pal=snow?['#fff8dd','#a2ddff','#f9fdff']:['#ff5e50','#ffd151','#fdf4af','#4ee3b3','#fff5eb'];
    for(let i=0;i<90;i++){
      const [a,b,e,f]=flakes[i],q=d-b*.15;
      if(q<0)continue;
      const k=q/(1.19+f*1.3);
      if(k>=1)continue;
      c.save();
      c.globalAlpha=clamp(3*(1-k));
      c.translate(x+(a-.5)*1540*q/(q+.49),y-(.21+e)*680*q+326*q*q);
      c.rotate(d*6+f*5);c.fillStyle=pal[i%pal.length];
      if(i%6===0)star(c,0,0,12,c.fillStyle);
      else {c.scale(.2+.8*Math.abs(cos(7*d+e*5)),1);c.fillRect(-5,-9,10,17);}
      c.restore();
    }
    c.restore();
  }
  function fit(c,text,font,size,width){
    c.font='900 '+size+'px '+font;
    const scale=min(1,width/max(1,c.measureText(text).width));
    c.font='900 '+size*scale+'px '+font;return c.measureText(text).width;
  }
  function draw(c,{t,p,item,k,indoors,hit,v,span,mark}){
    const w=c.canvas.width,h=c.canvas.height*1000/w,wide=h<1000;
    c.save();c.scale(w/1000,w/1000);
    sparkle(c,t,h,indoors);burst(c,hit,h,k===1);
    const a=p.a.name.trim()||'我',b=p.b.name.trim()||'你';
    const after=clamp((v-mark)*5);
    const line=a+'送给'+b;
    const title=item.name.trim()||'神秘礼物';
    const banner=k===3&&p.message.trim()&&hit>.52;
    const gold='#ffe295',u=wide?.74:1;
    const y=h*(wide?.151:h>1550?.185:.15);
    const flying=k===1 && hit<.86;
    if(p.captions!==false){
      c.textAlign='center';c.textBaseline='middle';
      if(flying || (k===3 && p.multi && v>5.19)){
        const caption=flying?(hit<0?a+'的空投要到了':'礼物落地！'):a+'出发啦';
        c.save();c.translate(500,h*.86);
        const len=fit(c,caption,'"Microsoft YaHei",sans-serif',40*u,695);
        c.fillStyle='#142751db';c.beginPath();c.roundRect(-len/2-44*u,-38*u,len+88*u,76*u,38*u);c.fill();
        c.fillStyle='#fff0c9';c.fillText(caption,0,0);c.restore();c.restore();return;
      }
      c.save();c.translate(500,y);
      const font='"Microsoft YaHei", "PingFang SC", system-ui,sans-serif';
      const ink='"STXingkai","华文行楷","KaiTi","Microsoft YaHei",sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
      c.shadowColor=indoors?'#4c1414b3':'#112447b8';c.shadowBlur=12*w/1000;
      c.shadowOffsetY=6*w/1000;
      c.save();c.translate(0,-70*u);
      const n=fit(c,line,font,46*u,wide?570:660);
      c.lineWidth=5;c.strokeStyle=indoors?'#55211288':'#16346688';
      c.strokeText(line,0,0);c.fillStyle='#fff7e5';c.fillText(line,0,0);
      for(let side of [-1,1]){
        const sx=side*(n/2+33);
        star(c,sx,-3,13*u,gold);c.fillStyle=gold;c.fillRect(sx+side*16,-4,side*50*u,2.1*u);
      }
      c.restore();
      c.translate(0,34*u);
      c.rotate(-.047);const z=1+.078*sin(PI*after);c.scale(z,z);
      const msg=after>0?title:(p.multi?['客厅奇遇','屋顶空投','惊喜到家','雪橇特快'][k]:'神秘大礼');
      const m=fit(c,msg,ink,(wide?94:139),wide?650:758);
      const grad=c.createLinearGradient(0,-56*u,0,76*u);
      grad.addColorStop(0,'#fffbe0');grad.addColorStop(.51,'#ffe7a2');grad.addColorStop(1,'#ffc353');
      c.strokeStyle=indoors?'#731f17':'#152e5d';c.lineWidth=12*u;c.strokeText(msg,0,3*u);
      c.shadowColor='transparent';c.fillStyle=grad;c.fillText(msg,0,0);
      for(const s of [-1,1]){
        const x=s*(m/2+51*u);
        star(c,x,-12,23*u,'#ffd573',.16);
        star(c,x-20*s,22,9*u,'#fff4a1');
      }
      c.restore();
      if(banner){
        c.save();c.translate(500,h*(wide?.912:h>1550?.808:.857));const progress=clamp((hit-.52)*3.1);
        c.globalAlpha=progress;c.translate(0,(1-progress)*34);
        const m=fit(c,p.message,font,44*u,742),pad=57*u,ht=83*u;
        c.fillStyle='#ad2632';c.beginPath();c.roundRect(-m/2-pad,-ht/2,m+2*pad,ht,ht/2);c.fill();
        c.strokeStyle='#ffcb78';c.lineWidth=3;c.stroke();c.fillStyle='#fff7dc';c.fillText(p.message,0,0);
        for(let side of [-1,1])star(c,(m/2+pad*.55)*side,-2,10*u,gold);
        c.restore();
      }
    }
    c.restore();
  }
  window.Overlay={draw};
})();
