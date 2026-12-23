/* Local image editor. The circular portrait guide, grid and checkerboard are
   CSS only. The exported canvas always contains just the selected image. */
(() => {
  'use strict';
  const SIDE=720, HALF=SIDE/2;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const invalid='请选择 JPG、PNG 或 WebP 图片。';

  function bitmapType(bytes) {
    const starts=(...prefix)=>prefix.every((value,i)=>bytes[i]===value);
    if(starts(255,216,255)) return 'image/jpeg';
    if(starts(137,80,78,71,13,10,26,10)) return 'image/png';
    if(starts(82,73,70,70) && bytes[8]===87 && bytes[9]===69 && bytes[10]===66 && bytes[11]===80) return 'image/webp';
    return '';
  }

  async function openImage(input){
    let blob=input;
    if(typeof input==='string'){
      const header=/^data:image\/(jpe?g|png|webp);base64,/i.exec(input);
      if(!header) throw Error(invalid);
      try{
        const raw=atob(input.slice(header[0].length));
        const bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
        blob=new Blob([bytes],{type:'image/'+header[1].toLowerCase()});
      }catch{ throw Error('图片数据不完整，请换一张图片。'); }
    }
    if(!(blob instanceof Blob)) throw Error(invalid);
    let bytes;
    try{bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());}
    catch{throw Error('读取图片失败，请重新选择。');}
    const type=bitmapType(bytes);
    if(!type || (blob.type && blob.type.replace('image/jpg','image/jpeg')!==type)) throw Error(invalid);
    const url=URL.createObjectURL(blob.slice(0,blob.size,type));
    try{
      const img=new Image();
      img.src=url;
      await img.decode();
      if(!img.naturalWidth || !img.naturalHeight) throw Error();
      return img;
    }catch{ throw Error('图片无法打开，请换一张清晰完整的图片。'); }
    finally{ URL.revokeObjectURL(url); }
  }

  // Estimate the dominant flat colour along the edge. Flood from matching
  // edge pixels only, so a white logo enclosed by a dark outline is retained.
  function edgeMask(image){
    const scale=Math.min(1,1440/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');
    const w=canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    const h=canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data;
    const output=ctx.createImageData(w,h);
    const border=[], bins=new Map();
    for(let x=0;x<w;x++) border.push(x,x+w*(h-1));
    for(let y=1;y<h-1;y++) border.push(y*w,y*w+w-1);
    let winner=null;
    for(const i of border){
      const j=i*4;
      if(pixels[j+3]<240) continue;
      const r=pixels[j],g=pixels[j+1],b=pixels[j+2];
      const key=(r>>4)*256+(g>>4)*16+(b>>4);
      if(!bins.has(key)) bins.set(key,[0,0,0,0]);
      const bin=bins.get(key);
      bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;
      if(!winner || bin[3]>winner[3]) winner=bin;
    }
    const queue=new Int32Array(w*h), mark=new Uint8Array(w*h);
    function remove(tolerance){
      let first=0,last=0,removed=0,remaining=0;
      const dst=output.data;
      dst.set(pixels);mark.fill(0);
      const ref=winner ? winner.map(v=>v/winner[3]) : [0,0,0];
      const limit=3*tolerance*tolerance;
      function visit(i){
        if(mark[i]) return;
        mark[i]=1;
        const j=i*4;
        const r=pixels[j]-ref[0],g=pixels[j+1]-ref[1],b=pixels[j+2]-ref[2];
        if(pixels[j+3] && (!winner || r*r+g*g+b*b>limit)) return;
        if(dst[j+3]) removed++;
        dst[j+3]=0;
        queue[last++]=i;
      }
      for(const i of border) visit(i);
      while(first<last){
        const i=queue[first++], x=i%w;
        if(x) visit(i-1);
        if(x<w-1) visit(i+1);
        if(i>=w) visit(i-w);
        if(i<w*(h-1)) visit(i+w);
      }
      for(let k=3;k<dst.length;k+=4) if(dst[k]){remaining++;break;}
      ctx.putImageData(output,0,0);
      return {canvas,removed,remaining:!!remaining};
    }
    return remove;
  }

  const style=`
    :host{all:initial}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    dialog{
      font:14px/1.45 system-ui,"Microsoft YaHei",sans-serif;
      color:#173b33;background:#fffefa;border:0;border-radius:16px;
      box-shadow:0 24px 80px #0a201f40;
      width:min(438px,calc(100vw - 24px));max-width:none;
      max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);
      padding:20px 24px 22px;margin:auto;overflow:auto;overscroll-behavior:contain;
    }
    dialog::backdrop{background:rgba(11,31,27,.59);backdrop-filter:blur(5px)}
    header,footer,.row{display:flex;align-items:center;gap:12px}
    header,footer{justify-content:space-between}
    h2{font-size:20px;letter-spacing:.02em;margin:0}
    p{margin:2px 0 15px;font-size:13px;color:#5b6d66}
    button,input{font:inherit;accent-color:#e83932;cursor:pointer}
    button{color:inherit;background:none;border:0;padding:0;font-weight:650;white-space:nowrap}
    button:focus-visible,canvas:focus-visible,input:focus-visible{outline:3px solid #e8393290;outline-offset:2px}
    #close{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#eef2eb}
    #image{
      position:relative;margin:auto;overflow:hidden;
      width:min(100%,max(190px,46vh));width:min(100%,max(190px,46dvh));border-radius:12px;
      background:repeating-conic-gradient(#e4e9e4 0% 25%,#f9faf8 0% 50%) 50%/24px 24px;
    }
    #image.portrait::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;
      box-shadow:0 0 0 300px #062a25a6,inset 0 0 0 2px #ffffffed}
    canvas{width:100%;height:auto;display:block;touch-action:none;cursor:grab;user-select:none}
    canvas:active{cursor:grabbing}
    .row{min-height:39px;gap:10px;font-size:13px;font-weight:600}
    .row:first-of-type{margin-top:6px}
    input[type=range]{min-width:45px;height:28px;margin:0;flex:1}
    input[type=checkbox]{margin:0;width:18px;height:18px}
    output{color:#4a655e;min-width:46px;text-align:right;font-variant-numeric:tabular-nums}
    #tools{margin-top:9px}
    #removeRow{border-top:1px solid #e4e7df;margin-top:4px;padding-top:5px}
    #removeRow label{display:flex;align-items:center;gap:8px;font-weight:600;cursor:pointer}
    #note{font-size:12px;color:#65726c;margin:0;line-height:1.5}
    footer{margin-top:16px;gap:9px}
    footer button{min-height:44px;padding:0 16px;border-radius:12px}
    #reset{padding:0 6px 0 0;margin-right:auto;font-size:13px;color:#526e65}
    #cancel{background:#edf1eb}
    #confirm{background:#e83932;color:white;min-width:116px}
    #confirm:disabled{opacity:.48;cursor:default}
    @media(max-width:440px){
      dialog{padding:15px}
      h2{font-size:18px}
      footer button{padding:0 12px}
      #confirm{min-width:100px}
      footer{gap:6px}
    }
    @media(max-height:650px){
      dialog{padding-block:10px}
      p{margin:0 0 8px}
      footer{margin-top:8px}
      #tools{margin-top:2px}
      #image{width:min(100%,max(164px,40dvh))}
    }`;

  window.cropImage=async function cropImage(fileOrDataURL,isPortrait=false){
    const img=await openImage(fileOrDataURL);
    return new Promise((resolve,reject)=>{
      const host=document.createElement('div');
      const shadow=host.attachShadow({mode:'open'});
      const title=isPortrait?'调整头像':'调整礼物';
      const hint=isPortrait?'把脸移到圆框内，可拖动或双指缩放。':'拖动或缩放礼物，方格区域会保留透明。';
      shadow.innerHTML=`
        <style>${style}</style>
        <dialog aria-labelledby="heading" aria-describedby="guide">
          <header><h2 id="heading">${title}</h2>
            <button id="close" aria-label="关闭"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4L14 14M4 14L14 4"/></svg></button>
          </header>
          <p id="guide">${hint}</p>
          <div id="image" class="${isPortrait?'portrait':''}">
            <canvas width="720" height="720" aria-label="图片预览，可用方向键移动" tabindex="0"></canvas>
          </div>
          <div id="tools">
            <div class="row">
              <label for="zoom">缩放</label><input id="zoom" type="range" min="${isPortrait?100:20}" max="600" value="100">
              <output id="percent" for="zoom">100%</output>
            </div>
            <section ${isPortrait?'hidden':''}>
              <div id="removeRow" class="row">
                <label><input type="checkbox" id="cut">去除纯色背景</label>
              </div>
              <div class="row" id="threshold" hidden>
                <label for="tolerance">容差</label><input id="tolerance" type="range" min="0" max="140" value="26">
                <output id="tol" for="tolerance">26</output>
              </div>
              <p id="note" aria-live="polite">仅去掉与图片边缘相连的相近颜色。</p>
            </section>
          </div>
          <footer>
            <button id="reset">重置</button><button id="cancel">取消</button>
            <button id="confirm">${isPortrait?'使用头像':'使用礼物'}</button>
          </footer>
        </dialog>`;
      const $=selector=>shadow.querySelector(selector);
      const dialog=$('dialog'), canvas=$('canvas'), ctx=canvas.getContext('2d');
      const slider=$('#zoom'), cut=$('#cut'), tolerance=$('#tolerance');
      const maskHint=$('#note').textContent;
      const w=img.naturalWidth,h=img.naturalHeight;
      const fit=SIDE/(isPortrait?Math.min(w,h):Math.max(w,h));
      let x=HALF,y=HALF,zoom=1,source=img,remove=null,maskFrame=0,closed=false;
      const pointers=new Map();
      ctx.imageSmoothingQuality='high';

      function draw(){
        $('#guide').textContent=hint;
        const width=w*fit*zoom,height=h*fit*zoom;
        const offset=size=>isPortrait?Math.max(0,(size-SIDE)/2):(size+SIDE)/2-Math.min(size*.4,90);
        x=clamp(x,HALF-offset(width),HALF+offset(width));
        y=clamp(y,HALF-offset(height),HALF+offset(height));
        ctx.clearRect(0,0,SIDE,SIDE);
        ctx.drawImage(source,x-width/2,y-height/2,width,height);
        slider.value=Math.round(zoom*100);
        $('#percent').value=slider.value+'%';
      }
      function scale(value,cx=HALF,cy=HALF){
        const target=clamp(value,+slider.min/100,+slider.max/100), factor=target/zoom;
        x=cx+(x-cx)*factor;y=cy+(y-cy)*factor;
        zoom=target;draw();
      }
      function refreshMask(){
        if(maskFrame) cancelAnimationFrame(maskFrame);
        maskFrame=0;
        const active=cut.checked && !isPortrait;
        $('#threshold').hidden=!active;
        $('#note').textContent=maskHint;
        source=img;$('#confirm').disabled=false;
        if(active){
          if(!remove) remove=edgeMask(img);
          const result=remove(+tolerance.value);
          source=result.canvas;
          if(!result.remaining){
            $('#note').textContent='未保留礼物，请调低容差或关闭去背景。';
            $('#confirm').disabled=true;
          }else if(!result.removed){
            $('#note').textContent='图像边缘已透明，可直接保留。';
          }
        }
        draw();
      }
      function done(value,error){
        if(closed) return;
        closed=true;
        cancelAnimationFrame(maskFrame);
        if(dialog.open) dialog.close();
        host.remove();
        if(error) reject(error);
        else resolve(value);
      }
      const cancel=()=>done(null);
      function confirm(){
        if(maskFrame) refreshMask();
        if($('#confirm').disabled) return;
        try{
          // A transparent PNG may have large empty margins. Avoid silently
          // accepting a crop where the entire visible object was moved out.
          const px=ctx.getImageData(0,0,SIDE,SIDE).data;
          let visible=false;
          for(let i=3;i<px.length;i+=4) if(px[i]){visible=true;break;}
          if(!visible){
            $('#guide').textContent='当前区域是透明的，请重新移动图片或重置。';
            return;
          }
          done(canvas.toDataURL('image/png'));
        }catch{ done(null,Error('图片保存失败，请缩小原图后重试。')); }
      }
      slider.oninput=()=>scale(+slider.value/100);
      cut.onchange=refreshMask;
      tolerance.oninput=()=>{
        $('#tol').value=tolerance.value;
        if(!maskFrame) maskFrame=requestAnimationFrame(refreshMask);
      };
      $('#reset').onclick=()=>{
        x=y=HALF;zoom=1;cut.checked=false;tolerance.value='26';$('#tol').value='26';
        refreshMask();
      };
      $('#close').onclick=$('#cancel').onclick=cancel;
      $('#confirm').onclick=confirm;
      dialog.oncancel=e=>{e.preventDefault();cancel();};
      dialog.onclose=cancel;
      const point=e=>{
        const rect=canvas.getBoundingClientRect();
        return {x:(e.clientX-rect.left)*SIDE/rect.width,y:(e.clientY-rect.top)*SIDE/rect.height};
      };
      function gesture(){
        const [a,b]=pointers.values();
        if(!b) return a;
        return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
      }
      canvas.onpointerdown=e=>{
        if(e.button!==0 || pointers.size>=2) return;
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,point(e));
      };
      canvas.onpointermove=e=>{
        if(!pointers.has(e.pointerId)) return;
        const prev=gesture();
        pointers.set(e.pointerId,point(e));
        const next=gesture();
        x+=next.x-prev.x;y+=next.y-prev.y;
        if(prev.d>1 && next.d>1) scale(zoom*next.d/prev.d,next.x,next.y);
        else draw();
      };
      canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
      canvas.addEventListener('wheel',e=>{
        e.preventDefault();
        const target=point(e);
        scale(zoom*Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0016)),target.x,target.y);
      },{passive:false});
      canvas.onkeydown=e=>{
        const delta=e.shiftKey?22:5;
        const directions={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]};
        if(Object.hasOwn(directions,e.key)){
          e.preventDefault();
          const [dx,dy]=directions[e.key];
          x+=dx;y+=dy;draw();
        }else if(e.key==='+' || e.key==='-') scale(zoom*(e.key==='+'?1.1:1/1.1));
        else if(e.key==='Enter') confirm();
      };
      try{
        document.body.appendChild(host);
        dialog.showModal();draw();
      }catch{ done(null,Error('无法打开图片编辑器，请使用新版浏览器。')); }
    });
  };
})();
