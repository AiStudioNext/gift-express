(() => {
  'use strict';
  const $=id=>document.getElementById(id), local=window.GiftLocal;
  const dialog=$('live'), result=$('liveOutput'), outVideo=result.querySelector('video');
  const dl=result.querySelector('a');
  const busyIds=['realText','quality','resetLive','wanSpace','wanKey','allowCloud','jobId','fetchJob'];
  let p, scene, spec, stem, refs=[], group=[], recording, pending=false, timer, url, tab='cloud';
  const say=text=>{ $('liveMsg').hidden=!text;$('liveMsg').textContent=text; };
  const frames=()=>p.multi?[0,226,424,579,787]:[0,120,240,360];
  function clearOutput(){
    outVideo.pause();outVideo.removeAttribute('src');outVideo.load();
    if(url) URL.revokeObjectURL(url);url=null;result.hidden=true;
  }
  function showOutput(source,title,filename){
    clearOutput();
    if(typeof source==='string')outVideo.src=source;
    else outVideo.src=url=URL.createObjectURL(source);
    $('liveCaption').textContent=title;dl.href=outVideo.src;dl.download=filename;
    result.hidden=false;result.scrollIntoView({block:'nearest'});
  }
  function resetConsent(){
    $('allowCloud').checked=false;$('sendLive').disabled=true;
  }
  function select(name){
    if(tab!==name)clearOutput();
    tab=name;
    $('cloud').hidden=name!=='cloud';$('cut').hidden=name!=='cut';
    $('tabCut').setAttribute('aria-pressed',name==='cut');$('tabCloud').setAttribute('aria-pressed',name==='cloud');
    if(!pending&&!recording)say('');
  }
  function describe(){
    const use=refs.filter(r=>r.check.checked);
    const planned=structuredClone(p);
    [planned.a,planned.b,...planned.gifts].forEach((it,idx)=>{
      it.image=use.some(r=>r.index===idx)?true:null;
    });
    let script=prompts(planned)
      .replace('26.233','26').replace('26.233','26').replace('，30 帧/秒','')
      .replace(/（造型参照另附的礼物图\d+）/g,'')
      .replace('真实皮肤纹理','镜头像家人手持手机拍摄，距离近，动作发生时有短暂跟焦和轻微的呼吸抖动。真实皮肤纹理')
      .replace('拍一支','使用真人演员的实景质感。自然的人体比例、眼神接触和重力。拍一支');
    if(p.muted)script=script.split('声音以')[0].trim()+'\n无声，无文字和字幕。';
    const guide=use.map((r,i)=>'图'+(i+1)+'固定'+r.role+'的'+(r.index<2||r.guest?'五官、年龄和发型。':'外观、颜色和比例。')).join('');
    if(guide)script=guide+'将所有参考物还原成真实材质，保持同一角色身份。\n'+script;
    $('realText').value=script;
    resetConsent();
  }
  function populate(){
    $('refs').replaceChildren();refs=[];
    [p.a,p.b,...p.gifts].forEach((item,index)=>{
      const image=item.image||(item.glb&&scene.thumbnail(item,true,720));
      if(!image)return;
      const guest=index>=2&&['boy','girl'].includes(item.id);
      const title=index===0?'送礼人 A':index===1?'收礼人 B':(guest?'来客':'礼物')+(index-1);
      const label=document.createElement('label'),img=new Image(),check=document.createElement('input');
      check.type='checkbox';check.checked=true;img.src=image;img.alt=title;
      label.append(img,check,document.createTextNode(title));$('refs').append(label);
      refs.push({check,image,index,guest,role:index<2?title:((p.multi?'第'+(index-1)+'镜':'三镜中')+'的'+(guest?'来客':'礼物'))});
      check.onchange=describe;
    });
    describe();
  }
  function lock(active){
    pending=active;
    for(const id of busyIds)$(id).disabled=active;
    $('sendLive').disabled=active||!$('allowCloud').checked;
    refs.forEach(r=>r.check.disabled=active);
    $('tabCut').disabled=active;$('demoLive').disabled=active;
  }
  async function api(path,data,video=false){
    const response=await fetch('/'+path,{method:'POST',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Gift-Session':local.nonce},
      body:JSON.stringify({...data,key:$('wanKey').value.trim(),workspace:$('wanSpace').value.trim()})});
    if(!response.ok)throw Error((await response.json()).error||'本地服务已变化，请重新打开真人版');
    return video?response.blob():response.json();
  }
  async function task(create){
    if(pending||!local||recording)return;
    if(!$('wanKey').value.trim()&&!local.key)return say('请填写阿里云百炼北京地域 API Key。');
    if(create&&!$('allowCloud').checked)return;
    if(!create&&!$('jobId').value.trim())return say('请先填入任务编号。');
    lock(true);clearOutput();
    try{
      if(create){
        say('正在向万相提交一次生成请求，请保持窗口打开。');
        const data=await api('create',{prompt:$('realText').value,ratio:p.ratio,
          duration:p.multi?26:12,resolution:$('quality').value,audio:!p.muted,confirmed:true,
          images:refs.filter(r=>r.check.checked).map(r=>r.image),
          ticket:crypto.randomUUID().replaceAll('-','')});
        $('jobId').value=data.id;$('recovery').open=true;$('recovery').scrollIntoView({block:'nearest'});
        resetConsent();
      }
      const id=$('jobId').value.trim();
      for(;;){
        if(!dialog.open)break;
        const state=await api('status',{id});
        if(state.state==='failed')throw Error(state.message||'万相未完成本次生成');
        if(state.state==='succeeded'){
          say('视频已生成，正在保存到本机…');
          const file=await api('video',{id},true);
          showOutput(file,'万相生成的写实视频','Wan-'+id+'.mp4');
          say('已存入项目的 videos 目录，也可以在下方另存。');break;
        }
        say('生成中，每 15 秒查询一次。记下任务编号，关闭窗口后也能用它取回视频。');
        if(!dialog.open)break;
        await new Promise(done=>{const t=setTimeout(done,15000);timer=()=>{clearTimeout(t);done();};});
        timer=null;
      }
    }catch(e){say(e.message+' 如已提交，请先核对任务记录，避免重复付费。');}
    finally{timer=null;resetConsent();lock(false);}
  }
  function seek(v,t){
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>end(Error('定位画面超时，请换成兼容的 MP4 文件')),12000);
      function end(error){
        clearTimeout(timeout);v.onseeked=v.onerror=null;
        if(error)reject(error);else resolve();
      }
      v.onseeked=()=>end();v.onerror=()=>end(Error('视频读取失败'));
      v.currentTime=t;
    });
  }
  function newClips(){
    const list=frames();
    if(group.length!==list.length-1){
      for(const g of group){g.video.pause();if(g.source)URL.revokeObjectURL(g.source);}
      group=[];$('shots').replaceChildren();
    }
    for(let i=0;i<list.length-1;i++){
      let entry=group[i];
      if(!entry){
        const el=document.createElement('article');
        el.innerHTML='<b></b><div class="thumbZone"><video muted playsinline preload="auto"></video></div>'+
          '<button class="pick">选择视频</button><input type="file" accept="video/*" hidden>'+
          '<div class="clipSet"><span>起点</span><input type="number" step=".1" min="0" value="0" aria-label="起点秒数"><span>取景</span><input type="range" value="50" aria-label="画面取景"><button class="repick">换片</button></div><p class="timeNote"></p>';
        $('shots').append(el);
        const q=sel=>el.querySelector(sel),video=q('video'),start=q('input[type=number]'),focus=q('input[type=range]'),file=q('input[type=file]');
        entry={el,video,start,focus,source:null,length:(list[i+1]-list[i])/30,ok:false};
        group.push(entry);
        q('.pick').onclick=q('.repick').onclick=()=>file.click();
        video.onclick=()=>{if(recording||!entry.ok)return;video.paused?video.play().catch(()=>{}):video.pause();};
        file.onchange=()=>{
          const f=file.files[0];if(!f)return;
          file.value='';video.pause();entry.ok=false;
          if(entry.source)URL.revokeObjectURL(entry.source);
          q('.pick').hidden=false;
          video.onerror=()=>say('第 '+(i+1)+' 镜无法解码，请试用 H.264 MP4。');
          video.onloadeddata=()=>{
            video.onloadeddata=null;
            if(!Number.isFinite(video.duration)||video.duration<.2)return say('请使用时长超过 0.2 秒的视频。');
            entry.ok=true;start.value=0;start.max=Math.max(0,video.duration-.2);
            q('.pick').hidden=true;start.onchange();say('');
          };
          video.src=entry.source=URL.createObjectURL(f);
        };
        start.onchange=()=>{
          if(!entry.ok)return;
          start.value=Math.min(Number(start.max),Math.max(0,Number(start.value)||0));
          video.pause();video.currentTime=Number(start.value);
          const speed=Math.min(entry.length,video.duration-Number(start.value))/entry.length;
          q('.timeNote').textContent='原片 '+video.duration.toFixed(1)+' 秒 · '+(speed>=.999?'正常速度':speed.toFixed(2)+' 倍慢放');
        };
        focus.oninput=()=>video.style.objectPosition=focus.value+'% '+focus.value+'%';
      }
      entry.el.querySelector('b').textContent=(i+1)+' · '+p.gifts[p.multi?i:0].name+'　'+entry.length.toFixed(2)+' 秒';
      const zone=entry.el.querySelector('.thumbZone');
      zone.style.height='126px';zone.style.width=(126*spec[0]/spec[1])+'px';
    }
  }
  function titles(ctx,t,index){
    if(!p.captions)return;
    const [w,h]=spec,end=GiftScore.duration(p.multi),local=t-frames()[index]/30;
    const last=t>=end-2.7&&p.message;
    const txt=last?p.message:index===0?p.a.name+' 送给 '+p.b.name:p.gifts[p.multi?index:0].name;
    if(!last&&local>2.65)return;
    ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,last?(t-end+2.7)*5:local*6,last?(end-t)*8:(2.65-local)*5));
    const y=h*.872;
    const gradient=ctx.createLinearGradient(0,y-.11*h,0,h);
    gradient.addColorStop(0,'rgba(6,8,15,0)');gradient.addColorStop(.62,'rgba(6,8,15,.62)');gradient.addColorStop(1,'rgba(6,8,15,.28)');
    ctx.fillStyle=gradient;ctx.fillRect(0,y-.11*h,w,h);
    let size=Math.min(w,h)*.05;
    const font=()=>{ctx.font='600 '+size+'px "Microsoft YaHei",sans-serif';};font();
    while(ctx.measureText(txt).width>w*.87 && size>20){size--;font();}
    ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='#130a06';ctx.shadowBlur=10;ctx.fillText(txt,w/2,y,w*.89);ctx.restore();
  }
  async function cut(){
    if(pending||recording)return;
    const bad=group.findIndex(g=>!g.ok);
    if(bad>=0)return say('请先选择第 '+(bad+1)+' 镜的视频。');
    group.forEach(g=>{g.start.onchange();g.video.pause();});
    clearOutput();recording=new AbortController();const cuts=frames();
    const disabled=active=>{
      $('shots').inert=active;
      for(const id of ['cutExport','tabCloud','demoLive'])$(id).disabled=active;
      $('cutCancel').hidden=$('cutProgress').hidden=!active;
    };
    disabled(true);$('cutProgress').value=0;say('正在逐帧剪辑…');
    async function draw(ctx,t){
      const frame=Math.round(t*30),i=cuts.findIndex((n,j)=>j&&frame<n)-1;
      const {video:v,start,focus,length}=group[i];
      const offset=Number(start.value),speed=Math.min(1,(v.duration-offset)/length);
      await seek(v,Math.min(v.duration-.001,offset+speed*(frame-cuts[i]+.35)/30));
      const [w,h]=spec,k=Math.max(w/v.videoWidth,h/v.videoHeight),zoom=Number(focus.value)/100;
      ctx.drawImage(v,(w-v.videoWidth*k)*zoom,(h-v.videoHeight*k)*zoom,v.videoWidth*k,v.videoHeight*k);
      titles(ctx,t,i);
    }
    draw.timeline=true;
    try{
      const data=await AV.export({width:spec[0],height:spec[1],multi:p.multi,muted:p.muted,
        signal:recording.signal,draw,onProgress:n=>{$('cutProgress').value=n;say('正在合成 '+Math.floor(n*100)+'%');}});
      showOutput(data.blob,'本地实拍剪辑',stem+'-实拍.mp4');say('实拍剪辑已完成。');
    }catch(e){say(recording.signal.aborted?'已取消本次合成':e.message);}
    finally{recording=null;disabled(false);}
  }
  $('tabCloud').onclick=()=>select('cloud');$('tabCut').onclick=()=>select('cut');
  $('resetLive').onclick=describe;
  $('saveScript').onclick=()=>{
    const link=document.createElement('a');link.download=stem+'-写实分镜.txt';
    link.href=URL.createObjectURL(new Blob([$('realText').value],{type:'text/plain;charset=utf-8'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };
  $('allowCloud').onchange=()=>$('sendLive').disabled=!$('allowCloud').checked||pending;
  $('quality').onchange=$('realText').oninput=resetConsent;
  $('sendLive').onclick=()=>task(true);$('fetchJob').onclick=()=>task(false);
  $('cutExport').onclick=cut;$('cutCancel').onclick=()=>recording?.abort();
  $('demoLive').onclick=async()=>{
    try{
      const response=await fetch('/sample.mp4',{cache:'no-store'});
      if(!response.ok)throw Error('无法读取样片');
      const video=await response.blob();
      if(dialog.open){
        showOutput(video,'实拍素材剪辑示例 · 非模型输出','实拍示例.mp4');
        outVideo.play().catch(()=>say('点击视频左下角播放。'));
      }
    }catch(e){say('请直接打开 examples 目录下的实拍示例。');}
  };
  dialog.addEventListener('close',()=>{
    recording?.abort();timer?.();$('wanKey').value='';group.forEach(g=>g.video.pause());clearOutput();resetConsent();
  });
  window.Live={open(project,stage,ratio,name){
    if(pending||recording){dialog.showModal();return;}
    p=project;scene=stage;spec=ratio;stem=name;
    $('realName').textContent=p.a.name+' 送给 '+p.b.name+'　·　'+p.gifts.map(g=>g.name).join(' / ');
    $('realSpec').textContent='万相 3.0　'+p.ratio+'　'+(p.multi?26:12)+' 秒　'+(p.muted?'静音':'有声');
    $('apiForm').hidden=!local;$('staticNote').hidden=!!local;$('demoLive').hidden=!local?.demo;
    if(local?.key)$('wanKey').placeholder='已配置环境变量';
    populate();newClips();select(tab);dialog.showModal();dialog.scrollTop=0;
  }};
})();
