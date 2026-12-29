/* Âm thanh tạo trực tiếp bằng Web Audio: tiếng lách cách của khối, sóng biển, chuông mừng. */
(function () {
  let ctx, out, noise, waves, on = true;
  function start() {
    if (ctx || !on) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.()?.catch?.(() => {});
      out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); let b = 0;
      for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 5 + (Math.random() * 2 - 1) * .08; }
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(); s.buffer = noise; s.loop = true;
      f.type = 'lowpass'; f.frequency.value = 620; waves = ctx.createGain(); waves.gain.value = .5; g.gain.value = .075; l.frequency.value = .11; a.gain.value = .045;
      l.connect(a).connect(g.gain); s.connect(f).connect(g).connect(waves).connect(out); s.start(); l.start();
    } catch { ctx = null; }
  }
  function burst(freq, q, vol, len, type = 'bandpass') {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, len + .05);
  }
  function tone(freq, at, len, vol, type = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  }
  const play = f => () => { if (on && ctx) try { f(); } catch { } };
  window.Sound = {
    start,
    set(v) { on = v; if (v) { start(); ctx?.resume?.(); } else ctx?.suspend?.(); },
    storm(v) { if (waves) waves.gain.setTargetAtTime(v ? 1.5 : .5, ctx.currentTime, .8); },
    turn: play(() => { burst(1500 + Math.random() * 500, 1.4, 1.5, .055); tone(190 + Math.random() * 30, 0, .07, .12, 'triangle'); }),
    stage: play(() => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .5, .13))),
    win: play(() => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * .11, .9, .15))),
    lose: play(() => [330, 294, 220, 147].forEach((f, i) => tone(f, i * .18, .7, .15, 'triangle'))),
    gust: play(() => { burst(260, .7, 2.4, .6, 'lowpass'); tone(80, 0, .5, .3); }),
    thunder: play(() => { burst(130, .5, 3.4, 1.8, 'lowpass'); }),
    tick: play(() => tone(880, 0, .06, .08, 'square'))
  };
})();
