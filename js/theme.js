/* 낮/밤 테마: 해·달 버튼으로 고른 값이 있으면 그것을, 없으면 기기의 다크 모드 설정을 따른다(바뀌면 바로 반영) */
(() => { const r = document.documentElement, mq = matchMedia("(prefers-color-scheme: dark)"); let pick = null;
  try { pick = localStorage.getItem("moui-mode"); } catch (e) {}
  const apply = () => { const m = pick === "dark" || pick === "light" ? pick : (mq.matches ? "dark" : "light"); r.dataset.mode = m;
    const b = document.getElementById("modeBtn"); if (b) { const d = m === "dark"; b.setAttribute("aria-checked", d ? "true" : "false"); b.dataset.on = d ? "moon" : "sun"; } };
  window.__mode = { toggle() { pick = r.dataset.mode === "dark" ? "light" : "dark"; try { localStorage.setItem("moui-mode", pick); } catch (e) {} apply(); }, apply };
  apply(); if (mq.addEventListener) mq.addEventListener("change", apply); else if (mq.addListener) mq.addListener(apply);
  document.addEventListener("DOMContentLoaded", apply); })();
/* 가로 막대(input range)의 채워진 비율을 --p로 늘 맞춰 둔다(다크 테마의 막대 칠하기에 쓴다) */
(() => { const upd = el => { const mn = +el.min || 0, mx = el.max === "" ? 100 : +el.max, v = +d.get.call(el); el.style.setProperty("--p", ((v - mn) / ((mx - mn) || 1) * 100).toFixed(2) + "%"); };
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  try { Object.defineProperty(HTMLInputElement.prototype, "value", { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); if (this.type === "range") upd(this); } }); } catch (e) {}
  document.addEventListener("input", e => { if (e.target.type === "range") upd(e.target); }, true);
  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("input[type=range]").forEach(upd)); })();
/* 전역 둥글기 --rk: 0(각짐)~1.5(아주 둥긂), 기본 1. 저장해 둔 값을 그리기 전에 바로 적용 */
(() => { let k = 1; try { const v = parseFloat(localStorage.getItem("moui-rk")); if (v >= 0 && v <= 1.5) k = v; } catch (e) {}
  document.documentElement.style.setProperty("--rk", k);
  document.addEventListener("DOMContentLoaded", () => { const el = document.getElementById("rnd"); if (!el) return;
    const box = el.querySelector(".rbox"), grip = el.querySelector(".rgrip"), MAX = 1.5, Q = 1 - Math.SQRT1_2;
    const words = v => v < .25 ? "각지게" : v < .75 ? "살짝 둥글게" : v < 1.2 ? "둥글게" : "아주 둥글게";
    const set = (v, save) => { k = Math.max(0, Math.min(MAX, v)); document.documentElement.style.setProperty("--rk", k.toFixed(3));
      const S = box.offsetWidth, r = k / MAX * S / 2, e = r * Q, o = box.offsetLeft;
      box.style.setProperty("--rb", r + "px"); grip.style.left = (o + S - e) + "px"; grip.style.top = (o + e) + "px";
      el.setAttribute("aria-valuenow", Math.round(k / MAX * 100)); el.setAttribute("aria-valuetext", words(k));
      if (save) try { localStorage.setItem("moui-rk", k.toFixed(3)); } catch (e) {} };
    // 상자 둘레 어디든(손잡이가 아니어도) 잡으면, 잡은 곳에서 가장 가까운 꼭짓점을 고른다. 그 꼭짓점에서 상자 가운데로 향하는 대각선 쪽으로
    // 끌면 둥글어지고 반대로 밀면 각진다. 누른 순간 값이 튀지 않고, 끈 거리만큼만(약 160px에 처음부터 끝까지) 바뀌어 섬세하게 맞출 수 있다
    const SPAN = 160; let id = null, sx = 0, sy = 0, k0 = 0, ux = 0, uy = 0;
    el.addEventListener("pointerdown", ev => { ev.preventDefault(); id = ev.pointerId; try { el.setPointerCapture(id); } catch (x) {} el.classList.add("grab");
      const b = box.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      ux = ev.clientX < cx ? 1 : -1; uy = ev.clientY < cy ? 1 : -1; const n = Math.SQRT1_2; ux *= n; uy *= n;   // 가까운 꼭짓점 → 가운데 방향
      sx = ev.clientX; sy = ev.clientY; k0 = k; });
    el.addEventListener("pointermove", ev => { if (ev.pointerId !== id) return; const along = (ev.clientX - sx) * ux + (ev.clientY - sy) * uy; set(k0 + along / SPAN * MAX); });
    const end = ev => { if (ev.pointerId !== id) return; id = null; el.classList.remove("grab"); set(k, true); };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("keydown", ev => { const d = { ArrowUp: .1, ArrowRight: .1, ArrowDown: -.1, ArrowLeft: -.1 }[ev.key]; if (d) { ev.preventDefault(); set(k + d, true); } });
    set(k); }); })();
