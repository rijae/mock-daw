const KEY = "mini-beat-v1";
const INST = [["k", "킥"], ["s", "스네어"], ["p", "클랩"], ["h", "하이햇"], ["o", "오픈 하이햇"], ["c", "카우벨"], ["t", "캐스터네츠"]];
const WIDGET = ["k", "s", "h", "c", "t"];   // 홈 화면 위젯이 주고받는 줄(오픈 하이햇·클랩은 웹페이지에만 있다)
const E = "0".repeat(16);
const PRESETS = [
  { n: "록", bpm: 100, k: "1000000010100000", s: "0000100000001000", h: "1010101010101010", o: E, c: E, t: E, p: E },
  { n: "하우스", bpm: 124, k: "1000100010001000", s: "0000100000001000", h: "0010001000100010", o: E, c: "0000000000100000", t: E, p: E },
  { n: "힙합", bpm: 90, k: "1000000110100000", s: "0000100000001000", h: "1010101010101011", o: E, c: E, t: E, p: E },
];
const ok = v => typeof v === "string" && /^[01]{16}$/.test(v);
let st = { pat: { k: PRESETS[0].k, s: PRESETS[0].s, h: PRESETS[0].h, o: E, c: E, t: E, p: E }, bpm: 100, name: "록", mute: {}, solo: {} };
try { const sv = JSON.parse(localStorage.getItem(KEY) || "null");
  if (sv && sv.pat) ["o", "c", "t", "p"].forEach(i => { if (!ok(sv.pat[i])) sv.pat[i] = E; });   // 오픈 하이햇·카우벨·캐스터네츠·클랩이 없던 저장본도 그대로 불러온다
  if (sv && sv.pat && INST.every(([i]) => ok(sv.pat[i]))) st = { pat: sv.pat, bpm: Math.min(180, Math.max(60, +sv.bpm || 100)), name: String(sv.name || "내"), mute: sv.mute || {}, solo: sv.solo || {} };
} catch (e) {}
const audible = i => (INST.some(([x]) => st.solo[x]) ? !!st.solo[i] : !st.mute[i]);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const fromHash = () => {
  const m = /^#beat-([0-9a-f]{4}(?:-[0-9a-f]{4}){2,4})$/i.exec(location.hash || "");
  if (!m) return false;
  const rows = m[1].split("-").map(x => parseInt(x, 16).toString(2).padStart(16, "0")), pat = { ...st.pat };
  WIDGET.forEach((i, x) => { if (rows[x]) pat[i] = rows[x]; });   // 위젯 줄만 바꾸고 오픈 하이햇은 웹페이지에 둔 그대로
  const p = PRESETS.find(q => WIDGET.every(i => q[i] === pat[i]));
  if (p) { pat.o = p.o; pat.p = p.p; }
  st = { ...st, pat, name: p ? p.n : "내", bpm: p ? p.bpm : st.bpm };   // 위젯의 프리셋 그대로면 그 템포로 맞춘다
  save(); return true;
};
fromHash();
const undo = [], redo = [];
const $ = id => document.getElementById(id);
const rowsEl = $("rows"), nameEl = $("name"), bpm = $("bpm"), bpmv = $("bpmv");
const label = n => (n === "빈 칸" ? "빈 패턴" : n + " 패턴");
const count = s => [...s].filter(c => c === "1").length;
const ICON = {
  k: '<circle cx="12" cy="11" r="8.5"/><circle cx="12" cy="11" r="3"/><path d="M7.12 17.96L5.2 21.5M16.88 17.96L18.8 21.5"/>',
  s: '<path d="M4 12C4 10.6 7.6 9.5 12 9.5C16.4 9.5 20 10.6 20 12C20 13.4 16.4 14.5 12 14.5C7.6 14.5 4 13.4 4 12Z M4 12L4 18C4 19.4 7.6 20.5 12 20.5C16.4 20.5 20 19.4 20 18L20 12 M7 3L13 9M17 3L11 9"/>',
  p: '<path d="M8.6 21.5L5.5 15V8.3a1.3 1.3 0 0 1 2.6 0V12M8.1 10V5.4a1.3 1.3 0 0 1 2.6 0V11.5M10.7 6.6a1.3 1.3 0 0 1 2.6 0v5M13.3 8.4a1.3 1.3 0 0 1 2.6 0V15l-2.4 6.5"/><path d="M16.5 3.6l1-1.8M19 6.2l1.8-1M19.6 9.4h2"/>',   // 손바닥과 짝 하는 소리 줄
  c: '<path d="M9 3h6l3.5 15h-13z"/><path d="M10.5 3V1.8h3V3"/><path d="M10 21.5h4"/><path d="M9 8h6"/>',
  t: '<path d="M4 12C4 6 20 6 20 12Z M4 14.5C4 20.5 20 20.5 20 14.5Z M12 7.5V4.6"/><circle cx="12" cy="3" r="1.5"/>',
  h: '<path d="M3.5 9.5Q12 6 20.5 9.5Z M3.5 10.5Q12 14 20.5 10.5Z M12 7.6L12 4 M12 12.6L12 19.5 M12 19.5L7 22M12 19.5L17 22"/>',
  o: '<path d="M3.5 7.5Q12 4 20.5 7.5Z M3.5 13Q12 16.5 20.5 13Z M12 5.6L12 2.5 M12 15L12 19.5 M12 19.5L7 22M12 19.5L17 22"/><path d="M7 10.3h1.6M11.2 10.3h1.6M15.4 10.3h1.6"/>',   // 위아래 심벌이 벌어진 오픈 하이햇
};
rowsEl.innerHTML = INST.map(([i, n]) => `<div class="row" id="row-${i}"><div class="lab"><span class="ic" role="img" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[i]}</svg></span><div class="msw"><button class="ms mu" id="m-${i}" type="button" data-i="${i}" data-k="mute" aria-pressed="false" aria-label="${n} 음소거" title="음소거"><span class="tx">M</span></button><button class="ms so" id="o-${i}" type="button" data-i="${i}" data-k="solo" aria-pressed="false" aria-label="${n} 솔로" title="솔로"><span class="tx">S</span></button></div></div><div class="steps">${
  Array.from({ length: 16 }, (_, s) => `<button class="st${s % 4 === 0 ? " b" : ""}" id="s-${i}-${s}" type="button" data-i="${i}" data-s="${s}"></button>`).join("")}</div></div>`).join("");
$("nums").innerHTML = Array.from({ length: 16 }, (_, s) => `<span>${s % 4 === 0 ? s + 1 : ""}</span>`).join("");
$("presets").innerHTML = PRESETS.map((p, x) => `<button class="pre" id="p-${x}" type="button" data-p="${x}"><span class="tx">${p.n}</span></button>`).join("");
let changed = () => {}, meta = null;
const paint = () => {
  nameEl.textContent = label(st.name);
  INST.forEach(([i, n]) => {
    $("m-" + i).setAttribute("aria-pressed", !!st.mute[i]); $("o-" + i).setAttribute("aria-pressed", !!st.solo[i]); $("row-" + i).classList.toggle("m", !audible(i));
    for (let s = 0; s < 16; s++) { const b = $(`s-${i}-${s}`), on = st.pat[i][s] === "1";
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", `${n} ${s + 1}번 칸`); }
  });
  PRESETS.forEach((p, x) => $("p-" + x).setAttribute("aria-pressed", st.name === p.n));
  bpm.value = st.bpm; bpmv.textContent = st.bpm;
  $("undo").disabled = !undo.length; $("redo").disabled = !redo.length;
  changed(); meta?.();
};
const snap = () => JSON.stringify({ pat: st.pat, name: st.name });
const remember = () => { undo.push(snap()); if (undo.length > 50) undo.shift(); redo.length = 0; };
rowsEl.addEventListener("click", e => {
  const b = e.target.closest(".st"), m = e.target.closest(".ms");
  if (b) { const { i, s } = b.dataset, r = st.pat[i]; remember();
    st.pat = { ...st.pat, [i]: r.slice(0, +s) + (r[s] === "1" ? "0" : "1") + r.slice(+s + 1) }; st.name = "내"; save(); paint(); }
  if (m) { const { i, k } = m.dataset; st[k] = { ...st[k], [i]: !st[k][i] }; save(); paint(); }
});
$("presets").addEventListener("click", e => { const b = e.target.closest(".pre"); if (!b) return; const p = PRESETS[+b.dataset.p];
  remember(); st.pat = { k: p.k, s: p.s, h: p.h, o: p.o, c: p.c, t: p.t, p: p.p }; st.name = p.n; st.bpm = p.bpm; save(); paint(); });
$("clear").addEventListener("click", () => { remember(); st.pat = { k: E, s: E, h: E, o: E, c: E, t: E, p: E }; st.name = "빈 칸"; save(); paint(); });
const restore = (from, to) => { const u = from.pop(); if (!u) return; to.push(snap()); const o = JSON.parse(u); st.pat = o.pat; st.name = o.name; save(); paint(); };
$("undo").addEventListener("click", () => restore(undo, redo));
$("redo").addEventListener("click", () => restore(redo, undo));
bpm.addEventListener("input", () => { st.bpm = +bpm.value; bpmv.textContent = st.bpm; save(); changed(); });
