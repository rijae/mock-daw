/* MIDI: Web MIDI로 연결된 장치를 받는다(노트북·데스크톱의 Chrome·Edge·Firefox, 안드로이드 Chrome, 아이폰은 'Web MIDI Browser' 앱).
   아이폰·맥 Safari에는 Web MIDI가 없어, 그때는 줄에 어디서 열면 되는지 알려 준다.
   - 건반: 누른 음 그대로의 높이로 Live Keys를 친다(화면 옥타브와 상관없이 실제 음높이). 피치벤드는 피치 휠로
   - 노브: CC 값으로 톤·길이·리버브·필터·비트크러시를 움직인다. 기본 번호가 있고, '학습'을 누른 뒤 노브를 돌리면 그 노브로 바뀐다
   - 클럭: 다른 장치·DAW가 보내는 MIDI 클럭(1박에 24틱)을 따라 드럼 템포와 박을 맞추고, 시작·멈춤도 따른다 */
const midiInit = () => {
  const box = $("midi"); if (!box || box.dataset.ready) return;
  box.hidden = false;
  if (!navigator.requestMIDIAccess) {   // MIDI를 못 쓰는 브라우저: 줄은 보여 주고, 어디서 열면 되는지 알려 준다
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
    box.classList.add("nomidi"); const st = $("midiStat"); st.dataset.k = "";
    st.textContent = ios ? "아이폰·아이패드의 브라우저는 MIDI를 지원하지 않아요. App Store의 'Web MIDI Browser' 앱으로 이 주소를 열면 MIDI 건반(USB·블루투스)을 쓸 수 있어요"
      : safari ? "Safari는 MIDI를 지원하지 않아요. Chrome·Edge로 열거나, Safari 확장 프로그램 'Web MIDI for Safari'를 켜 주세요"
      : "이 브라우저는 MIDI를 지원하지 않아요. Chrome·Edge·Firefox로 열어 주세요";
    return; }
  box.dataset.ready = "1"; box.classList.remove("nomidi");
  const KEY = "mini-beat-midi-v1", T = [["tone", "톤"], ["len", "길이"], ["rev", "리버브"], ["lp", "필터"], ["crush", "비트크러시"]];
  let cfg = { on: false, clock: false, map: { tone: 74, len: 72, rev: 91, lp: 1, crush: 93 } };
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && v.map) cfg = { ...cfg, ...v, map: { ...cfg.map, ...v.map } }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  const btn = $("midiOn"), stat = $("midiStat"), clk = $("midiClock"), rows = $("midiMap");
  let access = null, learn = null;
  rows.innerHTML = T.map(([k, n]) => `<div class="mrow"><span>${n}</span><output id="mcc-${k}">CC ${cfg.map[k]}</output><button type="button" class="mlearn" data-k="${k}">학습</button></div>`).join("");
  const paintMap = () => T.forEach(([k]) => { $("mcc-" + k).textContent = "CC " + cfg.map[k]; });
  rows.addEventListener("click", e => { const b = e.target.closest(".mlearn"); if (!b) return;
    learn = learn === b.dataset.k ? null : b.dataset.k; rows.querySelectorAll(".mlearn").forEach(x => { const on = x.dataset.k === learn; x.classList.toggle("on", on); x.textContent = on ? "돌려 보세요…" : "학습"; }); });

  // 노브 → 소리
  const setKnob = (k, a) => {
    if (k === "tone" || k === "len") { bs[k] = a; $(k).value = a; bsave(); }
    else STRIPS[{ rev: "rstrip", lp: "lstrip", crush: "cstrip" }[k]](a); };

  // 건반: MIDI 음 번호 → 화면 옥타브 기준의 n(그 옥타브 C에서 몇 반음). n으로 치면 실제 음높이와 같다. 뗄 때를 위해 친 순간의 n을 기억
  const on = new Map();
  const nOn = (m) => { const n = m - 12 * (bs.oct + 1); on.set(m, n); noteOn(n); onset(); };
  const nOff = (m) => { if (!on.has(m)) return; noteOff(on.get(m)); on.delete(m); };

  // 클럭 따라가기
  let ticks = [], tickN = -1, running = false, lastTick = 0;
  const dcAt = ts => dc ? dc.currentTime + (ts - performance.now()) / 1000 : 0;   // 받은 시각(밀리초) → 드럼 오디오 시계
  const clockBpm = () => { if (ticks.length < 12) return 0; const d = []; for (let i = 1; i < ticks.length; i++) d.push(ticks[i] - ticks[i - 1]); d.sort((a, b) => a - b); return 60000 / (24 * d[d.length >> 1]); };
  const tick = ts => {
    lastTick = performance.now(); ticks.push(ts); if (ticks.length > 49) ticks.shift();
    if (!cfg.clock) return;
    if (running) {
      tickN++;
      if (tickN === 0 && !playing) start(0.005);   // 시작 뒤 첫 틱이 첫 박
      const b = clockBpm(); if (b && Math.abs(Math.round(b) - st.bpm) >= 1 && b >= 60 && b <= 180) applyTempo(Math.round(b));
      if (tickN > 0 && tickN % 24 === 0 && playing && dc && b) {   // 한 박마다 드럼의 4분음표 칸을 클럭 박에 당기고 민다
        const P = 60 / b, sd = stepDur(), q = (4 - step % 4) % 4, tq = next + q * sd, g = dcAt(ts);
        let err = (tq - g) % P; if (err < 0) err += P; if (err > P / 2) err -= P;
        if (Math.abs(err) > 0.004) next -= Math.max(-sd * 0.45, Math.min(sd * 0.45, err * 0.6));
      }
    }
  };
  const PADS = ["k", "s", "h"];
  // 드럼 칸을 누른 것처럼: 소리(킥이면 베이스 사이드체인까지)와 과일 튀기 같은 화면 반응도 함께
  const pad = i => { if (!window.__moui) return; window.__moui.hit(i); dispatchEvent(new CustomEvent("moui:hit", { detail: { hits: [i] } })); };
  const handle = (e) => {
    const d = e.data, s = d[0], ty = s & 0xf0;
    if (s === 0xf8) return tick(e.timeStamp || performance.now());
    if (s === 0xfa) { running = true; tickN = -1; return; }                 // 처음부터 시작
    if (s === 0xfb) { running = true; return; }                             // 이어서
    if (s === 0xfc) { running = false; if (cfg.clock && playing) stop(); return; }
    // 런치패드 드럼 패드: 16번 채널의 C-1·C#-1·D-1은 건반이 아니라 킥·스네어·닫힌 하이햇을 바로 친다.
    // 노베이션(Components·런치패드)은 가운데 도(노트 60)를 C3로 적으므로 C-1은 노트 12, C#-1은 13, D-1은 14다
    if ((s & 0x0f) === 15 && (ty === 0x90 || ty === 0x80) && d[1] >= 12 && d[1] <= 14) { if (ty === 0x90 && d[2] > 0) pad(PADS[d[1] - 12]); return; }
    if (ty === 0x90 && d[2] > 0) return nOn(d[1]);
    if (ty === 0x80 || (ty === 0x90 && d[2] === 0)) return nOff(d[1]);
    if (ty === 0xe0) { bendV = ((d[2] << 7 | d[1]) - 8192) / 8192 * 200; showBend(); return; }   // 피치벤드 ±2반음
    if (ty === 0xb0) {
      if (learn) { cfg.map[learn] = d[1]; learn = null; save(); paintMap(); rows.querySelectorAll(".mlearn").forEach(x => { x.classList.remove("on"); x.textContent = "학습"; }); }
      for (const [k] of T) if (cfg.map[k] === d[1]) setKnob(k, d[2] / 127);
      if (d[1] === 123 || d[1] === 120) [...on.keys()].forEach(nOff);   // 모든 음 끄기
    }
  };
  const devices = () => { if (!access) return; const ins = [...access.inputs.values()];
    ins.forEach(i => { i.onmidimessage = handle; });
    const live = performance.now() - lastTick < 600 && cfg.clock;
    stat.textContent = ins.length ? ins.map(i => i.name).join(", ") + (live ? ` · 클럭 ${clockBpm().toFixed(1)} BPM${running ? " ▶" : ""}` : "") : "연결된 MIDI 장치가 없어요";
    stat.dataset.k = ins.length ? "ok" : ""; };
  const enable = async () => {
    try { access = await navigator.requestMIDIAccess(); } catch (e) { stat.textContent = "MIDI 권한이 없어요 · 주소창의 권한 설정에서 허용해 주세요"; stat.dataset.k = "err"; cfg.on = false; save(); paint(); return; }
    access.onstatechange = devices; cfg.on = true; save(); paint(); devices(); };
  const paint = () => { btn.setAttribute("aria-pressed", cfg.on); btn.textContent = cfg.on ? "MIDI 켜짐" : "MIDI 켜기"; clk.checked = cfg.clock; box.classList.toggle("on", cfg.on); };
  btn.addEventListener("click", () => { if (cfg.on) { cfg.on = false; save(); if (access) [...access.inputs.values()].forEach(i => { i.onmidimessage = null; }); access = null; [...on.keys()].forEach(nOff); stat.textContent = ""; paint(); } else enable(); });
  clk.addEventListener("change", () => { cfg.clock = clk.checked; save(); ticks = []; });
  setInterval(() => { if (cfg.on) devices(); }, 700);   // 클럭 템포 표시를 갱신
  paint(); if (cfg.on) enable();   // 한 번 허용했으면 다음에 열 때 바로 켠다
  window.__midi = { handle };   // 확인용
};
midiInit();
// 'Web MIDI Browser' 같은 앱은 MIDI 기능을 페이지가 열린 뒤에 끼워 넣기도 해서, 잠시 뒤에도 살핀다
// 잠시 뒤 몇 차례 더 살핀다
[600, 1500, 4000].forEach(ms => setTimeout(() => { if (navigator.requestMIDIAccess && !$("midi").dataset.ready) midiInit(); }, ms));
