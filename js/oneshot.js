{ let og = null;
  const out = () => { const c = ensure(); if (!og) { og = c.createGain(); og.gain.value = 0.9; const cp = c.createDynamicsCompressor(); cp.threshold.value = -8; cp.ratio.value = 4; cp.attack.value = 0.03; /* 압축이 늦게 걸려 첫 타격이 살아남는다 */ og.connect(cp).connect(__gout(c)); } return c; };
  const SHOT = {
    exhaust: { d: 10, play(c, t, dest) {   // 약 10초: 아주 센 "팍"으로 터진 뒤 고른 쉬익이 이어진다. 끝으로 갈수록 느려지는 느낌이 없도록 일렁임 없이 같은 결을 유지하다 마지막에만 사라진다
      const len = 10.3, b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), x = b.getChannelData(0); for (let k = 0; k < x.length; k++) x[k] = Math.random() * 2 - 1;
      const n = c.createBufferSource(), bp = c.createBiquadFilter(), hp = c.createBiquadFilter(), g = c.createGain(); n.buffer = b;
      bp.type = "bandpass"; bp.Q.value = 0.7; bp.frequency.setValueAtTime(8500, t); bp.frequency.exponentialRampToValueAtTime(3000, t + 0.6); bp.frequency.linearRampToValueAtTime(2400, t + 10);
      hp.type = "highpass"; hp.frequency.value = 140;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.3, t + 0.003); g.gain.exponentialRampToValueAtTime(0.55, t + 0.35);
      g.gain.linearRampToValueAtTime(0.48, t + 8.6); g.gain.linearRampToValueAtTime(0, t + 10);
      n.connect(bp).connect(hp).connect(g).connect(dest); n.start(t); n.stop(t + len);
      // 아주 센 어택: 첫 순간에 넓은 대역의 "팍" 하는 공기 파열음과 짧은 저음 충격을 겹친다
      const cr = c.createBufferSource(), chp = c.createBiquadFilter(), cg = c.createGain(); cr.buffer = b; chp.type = "highpass"; chp.frequency.value = 900;
      cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(2.4, t + 0.002); cg.gain.exponentialRampToValueAtTime(0.5, t + 0.05); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      cr.connect(chp).connect(cg).connect(dest); cr.start(t, 3); cr.stop(t + 0.25);
      const th = c.createOscillator(), tg = c.createGain(); th.type = "sine"; th.frequency.setValueAtTime(140, t); th.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(1.3, t + 0.003); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      th.connect(tg).connect(dest); th.start(t); th.stop(t + 0.2); } },
    subdrop: { d: 1.7, play(c, t, dest) {   // 사인파가 110Hz에서 30Hz로 떨어진다. 폰 스피커에서도 들리게 살짝 찌그러뜨려 배음을 얹는다
      const o = c.createOscillator(), sh = c.createWaveShaper(), g = c.createGain(), cv = new Float32Array(1024);
      for (let k = 0; k < 1024; k++) { const v = k / 511.5 - 1; cv[k] = Math.tanh(v * 2.2) / Math.tanh(2.2); } sh.curve = cv;
      o.type = "sine"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.95, t + 0.01); g.gain.setValueAtTime(0.95, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      o.connect(sh).connect(g).connect(dest); o.start(t); o.stop(t + 1.75); } },
    // 실제 녹음 두 개: 짧게 다듬고 최고점을 -3 dB로 맞춘 16비트 모노 WAV
    gunload: { d: 0.424, src: "assets/gunload.wav" },   // 펌프 액션 장전: SpringySpringo "Gun reload sounds"(OpenGameArt, CC0)의 shotguncock.wav
    soda: { d: 1.424, src: "assets/soda.wav" },   // 캔 따는 녹음: muted.io "Soda, Soft Drinks & Cans Crushing" 팩(CC0), 자르지 않고 통째로(최고점만 -3 dB로 맞춤)
  };
  // 한 번 미리 녹음해 둔다: 판처럼 빠르기를 바꾸려면 버퍼로 틀어야 한다
  const BUF = {}, SR = 44100;
  const bake = k => BUF[k] || (BUF[k] = (async () => { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (SHOT[k].src) { const ab = await (await fetch(SHOT[k].src)).arrayBuffer();
      const oc = new OC(1, 1, SR); return await new Promise((ok, no) => { try { const pr = oc.decodeAudioData(ab, ok, no); if (pr && pr.then) pr.then(ok, no); } catch (e) { no(e); } }); }
    const oc = new OC(1, Math.ceil(SR * (SHOT[k].d + 0.4)), SR); SHOT[k].play(oc, 0.001, oc.destination); return await oc.startRendering(); })());
  setTimeout(() => Object.keys(SHOT).forEach(k => bake(k).catch(() => {})), 400);
  const RPM = 200, STOP = 0.8, BACK = 0.55;   // 33⅓ rpm = 1초에 200도. 테이프 스톱 0.8초, 되감기 0.55초
  const D = {}; let raf = 0;
  Object.keys(SHOT).forEach(k => D[k] = { el: $("sh-" + k), disc: $("sh-" + k).querySelector(".disc"), arm: $("sh-" + k).querySelector(".arm"), src: null, g: null, mode: "idle", pos: 0, ang: 0, rate: 0, t0: 0, a0: 0 });
  const draw = d => { d.disc.style.transform = `rotate(${d.ang}deg)`; const p = Math.min(1, d.pos / SHOT[d.el.dataset.s].d);
    d.arm.style.transform = `rotate(${d.mode === "play" || d.mode === "stop" ? 6 + p * 18 : -16}deg)`;   /* 쉬는 동안 톤암은 판 밖에, 재생하면 바깥 홈에서 안쪽으로 */ d.el.classList.toggle("on", d.mode === "play"); };
  const tick = now => { raf = 0; let busy = false;
    for (const k in D) { const d = D[k], dt = Math.min(0.05, (now - (d.last || now)) / 1000); d.last = now;
      if (d.mode === "play") { d.rate = 1; d.pos += dt; d.ang += dt * RPM; if (d.pos >= SHOT[k].d + 0.3) { d.mode = "idle"; d.src = null; } }
      else if (d.mode === "stop") { const e = (now - d.t0) / 1000; d.rate = Math.max(0, 1 - e / STOP); d.pos += dt * d.rate; d.ang += dt * RPM * d.rate;
        if (e >= STOP) { d.mode = "back"; d.t0 = now; d.a0 = d.ang; } }
      else if (d.mode === "back") { const e = Math.min(1, (now - d.t0) / 1000 / BACK), q = 1 - (1 - e) ** 3; d.ang = d.a0 * (1 - q); d.pos = 0;   // 처음 자리(0도)로 시계반대방향으로 감긴다
        if (e >= 1) { d.mode = "idle"; d.ang = 0; } }
      draw(d); if (d.mode !== "idle") busy = true; }
    if (busy) raf = requestAnimationFrame(tick); else for (const k in D) D[k].last = 0; };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const play = async k => { const d = D[k], c = out(); try { if (c.state !== "running") await c.resume(); } catch (e) {}
    let buf; try { buf = await bake(k); } catch (e) { return; }
    const t = c.currentTime + 0.01;
    if (d.src) { try { d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0.0001, t, 0.01); d.src.stop(t + 0.06); } catch (e) {} }   // 다시 누르면 앞 소리를 짧게 끊고 처음부터
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.connect(g).connect(og); src.start(t);
    src.onended = () => { if (d.src === src && d.mode === "play") { d.mode = "idle"; d.src = null; draw(d); } };
    Object.assign(d, { src, g, mode: "play", pos: 0 }); wake(); };
  const tapeStop = k => { const d = D[k]; if (d.mode !== "play" || !d.src) { if (d.mode === "idle" && d.ang % 360) { d.mode = "back"; d.t0 = performance.now(); d.a0 = d.ang; wake(); } return; }
    const c = dc, t = c.currentTime, r = d.src.playbackRate;
    r.cancelScheduledValues(t); r.setValueAtTime(1, t); r.linearRampToValueAtTime(0.02, t + STOP);   // 빠르기와 음높이가 함께 떨어진다
    d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(1, t); d.g.gain.setValueAtTime(1, t + STOP * 0.7); d.g.gain.linearRampToValueAtTime(0, t + STOP);
    d.src.stop(t + STOP + 0.02); d.src = null; d.mode = "stop"; d.t0 = performance.now(); wake(); };
  // 판 다루기: 톡 누르면 재생(처음부터), 잡고 시계반대방향으로 20도 넘게 돌리면 테이프 스톱
  const angOf = (el, e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  Object.keys(D).forEach(k => { const d = D[k], plat = d.el.querySelector(".plat"); let id = null, last = 0, turn = 0, moved = 0, done = false;
    plat.addEventListener("pointerdown", e => { e.preventDefault(); id = e.pointerId; try { plat.setPointerCapture(id); } catch (x) {} last = angOf(plat, e); turn = 0; moved = 0; done = false; d.el.classList.add("grab"); });
    plat.addEventListener("pointermove", e => { if (e.pointerId !== id) return; const a = angOf(plat, e); let da = a - last; if (da > 180) da -= 360; if (da < -180) da += 360; last = a;
      turn += da; moved += Math.abs(da); if (!done && turn < -20) { done = true; tapeStop(k); } });
    const up = e => { if (e.pointerId !== id) return; id = null; d.el.classList.remove("grab"); if (!done && moved < 10) play(k); };
    plat.addEventListener("pointerup", up); plat.addEventListener("pointercancel", e => { if (e.pointerId === id) { id = null; d.el.classList.remove("grab"); } });
    d.el.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); play(k); }
      if (e.key === "ArrowLeft" || e.key === "Backspace") { e.preventDefault(); tapeStop(k); } });
    draw(d); });
  // 왼쪽·오른쪽 버튼으로 판을 한 장씩 넘긴다(한 번에 하나만 보여 자리를 아낀다). 넘겨도 돌던 소리는 끝까지 난다
  { const keys = Object.keys(SHOT), dots = document.querySelectorAll(".lpdots i"); let cur = 0;
    try { cur = Math.max(0, keys.indexOf(localStorage.getItem("moui-lp"))); } catch (e) {}
    const show = (n, dir) => { cur = (n + keys.length) % keys.length;
      keys.forEach((k, i) => { const el = D[k].el; el.hidden = i !== cur; if (i === cur && dir) { el.classList.remove("in-l", "in-r"); void el.offsetWidth; el.classList.add(dir > 0 ? "in-r" : "in-l"); } });
      dots.forEach((d, i) => d.classList.toggle("on", i === cur)); try { localStorage.setItem("moui-lp", keys[cur]); } catch (e) {} };
    document.querySelectorAll(".shot .flip").forEach(b => b.addEventListener("click", () => show(cur + +b.dataset.d, +b.dataset.d)));
    show(cur, 0); }
}
