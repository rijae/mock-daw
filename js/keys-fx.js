const setCrush = a => { crushV = a; if (!fx) return; const t = bc.currentTime, seg = a * 3, w = [0, 0, 0]; let d = 1;
  if (seg <= 1) { d = 1 - seg; w[0] = seg; } else if (seg <= 2) { d = 0; w[0] = 2 - seg; w[1] = seg - 1; } else { d = 0; w[1] = 3 - seg; w[2] = seg - 2; }
  fx.dry.gain.setTargetAtTime(d, t, 0.01); fx.wets.forEach((g, k) => g.gain.setTargetAtTime(w[k], t, 0.01)); };
const STRIPS = {};   // MIDI 노브가 띠를 움직일 수 있게 밖에서 쓰는 손잡이
const strip = (id, apply, spring = true) => { const el = $(id), th = el.querySelector(".cth"), fill = el.querySelector(".cfill"); let pid = null, raf = 0, v = 0;
  const show = a => { v = a; apply(a); th.style.left = `calc(${a} * (100% - 36px))`; fill.style.width = `calc(18px + ${a} * (100% - 36px))`; el.setAttribute("aria-valuenow", Math.round(a * 100)); };
  const at = x => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left - 18) / (r.width - 36))); };
  const back = () => { if (!spring) return; cancelAnimationFrame(raf); const step = () => { if (pid !== null) return; let a = v * 0.92; if (a < 0.01) a = 0; show(a); if (a) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
  el.addEventListener("pointerdown", e => { e.preventDefault(); cancelAnimationFrame(raf); pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (x) {} show(at(e.clientX)); });
  el.addEventListener("pointermove", e => { if (e.pointerId === pid) show(at(e.clientX)); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, e => { if (e.pointerId !== pid) return; pid = null; back(); }));
  el.addEventListener("keydown", e => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); cancelAnimationFrame(raf); show(Math.max(0, Math.min(1, v + (e.key === "ArrowRight" ? 0.1 : -0.1)))); });
  el.addEventListener("keyup", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") back(); });
  STRIPS[id] = a => { cancelAnimationFrame(raf); show(Math.max(0, Math.min(1, a))); };   // 노브는 놓은 자리에 머문다(용수철로 돌아가지 않는다)
  show(v0(id)); };
const v0 = id => (id === "lstrip" ? +bs.lp || 0 : 0);
const setRev = a => { revV = a; if (fx) fx.rw.gain.setTargetAtTime(a * 1.1, bc.currentTime, 0.02); };
const setLp = a => { lpV = a; if (bs.lp !== a) { bs.lp = a; bsave(); } if (fx) fx.lp.frequency.setTargetAtTime(20000 * (180 / 20000) ** a, bc.currentTime, 0.015); };
strip("rstrip", setRev);
strip("lstrip", setLp, false);
strip("cstrip", setCrush);
const wh = $("wheel"), wth = $("wth");
let whId = null, whRaf = 0;
const showBend = () => { const n = Math.round(bendV); wth.style.top = (50 - bendV / 400 * 100) + "%"; 
  wh.setAttribute("aria-valuenow", n); wh.setAttribute("aria-valuetext", n + "센트");
  if (bc) { const t = bc.currentTime; if (voice) voice.bend(bendV, t); poly.forEach(v => v.bend(bendV, t)); } };
const valAt = y => { const r = wh.getBoundingClientRect(); return Math.max(-200, Math.min(200, (0.5 - (y - r.top) / r.height) * 400)); };
const springBack = () => { cancelAnimationFrame(whRaf); const step = () => { if (whId !== null) return; bendV *= 0.9; if (Math.abs(bendV) < 2) bendV = 0; showBend(); if (bendV) whRaf = requestAnimationFrame(step); }; whRaf = requestAnimationFrame(step); };
wh.addEventListener("pointerdown", e => { e.preventDefault(); cancelAnimationFrame(whRaf); whId = e.pointerId; try { wh.setPointerCapture(e.pointerId); } catch (x) {} bendV = valAt(e.clientY); showBend(); });
wh.addEventListener("pointermove", e => { if (e.pointerId !== whId) return; bendV = valAt(e.clientY); showBend(); });
["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => wh.addEventListener(ev, e => { if (e.pointerId !== whId) return; whId = null; springBack(); }));
wh.addEventListener("keydown", e => { if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return; e.preventDefault(); cancelAnimationFrame(whRaf); bendV = Math.max(-200, Math.min(200, bendV + (e.key === "ArrowUp" ? 10 : -10))); showBend(); });
wh.addEventListener("keyup", e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") springBack(); });
