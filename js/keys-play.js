const BLACK = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
const kb = $("kb");
kb.innerHTML = `<div class="wk">${[0, 2, 4, 5, 7, 9, 11].map(n => `<button class="key w" type="button" data-n="${n}" id="k-${n}">${NAMES[n]}</button>`).join("")}</div>` +
  Object.entries(BLACK).map(([n, at]) => `<button class="key b" type="button" data-n="${n}" id="k-${n}" style="left:calc(${at} * 100% / 7 - 4.5%)"></button>`).join("");
const keyEl = n => $("k-" + n);
const hz = n => 440 * 2 ** ((12 * (bs.oct + 1) + n - 69) / 12);
const held = [], poly = new Map();
let voice = null, bendV = 0;
const spawn = (P, c, f, t) => { const list = [], reg = (o, b) => { o.detune.value = b + bendV; list.push([o, b]); };
  // 베이스 계열(REESEBS·808BS·303BS)은 마스터 대신 '베이스 버스'로 내보낸다: 킥이 칠 때마다 사이드체인으로 눌리는 길
  const m = master; if (P.bass && bassBus) master = P.hardSC ? reeseBus : bassBus;   // 리즈는 따로: 더 세게 꽂히는 사이드체인
  let v; try { v = P.make(c, f, t, reg); } finally { master = m; }
  v.bend = (cents, at) => list.forEach(([o, b]) => o.detune.setTargetAtTime(b + cents, at, 0.008)); return v; };
const noteOn = n => { const c = actx(), t = c.currentTime, P = BASS[bs.p];
  if (P.poly) { if (poly.has(n)) poly.get(n).stop(t); poly.set(n, spawn(P, c, hz(n), t)); held.push(n); keyEl(n)?.classList.add("down"); return; }   // 플럭은 여러 음이 겹쳐 울린다
  if (voice && held.length) voice.set(hz(n), t, P.glide); else { if (voice) voice.stop(t); voice = spawn(P, c, hz(n), t); }
  held.push(n); keyEl(n)?.classList.add("down"); };
const noteOff = n => { const k = held.lastIndexOf(n); if (k < 0) return; held.splice(k, 1); if (!held.includes(n)) keyEl(n)?.classList.remove("down");
  if (!bc) return; const t = bc.currentTime;
  if (!held.includes(n) && poly.has(n)) { poly.get(n).stop(t); poly.delete(n); }
  if (!voice) return;
  if (held.length && !BASS[bs.p].poly) voice.set(hz(held[held.length - 1]), t, BASS[bs.p].glide); else { voice.stop(t); voice = null; } };
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const keyAt = (x, y) => { const el = document.elementFromPoint(x, y), k = el && el.closest ? el.closest(".key") : null; if (k && kb.contains(k)) return +k.dataset.n;
  const r = kb.getBoundingClientRect();   // 모서리의 둥근 틈 같은 빈 곳에 닿아도 건반 위라면 그 자리의 흰 건반으로 친다
  if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return null;
  return WHITE[Math.min(6, Math.max(0, Math.floor((x - r.left) / r.width * 7)))]; };
const ptr = new Map();
kb.addEventListener("pointerdown", e => { const n = keyAt(e.clientX, e.clientY); if (n == null) return; e.preventDefault();
  try { kb.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, n); noteOn(n); onset(); });
kb.addEventListener("pointermove", e => { if (!ptr.has(e.pointerId)) return; const n = keyAt(e.clientX, e.clientY), o = ptr.get(e.pointerId);
  if (n == null || n === o) return; noteOn(n); noteOff(o); ptr.set(e.pointerId, n); });
const up = e => { if (!ptr.has(e.pointerId)) return; noteOff(ptr.get(e.pointerId)); ptr.delete(e.pointerId); };
["pointerup", "pointercancel"].forEach(ev => kb.addEventListener(ev, up));
kb.addEventListener("contextmenu", e => e.preventDefault());
const MAP = "awsedftgyhuj", down = new Set();
document.addEventListener("keydown", e => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input")) return; const k = e.key.toLowerCase();
  if (k === "z" || k === "x") { bs.oct = Math.min(6, Math.max(0, bs.oct + (k === "x" ? 1 : -1))); bpaint(); return; }
  const n = MAP.indexOf(k); if (n < 0 || down.has(k)) return; down.add(k); noteOn(n); onset(); });
document.addEventListener("keyup", e => { const k = e.key.toLowerCase(), n = MAP.indexOf(k); if (n < 0 || !down.has(k)) return; down.delete(k); noteOff(n); });
window.addEventListener("blur", () => { down.forEach(k => noteOff(MAP.indexOf(k))); down.clear(); });
