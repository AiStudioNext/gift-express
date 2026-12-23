(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const paths={
    spark:'M10 2Q11 11 19 12Q11 13 10 22Q9 13 1 12Q9 11 10 2ZM20 2v6m-3-3h6M18 18h4m-2-2v4',
    open:'M3 19V5q0-1 1-1h5l3 3h8q1 0 1 1v2M2 20l3-9h18l-3 9H2Z',
    save:'M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8',
    play:'M6 3 21 12 6 21Z',pause:'M5 4h4v16H5ZM15 4h4v16h-4Z',
    playcircle:'M22 12a10 10 0 1 0-20 0a10 10 0 1 0 20 0M10 8l6 4-6 4z',
    sound:'M11 4 6 9H2v6h4l5 5ZM15 8q4 4 0 8M18 4q8 8 0 16',
    mute:'M11 4 6 9H2v6h4l5 5ZM16 9l6 6m0-6-6 6',
    full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    camera:'M3 6h4l2-3h6l2 3h4q1 0 1 2v11q0 1-2 1H4q-2 0-2-1V8q0-2 1-2ZM16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
    tree:'M12 2 5 10h3l-5 8h18l-5-8h3ZM12 18v4',
    car:'M4 10l2-6h12l2 6M2 17v-5q0-2 2-2h16q2 0 2 2v5H2Zm3 0v3m14-3v3M6 13h1m10 0h1',
    heart:'M12 21 3 12C-3 4 7 0 12 7C17 0 27 4 21 12Z',
    edit:'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zM15 5l4 4',
    right:'M9 5l7 7-7 7',swap:'M4 8h16l-4-4M20 16H4l4 4',
    mail:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM3 6l9 7 9-7',
    download:'M12 2v13l-5-5m5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
    close:'M5 5l14 14M19 5 5 19',image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    cube:'M12 2 3 7v10l9 5 9-5V7Zm0 20V12L3 7m9 5 9-5',plus:'M12 4v16M4 12h16'
  };
  function icon(id){
    const fill=['play','pause'].includes(id)?'currentColor':'none';
    return '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" fill="'+fill+'"><path d="'+paths[id]+'"/></svg>';
  }
  document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
  const people={santa:'圣诞老人',dad:'爸爸',mom:'妈妈',me:'你',boy:'男朋友',girl:'女朋友',custom:'朋友'};
  const gifts={car:'跑车',plane:'私人飞机',atm:'取款机',gpu:'显卡',box:'礼盒',boy:'男朋友',girl:'女朋友',cat:'橘猫',custom:'神秘礼物'};
  const ratios={'3:4':[1080,1440],'4:3':[1440,1080],'9:16':[1080,1920]};
  const who=id=>({id,name:people[id],image:null});
  const make=id=>({id,name:gifts[id],image:null});
  const sequence=()=>['plane','car','atm','gpu'].map(make);
  const keyTimes=[6.52,13.24,18.35,23.66];
  const cfg=preset=>({
    version:1,ratio:'3:4',multi:preset==='santa',slot:0,muted:false,captions:true,
    a:who(preset||'santa'),b:who('me'),
    gifts:preset==='santa'?sequence():[make(preset==='mom'?'boy':'car'),...sequence().slice(1)],
    message:preset==='dad'?'钥匙给你，出发吧！':preset==='mom'?'这次，看看合不合眼缘？':'圣诞快乐，愿望都成真！'
  });
  let p=cfg(window.GiftLocal?'santa':undefined),stage,position=0,poster=true,running=false,stamp=0,raf=0,halt=null;
  let busy=false,toastTimer,resultURL,activePerson,draft,pictureTarget,job;
  const ctx=$('screen').getContext('2d',{alpha:false});
  const duration=()=>GiftScore.duration(p.multi);
  const index=()=>p.multi?p.slot:0;
  const selected=()=>p.gifts[index()];
  const posterTime=()=>p.multi?keyTimes[p.slot]:3.54;
  const fileStem=()=>[p.a.name,'送给',p.b.name,p.multi?'四连送':p.gifts[0].name].join('').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function toast(s){
    const target=document.querySelector('dialog[open]')||document.body;
    target.appendChild($('toast'));$('toast').textContent=s;$('toast').hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3600);
  }
  function safe(fn){
    return (...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>toast(e.message||'操作失败，请重试'));
  }
  function button(id,fn){$(id).onclick=safe(fn);}
  function download(blob,name){
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }
  function draw(){
    if(!stage)return;
    const sz=ratios[p.ratio],cv=$('screen');
    if(cv.width!==sz[0]*2/3||cv.height!==sz[1]*2/3){cv.width=sz[0]*2/3;cv.height=sz[1]*2/3;}
    stage.draw(ctx,poster?posterTime():position);
    $('time').textContent=time(position);$('total').textContent=time(duration());
    $('seek').max=duration();$('seek').value=position;$('seek').style.setProperty('--pct',100*position/duration()+'%');
    if(!poster&&p.multi){
      const slot=position>=19.3?3:position>=424/30?2:position>=226/30?1:0;
      if(p.slot!==slot){p.slot=slot;refreshGift();}
    }
  }
  function soundtrack(){
    halt?.();halt=null;
    if(!p.muted && running)try{halt=AV.play(position,p.multi);}catch{toast('浏览器未启用预览声音');}
  }
  function playLabel(){
    const label=running?'暂停':'播放';$('play').innerHTML=icon(running?'pause':'play');
    $('play').setAttribute('aria-label',label);$('play').title=label;
    $('sound').innerHTML=icon(p.muted?'mute':'sound');
    $('sound').title=p.muted?'开启音乐和音效':'静音预览与导出';
    $('sound').setAttribute('aria-label',$('sound').title);
  }
  function pause(){
    running=false;cancelAnimationFrame(raf);soundtrack();playLabel();
  }
  function tick(){
    if(!running)return;
    position=Math.min(duration(),(performance.now()-stamp)/1000);draw();
    if(position>=duration())pause();else raf=requestAnimationFrame(tick);
  }
  function play(start=false){
    if(busy || !stage)return;
    if(start||poster||position>=duration()-.001)position=0;
    pause();poster=false;running=true;draw();soundtrack();playLabel();
    stamp=performance.now()-position*1000;raf=requestAnimationFrame(tick);
  }
  function toggle(){running?pause():play();}
  function showPoster(){pause();poster=true;position=0;draw();}
  function jump(t){pause();poster=false;position=t;draw();}
  function thumb(el,src,label,fn){
    const b=document.createElement('button');
    if(src.startsWith('data:')){
      const img=document.createElement('img');img.src=src;img.alt='';b.appendChild(img);
    }else{
      const i=document.createElement('i');i.innerHTML=icon(src);b.appendChild(i);b.className='extra';
    }
    b.append(document.createTextNode(label));b.onclick=safe(fn);el.appendChild(b);return b;
  }
  function pressed(button,ok){button.setAttribute('aria-pressed',String(!!ok));}
  function segment(id,value){
    for(const b of $(id).children)pressed(b,b.dataset.value===value);
  }
  function refreshGift(){
    $('slots').hidden=!p.multi;
    Array.from($('slots').children).forEach((b,i)=>{
      b.textContent=(i+1)+' · '+p.gifts[i].name;pressed(b,p.slot===i);
    });
    const g=selected();$('current').textContent=g.name;
    $('rename').title='编辑礼物名称或换成自己的礼物';
    for(const b of $('choices').children)pressed(b,b.dataset.id===g.id);
  }
  function sync(){
    for(const key of ['a','b']){
      const el=$(key);el.querySelector('b').textContent=p[key].name;
      el.querySelector('img').src=stage.thumbnail(p[key]);el.title='更换角色或上传头像';
    }
    segment('modes',p.multi?'multi':'single');segment('ratios',p.ratio);
    document.querySelector('.preview').dataset.ratio=p.ratio;
    $('message').value=p.message;$('count').textContent=p.message.length+'/28';$('captions').checked=p.captions;
    $('spec').textContent=ratios[p.ratio].join(' × ')+' · 30 fps';playLabel();refreshGift();
  }
  async function apply(next,frame='poster'){
    pause();await stage.load(next);p=next;sync();
    if(frame==='poster')showPoster();
    else if(frame==='here')draw();
    else jump(frame);
  }
  function choose(g){
    const list=p.gifts.slice();list[index()]=g;
    return apply({...p,gifts:list},p.multi?keyTimes[p.slot]:'poster');
  }
  function setup(){
    for(const [key,label] of Object.entries(gifts)){
      if(key==='custom')continue;
      const b=thumb($('choices'),stage.thumbnail(make(key),true),label,()=>choose(make(key)));
      b.dataset.id=key;
    }
    thumb($('choices'),'image','上传图片',()=>{editGift(make('custom'));filePick('gift');}).dataset.id='photo';
    thumb($('choices'),'plus','自定义',()=>editGift(selected().id==='custom'?selected():make('custom'))).dataset.id='custom';
    for(const [id,name] of Object.entries(people)){
      const person=who(id),b=thumb($('people'),stage.thumbnail(person),name,()=>{
        const old=people[draft.id];
        if($('nickname').value===old || !$('nickname').value.trim())$('nickname').value=name;
        draft.id=id;updateFace();
      });b.dataset.id=id;
    }
    for(let i=0;i<4;i++){
      const b=document.createElement('button');b.onclick=()=>{p.slot=i;refreshGift();jump(keyTimes[i]);};$('slots').appendChild(b);
    }
    for(const el of $('ideas').children)el.onclick=safe(()=>{
      const next=cfg(el.dataset.preset);next.ratio=p.ratio;next.muted=p.muted;return apply(next);
    });
    for(const el of $('ratios').children)el.onclick=safe(()=>apply({...p,ratio:el.dataset.value},'here'));
    for(const el of $('modes').children)el.onclick=safe(()=>{
      const multi=el.dataset.value==='multi';
      if(p.multi===multi)return;
      const list=p.gifts.slice();
      if(multi&&list[0].id==='car'&&list[1].id==='car'&&list[1].name===gifts.car)list[1]=make('plane');
      if(!multi && p.slot)[list[0],list[p.slot]]=[list[p.slot],list[0]];
      return apply({...p,multi,gifts:list,slot:0});
    });
    $('message').oninput=()=>{
      p.message=$('message').value;$('count').textContent=p.message.length+'/28';
      if(!p.captions){p.captions=true;$('captions').checked=true;}
      jump(p.multi?23.66:11.49);
    };
    $('captions').onchange=()=>{p.captions=$('captions').checked;draw();};
    button('sound',()=>{p.muted=!p.muted;soundtrack();playLabel();});
    button('restart',()=>play(true));button('play',toggle);button('screen',toggle);
    button('full',()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen());
    $('seek').oninput=()=>jump(+$('seek').value);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause();});
    document.addEventListener('keydown',e=>{
      if(e.code==='Space'&&!document.querySelector('dialog[open]')&&e.target===document.body){e.preventDefault();toggle();}
    });
    button('swap',()=>apply({...p,a:p.b,b:p.a},'here'));
    document.querySelectorAll('button[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
    for(const key of ['a','b'])button(key,()=>{
      pause();activePerson=key;draft={...p[key]};$('who').textContent=key==='a'?'谁来送礼？':'送给谁？';
      $('nickname').value=draft.name;updateFace();$('choosePerson').showModal();
    });
    button('addFace',()=>filePick('face'));
    button('editFace',()=>crop(draft.image,'face'));
    button('clearFace',()=>{draft.image=null;updateFace();});
    button('setPerson',async()=>{
      draft.name=$('nickname').value.trim()||people[draft.id];
      await apply({...p,[activePerson]:draft},'here');$('choosePerson').close();
    });
    button('rename',()=>editGift(selected()));
    button('pic',()=>filePick('gift'));
    button('portraitGift',()=>filePick('guest'));
    button('noPortrait',async()=>{draft.image=null;await updateGift();});button('model',()=>$('glb').click());
    button('rotate',async()=>{draft.angle=((draft.angle||0)+45)%360;await updateGift();});
    button('plain',async()=>{draft=make('custom');draft.name=$('giftName').value.trim()||gifts.custom;await updateGift();$('giftName').focus();});
    button('setGift',async()=>{
      draft.name=$('giftName').value.trim()||gifts[draft.id];await choose(draft);$('editGift').close();
    });
    $('giftName').oninput=()=>{
      if(draft.id==='custom'&&!draft.image&&!draft.glb){
        draft.name=$('giftName').value.trim()||gifts.custom;$('giftImg').firstElementChild.src=stage.thumbnail(draft,true);
      }
    };
    $('photo').onchange=safe(async()=>{
      const file=$('photo').files[0];$('photo').value='';if(file)await crop(file,pictureTarget);
    });
    $('glb').onchange=safe(async()=>{
      const file=$('glb').files[0];$('glb').value='';if(!file)return;
      if(file.size>12*1024**2)throw Error('请选择 12 MB 以内的 GLB 文件');
      const data=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error('无法读取文件'));reader.readAsDataURL(file);});
      const next={...make('custom'),glb:data,angle:0,name:file.name.replace(/\.glb$/i,'').slice(0,20)};
      await stage.load(p,[next]);draft=next;$('giftName').value=next.name;await updateGift();
    });
    button('save',()=>{
      const state={...p,gifts:p.multi?p.gifts:[selected()]};
      download(new Blob([JSON.stringify(state)],{type:'application/json'}),fileStem()+'.json');
      toast('方案已保存，内含当前使用的照片和模型');
    });
    button('load',()=>$('local').click());
    $('local').onchange=safe(async()=>{
      const file=$('local').files[0];$('local').value='';if(!file)return;
      if(file.size>88*1024**2)throw Error('方案文件过大');
      let next;
      try{next=validate(JSON.parse(await file.text()));}catch{throw Error('请选择由万物皆可送保存的 JSON 方案');}
      await apply(next);toast('已载入方案');
    });
    const openLive=()=>{pause();Live.open({...p,gifts:p.gifts.slice(0,p.multi?4:1)},stage,ratios[p.ratio],fileStem());};
    button('real',openLive);button('realMain',openLive);
    button('prompt',()=>{pause();$('text').value=prompts(p);$('textDialog').showModal();});
    button('copy',async()=>{
      try{await navigator.clipboard.writeText($('text').value);}
      catch{$('text').select();if(!document.execCommand('copy'))throw Error('请手动复制选中的文本');}
      toast('提示词已复制');
    });
    button('still',()=>{
      pause();const cv=document.createElement('canvas');[cv.width,cv.height]=ratios[p.ratio];
      stage.draw(cv.getContext('2d'),poster?posterTime():position);
      cv.toBlob(blob=>{if(blob)download(blob,fileStem()+'.png');else toast('当前帧保存失败');});
    });
    button('export',encode);button('cancel',()=>job?.abort());
    $('encoding').oncancel=e=>{e.preventDefault();job?.abort();};
    $('ready').onclose=()=>{
      const vid=$('ready').querySelector('video');vid.pause();vid.removeAttribute('src');vid.load();
      const url=resultURL;setTimeout(()=>URL.revokeObjectURL(url),30000);
    };
  }
  function filePick(kind){pictureTarget=kind;$('photo').click();}
  async function crop(file,kind){
    if(file.size>35*1024**2)throw Error('请选择 35 MB 以内的图片');
    const image=await cropImage(file,kind!=='gift');if(!image)return;
    if(kind==='guest'){draft.image=image;await updateGift();return;}
    if(kind==='face'){
      draft.image=image;await stage.load(p,[draft]);updateFace();
    }else{
      draft={...make('custom'),image};if(!$('giftName').value.trim())$('giftName').value=file.name.replace(/\.[^.]*$/,'').slice(0,20);
      await updateGift();
    }
  }
  function updateFace(){
    for(const b of $('people').children){
      pressed(b,b.dataset.id===draft.id);
      b.firstElementChild.src=stage.thumbnail({...who(b.dataset.id),image:draft.image});
    }
    $('editFace').hidden=$('clearFace').hidden=!draft.image;
  }
  function editGift(item){
    pause();draft={...item};$('giftName').value=item.name===gifts.custom?'':item.name;
    $('editTitle').textContent=item.id==='custom'?'自定义礼物':'编辑礼物';
    $('editGift').showModal();return updateGift();
  }
  async function updateGift(){
    await stage.load(p,[draft]);$('giftImg').firstElementChild.src=stage.thumbnail(draft,true);
    $('rotate').hidden=!draft.glb;
    const person=['boy','girl'].includes(draft.id);
    $('portraitGift').hidden=!person;$('noPortrait').hidden=!person||!draft.image;
    $('tip').textContent=person?'选「换人物头像」可以让客串的人物戴上你的照片。「上传图片」会把礼物换成图片。':draft.glb?'使用本地静态模型，可旋转到喜欢的角度。':draft.image?'图片以平面贴图入镜。透明 PNG 可以保留轮廓。':
      draft.id==='custom'?'只填名称就能制作礼券。也可选图片，或导入 12 MB 以内的静态 GLB 模型。':'修改名称会保留原造型。也可以换成图片、文字礼券或静态 3D 模型。';
  }
  function validate(obj){
    if(obj?.version!==1||!Object.hasOwn(ratios,obj.ratio)||!Array.isArray(obj.gifts)||obj.gifts.length!==(obj.multi?4:1))throw Error();
    function read(src,person){
      const opts=person?people:gifts;
      if(!Object.hasOwn(opts,src.id)||typeof src.name!=='string'||typeof src.id!=='string')throw Error();
      const v={id:src.id,name:src.name.trim().slice(0,person?14:20)||opts[src.id],image:null};
      if(src.image){
        if(typeof src.image!=='string'||src.image.length>3300000||!/^data:image\/png;base64,iVBORw0KGgo/.test(src.image))throw Error();
        const raw=atob(src.image.slice(22,54));if(raw.slice(16,24)!=='\x00\x00\x02\xd0\x00\x00\x02\xd0')throw Error();
        v.image=src.image;
      }
      if(!person&&src.glb){
        if(src.id!=='custom'||v.image||typeof src.glb!=='string'||src.glb.length>16800000)throw Error();
        v.glb=src.glb;v.angle=Number.isFinite(src.angle)?src.angle%360:0;
      }
      return v;
    }
    const list=obj.gifts.map(g=>read(g,false));if(!obj.multi)list.push(...sequence().slice(1));
    return {version:1,a:read(obj.a,true),b:read(obj.b,true),gifts:list,ratio:obj.ratio,multi:!!obj.multi,
      slot:obj.multi&&Number.isInteger(obj.slot)&&obj.slot>=0&&obj.slot<4?obj.slot:0,
      muted:!!obj.muted,captions:obj.captions!==false,message:String(obj.message||'').slice(0,28)};
  }
  async function encode(){
    if(busy)return;pause();busy=true;job=new AbortController();
    const [width,height]=ratios[p.ratio];
    $('status').textContent='正在准备视频';$('bar').value=0;$('detail').textContent='请保持页面打开';$('encoding').showModal();
    try{
      const {blob,ext}=await AV.export({width,height,multi:p.multi,draw:stage.draw,muted:p.muted,signal:job.signal,
        onProgress:(n,format)=>{
          $('bar').value=n;$('status').textContent='正在导出 '+format+' · '+Math.floor(100*n)+'%';
          $('detail').textContent=width+' × '+height+(p.muted?'　静音':'　音乐与音效')+'　请保持页面打开';
        }});
      resultURL=URL.createObjectURL(blob);
      $('again').href=resultURL;$('again').download=fileStem()+'.'+ext;$('again').click();
      $('ready').querySelector('video').src=resultURL;$('encoding').close();$('ready').showModal();
    }catch(e){
      $('encoding').close();toast(job.signal.aborted?'导出已取消':e.message);
    }finally{busy=false;job=null;}
  }
  async function init(){
    try{
      stage=new Director();await stage.load(p);setup();sync();draw();$('loading').hidden=true;if(window.GiftLocal)$('real').click();
    }catch(e){
      console.error(e);$('loading').textContent='未能开启 3D 预览，请用桌面 Chrome 或 Edge 开启图形加速后重试。';
    }
  }
  init();
})();
