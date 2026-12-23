// File-safe preview and offline export. No requests, workers or server required.
(() => {
  'use strict';
  const {rate, fps, frames, duration, render} = window.GiftScore;
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const micros = (n, hz) => Math.round(n * 1e6 / hz);
  let audio;
  const pcm = [], buffers = [];
  function samples(multi) { return pcm[+multi] ||= render(multi); }
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => samples(false));
    requestIdleCallback(() => samples(true));
  }

  function getAudio(multi) {
    if (!audio || audio.state === 'closed') {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('浏览器无法播放声音');
      audio = new Context();
    }
    if (!buffers[+multi]) {
      const data = samples(multi);
      const buffer = audio.createBuffer(1, data.length, rate);
      buffer.copyToChannel(data, 0);
      buffers[+multi] = buffer;
      pcm[+multi] = null;
    }
    return audio;
  }

  function play(offset = 0, multi = false, destination) {
    if (offset >= duration(multi)) return () => {};
    const ac = getAudio(multi);
    if (ac.state !== 'running') ac.resume().catch(() => {});
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buffers[+multi];
    src.connect(gain).connect(destination || ac.destination);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(0, Math.max(0, offset));
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      const t = ac.currentTime;
      gain.gain.setValueAtTime(1, t);
      gain.gain.linearRampToValueAtTime(0, t + .009);
      src.stop(t + .01);
    };
  }

  function addMusic(muxer, multi) {
    const bytes = Uint8Array.from(atob(multi ? window.GiftAACMulti : window.GiftAAC), c => c.charCodeAt(0));
    const data = new DataView(bytes.buffer);
    // mp4-muxer repeats the preceding delta for the final sample. Distribute
    // the last 6.67 ms of encoder padding over the two silent tail packets.
    const end = duration(multi) * rate;
    const tail = (Math.ceil(end / 1024) - 2) * 1024;
    const pts = n => micros(n <= tail ? n : tail + (n - tail) * (end - tail) / 2048, rate);
    let pos = 0;
    for (let i = 0; i < end; i += 1024) {
      const len = data.getUint16(pos);
      pos += 2;
      if (!len || pos + len > bytes.length) throw Error('音轨数据不完整');
      const stamp = pts(i);
      muxer.addAudioChunkRaw(bytes.subarray(pos, pos + len), 'key', stamp,
        pts(i + 1024) - stamp);
      pos += len;
    }
    if (pos !== bytes.length) throw Error('音轨时长不匹配');
  }
  function check(signal) {
    if (signal?.aborted) throw new DOMException('已取消导出', 'AbortError');
  }

  // Encode one sampled instant per frame, even when rendering takes longer
  // than 33 ms. A modest queue keeps memory bounded on phones.
  async function mp4({ctx, draw, muted, multi, signal, onProgress}, config) {
    const total = frames(multi);
    const {width, height} = ctx.canvas;
    const target = new Mp4Muxer.ArrayBufferTarget();
    const options = {target, fastStart: 'in-memory',
      video: {codec: 'avc', width, height, frameRate: fps}};
    if (!muted) options.audio = {codec: 'aac', sampleRate: rate, numberOfChannels: 1};
    const muxer = new Mp4Muxer.Muxer(options);
    if (!muted) addMusic(muxer, multi);
    let failure, count = 0;
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        try { muxer.addVideoChunk(chunk, meta); count++; }
        catch (error) { failure = error; }
      },
      error(error) { failure = error; },
    });
    function abort() { if (encoder.state !== 'closed') encoder.close(); }
    signal?.addEventListener('abort', abort, {once: true});
    try {
      encoder.configure(config);
      for (let n = 0; n < total; n++) {
        check(signal);
        if (failure) throw failure;
        const ready = draw(ctx, n / fps);
        if (ready) await ready;
        check(signal);
        const timestamp = micros(n, fps);
        const frame = new VideoFrame(ctx.canvas, {
          timestamp, duration: micros(n + 1, fps) - timestamp
        });
        const cut = multi ? [226, 424, 579].includes(n) : n % 120 === 0;
        try { encoder.encode(frame, {keyFrame: cut || n % 60 === 0}); }
        finally { frame.close(); }
        if (n % 4 === 0 || encoder.encodeQueueSize >= 5) {
          onProgress(n / total, 'MP4');
          const start = performance.now();
          do {
            await wait(2);
            check(signal);
            if (performance.now() - start > 20000) throw Error('视频编码超时');
          } while (!failure && encoder.encodeQueueSize >= 5);
        }
      }
      await encoder.flush();
      check(signal);
      if (failure) throw failure;
      if (count !== total) throw Error('编码器丢帧');
      muxer.finalize();
      return {blob: new Blob([target.buffer], {type: 'video/mp4'}), ext: 'mp4'};
    } finally {
      signal?.removeEventListener('abort', abort);
      abort();
    }
  }

  // Compatibility path for browsers without WebCodecs AVC. MediaRecorder
  // uses wall time, so keep the tab in front throughout capture.
  async function record({ctx, draw, muted, multi, signal, onProgress}) {
    const total = frames(multi);
    const canvas = ctx.canvas;
    const codecs = muted ? ['video/webm;codecs=vp8', 'video/mp4'] :
      ['video/webm;codecs=vp8,opus', 'video/mp4;codecs=avc1.420028,mp4a.40.2'];
    const mimeType = window.MediaRecorder && canvas.captureStream &&
      codecs.find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw Error('此浏览器无法录制，请使用桌面 Chrome 或 Edge');
    const ext = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
    const parts = [], stream = canvas.captureStream(fps);
    let rec, destination, stop, error;
    try {
      if (!muted) {
        const ac = getAudio(multi);
        if (ac.state !== 'running') await ac.resume();
        destination = ac.createMediaStreamDestination();
        stream.addTrack(destination.stream.getAudioTracks()[0]);
      }
      check(signal);
      rec = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 12000000});
      rec.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      rec.onerror = event => { error = event.error || Error('录制出错'); };
      const done = new Promise(resolve => { rec.onstop = resolve; });
      draw(ctx, 0);
      rec.start();
      if (destination) stop = play(0, multi, destination);
      const start = performance.now();
      let lastFrame = -1;
      for (;;) {
        check(signal);
        if (error) throw error;
        if (document.hidden) throw Error('实时录制期间请将此页面保留在前台');
        const elapsed = (performance.now() - start) / 1000;
        const n = Math.min(total - 1, Math.floor(elapsed * fps));
        if (n !== lastFrame) {
          draw(ctx, n / fps);
          onProgress(n / total, ext === 'webm' ? 'WebM' : 'MP4');
          lastFrame = n;
        }
        if (elapsed >= duration(multi)) break;
        await wait(10);
      }
      rec.stop();
      await done;
      check(signal);
      if (error) throw error;
      if (!parts.length) throw Error('浏览器没有生成视频数据');
      return {blob: new Blob(parts, {type: mimeType.split(';')[0]}), ext};
    } finally {
      if (rec && rec.state !== 'inactive') rec.stop();
      stop?.();
      stream.getTracks().forEach(track => track.stop());
    }
  }

  async function exportVideo({draw, width, height, muted = false, multi = false, signal, onProgress = () => {}}) {
    check(signal);
    const canvas = Object.assign(document.createElement('canvas'), {width, height});
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) throw Error('浏览器无法创建画布，请关闭其他标签页再试');
    const job = {draw, ctx, muted, multi, signal, onProgress};
    let result;
    try {
      if (window.VideoEncoder && window.VideoFrame && window.Mp4Muxer) {
        const config = {
          codec: 'avc1.420028', width, height, framerate: fps, bitrate: 12000000,
          latencyMode: 'quality', avc: {format: 'avc'}
        };
        try {
          const info = await VideoEncoder.isConfigSupported(config);
          check(signal);
          if (info.supported) result = await mp4(job, config);
        } catch (error) {
          check(signal);
          if(draw.timeline) throw error;
          console.warn('MP4 逐帧编码失败，尝试实时录制', error);
        }
      }
      if (!result && draw.timeline) throw Error('剪辑导出需要浏览器支持 H.264 编码，请使用桌面版 Chrome。');
      if (!result) result = await record(job);
      check(signal);
      onProgress(1, result.ext === 'webm' ? 'WebM' : 'MP4');
      return result;
    } finally {
      canvas.width = canvas.height = 1;
    }
  }
  window.AV = Object.freeze({play, export: exportVideo});
})();
