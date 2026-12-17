/* 마이크 싱크: 주변에서 들리는 음악을 마이크로 듣고 템포와 박 위치를 찾아 드럼을 거기에 맞춘다.
   1) 마이크 소리를 오디오 스레드(mic-worklet.js)에서 약 11ms마다 세 대역 세기로 줄인다
   2) 세기가 갑자기 커지는 순간(어택)을 모아 '어택 곡선'을 만든다
   3) 최근 8초 곡선을 자기 자신과 겹쳐 보며(자기상관) 가장 잘 반복되는 간격 = 한 박을 찾는다
   4) 그 간격의 빗(comb)을 곡선에 대 보며 박이 어디에 떨어지는지 찾는다
   5) 템포는 드럼 템포로 옮기고, 재생 중이면 드럼의 4분음표 칸이 그 박에 오도록 조금씩 당기거나 민다
   드럼과 같은 오디오 시계를 쓰므로 시각을 그대로 비교한다.
   같은 폰 스피커에서 나오는 음악도 들어야 하므로 에코 제거는 끈다. 대신 우리 드럼이 도는 동안에는 마이크에 우리 드럼이 섞여
   제 템포를 다시 듣게 되므로, 그동안은 듣지 않고 재생 전에 잡은 박을 그대로 유지한다(멈추면 다시 듣는다) */
(() => {
  const btn = $("mic"), stat = $("mstat");
  if (!btn) return;
  const HIST = 1024;   // 어택 곡선을 기억하는 길이(약 12초)
  let on = false, starting = false, stream = null, src = null, node = null, sink = null, timer = 0, raf = 0;
  let hop = 512 / 44100, times = [], nov = [], prev = [[], [], []], level = 0;
  let lock = null, cand = [], lastBeatK = null, dbg = null, wasPlaying = false, quietUntil = 0, prefer = 0;
  const HALF_OK = 0.5;   // lock: { bpm, period, b0, conf } 박 격자(b0 + k·period, 오디오 시계 기준)

  const txt = $("mstxt"), oct = stat.querySelector(".moct");
  const say = (text, kind) => { stat.hidden = !text; txt.textContent = text || ""; stat.dataset.k = kind || ""; oct.hidden = !(lock && on); };
  const setBtn = () => { btn.setAttribute("aria-pressed", on); btn.classList.toggle("lock", !!lock);
    btn.setAttribute("aria-label", on ? "마이크 싱크 끄기" : "마이크로 템포와 박자 맞추기"); btn.title = btn.getAttribute("aria-label"); };

  // 2) 어택 곡선: 대역마다 로그 세기가 직전 몇 칸보다 커진 만큼만 더한다(작아지는 건 무시). 킥에 가장 큰 무게
  const W = [1, 0.8, 0.55];
  const onFrame = ({ t, e }) => {
    if (playing || performance.now() < quietUntil) { prev = [[], [], []]; return; }   // 우리 드럼 소리는 듣지 않는다
    let d = 0;
    for (let b = 0; b < 3; b++) {
      const L = Math.log(1e-10 + e[b]), p = prev[b], ref = p.length ? Math.max(...p) : L;
      d += W[b] * Math.max(0, L - ref); p.push(L); if (p.length > 2) p.shift();
    }
    level = level * 0.97 + (e[0] + e[1] + e[2]) * 0.03;
    times.push(t); nov.push(d); if (nov.length > HIST) { nov.shift(); times.shift(); }
  };

  // 3)·4) 템포와 박 찾기
  const estimate = () => {
    const N = nov.length;   // 들은 만큼(최대 약 11초) 다 써서 템포를 더 정확히
    if (N < Math.round(3 / hop)) return { why: "듣고 있어요 · 박을 찾는 중" };
    const raw = nov.slice(-N), o = new Float32Array(N), R = 8;
    for (let i = 0; i < N; i++) {   // 주변 평균을 빼서 꾸준한 소음은 지우고 튀는 어택만 남긴다
      let s = 0, n = 0; for (let j = Math.max(0, i - R); j <= Math.min(N - 1, i + R); j++) { s += raw[j]; n++; }
      o[i] = Math.max(0, raw[i] - s / n);
    }
    const sm = new Float32Array(N); for (let i = 0; i < N; i++) sm[i] = 0.25 * (o[i - 1] || 0) + 0.5 * o[i] + 0.25 * (o[i + 1] || 0);   // 박이 조금 흔들려도 맞도록 살짝 뭉갠다
    let e0 = 0; for (let i = 0; i < N; i++) e0 += o[i] * o[i];
    if (level < 2e-6 || e0 < 1e-6) return { why: "소리가 작아요 · 음악을 마이크 가까이에서 틀어 주세요" };
    const Lmin = Math.floor(60 / 184 / hop), Lmax = Math.ceil(60 / 58 / hop), ac = new Float32Array(Math.min(N - 1, 8 * Lmax + 2));
    for (let L = 1; L < ac.length; L++) { let s = 0; for (let i = L; i < N; i++) s += sm[i] * sm[i - L]; ac[L] = s / (N - L) * N / e0; }
    const at = x => { const i = Math.floor(x), f = x - i; return (ac[i] || 0) * (1 - f) + (ac[i + 1] || 0) * f; };
    const score = [];
    for (let L = Lmin; L <= Lmax; L++) {
      const bpm = 60 / (L * hop);
      let s = ac[L] + 0.5 * at(2 * L) + 0.25 * at(L / 2);   // 두 박 간격도 함께 반복되면 진짜 박이다
      s *= Math.exp(-0.5 * (Math.log2(bpm / 115) / 1.1) ** 2);   // 사람이 박으로 느끼는 빠르기(100~130)를 조금 더 믿는다
      if (lock && Math.abs(bpm / lock.bpm - 1) < 0.035) s *= 1.15;   // 이미 잡은 템포는 쉽게 놓지 않는다
      score.push([L, s]);
    }
    let bi = 0; score.forEach(([, s], i) => { if (s > score[bi][1]) bi = i; });
    const sv = score.map(x => x[1]).sort((a, b) => a - b), med = sv[sv.length >> 1] || 1e-9, best = score[bi][1];
    const conf = best / Math.max(1e-9, med);
    let Lf = score[bi][0];
    if (bi > 0 && bi < score.length - 1) { const a = score[bi - 1][1], b = best, c = score[bi + 1][1], den = a - 2 * b + c; if (den < 0) Lf += 0.5 * (a - c) / den; }   // 칸 사이 값까지
    // 반 박 간격도 거의 그만큼 반복되면(킥·스네어가 번갈아 치는 곡 등) 느린 쪽이 아니라 빠른 쪽이 진짜 박이다
    const half = Lf / 2, hb = 60 / (half * hop); dbg = { L: Lf, ratio: at(half) / Math.max(1e-9, at(Lf)) };
    if (60 / (Lf * hop) < 78 && hb <= 180 && at(half) >= HALF_OK * at(Lf) && !(lock && Math.abs(60 / (Lf * hop) / lock.bpm - 1) < 0.035)) Lf = half;
    // 정밀하게: 한 박이 아니라 여러 박(8·4·2박) 떨어진 곳의 반복 봉우리를 찾아 그 간격을 박 수로 나눈다. 박 수만큼 오차가 줄어든다
    for (const k of [8, 4, 2]) { const c0 = k * Lf; if (c0 + 3 > ac.length - 1 || c0 > N * 0.6) continue;
      let m = Math.round(c0); for (let x = Math.round(c0 - k * 0.6); x <= Math.round(c0 + k * 0.6); x++) if (x > 1 && x < ac.length - 1 && ac[x] > ac[m]) m = x;
      const a = ac[m - 1], b = ac[m], c = ac[m + 1], den = a - 2 * b + c; const pk = den < 0 ? m + 0.5 * (a - c) / den : m;
      if (Math.abs(pk / k - Lf) < 0.03 * Lf) { Lf = pk / k; break; } }
    if (prefer) { const opts = [Lf / 2, Lf, Lf * 2].filter(x => { const b = 60 / (x * hop); return b >= 58 && b <= 184; });   // 사용자가 ½·×2로 고른 빠르기 쪽으로
      Lf = opts.reduce((a, x) => Math.abs(Math.log(60 / (x * hop) / prefer)) < Math.abs(Math.log(60 / (a * hop) / prefer)) ? x : a, opts[0] || Lf); }
    let bpm = 60 / (Lf * hop);
    if (Math.abs(bpm - Math.round(bpm)) < 0.25) { bpm = Math.round(bpm); Lf = 60 / bpm / hop; }   // 만든 음악은 대개 정수 BPM: 가까우면 딱 맞춰 오래 틀어도 박이 밀리지 않게
    if (conf < 1.6) return { why: "박을 찾는 중 · 박이 또렷한 부분을 들려주세요", bpm };
    // 박 위치: 한 박 간격의 빗을 최근 곡선에 대 보며 가장 많이 걸리는 자리
    const K = Math.max(3, Math.floor(4 / (Lf * hop))), samp = x => { const i = Math.floor(x), f = x - i; return (sm[i] || 0) * (1 - f) + (sm[i + 1] || 0) * f; };
    let bp = 0, bs = -1;
    for (let ph = 0; ph < Lf; ph += 0.25) { let s = 0, w = 1; for (let k = 0; k < K; k++) { const x = N - 1 - ph - k * Lf; if (x < 1) break; s += w * samp(x); w *= 0.85; } if (s > bs) { bs = s; bp = ph; } }
    const tEnd = times[times.length - 1], b0 = tEnd - bp * hop - hop / 2;   // 세기 칸의 가운데쯤에서 소리가 났다
    return { bpm, period: Lf * hop, b0, conf };
  };

  // 소리가 마이크에 닿기까지, 드럼이 스피커로 나오기까지 걸리는 시간만큼 드럼을 앞당긴다
  const latency = () => { let inL = 0.02; try { const s = stream.getAudioTracks()[0].getSettings(); if (typeof s.latency === "number") inL = s.latency; } catch (e) {}
    return inL + (dc.outputLatency || 0) + (dc.baseLatency || 0); };

  // 5) 드럼 맞추기
  const align = () => {
    if (!lock || !playing || !dc) return;
    const sd = stepDur(), q = (4 - step % 4) % 4, tq = next + q * sd;   // 아직 예약하지 않은 칸 중 가장 가까운 4분음표 칸
    const grid = lock.b0 - latency(), P = lock.period;
    let err = (tq - grid) % P; if (err < 0) err += P; if (err > P / 2) err -= P;
    if (Math.abs(err) < 0.006) return;
    const c = Math.max(-sd * 0.45, Math.min(sd * 0.45, err * (Math.abs(err) > 0.06 ? 0.85 : 0.5)));
    next -= c;
  };

  const update = () => {
    if (playing) { wasPlaying = true;
      if (lock) { lock.at = performance.now(); align(); say(Math.round(lock.bpm) + " BPM으로 맞춰 연주 중 · 드럼이 도는 동안은 박을 고정해요", "lock"); }
      else say("드럼을 멈추면 음악을 듣고 박을 찾아요");
      return; }
    if (wasPlaying) { wasPlaying = false; times = []; nov = []; cand = []; quietUntil = performance.now() + 700; if (lock) lock.at = performance.now(); }   // 멈춘 직후엔 드럼 여운이 남아 잠깐 쉬었다 새로 듣는다
    const r = estimate();
    if (!r.period) { if (lock && performance.now() - lock.at > 6000) lock = null; setBtn(); say(r.why); return; }
    cand.push(r.bpm); if (cand.length > 3) cand.shift();
    const steady = cand.length >= 2 && Math.abs(cand[cand.length - 1] / cand[cand.length - 2] - 1) < 0.03;
    if (!steady && !lock) { say("박을 찾는 중 · 약 " + Math.round(r.bpm) + " BPM?"); return; }
    if (lock && !steady && Math.abs(r.bpm / lock.bpm - 1) > 0.03) { say("템포가 바뀌는 것 같아요 · 다시 듣는 중"); return; }
    if (lock && Math.abs(r.bpm / lock.bpm - 1) < 0.03) {   // 같은 템포면 앞선 박 격자와 섞어 0.5초마다 흔들리지 않게 한다
      const P = r.period;   /* 템포는 늘 최신 값(들은 소리 전부로 잰 값이 가장 정확). 박 위치만 섞는다 */ let d = (r.b0 - lock.b0) % P; if (d < 0) d += P; if (d > P / 2) d -= P;
      lock = { bpm: 60 / P, period: P, b0: lock.b0 + d * 0.4, conf: r.conf, at: performance.now() };
    } else lock = { bpm: r.bpm, period: r.period, b0: r.b0, conf: r.conf, at: performance.now() };
    if (!prefer && Math.abs(lock.bpm - Math.round(lock.bpm)) < 0.25) { lock.bpm = Math.round(lock.bpm); lock.period = 60 / lock.bpm; }   // 섞은 뒤에도 정수 BPM 근처면 딱 맞춘다
    const rb = Math.round(Math.min(180, Math.max(60, lock.bpm)));
    if (rb !== st.bpm) applyTempo(rb);
    align(); setBtn();
    say(Math.round(lock.bpm) + " BPM · " + (playing ? "드럼을 박에 맞추고 있어요" : "재생을 누르면 다음 박에 맞춰 시작해요"), "lock");
  };

  // 박마다 버튼이 톡 뛴다
  const pulse = () => { raf = 0; if (!on) return;
    if (lock && dc) { const k = Math.floor((dc.currentTime - (lock.b0 - latency())) / lock.period);
      if (k !== lastBeatK) { if (lastBeatK !== null) { btn.classList.remove("beat"); void btn.offsetWidth; btn.classList.add("beat"); } lastBeatK = k; } }
    raf = requestAnimationFrame(pulse); };

  // 잡은 박이 있으면 재생은 다음 박에서 시작한다(첫 칸 = 그 박)
  $("play").addEventListener("click", e => {
    if (!on || !lock || playing || !dc) return;
    e.stopImmediatePropagation();
    const now = dc.currentTime, grid = lock.b0 - latency(), P = lock.period;
    let tb = grid + Math.ceil((now + 0.08 - grid) / P) * P;
    start(Math.max(0.03, tb - now));
  }, true);

  const stopMic = (msg) => {
    on = false; starting = false; lock = null; cand = []; lastBeatK = null; prefer = 0; clearInterval(timer); timer = 0;
    try { node && node.port.close(); } catch (e) {}
    [src, node, sink].forEach(n => { try { n && n.disconnect(); } catch (e) {} }); src = node = sink = null;
    if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
    window.__micOn = false; __session(); btn.classList.remove("beat"); setBtn(); say(msg || "");
  };

  const startMic = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say("이 브라우저에서는 마이크를 쓸 수 없어요", "err"); return; }
    starting = true; on = true; setBtn(); say("마이크를 켜는 중…");
    window.__micOn = true; __session();
    const c = ensure();
    try {
      const want = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };   // 같은 폰에서 트는 음악을 에코로 지우지 않게, 음악을 소음으로 지우지 않게
      const gum = navigator.mediaDevices.getUserMedia({ audio: want }).catch(err => err && err.name === "OverconstrainedError" ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject(err));
      const [s] = await Promise.all([gum, c.state !== "running" ? c.resume() : null]);
      if (!on) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s;
      if (!c.audioWorklet) throw Object.assign(new Error("no worklet"), { name: "NoWorklet" });
      if (!c.__micMod) c.__micMod = c.audioWorklet.addModule("js/mic-worklet.js");
      await c.__micMod;
      if (!on) { stopMic(); return; }
      hop = 512 / c.sampleRate; times = []; nov = []; prev = [[], [], []]; level = 0; lock = null; cand = [];
      src = c.createMediaStreamSource(stream); node = new AudioWorkletNode(c, "onset-bands", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      sink = c.createGain(); sink.gain.value = 0;   // 처리기가 계속 돌도록 소리 없이 출력에 잇는다(마이크 소리는 스피커로 나가지 않는다)
      node.port.onmessage = ev => onFrame(ev.data);
      src.connect(node).connect(sink).connect(c.destination);
      stream.getAudioTracks()[0].addEventListener("ended", () => stopMic("마이크가 끊겼어요"));
      starting = false; timer = setInterval(update, 500); say("듣고 있어요 · 박을 찾는 중"); if (!raf) raf = requestAnimationFrame(pulse);
    } catch (err) {
      const n = err && err.name;
      stopMic(n === "NotAllowedError" || n === "SecurityError" ? "마이크 권한이 없어요 · 설정에서 이 사이트의 마이크를 허용해 주세요"
        : n === "NotFoundError" ? "마이크를 찾지 못했어요" : n === "NoWorklet" ? "이 브라우저에서는 마이크 싱크를 쓸 수 없어요" : "마이크를 켜지 못했어요");
      stat.dataset.k = "err";
    }
  };

  // 반으로·두 배로: 템포가 곡의 절반이나 두 배로 잡혔을 때 바로잡는다. 고른 쪽은 마이크를 끌 때까지 기억한다
  oct.addEventListener("click", e => { const m = +(e.target.closest("button") || {}).dataset?.m; if (!m || !lock) return;
    const nb = lock.bpm * m; if (nb < 58 || nb > 184) return;
    prefer = nb; cand = []; lock = { ...lock, bpm: nb, period: lock.period / m, at: performance.now() };
    applyTempo(Math.round(Math.min(180, Math.max(60, nb)))); align(); setBtn();
    say(Math.round(nb) + " BPM · " + (playing ? "드럼을 박에 맞추고 있어요" : "재생을 누르면 다음 박에 맞춰 시작해요"), "lock"); });
  btn.addEventListener("click", () => { if (on) stopMic(); else startMic(); });
  window.__mic = { state: () => ({ on, lock, n: nov.length, dbg }) };   // 확인용
  setBtn();
})();
