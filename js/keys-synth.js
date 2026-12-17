const BKEY = "mini-beat-bass-v1";
let bs = { p: "reese", oct: 2, tone: 0.4, len: 0.4 };
try { const v = JSON.parse(localStorage.getItem(BKEY) || "null"); if (v && ["reese", "808", "303", "lead", "sld", "ssaw", "stld", "brss", "crush", "felt", "ep"].includes(v.p)) bs = { p: v.p, auto: !!v.auto, lp: Math.min(1, Math.max(0, +v.lp || 0)), octs: v.octs || {}, sets: v.sets || {}, oct: Math.min(6, Math.max(0, +v.oct || 2)), tone: Math.min(1, Math.max(0, +v.tone || 0)), len: Math.min(1, Math.max(0, +v.len || 0)) }; } catch (e) {}
const bsave = () => { try { localStorage.setItem(BKEY, JSON.stringify(bs)); } catch (e) {} };
let bc = null, master = null, bassBus = null, reeseBus = null, fx = null, crushV = 0, revV = 0, lpV = 0;
const actx = () => {
  if (!bc) { __session();
    bc = new (window.AudioContext || window.webkitAudioContext)(); const comp = bc.createDynamicsCompressor(); master = bc.createGain(); master.gain.value = 0.8;
    const sum = bc.createGain(), dry = bc.createGain(); master.connect(dry).connect(sum);
    const lp = bc.createBiquadFilter(), conv = bc.createConvolver(), rw = bc.createGain(), out = bc.createGain();   // 깎은 소리 → 로우패스 → 원음 + 리버브
    lp.type = "lowpass"; lp.Q.value = 1.2; lp.frequency.value = 20000; rw.gain.value = 0;
    const len = Math.round(2.6 * bc.sampleRate), ir = bc.createBuffer(2, len, bc.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    conv.buffer = ir; sum.connect(lp); lp.connect(out); lp.connect(conv).connect(rw).connect(out); out.connect(comp).connect(__gout(bc));
    const wets = [6, 4, 3].map(bits => { const st2 = 2 ** bits, n = 4096, cur = new Float32Array(n);   // 6·4·3비트로 깎는 길을 미리 만들어 두고 섞는다
      for (let i = 0; i < n; i++) cur[i] = Math.round((i / (n - 1) * 2 - 1) * st2 / 2) / (st2 / 2);
      const ws = bc.createWaveShaper(), g = bc.createGain(); ws.curve = cur; ws.oversample = "none"; g.gain.value = 0; master.connect(ws).connect(g).connect(sum); return g; });
    fx = { dry, wets, lp, rw }; setCrush(crushV); setRev(revV); setLp(lpV);
    bassBus = bc.createGain(); bassBus.connect(master); reeseBus = bc.createGain(); reeseBus.connect(master); }
  if (bc.state !== "running") bc.resume();
  return bc;
};
const drive = (c, k) => { const ws = c.createWaveShaper(), n = 1024, cur = new Float32Array(n); for (let i = 0; i < n; i++) cur[i] = Math.tanh(k * (i / (n - 1) * 2 - 1)); ws.curve = cur; return ws; };
const fade = (p, t, r) => { p.cancelScheduledValues(t); p.setValueAtTime(Math.max(0.0001, p.value), t); p.exponentialRampToValueAtTime(0.0001, t + r); };
const FELT_CACHE = new Map();
const feltString = (sr, f, tone, len) => {
  const key = [sr, f.toFixed(3), tone.toFixed(2), len.toFixed(2)].join("|"); if (FELT_CACHE.has(key)) return FELT_CACHE.get(key);
  const t60 = (0.9 + len * 4.2) * Math.min(1.6, (261.6 / f) ** 0.45), dur = Math.min(5, t60 * 1.15), n = Math.round(dur * sr);
  const buf = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr });
  const hw = Math.max(4, Math.min(Math.round(sr * (0.0042 - tone * 0.0024)), Math.round(sr / f * 0.5)));   // 해머 폭: 톤이 낮을수록 넓고 부드럽다. 높은 음은 현이 짧아 더 짧게 닿는다
  const strings = [[-0.7, 1, 0], [0.15, 0.95, 1], [0.9, 0.9, 0.5]];   // [센트, 감쇠 배율, 좌우 위치]
  const L = buf.getChannelData(0), Rt = buf.getChannelData(1);
  strings.forEach(([cents, dk, pan], si) => {
    const fs = f * 2 ** (cents / 1200), s2 = 0.32 - tone * 0.18;   // s2: 고리 필터 계수(클수록 어둡다)
    const N = sr / fs, D = Math.max(2, Math.floor(N - s2 - 0.5)), frac = N - D - s2, a = (1 - frac) / (1 + frac);
    const g = 10 ** (-3 / (fs * t60 * dk)), line = new Float32Array(D), exc = new Float32Array(hw + D);
    let seed = 1234 + si * 77; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let k = 0; k < hw; k++) exc[k] = 0.5 * (1 - Math.cos(2 * Math.PI * k / hw)) * (0.85 + 0.15 * rnd());
    const pos = Math.max(1, Math.round(D / 8));
    for (let k = exc.length - 1; k >= pos; k--) exc[k] -= 0.75 * exc[k - pos];
    let idx = 0, prev = 0, apIn = 0, apOut = 0, dcx = 0, dcy = 0;   // dc: 해머가 남기는 한쪽 쏠림을 걷어낸다
    const wl = Math.cos(pan * Math.PI / 2) / 3, wr = Math.sin(pan * Math.PI / 2) / 3 + 0.12;
    for (let k = 0; k < n; k++) {
      const y = line[idx], lp = (1 - s2) * y + s2 * prev; prev = y;
      const ap = a * lp + apIn - a * apOut; apIn = lp; apOut = ap;
      const v = g * ap + (k < exc.length ? exc[k] * 0.6 : 0);
      line[idx] = v; idx = (idx + 1) % D;
      dcy = v - dcx + 0.995 * dcy; dcx = v;
      L[k] += dcy * wl; Rt[k] += dcy * wr;
    }
  });
  const fadeN = Math.round(sr * 0.05); for (let k = 0; k < fadeN; k++) { const w = k / fadeN; L[n - 1 - k] *= w; Rt[n - 1 - k] *= w; }
  if (FELT_CACHE.size > 48) FELT_CACHE.delete(FELT_CACHE.keys().next().value);
  FELT_CACHE.set(key, buf); return buf;
};
/* 건반 녹음(FluidR3_GM에서 뽑은 음 하나씩): assets/<소리>-<MIDI>.m4a */
const SAMPLES = {"felt": [24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 96], "brss": [24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 96]};
const SBUF = { felt: {}, brss: {} };
setTimeout(() => { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(1, 1, 44100);
  for (const k in SAMPLES) for (const m of SAMPLES[k]) fetch(`assets/${k}-${m}.m4a`).then(r => r.arrayBuffer()).then(ab => new Promise((ok, no) => {
    try { const pr = oc.decodeAudioData(ab, ok, no); if (pr && pr.then) pr.then(ok, no); } catch (e) { no(e); } })).then(b => { SBUF[k][m] = b; }).catch(() => {}); }, 200);
const sampled = (c, k, f, t, reg) => { const midi = 69 + 12 * Math.log2(f / 440), have = Object.keys(SBUF[k]).map(Number); if (!have.length) return null;
  const m0 = have.reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a), src = c.createBufferSource(), out = c.createGain();
  src.buffer = SBUF[k][m0]; src.playbackRate.value = 2 ** ((midi - m0) / 12); reg(src, 0); out.connect(master); return { src, out }; };
let FNOISE = null;
const feltNoise = c => { if (!FNOISE || FNOISE.sampleRate !== c.sampleRate) { FNOISE = c.createBuffer(1, Math.ceil(c.sampleRate * 0.1), c.sampleRate); const d = FNOISE.getChannelData(0); for (let x = 0; x < d.length; x++) d[x] = Math.random() * 2 - 1; } return FNOISE; };
/* 사이드체인: 킥이 칠 때마다 베이스 버스(리즈는 리즈 버스)를 잠깐 눌렀다 놓는다(킥과 베이스가 부딪히지 않고 '펌핑'하며 숨 쉬는 느낌).
   어택이 있어 킥이 치는 순간 바로 0이 되지 않고 약 10ms에 걸쳐 내려가며(베이스 첫 자락이 살짝 남는다), 30ms 머물렀다가 템포에 맞춰 풀린다.
   킥은 드럼의 오디오 시계로 예약되므로, 같은 순간 두 시계의 차이로 건반 시계의 시각으로 옮겨 맞춘다 */
const SC = { depth: 0.05, atk: 0.010, hold: 0.04 };   // 깊게: 원래 크기의 5%(약 −26dB)까지 눌러 펌핑이 또렷하게 들린다
// 리즈 베이스만: 어택을 1.5ms로 거의 즉시 꽂아 '탁' 끊기고, 더 깊이(2%, 약 −34dB) 눌렀다가 처음엔 빠르게 차오른 뒤 천천히 다 찬다(강한 펌핑)
const SC_HARD = { depth: 0.02, atk: 0.0015, hold: 0.05 };
const duck = (g, tb, p, rel, snap) => { g.cancelScheduledValues(tb); g.setTargetAtTime(p.depth, tb, p.atk / 3);
  if (snap) { g.setTargetAtTime(0.7, tb + p.atk + p.hold, rel / 7); g.setTargetAtTime(1, tb + p.atk + p.hold + rel * 0.35, rel / 3); }
  else g.setTargetAtTime(1, tb + p.atk + p.hold, rel / 3); };
window.__kickAt = (t, c) => {
  if (!bc || !bassBus || bc.state !== "running") { if (window.__plasma) window.__plasma((t - c.currentTime) * 1000, Math.min(0.34, 60 / st.bpm * 0.5)); if (window.__ember) window.__ember((t - c.currentTime) * 1000); return; }   // 건반을 아직 안 쳤어도 그림은 킥에 맞춰 터진다
  const tb = Math.max(bc.currentTime, t - c.currentTime + bc.currentTime), g = bassBus.gain, beat = 60 / st.bpm, rel = Math.min(0.34, beat * 0.5);   // 풀림도 길게: 반 박에 걸쳐 차오른다
  duck(g, tb, SC, rel, false); if (reeseBus) duck(reeseBus.gain, tb, SC_HARD, rel, true);
  if (window.__plasma) window.__plasma((tb - bc.currentTime) * 1000, rel); if (window.__ember) window.__ember((tb - bc.currentTime) * 1000);   // 그 순간 다이얼의 베이스 칸에 플라즈마가 번진다
};
