/* 화면 왼쪽을 누르고 있는 동안: 폰을 기울인 만큼(센서를 못 쓰면 손가락을 위로 끈 만큼) 물이 수직으로 차오르고, 그만큼 전역 로우패스가 닫힌다(물속에서 듣는 소리).
   - 왼쪽 가장자리 손잡이: 누르는 즉시
   - 왼쪽 절반의 빈 곳(버튼·칸·건반이 아닌 곳): 0.25초 꾹 누르면
   손을 떼면 물이 빠지며 필터도 열린다 */
(() => { const tide = document.getElementById("tide"), line = document.getElementById("tideLine"), bub = document.getElementById("tideBub"), edge = document.getElementById("tideEdge");
  const CTRL = "button,input,label,a,output,select,[role],.deck,.mode,.rnd,.wheel,.kb,.key,.st,.dial,.cstrip,.mini,.toast";
  let active = false, hand = false, ext = 0, pid = null, holdT = 0, sx = 0, sy = 0, lvl = 0, target = 0, roll = 0, u0 = null, g0 = null, oriOK = false, raf = 0, bubbles = [], lastT = 0;
  // 기울기는 '누른 순간의 자세'에서 얼마나 기울었는지로 잰다. 각도(beta·gamma)를 그대로 빼면 폰을 세워 들 때 gamma가 튀므로,
  // 폰 기준으로 본 '위쪽(중력 반대)' 방향을 구해 누른 순간의 방향과 지금 방향 사이의 각도를 쓴다. 어느 쪽으로 기울여도 같고, 제자리에서 몸을 돌리는 것(나침반 방향)은 세지 않는다
  // 감도: 누른 순간의 자세에서 이만큼(도) 기울이면 물이 가득 찬다. 어느 방향이든 같다. 숫자가 클수록 둔해진다
  const FULL_DEG = 60;
  const up = (b, g) => { b *= Math.PI / 180; g *= Math.PI / 180; const cb = Math.cos(b); return [-Math.sin(g) * cb, Math.sin(b), Math.cos(g) * cb]; };
  const onOri = e => { if (e.beta == null) return; oriOK = true; const u = up(e.beta, e.gamma || 0);
    if (u0 === null) { u0 = u; g0 = e.gamma || 0; }
    const deg = Math.acos(Math.max(-1, Math.min(1, u[0] * u0[0] + u[1] * u0[1] + u[2] * u0[2]))) * 180 / Math.PI;
    roll = Math.max(-40, Math.min(40, e.gamma || 0)) - g0;
    if (active) target = Math.max(.12, Math.min(1, deg / FULL_DEG + .12)); };
  // 권한 결과를 손가락이 있던 자리 옆에 짧게 알려 준다
  let lx = 40, ly = innerHeight / 2;
  const askOri = () => { const D = window.DeviceOrientationEvent; if (!D) return;
    if (typeof D.requestPermission === "function") D.requestPermission().then(r => {
        if (r === "granted") { addEventListener("deviceorientation", onOri); tip(lx, ly, "기울이면 물이 차요"); }
        else tip(lx, ly, "동작 센서가 꺼져 있어요 · 위로 끌어도 돼요"); })
      .catch(() => { askedOri = false; });   /* 탭으로 인정되지 않아 거절되면(스크롤·길게 누르기 등) 다음 탭에서 다시 묻는다 */
    else addEventListener("deviceorientation", onOri); };
  let asked = false, askedOri = false;
  // 독립 웹 앱(최상위 페이지)이라 기울기 권한을 받을 수 있다. iOS는 탭(사용자 동작) 안에서만 물어볼 수 있어, 앱을 열고 처음 화면을 탭할 때 한 번 묻는다
  const ask = () => { if (askedOri || oriOK) return; askedOri = true; askOri(); };
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function") ask();   /* 권한이 필요 없는 기기는 바로 */
  const begin = (e) => { active = true; hand = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY; u0 = null; target = .12; roll = 0; tide.classList.add("on");
    if (!asked || (oriOK && !asked.ori)) { asked = { ori: oriOK }; tip(e.clientX, e.clientY, oriOK ? "기울이면 물이 차요" : "위로 끌면 물이 차요"); } if (!raf) raf = requestAnimationFrame(loop); };
  // 처음 한 번만: 어떻게 하는지 손가락 옆에 짧게
  const tip = (x, y, text) => { const b = document.createElement("span"); b.className = "combo tidetip"; b.textContent = text; b.style.left = Math.max(90, x + 70) + "px"; b.style.top = (y - 30) + "px"; document.body.append(b); setTimeout(() => b.remove(), 1900); };
  const end = () => { active = false; pid = null; target = 0; clearTimeout(holdT); };
  // 어디를 탭하든 첫 탭에서 묻는다. 캡처 단계라 다른 처리(물이 찬 뒤 클릭 막기 등)보다 먼저 돈다
  addEventListener("touchend", e => { const t = e.changedTouches && e.changedTouches[0]; if (t) { lx = t.clientX; ly = t.clientY; } ask(); }, true);
  addEventListener("click", e => { if (e.clientX || e.clientY) { lx = e.clientX; ly = e.clientY; } ask(); }, true);
  edge.addEventListener("pointerdown", e => { e.preventDefault(); try { edge.setPointerCapture(e.pointerId); } catch (x) {} begin(e); });
  document.addEventListener("pointerdown", e => { if (active || e.clientX > innerWidth / 2 || e.target === edge || e.target.closest(CTRL)) return;
    sx = e.clientX; sy = e.clientY; const ev = e; holdT = setTimeout(() => begin(ev), 250); });
  document.addEventListener("pointermove", e => { if (!active) { if (holdT && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(holdT); holdT = 0; } return; }
    if (e.pointerId !== pid) return;
    // 기울기를 못 쓰면(권한 거절·센서 없음) 손가락을 위로 끌어 올린 만큼
    if (!oriOK) target = Math.max(.12, Math.min(1, (sy - e.clientY) / (innerHeight * .55) + .12)); });   /* 물은 수직으로만 차오른다(수면은 늘 수평) */
  ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, e => { clearTimeout(holdT); holdT = 0; if (active && e.pointerId === pid) end(); }));
  // 물이 차 있는 동안은 화면이 스크롤되지 않게
  document.addEventListener("touchmove", e => { if (active) e.preventDefault(); }, { passive: false });
  // 꾹 눌러 물을 채운 뒤 손을 뗄 때 아래 버튼이 눌리지 않게
  document.addEventListener("click", e => { if (hand && tide.classList.contains("on") && lvl > .05) { e.preventDefault(); e.stopPropagation(); } }, true);
  const loop = n => { raf = 0; const dt = Math.min(.05, (n - (lastT || n)) / 1000); lastT = n;
    const tg = Math.max(target, ext); lvl += (tg - lvl) * Math.min(1, dt * (tg > lvl ? 6 : 4)); window.__setUnder && window.__setUnder(lvl);
    const W = innerWidth, H = innerHeight, base = H * (1 - lvl * .92), ang = 0, k = Math.tan(ang), t = n / 1000, pts = [];
    for (let i = 0; i <= 24; i++) { const x = W * i / 24, y = base + (x - W / 2) * k + Math.sin(i * .9 + t * 3.1) * 5 * (.4 + lvl) + Math.sin(i * .37 - t * 1.7) * 7 * lvl; pts.push([x, y]); }
    tide.style.setProperty("--wave", "polygon(" + pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",") + `,${W}px ${H + 40}px,0px ${H + 40}px)`);
    line.setAttribute("d", "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L"));
    // 물방울: 물속에서 떠오르다 수면에서 사라진다
    if (lvl > .08 && bubbles.length < 18 && Math.random() < .25) { const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); bub.append(c);
      bubbles.push({ c, x: Math.random() * W, y: H + 10, r: 2 + Math.random() * 5, v: 40 + Math.random() * 70, w: Math.random() * 6 }); }
    bubbles = bubbles.filter(b => { b.y -= b.v * dt; b.x += Math.sin(t * 2 + b.w) * .4; const surf = base + (b.x - W / 2) * k;
      if (b.y < surf + 4 || lvl < .03) { b.c.remove(); return false; } b.c.setAttribute("cx", b.x); b.c.setAttribute("cy", b.y); b.c.setAttribute("r", b.r); return true; });
    if (lvl < .004 && !active && !ext) { lvl = 0; hand = false; window.__setUnder && window.__setUnder(0); tide.classList.remove("on"); bubbles.forEach(b => b.c.remove()); bubbles = []; lastT = 0; return; }
    raf = requestAnimationFrame(loop); };
  // 다른 곳(노트북 뚜껑 각도)에서도 물을 채울 수 있다: 0~1. 손으로 채운 물과 겹치면 더 높은 쪽을 따른다
  window.__tideExt = v => { ext = Math.max(0, Math.min(1, v)); if (ext > 0) tide.classList.add("on"); if (!raf) raf = requestAnimationFrame(loop); };
})();
