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
  const HIST = 2048;   // 어택 곡선을 기억하는 길이(약 22초): 오래 들을수록 한 박 길이가 정확해진다
  let on = false, starting = false, stream = null, src = null, node = null, sink = null, timer = 0, raf = 0;
  let hop = 512 / 44100, times = [], nov = [], nb = [[], [], []], prev = [[], [], []], level = 0;   // nov: 대역을 합친 어택(박 위치용), nb: 대역별 어택(템포용)
  let lock = null, cand = [], lastBeatK = null, dbg = null, wasPlaying = false, quietUntil = 0, prefer = 0, jump = null, flip = false;
  const HALF_OK = 0.5;   // lock: { bpm, period, b0, conf } 박 격자(b0 + k·period, 오디오 시계 기준)

  const txt = $("mstxt"), oct = stat.querySelector(".moct");
  const say = (text, kind) => { stat.hidden = !text; txt.textContent = text || ""; stat.dataset.k = kind || ""; oct.hidden = !(lock && on); };
  const setBtn = () => { btn.setAttribute("aria-pressed", on); btn.classList.toggle("lock", !!lock);
    btn.setAttribute("aria-label", on ? "마이크 싱크 끄기" : "마이크로 템포와 박자 맞추기"); btn.title = btn.getAttribute("aria-label"); };

  // 2) 어택 곡선: 대역마다 로그 세기가 직전 몇 칸보다 커진 만큼만 더한다(작아지는 건 무시). 킥에 가장 큰 무게
  const W = [1, 0.8, 0.55];
  const onFrame = ({ t, e }) => {
    if (!playing && performance.now() < quietUntil) { prev = [[], [], []]; return; }   // 멈춘 직후 드럼 여운은 듣지 않는다
    let d = 0; const db = [0, 0, 0];
    for (let b = 0; b < 3; b++) {
      const L = Math.log(1e-10 + e[b]), p = prev[b], ref = p.length ? Math.max(...p) : L;
      db[b] = W[b] * Math.max(0, L - ref); d += db[b]; p.push(L); if (p.length > 2) p.shift();
    }
    if (playing) { if (cal) cal.fr.push([t, d]); return; }   // 드럼이 도는 동안: 박 찾기엔 안 쓰고, 지연 시간 재기에만 쓴다
    level = level * 0.97 + (e[0] + e[1] + e[2]) * 0.03;
    times.push(t); nov.push(d); for (let b = 0; b < 3; b++) nb[b].push(db[b]);
    if (nov.length > HIST) { nov.shift(); times.shift(); nb.forEach(a => a.shift()); }
  };

  /* 지연 시간 재기: 드럼을 '언제 치라고 예약했는지'는 정확히 안다. 그 소리가 스피커로 나와 다시 마이크에 들리기까지 걸린 시간을 재면
     스피커 지연 + 마이크 지연을 기기마다 실제로 알 수 있다(아이폰 Safari는 스피커 지연을 알려 주지 않는다). 재생을 시작하고 몇 초 동안,
     예약한 드럼 타격 열을 마이크 어택 곡선에 0~400ms 밀어 가며 대 보고 가장 잘 겹치는 밀림을 고른다. 잰 값은 이 기기에 기억한다 */
  const LATK = "mini-beat-miclat-v1", HW = { k: 1, s: 0.8, p: 0.7, h: 0.35, o: 0.45, c: 0.6, t: 0.5 };
  let measured = null, cal = null, calTries = 0;
  try { const v = +localStorage.getItem(LATK); if (v > 0.003 && v < 0.45) measured = v; } catch (e) {}
  const lagOf = (fr, hits, ex = -1, sd = 0.125) => {   // sd: 드럼 한 칸 길이(드럼 무늬는 칸 단위로 되풀이되니 그 배수 자리에 메아리 봉우리가 선다)   // fr: [[시각, 어택]], hits: [[예약 시각, 무게]], ex: 음악 박이 겹쳐 보일 밀림(지금 보정값) → { lag, conf, uniq }
    if (fr.length < 60 || hits.length < 8) return null;
    const h = (fr[fr.length - 1][0] - fr[0][0]) / (fr.length - 1), v = fr.map(x => x[1]), o = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - 8); j <= Math.min(v.length - 1, i + 8); j++) { s += v[j]; n++; } o[i] = Math.max(0, v[i] - s / n); }
    const at = t => { const x = (t - fr[0][0]) / h, i = Math.floor(x), f = x - i; return i < 0 || i + 1 >= o.length ? 0 : o[i] * (1 - f) + o[i + 1] * f; };
    const sc = []; for (let L = 0; L <= 0.4; L += 0.0025) { let s = 0; for (const [t, w] of hits) s += w * at(t + L); sc.push([L, s]); }
    let bi = 0; sc.forEach((x, i) => { if (x[1] > sc[bi][1]) bi = i; });
    const sv = sc.map(x => x[1]).sort((a, b) => a - b), med = sv[sv.length >> 1] || 1e-9;
    // 둘째로 높은 봉우리와 비교해 확실할 때만 믿는다. 음악 박은 지금 보정값(ex)만큼 밀린 자리에 늘 겹쳐 보이므로, 가장 높은 봉우리가 거기가 아니면 그 자리는 비교에서 뺀다
    const near = (L, c) => { const d = Math.abs(L - c) % sd; return Math.min(d, sd - d) < 0.02; };   // c 자리 또는 거기서 칸의 배수만큼 떨어진 자리
    const away = Math.abs(sc[bi][0] - ex) > 0.025;
    let sec = 0; sc.forEach(([L, v]) => { if (!near(L, sc[bi][0]) && !(away && near(L, ex)) && v > sec) sec = v; });
    return { lag: sc[bi][0] - h / 2, conf: sc[bi][1] / Math.max(1e-9, med), uniq: sc[bi][1] / Math.max(1e-9, sec) };   // 세기 칸의 가운데에서 소리가 났다고 본다(박 찾기와 같은 기준)
  };
  let lastMark = -1;
  setInterval(() => {   // 예약된 칸 중 소리 나는 칸을 받아 적는다
    if (!cal || !playing) return;
    for (const m of marks) if (m.t > lastMark) { lastMark = m.t; let w = 0; INST.forEach(([i]) => { if (st.pat[i][m.s] === "1" && audible(i)) w += HW[i] || 0.5; }); if (w) cal.hits.push([m.t, w]); }
  }, 20);
  const calibrate = () => {
    if (!cal || !dc || dc.currentTime - cal.t0 < 3.5) return;
    const r = lagOf(cal.fr, cal.hits.filter(([t]) => t < cal.fr[cal.fr.length - 1][0] - 0.45), latency() + hop / 2, stepDur());
    if (!r || r.conf < 25 || r.uniq < 1.8) { if (dc.currentTime - cal.t0 > 9) { cal = null; calTries++; } return; }   // 드럼이 마이크에 잘 안 들리면 그만둔다
    const used = latency(); measured = Math.max(0.003, Math.min(0.45, r.lag)); cal = null;
    try { localStorage.setItem(LATK, measured.toFixed(4)); } catch (e) {}
    const diff = measured - used;   // 이만큼 드럼을 앞당겨야 음악 박과 함께 들린다
    if (Math.abs(diff) > 0.004) { if (next - diff > dc.currentTime + 0.01) next -= diff; else if (lock) next += lock.period - diff; }
    calMsg = performance.now() + 4000;
  };
  let calMsg = 0;

  // 3)·4) 템포와 박 찾기
  const estimate = () => {
    const N = nov.length;   // 들은 만큼(최대 약 22초) 다 써서 템포를 더 정확히
    if (N < Math.round(3 / hop)) return { why: "듣고 있어요 · 박을 찾는 중" };
    const prep = raw => { const o = new Float32Array(N), R = 8;
      for (let i = 0; i < N; i++) {   // 주변 평균을 빼서 꾸준한 소음은 지우고 튀는 어택만 남긴다
        let s = 0, n = 0; for (let j = Math.max(0, i - R); j <= Math.min(N - 1, i + R); j++) { s += raw[j]; n++; }
        o[i] = Math.max(0, raw[i] - s / n); }
      const sm = new Float32Array(N); for (let i = 0; i < N; i++) sm[i] = 0.25 * (o[i - 1] || 0) + 0.5 * o[i] + 0.25 * (o[i + 1] || 0);   // 박이 조금 흔들려도 맞도록 살짝 뭉갠다
      return { o, sm }; };
    const { o, sm } = prep(nov), bands = nb.map(a => prep(a.slice(-N)).sm);
    let e0 = 0; for (let i = 0; i < N; i++) e0 += o[i] * o[i];
    if (level < 2e-6 || e0 < 1e-6) return { why: "소리가 작아요 · 음악을 마이크 가까이에서 틀어 주세요" };
    // 반복은 대역마다 따로 재서 더한다: 한 대역의 소리가 다른 대역의 소리와 우연히 겹치는 간격(예: 정박 베이스와 엇박 하이햇 사이 1.5박)을 박으로 착각하지 않게
    const Lmin = Math.floor(60 / 184 / hop), Lmax = Math.ceil(60 / 58 / hop), ac = new Float32Array(Math.min(N - 1, 4 * Lmax + 2));
    let eb = 0; bands.forEach(b => { for (let i = 0; i < N; i++) eb += b[i] * b[i]; });
    for (let L = 1; L < ac.length; L++) { let s = 0; for (const b of bands) for (let i = L; i < N; i++) s += b[i] * b[i - L]; ac[L] = s / (N - L) * N / Math.max(1e-12, eb); }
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
    // 정밀하게: 한 박이 아니라 여러 박(4·2박) 떨어진 곳의 반복 봉우리를 찾아 그 간격을 박 수로 나눈다. 박 수만큼 오차가 줄어든다
    for (const k of [4, 2]) { const c0 = k * Lf; if (c0 + 3 > ac.length - 1 || c0 > N * 0.6) continue;
      let m = Math.round(c0); for (let x = Math.round(c0 - k * 0.6); x <= Math.round(c0 + k * 0.6); x++) if (x > 1 && x < ac.length - 1 && ac[x] > ac[m]) m = x;
      const a = ac[m - 1], b = ac[m], c = ac[m + 1], den = a - 2 * b + c; const pk = den < 0 ? m + 0.5 * (a - c) / den : m;
      if (Math.abs(pk / k - Lf) < 0.03 * Lf) { Lf = pk / k; break; } }
    if (prefer) { const opts = [Lf / 2, Lf, Lf * 2].filter(x => { const b = 60 / (x * hop); return b >= 58 && b <= 184; });   // 사용자가 ½·×2로 고른 빠르기 쪽으로
      Lf = opts.reduce((a, x) => Math.abs(Math.log(60 / (x * hop) / prefer)) < Math.abs(Math.log(60 / (a * hop) / prefer)) ? x : a, opts[0] || Lf); }
    let bpm = 60 / (Lf * hop);
    if (conf < 1.6) return { why: "박을 찾는 중 · 박이 또렷한 부분을 들려주세요", bpm };
    if (N * hop < 7) return { why: "듣고 있어요 · 약 " + Math.round(bpm) + " BPM? 몇 초만 더 들을게요", bpm };   // 7초보다 짧게 들으면 1.5배·2배로 잘못 잡는 일이 잦다
    // 박 위치: 한 박 간격의 빗을 곡선에 대 보며 가장 많이 걸리는 자리
    const K = Math.max(3, Math.floor((N - 2) / Lf)), samp = x => { const i = Math.floor(x), f = x - i; return (sm[i] || 0) * (1 - f) + (sm[i + 1] || 0) * f; };
    let bp = 0, bs = -1;
    for (let ph = 0; ph < Lf; ph += 0.25) { let s = 0; for (let k = 0; k < K; k++) { const x = N - 1 - ph - k * Lf; if (x < 1) break; s += samp(x); } if (s > bs) { bs = s; bp = ph; } }   // 들은 소리 전부에 고르게 대 본다(최근 몇 초만 보면 엇박으로 튀기 쉽다)
    const tEnd = times[times.length - 1]; let b0 = tEnd - bp * hop - hop / 2, P = Lf * hop;   // 세기 칸의 가운데쯤에서 소리가 났다
    // 다듬기: 박마다 실제 어택이 몰린 시각(무게 중심)을 찾아, 그 시각들에 곧은 선(t = 마지막 박 − k × 한 박)을 맞춘다.
    // 들은 박이 수십 개라 한 박 길이가 아주 정확해진다. 재생 중엔 이 길이로 박을 이어 가므로, 여기서의 작은 오차가 곡 끝까지 쌓이는 진짜 원인이다
    const fit = pts => { let sw = 0, sk = 0, st2 = 0, skk = 0, skt = 0; for (const [k, t, w] of pts) { sw += w; sk += w * k; st2 += w * t; skk += w * k * k; skt += w * k * t; }
      const den = sw * skk - sk * sk; if (Math.abs(den) < 1e-9) return null; const slope = (sw * skt - sk * st2) / den; return { c0: (st2 - slope * sk) / sw, P: -slope }; };
    let pts = [], mean = 0;
    for (let k = 0; k < K; k++) { const xc = N - 1 - bp - k * Lf, w = Lf / 6; let sw = 0, swt = 0;
      for (let i = Math.max(1, Math.ceil(xc - w)); i <= Math.min(N - 1, Math.floor(xc + w)); i++) { const v = sm[i] * sm[i]; sw += v; swt += v * times[i]; }
      if (sw > 0) { pts.push([k, swt / sw - hop / 2, sw]); mean += sw; } }
    mean /= Math.max(1, pts.length); pts = pts.filter(p => p[2] > mean * 0.2);   // 어택이 거의 없는 박은 빼고
    let f = pts.length >= 8 ? fit(pts) : null;
    if (f) { pts = pts.filter(([k, t]) => Math.abs(t - (f.c0 - k * f.P)) < 0.03); const f2 = pts.length >= 8 ? fit(pts) : null;   // 크게 벗어난 박은 빼고 다시
      if (f2 && Math.abs(f2.P / P - 1) < 0.02) P = f2.P; }   // 무게 중심은 어택보다 조금 늦게 잡히므로 박 '자리'는 빗(봉우리)으로 찾은 값을 그대로 쓰고, 한 박 '길이'만 여기서 가져온다
    { const offs = [];   // 박 자리도 다듬기: 박마다 가장 센 어택(봉우리)이 예상 자리에서 얼마나 비켜 있는지, 그 가운데값만큼 옮긴다
      for (let k = 0; k < K; k++) { const xc = N - 1 - bp - k * Lf, w = Lf / 8; let bi = -1, bv = 0;
        for (let i = Math.max(1, Math.ceil(xc - w)); i <= Math.min(N - 2, Math.floor(xc + w)); i++) if (sm[i] > bv) { bv = sm[i]; bi = i; }
        if (bi > 0 && bv > 0) { const a = sm[bi - 1], c = sm[bi + 1], den = a - 2 * bv + c, d = den < 0 ? 0.5 * (a - c) / den : 0;
          offs.push(times[bi] + d * hop - hop / 2 - (b0 - k * P)); } }
      if (offs.length >= 8) { offs.sort((a, b) => a - b); const m = offs[offs.length >> 1]; if (Math.abs(m) < P / 8) b0 += m; } }
    bpm = 60 / P;
    if (!prefer && Math.abs(bpm - Math.round(bpm)) < 0.15) { bpm = Math.round(bpm); P = 60 / bpm; }   // 만든 음악은 대개 정수 BPM: 아주 가까우면 딱 맞춘다
    return { bpm, period: P, b0, conf };
  };

  // 소리가 마이크에 닿기까지, 드럼이 스피커로 나오기까지 걸리는 시간만큼 드럼을 앞당긴다
  const latency = () => { if (measured != null) return measured;   // 이 기기에서 잰 값이 있으면 그것
    let inL = 0.02; try { const s = stream.getAudioTracks()[0].getSettings(); if (typeof s.latency === "number") inL = s.latency; } catch (e) {}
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
    if (playing) {
      if (!wasPlaying && calTries < 3) { cal = { t0: dc.currentTime, fr: [], hits: [] }; lastMark = -1; }   // 재생을 시작할 때마다(최대 3번) 지연 시간을 잰다
      wasPlaying = true; calibrate();
      if (lock) { lock.at = performance.now(); align();
        say(Math.round(lock.bpm) + " BPM으로 맞춰 연주 중 · " + (performance.now() < calMsg ? "소리 지연 " + Math.round(measured * 1000) + "ms를 재서 맞췄어요" : cal ? "소리 지연을 재는 중" : "드럼이 도는 동안은 박을 고정해요"), "lock"); }
      else say("드럼을 멈추면 음악을 듣고 박을 찾아요");
      return; }
    if (wasPlaying) { wasPlaying = false; cal = null; times = []; nov = []; nb = [[], [], []]; cand = []; quietUntil = performance.now() + 700; if (lock) lock.at = performance.now(); }   // 멈춘 직후엔 드럼 여운이 남아 잠깐 쉬었다 새로 듣는다
    const r = estimate();
    if (!r.period) { if (lock && performance.now() - lock.at > 6000) lock = null; setBtn(); say(r.why); return; }
    if (flip) r.b0 += r.period / 2;   // 사용자가 '엇박'으로 반 박 옮겨 둔 쪽을 따른다
    cand.push(r.bpm); if (cand.length > 3) cand.shift();
    const steady = cand.length >= 2 && Math.abs(cand[cand.length - 1] / cand[cand.length - 2] - 1) < 0.03;
    if (!steady && !lock) { say("박을 찾는 중 · 약 " + Math.round(r.bpm) + " BPM?"); return; }
    if (lock && !steady && Math.abs(r.bpm / lock.bpm - 1) > 0.03) { say("템포가 바뀌는 것 같아요 · 다시 듣는 중"); return; }
    if (lock && Math.abs(r.bpm / lock.bpm - 1) < 0.03) {   // 같은 템포면 앞선 박 격자와 섞어 0.5초마다 흔들리지 않게 한다
      const P = r.period;   /* 템포는 늘 최신 값(들은 소리 전부로 잰 값이 가장 정확) */ let d = (r.b0 - lock.b0) % P; if (d < 0) d += P; if (d > P / 2) d -= P;
      // 박 위치: 조금 다르면 섞어서 부드럽게, 크게 다르면(정박↔엇박처럼) 섞지 않는다. 섞으면 둘 다 아닌 엉뚱한 자리가 된다. 두 번 연속 같은 새 자리가 나올 때만 옮긴다
      let b0 = lock.b0;
      if (Math.abs(d) < P / 6) { b0 = lock.b0 + d * 0.4; jump = null; }
      else if (jump !== null && Math.abs(((r.b0 - jump) % P + 1.5 * P) % P - P / 2) < P / 8) { b0 = r.b0; jump = null; }
      else jump = r.b0;
      lock = { bpm: 60 / P, period: P, b0, conf: r.conf, at: performance.now() };
    } else lock = { bpm: r.bpm, period: r.period, b0: r.b0, conf: r.conf, at: performance.now() };
    if (!prefer && Math.abs(lock.bpm - Math.round(lock.bpm)) < 0.15) { lock.bpm = Math.round(lock.bpm); lock.period = 60 / lock.bpm; }   // 섞은 뒤에도 정수 BPM 근처면 딱 맞춘다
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
    start(0.06, () => { const now = dc.currentTime, grid = lock.b0 - latency(), P = lock.period;   // 오디오가 깨어난 뒤의 시각으로 다음 박을 고른다
      return grid + Math.ceil((now + 0.05 - grid) / P) * P; });
  }, true);

  const stopMic = (msg) => {
    on = false; starting = false; lock = null; cand = []; lastBeatK = null; prefer = 0; jump = null; flip = false; clearInterval(timer); timer = 0;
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
      hop = 512 / c.sampleRate; times = []; nov = []; nb = [[], [], []]; prev = [[], [], []]; level = 0; lock = null; cand = [];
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
  oct.addEventListener("click", e => { const bt = e.target.closest("button"); if (!bt || !lock) return;
    if (bt.dataset.m === "off") {   // 엇박: 박 자리를 반 박 옮긴다. 재생 중이면 드럼도 바로 반 박 옮긴다
      flip = !flip; lock = { ...lock, b0: lock.b0 + lock.period / 2, at: performance.now() }; jump = null;   // 고른 쪽은 마이크를 끌 때까지 기억한다
      if (playing) { const h = lock.period / 2; if (next - h > dc.currentTime + 0.01) next -= h; else next += h; }
      say(Math.round(lock.bpm) + " BPM · 박 자리를 반 박 옮겼어요", "lock"); return; }
    const m = +bt.dataset.m; if (!m) return;
    const nb = lock.bpm * m; if (nb < 58 || nb > 184) return;
    prefer = nb; cand = []; lock = { ...lock, bpm: nb, period: lock.period / m, at: performance.now() };
    applyTempo(Math.round(Math.min(180, Math.max(60, nb)))); align(); setBtn();
    say(Math.round(nb) + " BPM · " + (playing ? "드럼을 박에 맞추고 있어요" : "재생을 누르면 다음 박에 맞춰 시작해요"), "lock"); });
  btn.addEventListener("click", () => { if (on) stopMic(); else startMic(); });
  window.__mic = { state: () => ({ on, lock, n: nov.length, dbg, measured, cal: !!cal }), lagOf };   // 확인용
  setBtn();
})();
