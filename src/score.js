// 《捎一份星光》与《驯鹿加急件》。仅用正弦振子与带种子的噪声，无采样文件。
// 保存改动后运行 python tools/score.py，同步 MP4 音轨。
(() => {
  'use strict';
  const rate = 32000; // 12 秒恰好是 375 个 AAC-LC 帧
  const fps = 30;
  const frames = multi => multi ? 787 : 360;
  const duration = multi => frames(multi) / fps;
  const pitch = midi => 440 * 2 ** ((midi - 69) / 12);
  const tau = Math.PI * 2;

  function render(multi = false) {
    const wave = new Float32Array(Math.round(rate * duration(multi)));
    let seed = 241225;
    function noise() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    }

    // 指数衰减的泛音。用旋转递推生成正弦，控制首次播放的准备时间。
    function tone(start, hz, gain, decay, attack = .003, length = decay * 6) {
      const lo = Math.round(start * rate);
      const hi = Math.min(wave.length, lo + Math.round(length * rate));
      const step = tau * hz / rate, fall = Math.exp(-1 / (rate * decay));
      const c = Math.cos(step) * fall, s = Math.sin(step) * fall;
      const rise = 1 / (rate * attack), release = 1 / (rate * .027);
      let x = gain, y = 0;
      for (let i = lo; i < hi; i++) {
        wave[i] += y * Math.min(1, (i - lo) * rise, (hi - i) * release);
        const nx = c * x - s * y;
        y = s * x + c * y;
        x = nx;
      }
    }
    function bell(t, note, gain, sustain = .31) {
      const f = pitch(note);
      tone(t, f, gain, sustain);
      tone(t, f * 2.004, gain * .33, sustain * .52);
      tone(t, f * 4.19, gain * .12, .067, .001);
      tone(t + .012, f * .997, gain * .16, sustain * .81);
    }
    function pizz(t, note, gain, length) {
      const f = pitch(note);
      tone(t, f, gain, length * .75, .008, length);
      tone(t, 2 * f, gain * .42, length * .35, .004, length);
      tone(t, 3 * f, gain * .24, length * .18, .002, length);
      tone(t, 4 * f, gain * .15, .03);
    }
    function jingle(t, gain) {
      [2640, 3270, 3930, 4760, 5170, 6750].forEach((hz, i) => {
        tone(t + i * .004, hz + 67 * noise(), gain * .28, .034 + .012 * noise(), .001);
      });
      const lo = Math.round(t * rate);
      const hi = Math.min(wave.length, lo + .115 * rate);
      let prev = 0;
      for (let i = lo; i < hi; i++) {
        const n = noise();
        wave[i] += (n - prev) * gain * (1 - (i - lo) / (hi - lo)) ** 3;
        prev = n;
      }
    }

    // 120 BPM，轻摇摆八分音符。省略的格子延音或休止，音高取 MIDI 音符号。
    const tune = multi ? [
      [74, 71, 74, 79,  0, 74, 83,  0],
      [81, 79, 76, 72, 79, 76, 72,  0],
      [69, 72, 76,  0, 81, 79, 76, 72],
      [74,  0, 78, 81, 84,  0, 78, 74],

      [83, 79, 76, 79, 83,  0, 79, 76],
      [79, 76,  0,  0, 72, 74, 76, 79],
      [78,  0, 81,  0, 74, 78, 74, 72],

      [71, 74, 79, 74, 71,  0, 74,  0],
      [76, 72, 76, 79, 83, 79, 76, 72],
      [74, 78, 81, 84, 86,  0, 81, 78],

      [71, 74, 79, 83, 81, 79, 74,  0],
      [72, 76, 79, 83, 81, 78, 74, 78],
      [79,  0, 83,  0, 86,  0,  0,  0],
    ] : [
      [71, 74, 79,  0, 78, 76, 74,  0],
      [72, 76, 79, 83, 81,  0, 79, 76],
      [72, 76, 81,  0, 79, 76, 72,  0],
      [74, 78, 81, 84, 83, 81, 78, 74],
      [79, 76, 72,  0, 74, 78, 81, 74],
      [71, 74, 79,  0, 86,  0,  0,  0],
    ];
    const harmony = multi ? [
      [43, 59, 62, 67], [38, 59, 62, 67],
      [36, 55, 60, 64], [43, 55, 60, 64],
      [45, 55, 60, 64], [40, 57, 60, 64],
      [38, 54, 60, 62], [45, 54, 57, 60],

      [40, 55, 59, 64], [35, 55, 59, 64],
      [36, 55, 60, 64], [43, 55, 60, 64],
      [38, 54, 57, 62], [45, 54, 57, 60],

      [43, 59, 62, 67], [38, 59, 62, 67],
      [36, 55, 60, 64], [43, 59, 60, 64],
      [38, 54, 57, 60], [45, 54, 57, 62],

      [43, 59, 62, 67], [38, 59, 62, 67],
      [36, 55, 60, 64], [38, 54, 60, 62],
      [43, 59, 62, 67], [31, 55, 59, 62, 67],
    ] : [
      [43, 59, 62, 67], [38, 59, 64, 67],
      [36, 55, 60, 64], [43, 59, 60, 64],
      [45, 55, 60, 64], [40, 57, 60, 64],
      [38, 54, 60, 62], [45, 54, 57, 60],
      [36, 55, 60, 64], [38, 54, 60, 62],
      [43, 59, 62, 67], [31, 55, 59, 62, 67],
    ];
    tune.forEach((bar, b) => bar.forEach((note, cell) => {
      if (!note) return;
      const t = 2 * b + Math.floor(cell / 2) * .5 + (cell % 2) * .307;
      bell(t, note, cell % 2 ? .127 : .178, t === harmony.length - 1 ? .53 : .25);
      if (cell === 0 || cell === 4) pizz(t, note - 12, .064, .3);
    }));
    harmony.forEach(([root, ...chord], t) => {
      const final = t === harmony.length - 1;
      pizz(t, root, .23, final ? .94 : .39);
      tone(t, 72, .104, .048);
      jingle(t, .023);
      chord.forEach((n, i) => {
        tone(t, pitch(n), .022, .75, .13, .96);
        pizz(t + (final ? 0 : .505) + i * .009, n, .063, final ? .78 : .226);
      });
      if (!final) {
        jingle(t + .48, .036);
        jingle(t + .804, .012);
      }
    });

    // 事件音效与乐谱分开，改镜头时只需调整这里的秒数。
    function glint(t, notes) {
      notes.forEach((note, i) => bell(t + i * .068, note, .096, .205));
    }
    function glide(t, length, from, to, gain) {
      const lo = Math.round(t * rate), frames = Math.round(length * rate);
      let phase = 0;
      for (let i = 0; i < frames && lo + i < wave.length; i++) {
        const u = i / frames;
        phase += tau * (from + (to - from) * u) / rate;
        wave[lo + i] += gain * Math.sin(phase) * Math.sin(Math.PI * u) ** 2;
      }
    }
    function impact(t, gain) {
      glide(t - .022, .184, 151, 48, .26 * gain);
      glide(t + .181, .103, 191, 85, .12 * gain);
      for (let i = 0; i < 14; i++) {
        const at = t + .003 * i * i;
        tone(at, 651 + 564 * noise(), gain * .057 * (1 - i / 14), .025, .001);
        if (i % 3 === 0) jingle(at, gain * .05 * (1 - i / 14));
      }
    }
    if (multi) {
      // 冲破墙面，停下后探头。
      glide(.79, .73, 94, 236, .09);
      impact(1.5, 1.12);
      glide(4.57, .19, 402, 818, .112);
      glint(4.64, [76, 81]);
      // 吊运、落地、挥手。
      const hoist = 226 / fps;
      for (let i = 0; i < 33; i++) {
        tone(hoist + i * .078, 135, .051, .044);
        tone(hoist + i * .078, 269, .027, .028);
      }
      glide(10.01, .61, 1050, 215, .072);
      impact(10.6, 1);
      glint(12.5, [78, 81, 86]);
      // 搬运节奏、放下、连续吐出纸钞。
      for (let i = 0; i < 5; i++) glide(424 / fps + i * .338, .115, 143, 71, .105);
      impact(15.8, .68);
      bell(16.8, 91, .147, .42);
      for (let i = 0; i < 12; i++) {
        const t = 16.8 + i * .168;
        jingle(t, .049);
        glide(t, .079, 504, 156, .058);
      }
      // 雪橇抵达、递礼和升空。
      for (let i = 0; i < 16; i++) jingle(579 / fps + i * .123, .01 + .002 * i);
      glint(21.6, [74, 79, 83, 86]);
      glide(24.46, .82, 178, 890, .065);
      glint(24.5, [79, 83, 86, 91]);
      for (let i = 0; i < 12; i++) jingle(24.5 + i * .118, .044 - .003 * i);
    } else {
      // 盒盖弹起、礼物亮相
      glide(1.35, .21, 175, 910, .12);
      glint(1.50, [74, 79, 83, 86, 91]);
      // 飘落与落地的两下闷响
      glint(4, [88, 84, 81]);
      glide(6.02, .47, 987, 190, .053);
      glide(6.475, .175, 154, 49, .22);
      glide(6.685, .087, 190, 81, .11);
      jingle(6.51, .04);
      // 雪橇铃从远处靠近、递出、庆祝
      for (let i = 0; i < 12; i++) jingle(8 + i * .125, .01 + .003 * i);
      glint(9.5, [78, 81, 86]);
      glint(10, [79, 83, 86, 91]);
      glint(10.51, [83, 86, 91]);
    }

    // 短混响，柔和限制响峰，最后 210 ms 消尾。
    for (let i = 0; i < wave.length; i++) {
      if (i >= 2221) wave[i] += wave[i - 2221] * .115;
      if (i >= 3691) wave[i] += wave[i - 3691] * .091;
      wave[i] = .84 * Math.tanh(wave[i] * 1.52) * Math.min(1, (wave.length - 1 - i) / (.21 * rate));
    }
    return wave;
  }
  const score = Object.freeze({ rate, fps, frames, duration, render });
  if (typeof window === 'undefined') module.exports = score;
  else window.GiftScore = score;
})();
