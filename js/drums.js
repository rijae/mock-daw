const RATE = 44100;
let playing = false, shown = -1, dc = null, dv = null, timer = 0, step = 0, next = 0;
let aT = 0, aN = 0, aCnt = 0, aSd = 0, aExp = NaN;   // 박 시계의 기준: aT 시각이 aN번째 칸
const marks = [];
const stepDur = () => 60 / st.bpm / 4;
const env = (g, t, peak, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
let openHat = null;   // 지금 열려 울리고 있는 하이햇(닫힌 하이햇이 오면 멈춘다)
// 스네어·하이햇은 Roland TR-808 실기에서 녹음한 일렉트로닉 샘플(Michael Fischer의 무료 808 샘플 세트)을 쓴다. 받기 전이거나 받지 못하면 예전 합성 소리로 친다
const DSMP = { s: "assets/snare.wav", p: "assets/clap.wav", h: "assets/hat-closed.wav", o: "assets/hat-open.wav" }, DBUF = {};
setTimeout(() => { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(1, 1, 44100);
  for (const k in DSMP) fetch(DSMP[k]).then(r => r.arrayBuffer()).then(ab => new Promise((ok, no) => {
    try { const pr = oc.decodeAudioData(ab, ok, no); if (pr && pr.then) pr.then(ok, no); } catch (e) { no(e); } })).then(b => { DBUF[k] = b; }).catch(() => {}); }, 100);
const voices = (c, out) => {
  // 샘플 한 번 치기: 칠 때마다 세기와 높이를 아주 조금씩 달리해 기계처럼 똑같이 들리지 않게
  const smp = (k, t, gain) => { const src = c.createBufferSource(), g = c.createGain(); src.buffer = DBUF[k]; src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.02;
    g.gain.value = gain * (0.94 + Math.random() * 0.08); src.connect(g).connect(out); src.start(t); return { src, g }; };
  const choke = t => { const o = openHat; if (!o || o.t >= t) return; openHat = null;
    o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0.0001, t, 0.012); o.srcs.forEach(x => { try { x.stop(t + 0.08); } catch (e) {} }); };
  const b = c.createBuffer(1, RATE, RATE), d = b.getChannelData(0); for (let x = 0; x < d.length; x++) d[x] = Math.random() * 2 - 1;
  const hit = (t, type, freq, peak, dur) => { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = b; f.type = type; f.frequency.value = freq; env(g, t, peak, dur); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + dur + 0.02); };
  return {
    k: t => { if (window.__kickAt) window.__kickAt(t, c);   // 베이스 사이드체인과 플라즈마
      const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      env(g, t, 1, 0.45); o.connect(g).connect(out); o.start(t); o.stop(t + 0.5); },
    s: t => { if (DBUF.s) { smp("s", t, 1.1); return; } hit(t, "highpass", 1200, 0.7, 0.18); const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(190, t);
      env(g, t, 0.45, 0.1); o.connect(g).connect(out); o.start(t); o.stop(t + 0.12); },
    // 클랩: 808 클랩 샘플(짝짝짝 네 번 겹친 손뼉 + 작은 방 울림). 샘플이 아직 없으면 잡음 세 번 + 꼬리로 흉내
    p: t => { if (DBUF.p) { smp("p", t, 0.85); return; }
      [0, 0.011, 0.023].forEach(d => hit(t + d, "bandpass", 1300, 0.5, 0.012)); hit(t + 0.031, "bandpass", 1150, 0.42, 0.16); },
    h: t => { if (DBUF.h) smp("h", t, 0.6); else hit(t, "highpass", 7500, 0.35, 0.05); choke(t); },   // 닫힌 하이햇이 울리면 열려 울리던 하이햇이 뚝 멎는다(같은 심벌이니까)
    // 오픈 하이햇: 808처럼 금속 사각파 여섯이 맞부딪히는 쇳소리 + 쉬익 하는 잡음이 길게(약 0.6초) 이어진다
    o: t => { choke(t); if (DBUF.o) { const { src, g } = smp("o", t, 0.45); openHat = { g, t, srcs: [src] }; return; }
      const g = c.createGain(), bp = c.createBiquadFilter(), hp = c.createBiquadFilter(), ng = c.createGain(), nf = c.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 10000; bp.Q.value = 0.9; hp.type = "highpass"; hp.frequency.value = 7000;
      const oscs = [205.3, 304.4, 369.6, 522.7, 540, 800].map(fr => { const o = c.createOscillator(); o.type = "square"; o.frequency.value = fr * 1.7; o.connect(bp); o.start(t); o.stop(t + 0.7); return o; });
      const n = c.createBufferSource(); n.buffer = b; nf.type = "highpass"; nf.frequency.value = 8500; ng.gain.value = 0.55; n.connect(nf).connect(ng).connect(hp); n.start(t, Math.random() * 0.3); n.stop(t + 0.7);
      bp.connect(hp).connect(g).connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34, t + 0.003); g.gain.exponentialRampToValueAtTime(0.16, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      openHat = { g, t, srcs: [...oscs, n] }; },
    c: t => { const bp = c.createBiquadFilter(), g = c.createGain(); bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 1.4;   // 808 카우벨: 540Hz·800Hz 사각파 둘
      [540, 800].forEach(fr => { const o = c.createOscillator(); o.type = "square"; o.frequency.value = fr; o.connect(bp); o.start(t); o.stop(t + 0.4); });
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.002); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      bp.connect(g).connect(out); },
    // 캐스터네츠: 두 껍데기가 거의 동시에 부딪히는 딱-딱. 짧은 고음 잡음 두 번에 나무 울림 한 번
    t: t => { const knock = (at, peak) => { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        n.buffer = b; f.type = "bandpass"; f.frequency.value = 3200; f.Q.value = 2.2; env(g, at, peak, 0.03); n.connect(f).connect(g).connect(out); n.start(at, Math.random() * 0.5); n.stop(at + 0.05); };
      knock(t, 0.9); knock(t + 0.014, 0.55);
      const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.setValueAtTime(2100, t); o.frequency.exponentialRampToValueAtTime(1700, t + 0.04);
      env(g, t, 0.22, 0.045); o.connect(g).connect(out); o.start(t); o.stop(t + 0.06); },
  };
};
const ensure = () => { if (!dc) { dc = new (window.AudioContext || window.webkitAudioContext)(); const comp = dc.createDynamicsCompressor(); comp.connect(__gout(dc)); dv = voices(dc, comp); } return dc; };
window.__moui = { hit: i => { const c = ensure(); if (c.state !== "running") c.resume(); dv[i](c.currentTime + 0.005); },
  clock: () => playing && dc ? { now: dc.currentTime, next, sd: stepDur() } : null };
const tick = () => {   // 화면이 가려지면 타이머가 느려지므로 더 멀리 예약한다
  const ahead = document.hidden ? 1.5 : 0.12;
  while (next < dc.currentTime + ahead) {
    // 같은 칸에 닫힌 하이햇과 오픈 하이햇이 함께 찍혀 있으면 오픈만 친다: 한 심벌을 닫으면서 동시에 열 수는 없다(둘 다 치면 '착'과 '치이~'가 겹쳐 이상하게 들린다)
    const hatOpen = st.pat.o[step] === "1" && audible("o");
    INST.forEach(([i]) => { if (st.pat[i][step] === "1" && audible(i) && !(i === "h" && hatOpen)) dv[i](next); });
    marks.push({ s: step, t: next }); step = (step + 1) % 16;
    // 칸 시각을 더해 가지 않고 '기준 시각 + 칸 수 × 칸 길이'로 매번 새로 곱해 낸다(덧셈 오차가 쌓일 틈이 없다).
    // 템포가 바뀌었거나 마이크 싱크가 next를 당기고 밀었으면 그 자리를 새 기준으로 삼는다
    const sd = stepDur(); if (sd !== aSd || next !== aExp) { aT = next; aN = aCnt; aSd = sd; }
    aCnt++; next = aT + (aCnt - aN) * aSd; aExp = next;
  }
};
changed = () => {};
meta = () => { if (!("mediaSession" in navigator)) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: label(st.name), artist: "모의DAW · " + st.bpm + " BPM" }); } catch (e) {} };
const clearMark = () => { if (shown >= 0) INST.forEach(([i]) => $(`s-${i}-${shown}`).classList.remove("now")); shown = -1; };
const draw = () => {
  if (!playing) return;
  while (marks.length && marks[0].t <= dc.currentTime) { const m = marks.shift();
    clearMark(); shown = m.s; INST.forEach(([i]) => $(`s-${i}-${m.s}`).classList.add("now"));
    const hits = INST.map(([i]) => i).filter(i => st.pat[i][m.s] === "1" && audible(i)); if (hits.length) dispatchEvent(new CustomEvent("moui:hit", { detail: { hits } })); }
  requestAnimationFrame(draw);
};
const stop = () => { playing = false; clearInterval(timer); marks.length = 0; clearMark();
  $("pl").textContent = "재생"; $("play").title = "재생"; $("pi").setAttribute("d", "M7 4.5v15l13-7.5z"); $("play").setAttribute("aria-pressed", "false");
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused"; };
const start = async (delay = 0.06, at = null) => {   // delay: 첫 박까지 남은 초. at: 오디오가 깨어난 뒤 첫 칸을 놓을 시각을 돌려주는 함수(마이크 싱크가 박에 맞출 때)
  try {
    __session();
    playing = true; meta();
    ensure(); await dc.resume();
    step = 0; const t0 = at ? at() : null; next = t0 != null ? Math.max(dc.currentTime + 0.02, t0) : dc.currentTime + delay; marks.length = 0; tick(); clearInterval(timer); timer = setInterval(tick, 25);   // 깨어나는 데 걸린 시간만큼 밀리지 않게, 첫 칸 시각은 깨어난 뒤에 정한다
  } catch (e) { playing = false; $("pl").textContent = "소리를 켤 수 없어요"; $("play").title = "소리를 켤 수 없어요"; return; }
  requestAnimationFrame(draw);
  $("pl").textContent = "정지"; $("play").title = "정지"; $("pi").setAttribute("d", "M6 5h12v14H6z"); $("play").setAttribute("aria-pressed", "true");
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
};
$("play").addEventListener("click", () => (playing ? stop() : start()));
const taps = [];
let tapT = 0;
const tapShow = n => { const b = $("tap"); $("tapn").textContent = n ? n : "TAP"; b.classList.toggle("n", !!n); b.classList.remove("pop"); void b.offsetWidth; if (n) b.classList.add("pop"); };
const tapIt = async () => {
  const now = performance.now() / 1000; if (taps.length >= 4 || (taps.length && now - taps[taps.length - 1] > 2)) taps.length = 0;
  taps.push(now); tapShow(taps.length); clearTimeout(tapT); tapT = setTimeout(() => { taps.length = 0; tapShow(0); }, taps.length === 4 ? 1500 : 2500);
  if (taps.length < 4) return;
  const iv = (taps[3] - taps[0]) / 3; let b = 60 / iv; while (b > 180) b /= 2; while (b < 60) b *= 2;
  st.bpm = Math.round(b); bpm.value = st.bpm; bpmv.textContent = st.bpm; save(); changed(); if (meta) meta();
  if (playing) return;   // 재생 중이면 지금 칸에서 그대로 이어 가며 빠르기만 바꾼다
  const beat = 60 / st.bpm, wait = Math.max(0.03, beat - (performance.now() / 1000 - taps[3]));
  await start(wait);   // 멈춰 있으면 다음 박에 맞춰 처음부터 시작한다
};
$("tap").addEventListener("pointerdown", e => { e.preventDefault(); tapIt(); });
$("tap").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) tapIt(); } });
if ("mediaSession" in navigator) { try {
  navigator.mediaSession.setActionHandler("play", () => start());
  navigator.mediaSession.setActionHandler("pause", () => stop());
  navigator.mediaSession.setActionHandler("stop", () => stop());
} catch (e) {} }
document.addEventListener("visibilitychange", () => { if (!document.hidden && playing) requestAnimationFrame(draw); });
