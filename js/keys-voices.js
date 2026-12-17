const BASS_FALLBACK = (c, t) => ({ set() {}, stop() {} });
const BASS = {
  reese: { n: "REESEBS", bass: true, hardSC: true, glide: 0.03, make(c, f, t, reg) {   // 살짝 어긋난 톱니파 셋이 맥놀이하는 두꺼운 베이스
    const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 180 + bs.tone * 2200; lp.Q.value = 2;
    const oscs = [-16, 0, 16].map(d => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; reg(o, d); o.connect(lp); o.start(t); return o; });
    const sub = c.createOscillator(), sg = c.createGain(); sub.type = "sine"; sub.frequency.value = f / 2; reg(sub, 0); sg.gain.value = 0.7; sub.connect(sg).connect(out); sub.start(t);
    lp.connect(drive(c, 1.6)).connect(out); out.connect(master);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.3, t + 0.012);
    return { set(f, t, g) { oscs.forEach(o => o.frequency.setTargetAtTime(f, t, g / 3)); sub.frequency.setTargetAtTime(f / 2, t, g / 3); },
      stop(t) { const r = 0.05 + bs.len * 0.8; fade(out.gain, t, r); [...oscs, sub].forEach(o => o.stop(t + r + 0.05)); } }; } },
  "808": { n: "808BS", bass: true, glide: 0.09, make(c, f, t, reg) {   // 높은 음에서 뚝 떨어지는 사인파, 길게 울린다
    const o = c.createOscillator(), g = c.createGain(), out = c.createGain(); o.type = "sine"; reg(o, 0);
    o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    const dec = 0.3 + bs.len * 2.4; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    out.gain.value = 0.55; o.connect(g).connect(drive(c, 1 + bs.tone * 5)).connect(out).connect(master); o.start(t); o.stop(t + dec + 0.05);
    return { set(f, t, gl) { const p = o.frequency; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.exponentialRampToValueAtTime(f, t + gl); },
      stop(t) { fade(g.gain, t, 0.12); try { o.stop(t + 0.2); } catch (e) {} } }; } },
  "303": { n: "303BS", bass: true, glide: 0.06, make(c, f, t, reg) {   // 공명이 센 필터가 닫히며 꿀렁이는 애시드 라인
    const o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(); o.type = "sawtooth"; o.frequency.value = f; reg(o, 0);
    const cut = 250 + bs.tone * 3200; lp.type = "lowpass"; lp.Q.value = 16;
    lp.frequency.setValueAtTime(cut * 2.6, t); lp.frequency.exponentialRampToValueAtTime(Math.max(90, cut * 0.3), t + 0.06 + bs.len * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.004);
    o.connect(lp).connect(drive(c, 2.2)).connect(g).connect(master); o.start(t);
    return { set(f, t, gl) { o.frequency.setTargetAtTime(f, t, gl / 3); }, stop(t) { fade(g.gain, t, 0.06); o.stop(t + 0.12); } }; } },
  lead: { n: "SQLD", glide: 0.07, oct: 4, make(c, f, t, reg) {   // 사인파 바탕에 사각파를 살짝 섞은 리드: 플루트처럼 들리지 않게 윗배음 사인과 큰 비브라토는 뺐다
    const out = c.createGain(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
    lp.type = "lowpass"; lp.Q.value = 1.2; lp.frequency.value = 900 + bs.tone * 4500;
    lfo.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(0, t + 0.3); depth.gain.linearRampToValueAtTime(5, t + 1); lfo.connect(depth); lfo.start(t);
    const oscs = [["sine", -3, 1], ["square", 3, 0.28]].map(([type, d, lv]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; reg(o, d); depth.connect(o.detune); g.gain.value = lv; o.connect(g).connect(lp); o.start(t); return o; });
    lp.connect(out); out.connect(master);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.26, t + 0.09);   // 어택 없이 부드럽게 차오른다
    return { set(f, t, g) { oscs.forEach(o => o.frequency.setTargetAtTime(f, t, g / 3)); },
      stop(t) { const r = 0.08 + bs.len * 0.9; fade(out.gain, t, r); [...oscs, lfo].forEach(o => o.stop(t + r + 0.05)); } }; } },
  sld: { n: "SLD", glide: 0.06, oct: 4, make(c, f, t, reg) {   // 사인파 리드: 톤이 낮으면 순수한 사인, 올릴수록 같은 음의 삼각파가 조금씩 섞여 살짝 또렷하고 각진 결이 생긴다. 비브라토는 조금 늦게 들어온다
    const out = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), gs = c.createGain(), gt = c.createGain();
    lfo.frequency.value = 5.2; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(0, t + 0.35); depth.gain.linearRampToValueAtTime(7, t + 1.1); lfo.connect(depth); lfo.start(t);
    const o = c.createOscillator(), o2 = c.createOscillator(); o.type = "sine"; o2.type = "triangle"; o.frequency.value = f; o2.frequency.value = f;
    reg(o, 0); reg(o2, 0); depth.connect(o.detune); depth.connect(o2.detune);
    gs.gain.value = 1 - bs.tone * 0.45; gt.gain.value = bs.tone * 0.5;   // 톤 0: 사인만, 톤 1: 사인 55% + 삼각 50%
    o.connect(gs).connect(out); o2.connect(gt).connect(out); o.start(t); o2.start(t); out.connect(master);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.34, t + 0.02);
    return { set(f, t, g) { o.frequency.setTargetAtTime(f, t, g / 3); o2.frequency.setTargetAtTime(f, t, g / 3); },
      stop(t) { const r = 0.06 + bs.len * 0.9; fade(out.gain, t, r); [o, o2, lfo].forEach(x => x.stop(t + r + 0.05)); } }; } },
  brss: { n: "BRSS", poly: true, oct: 3, sample: "brss", make(c, f, t, reg) {   // 브라스 섹션: 실제 녹음 샘플. 숨을 불어넣듯 천천히 차오르는 어택, 살짝 꺼졌다 유지, 0.4초 뒤 가는 비브라토
    const v = sampled(c, "brss", f, t, reg); if (!v) return BASS_FALLBACK(c, t);
    const { src, out } = v, lp = c.createBiquadFilter(), env = c.createGain(), lfo = c.createOscillator(), dep = c.createGain();
    lp.type = "lowpass"; lp.Q.value = 0.6; lp.frequency.setValueAtTime(900 + bs.tone * 2500, t); lp.frequency.linearRampToValueAtTime(1600 + bs.tone * 6500, t + 0.09);   // 불기 시작하면 밝아진다
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.05); env.gain.exponentialRampToValueAtTime(0.82, t + 0.25);   // A 50ms · D 200ms · S 82%
    lfo.frequency.value = 5.3; dep.gain.setValueAtTime(0, t); dep.gain.setValueAtTime(0, t + 0.4); dep.gain.linearRampToValueAtTime(7, t + 0.9); lfo.connect(dep).connect(src.detune); lfo.start(t);
    out.gain.value = 0.5; src.connect(lp).connect(env).connect(out); src.start(t);
    return { set() {}, stop(t) { const r = 0.07 + bs.len * 0.45; fade(env.gain, t, r); try { src.stop(t + r + 0.05); lfo.stop(t + r + 0.05); } catch (e) {} } }; } },   // R: 길이에 따라 70~520ms
  ssaw: { n: "SSAW", poly: true, oct: 3, make(c, f, t, reg) {   // 수퍼쏘우: 톱니파 일곱이 조금씩 어긋나 두껍게 일렁인다. 톤은 밝기, 길이는 여운
    const out = c.createGain(), lp = c.createBiquadFilter(), hp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.7; lp.frequency.value = 1800 + bs.tone * 9000; hp.type = "highpass"; hp.frequency.value = 110;
    const oscs = [-42, -27, -13, 0, 13, 27, 42].map((d, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = "sawtooth"; o.frequency.value = f; reg(o, d);
      g.gain.value = i === 3 ? 0.18 : 0.14; o.connect(g).connect(lp); o.start(t + Math.random() * 0.004); return o; });   // 시작을 조금씩 흩어 위상이 겹치지 않게
    lp.connect(hp).connect(out);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.4, t + 0.025); out.gain.exponentialRampToValueAtTime(0.32, t + 0.35); out.connect(master);
    return { set() {}, stop(t) { const r = 0.12 + bs.len * 0.9; fade(out.gain, t, r); oscs.forEach(o => o.stop(t + r + 0.05)); } }; } },
  stld: { n: "STLD", glide: 0.05, oct: 4, make(c, f, t, reg) {   // 스터터 리드: 리드 소리를 드럼 템포의 16분음표마다 끊었다 이었다 한다. 톤은 밝기, 길이는 끊김의 깊이
    const out = c.createGain(), gate = c.createGain(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), shape = c.createWaveShaper(), depth = c.createGain();
    lp.type = "lowpass"; lp.Q.value = 2.5; lp.frequency.value = 1100 + bs.tone * 5200;
    const oscs = [["sawtooth", -6, 0.6], ["square", 6, 0.45]].map(([type, d, lv]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; reg(o, d); g.gain.value = lv; o.connect(g).connect(lp); o.start(t); return o; });
    const cur = new Float32Array(256); for (let i = 0; i < 256; i++) cur[i] = i / 255 < 0.5 ? 0 : 1;   // 사각 펄스를 0/1 문으로
    shape.curve = cur; lfo.type = "sawtooth"; lfo.frequency.value = (st.bpm / 60) * 4; lfo.connect(shape).connect(depth);
    const dpt = 0.5 + bs.len * 0.5; depth.gain.value = -dpt; gate.gain.value = 1;   // 매 칸의 뒤쪽을 끊는다
    depth.connect(gate.gain); lp.connect(gate).connect(out); out.connect(master); lfo.start(t);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.2, t + 0.006);
    return { set(f, t, g) { oscs.forEach(o => o.frequency.setTargetAtTime(f, t, g / 3)); },
      stop(t) { fade(out.gain, t, 0.07); [...oscs, lfo].forEach(o => o.stop(t + 0.15)); } }; } },
  crush: { n: "PLCK", poly: true, oct: 4, make(c, f, t, reg) {   // 쫀득한 비트크러시 플럭: 튕기는 순간 음이 위에서 떨어지고, 공명 필터가 탁 닫히며, 두 단계로 줄어드는 몸통
    const bits = Math.round(7 - bs.tone * 4), steps = 2 ** bits, n = 2048, cur = new Float32Array(n);
    for (let i = 0; i < n; i++) cur[i] = Math.round((i / (n - 1) * 2 - 1) * steps / 2) / (steps / 2);
    const crush = c.createWaveShaper(); crush.curve = cur; crush.oversample = "none";
    const lp = c.createBiquadFilter(), g = c.createGain(), dec = 0.1 + bs.len * 0.7;
    lp.type = "lowpass"; lp.Q.value = 9; lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(650, t + 0.05 + dec * 0.45);
    const oscs = [["square", 0, 0.8], ["sawtooth", 1200, 0.35], ["sine", -1200, 0.7]].map(([type, d, lv]) => { const o = c.createOscillator(), og = c.createGain(); o.type = type;
      o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.028);   // 고무줄처럼 튕기는 음 떨어짐
      reg(o, d); og.gain.value = lv; o.connect(og).connect(lp); o.start(t); o.stop(t + dec + 0.15); return o; });
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.003); g.gain.exponentialRampToValueAtTime(0.17, t + 0.045); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    lp.connect(drive(c, 2.4)).connect(crush).connect(g).connect(master);
    return { set() {}, stop(t) { fade(g.gain, t, 0.12); } }; } },
  felt: { n: "FELT", poly: true, oct: 4, sample: "felt", make(c, f, t, reg) {   // 펠트 피아노: 실제 그랜드 피아노 녹음에 펠트를 덧댄 소리. 해머가 천에 막혀 고음이 꺾이고, 어택이 둥글고, 천 스치는 소리가 살짝 난다
    const v = sampled(c, "felt", f, t, reg); if (!v) return BASS_FALLBACK(c, t);
    const { src, out } = v, lp = c.createBiquadFilter(), lp2 = c.createBiquadFilter(), body = c.createBiquadFilter(), env = c.createGain();
    lp.type = "lowpass"; lp.Q.value = 0.3; lp.frequency.value = 650 + bs.tone * 2200; lp2.type = "lowpass"; lp2.Q.value = 0.5; lp2.frequency.value = 1800 + bs.tone * 4000;   // 펠트가 윗배음을 먹는다
    body.type = "peaking"; body.frequency.value = 220; body.Q.value = 0.8; body.gain.value = 3;   // 몸통 울림
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.014);   // A 14ms: 망치 소리를 둥글게. 감쇠는 녹음 그대로
    src.connect(lp).connect(lp2).connect(body).connect(env).connect(out); src.start(t);
    const nb = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();   // 천이 현을 스치는 아주 작은 소리
    nb.buffer = feltNoise(c); nf.type = "bandpass"; nf.frequency.value = 1800; nf.Q.value = 0.7;
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.06, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    nb.connect(nf).connect(ng).connect(out); nb.start(t); nb.stop(t + 0.1);
    out.gain.value = 0.75;
    return { set() {}, stop(t) { const r = 0.12 + bs.len * 0.9; fade(env.gain, t, r); try { src.stop(t + r + 0.05); } catch (e) {} } }; } },   // R: 길이에 따라 120ms~1s, 댐퍼가 천천히 내려앉는다
  ep: { n: "EP", poly: true, oct: 4, make(c, f, t, reg) {   // 전자 피아노(로즈 계열): 쇠막대(tine)를 치는 FM 소리. 치는 순간 '팅' 하는 쇳소리가 빠르게 사라지고 둥근 몸통이 남는다. 톤은 쇳소리·으르렁(바크), 길이는 여운
    const out = c.createGain(), env = c.createGain(), body = c.createBiquadFilter(), hi = c.createBiquadFilter();
    const low = Math.min(1, Math.max(0, (262 - f) / 200)), dec = (1.1 + bs.len * 3.6) * Math.min(1.8, (262 / f) ** 0.4);   // 낮은 음일수록 더 오래 울린다
    const car = c.createOscillator(), mod = c.createOscillator(), mi = c.createGain();   // 몸통: 같은 높이의 사인이 사인을 흔든다(비율 1)
    car.type = "sine"; mod.type = "sine"; car.frequency.value = f; mod.frequency.value = f; reg(car, 0); reg(mod, 0);
    const pk = f * (0.9 + bs.tone * 2.4 + low * bs.tone * 1.5), rest = f * (0.12 + bs.tone * 0.35);   // 세게 친 직후 배음이 많다가 금방 둥글어진다. 낮은 음은 톤을 올리면 으르렁댄다
    mi.gain.setValueAtTime(pk, t); mi.gain.exponentialRampToValueAtTime(Math.max(1, rest), t + 0.12 + bs.len * 0.25);
    mod.connect(mi).connect(car.frequency);
    const parts = [car, mod];
    if (f * 14 < 15000) { const tn = c.createOscillator(), tg = c.createGain(), ti = c.createGain();   // 쇠막대: 높은 배음(비율 14)이 치는 순간에만 '팅'
      tn.type = "sine"; tn.frequency.value = f * 14; reg(tn, 0); ti.gain.setValueAtTime(f * (2 + bs.tone * 4), t); ti.gain.exponentialRampToValueAtTime(1, t + 0.035);
      tn.connect(ti).connect(car.frequency); parts.push(tn);
      const ping = c.createOscillator(); ping.type = "sine"; ping.frequency.value = f * 7; reg(ping, 0);   // 쇳소리 자체도 아주 조금 들린다
      tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(0.05 + bs.tone * 0.07, t + 0.002); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      ping.connect(tg).connect(env); parts.push(ping); }
    body.type = "lowpass"; body.Q.value = 0.5; body.frequency.value = 2600 + bs.tone * 6000; hi.type = "highshelf"; hi.frequency.value = 3200; hi.gain.value = -4 + bs.tone * 4;
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.003); env.gain.exponentialRampToValueAtTime(0.55, t + 0.25); env.gain.setTargetAtTime(0.0001, t + 0.25, dec / 3);
    const amp = c.createGain(); amp.gain.value = 0.5 * (1 - 0.4 * low);   // 낮은 음은 으르렁(드라이브)으로 커지는 만큼 덜어 낸다
    car.connect(amp).connect(drive(c, 1 + bs.tone * low * 2.2)).connect(env);
    env.connect(body).connect(hi).connect(out);
    if (c.createStereoPanner) { const pan = c.createStereoPanner(), lfo = c.createOscillator(), dep = c.createGain();   // 좌우로 천천히 오가는 트레몰로
      lfo.frequency.value = 4.6; dep.gain.value = 0.22; lfo.connect(dep).connect(pan.pan); out.connect(pan).connect(master); parts.push(lfo); } else out.connect(master);
    out.gain.value = 1; parts.forEach(o => o.start(t));
    return { set() {}, stop(t) { const r = 0.08 + bs.len * 0.5; fade(env.gain, t, r); parts.forEach(o => { try { o.stop(t + r + 0.05); } catch (e) {} }); } }; } },   // R: 댐퍼가 내려앉으며 80~580ms
};
const NAMES = ["도", "", "레", "", "미", "파", "", "솔", "", "라", "", "시"], LET = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
