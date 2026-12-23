// Plain text only. Local images are referred to by their role and never copied.
(() => {
  'use strict';
  const cast = {
    santa:['圣诞老人','白胡须、红绒帽、白毛边红外套'],
    dad:['爸爸','短发、圆框眼镜、藏青冬衣和橙围巾'],
    mom:['妈妈','栗色盘发、红莓色大衣和浅米围巾'],
    boy:['男朋友','成年男性，黑色短发，深蓝外套和蓝围巾'],
    girl:['女朋友','成年女性，栗色长发，淡紫大衣和奶白耳罩'],
    me:['我','橙黄针织帽和墨绿围巾'],
    custom:['自选角色','自然冬装，保留一个醒目的服饰细节']
  };
  const labels = {
    plane:'私人飞机', car:'跑车', atm:'取款机', gpu:'三风扇显卡',
    boy:'男朋友', girl:'女朋友', box:'蝴蝶结礼盒', cat:'橘猫', custom:'神秘礼物'
  };
  // A malformed project can contain a whole image or a link in a name field.
  // Reject those fields rather than including any fragment in the clipboard.
  function name(value, fallback, limit = 32) {
    if (typeof value !== 'string' || value.length > 256) return fallback;
    if (/(?:data|blob|file|https?|mailto|tel)\s*:|base64|@|www\.|[\w-]+\.[a-z]{2,}|(?:\d[\s-]*){7,}|[a-z]:[\\/]|(?:电话|微信|地址|住址|身份证)/iu.test(value)) return fallback;
    const cleaned = value.replace(/[「」<>\u0000-\u001f\u007f]/gu, ' ').replace(/\s+/gu,' ').trim();
    return Array.from(cleaned).slice(0,limit).join('') || fallback;
  }
  function role(person, code) {
    const [base, look] = Object.hasOwn(cast,person.id) ? cast[person.id] : cast.custom;
    const outfit = person.image ? '按角色' + code + '的单独参考图固定相貌和衣着' : look;
    return code + '「' + name(person.name, base) + '」，' + outfit;
  }
  function prop(g, i) {
    const id = Object.hasOwn(labels,g.id) ? g.id : 'custom';
    const label = name(g.name, labels[id]);
    let type = id;
    if (id === 'custom') {
      if (/朋友|对象|亲人|家人|偶像|同学|同事|先生|小姐|哥哥|姐姐|爸爸|妈妈|伴侣|人像|男神|女神|男友|女友|新郎|新娘|爷爷|奶奶|宝宝|小孩|person|friend/i.test(label)) type = 'guest';
      else if (/猫|狗|犬|宠物|兔|仓鼠|鹦鹉|鸟|金鱼|乌龟|小马|动物|cat|dog|pet/i.test(label)) type = 'pet';
    }
    const guest = type === 'guest' || id === 'boy' || id === 'girl';
    const pet = type === 'pet' || id === 'cat';
    const large = id === 'plane' || id === 'car' || id === 'atm';
    const ref = g.image ? '（造型参照另附的礼物图' + (i+1) + '）' : '';
    return {id, guest, pet, large, label:'「' + label + '」' + ref};
  }
  function reveal(g, single) {
    const open = single ? 'A解开金色缎带，礼盒盖弹起，' : '';
    if (g.guest) return single
      ? open + '花束上别着来客的照片。焦点推向照片，A在一旁偷偷眨眼。'
      : 'A捧出一束鲜花，向门边一指。来客主动推门，接过花，对镜头挥手。';
    if (g.pet) return open + '镜头沿缎带移到地毯，暖窝里的小家伙探头，A蹲下挥手。';
    if (g.id === 'plane') return (single?open:'B在圣诞树旁举起巴掌大的白色模型飞机，焦点从模型移到身后的墙面。') + '整面礼物纸墙从中间撑开，系巨型红蝴蝶结的真飞机机鼻探进客厅，停在地毯边。' +
      (single ? 'A从礼盒里取出机库钥匙，指向飞机。' : 'A从驾驶窗探头挥手，纸屑缓落。');
    if (g.id === 'car') return open + '纸墙沿缎带分开，一辆车顶系着红蝴蝶结的金色跑车停在落地窗外。' +
      (single ? 'A按下礼盒里的车钥匙，车灯亮起。' : '车灯亮起，A摇下车窗挥手。');
    if (g.id === 'atm') return open + '幕布升起，一台取款机亮屏，A在机器旁挥手，出钞口吐出星形彩纸。';
    if (g.id === 'box') return single ? 'A掀开大礼盒，里面还有一只打着蝴蝶结的小礼盒。A偷偷冲镜头眨眼。' : '礼物纸墙散开，A推来一个比自己还高的礼盒，从蝴蝶结后探头挥手。';
    return open + 'A掀开缎面盖布，让礼物在树灯下完整显现，随后抬手挥了挥。';
  }
  function roof(g, single = false) {
    const cargo = g.guest ? '装着晚宴邀请函的小箱子' : g.pet ? '装着合影和见面卡的小箱子'
      : g.id === 'car' ? '系红蝴蝶结的金色跑车' : g.id === 'plane' ? '装着机库钥匙的金色礼箱'
      : g.id === 'atm' ? '装有取款机的透明货舱' : '保护礼物的透明展示箱';
    const landing = g.id === 'car' ? '四个车轮依次压下薄雪，悬架轻弹' : '托盘落稳，吊索随之松弛';
    const reveal = g.guest ? '来客在屋顶暖房里隔窗招手。'
      : g.pet ? '透过暖房玻璃，看到小家伙趴在软垫上。'
      : g.id === 'plane' ? '远处机库外停着系红丝带的私人飞机。'
      : single ? '缎带在风里飘动。' : 'A隔着窗指给B看。';
    return '远景跟降。直升机用四索吊运' + cargo + '到空旷的屋顶货台。' + landing + '，雪雾掠过镜头。' + reveal;
  }
  function room(g) {
    if (g.guest) return 'A搬进一扇缀满松枝的道具门，敲两声。来客从门后自己走出，与B相视而笑。';
    if (g.pet) return 'A搬来柔软的小窝放在壁炉旁，B跪坐在地毯上等候，小家伙自己走近蹭手。';
    if (g.id === 'atm') return 'A用小推车把取款机推到圣诞树边，按一下亮键。机器连续吐出虚构的金色节日纸钞，B双手接住一把。';
    if (g.large) return 'A搬来一只发光的钥匙柜，B取下钥匙，窗帘拉开，镜头拉焦到室外停好的实物。';
    return 'A把展示架推到树下，B掀开防尘罩。焦点从A松开的手移到礼物细节，树灯倒映在玻璃上。';
  }
  function street(g, single = false) {
    let handoff = 'A将缎带礼盒递向镜头，B双手接稳，A才松手';
    if (g.guest) handoff = 'A递来邀请函，受邀的来客从街角主动走来，笑着伸手，B与来客击掌';
    else if (g.pet) handoff = 'A递来见面卡，透过暖屋玻璃，能看见小家伙朝窗边走来';
    else if (g.large) handoff = 'A把钥匙放进B摊开的掌心，' +
      (single && g.id !== 'plane' ? '镜头上仰，屋顶的礼物还在原位' : '背景能看见停放妥当的礼物');
    else if (g.id === 'gpu') handoff = 'A从雪橇上俯身递来透明包装的显卡，三枚风扇正对镜头。B双手托稳后A松手';
    return '切到B的第一视角。' + handoff + '。A挥手，雪橇从无人雪道滑出，越过屋檐飞远。';
  }
  window.prompts = function prompts(project = {}) {
    const {a={}, b={}, gifts=[], multi=false} = project;
    const ratio = /^\d{1,2}:\d{1,2}$/.test(project.ratio) ? project.ratio : '3:4';
    const list = Array.from({length:multi?4:1},(_,i)=>prop(gifts[i] || {}, i));
    const [first, second, third, last] = list;
    const lines = [
      '拍一支' + (multi ? '26.233' : '12') + '秒的写实圣诞喜剧，画幅 ' + ratio + '，30 帧/秒。主体留在画面中间，屋内暖金，屋外冷蓝。真实皮肤纹理、织物绒毛、柔和灯光，夸张的礼物与平静的送礼人形成笑点。',
      '送礼人' + role(a,'A') + '。收礼人' + role(b,'B') + '。跨镜保持两人的脸、衣着和身高关系。',
      ''
    ];
    if (multi) {
      lines.push(
        '0–7.533 秒　暖光客厅 · ' + first.label + '。圣诞树旁低机位，' + reveal(first,false),
        '7.533–14.133 秒　雪夜屋顶 · ' + second.label + '。' + roof(second),
        '14.133–19.300 秒　回到客厅 · ' + third.label + '。' + room(third),
        '19.300–26.233 秒　路灯下 · ' + last.label + '。' + street(last)
      );
    } else {
      lines.push(
        '三镜围绕同一份惊喜' + first.label + '，细节和颜色保持一致。',
        '0–4 秒　暖光客厅。' + reveal(first,true),
        '4–8 秒　雪夜屋顶。' + roof(first,true),
        '8–12 秒　街头交付。' + street(first,true)
      );
    }
    const message = name(project.message,'',48);
    lines.push('', '声音以轻快的原创铃声、纸张窸窣和雪橇滑行声为主。' +
      (message ? '结尾用A的画外音轻声说「' + message + '」。' : '保留现场声，不加对白。'));
    if (list.some(g => g.guest || g.pet || g.id === 'custom')) {
      lines.push('若礼物指人，惊喜是双方自愿见面。若是动物，在温暖住所见面。涉及人和动物的镜头只包装和吊运卡片等道具。抽象愿望用贺卡和实景表现。');
    }
    lines.push('每镜只拍一次动作，分镜之间直切。人物手指自然，物体有真实重量。无品牌标识、可辨认的票据号码、字幕、水印和平台界面。');
    return lines.join('\n');
  };
})();
