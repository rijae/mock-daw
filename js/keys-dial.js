const ORDER = ["reese", "808", "303", "lead", "sld", "ssaw", "stld", "brss", "crush", "felt", "ep"], CX = 170, CY = 176, RO = 160, RI = 62;   // 바깥 8칸은 크롬 테두리 자리
const pt = (r, a) => (CX + r * Math.cos(a)).toFixed(1) + " " + (CY + r * Math.sin(a)).toFixed(1);
const span = Math.PI / ORDER.length;
// 베이스 칸(REESEBS·808BS·303BS) 안에는 플라즈마 층을 깔아 둔다: 킥이 사이드체인으로 베이스를 누를 때마다 칸 안쪽에서 빛이 번져 나간다
const PLZ_DEFS = `<defs><radialGradient id="plzg"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".22" stop-color="#7ff3ff" stop-opacity="1"/>` +
  `<stop offset=".55" stop-color="#8f4dff" stop-opacity=".9"/><stop offset=".85" stop-color="#f04df0" stop-opacity=".35"/><stop offset="1" stop-color="#f04df0" stop-opacity="0"/></radialGradient>` +
  `<filter id="plzf" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".6"/></filter></defs>`;
// 시안 D1(백색 금속): 다이얼 몸체(테두리·나사 박힌 흰 금속 판·받침대)와 가운데 흰 볼은 미리 렌더링한 이미지(assets/dial-*.webp).
// 그 위에 고른 칸만 시안 C의 플라즈마로 채우고, 이름은 판에 새긴 글자처럼 얹는다
const sector = (a0, a1, ro, ri) => `M${pt(ri, a0)} L${pt(ro, a0)} A${ro} ${ro} 0 0 1 ${pt(ro, a1)} L${pt(ri, a1)} A${ri} ${ri} 0 0 0 ${pt(ri, a0)} Z`;
const BALL = 56;   // 가운데 볼 반지름(볼을 감싼 고리 안쪽)
const DIAL_DEFS = `<defs>` +
  `<radialGradient id="dplasma" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${RO}"><stop offset=".38" stop-color="#3a1cff"/><stop offset=".56" stop-color="#b13cff"/><stop offset=".78" stop-color="#ff58d8"/><stop offset=".93" stop-color="#ffd1f4"/><stop offset="1" stop-color="#fff"/></radialGradient>` +
  `<clipPath id="dselc"><path id="dselp"/></clipPath><clipPath id="domec"><path d="M${CX - BALL} ${CY} A${BALL} ${BALL} 0 0 1 ${CX + BALL} ${CY} Z"/></clipPath></defs>`;
$("bps").innerHTML = PLZ_DEFS + DIAL_DEFS +
  `<image class="dimg day" href="assets/dial-body.webp" x="0" y="0" width="340" height="186" preserveAspectRatio="none" aria-hidden="true"/>` +
  `<image class="dimg night" href="assets/dial-body-night.webp" x="0" y="0" width="340" height="186" preserveAspectRatio="none" aria-hidden="true"/>` +
  ORDER.map((k, i) => { const a0 = Math.PI + i * span + 0.016, a1 = Math.PI + (i + 1) * span - 0.016;
    const d = sector(a0, a1, RO - 0.6, RI + 0.6), c = pt(RI + (RO - RI) * 0.38, (a0 + a1) / 2).split(" ");
    const plz = BASS[k].bass ? `<clipPath id="cl-${k}"><path d="${d}"/></clipPath><g class="plz" id="pz-${k}" clip-path="url(#cl-${k})" aria-hidden="true"><g filter="url(#plzf)">` +
      `<circle class="pa" cx="${c[0]}" cy="${c[1]}" r="60" fill="url(#plzg)"/><circle class="pb" cx="${c[0]}" cy="${c[1]}" r="46" fill="url(#plzg)"/></g></g>` : "";
    return `<path class="wd" fill="transparent" stroke="none" id="bp-${k}" data-p="${k}" role="radio" tabindex="-1" aria-label="${BASS[k].n}" d="${d}"/>` + plz; }).join("") +
  `<g class="fil" clip-path="url(#dselc)" aria-hidden="true">${'<path fill="none" stroke="#fff" stroke-opacity=".45"/>'.repeat(6)}</g>` +
  ORDER.filter(k => BASS[k].bass).map(k => { const i = ORDER.indexOf(k), e = pt(RO - 15, Math.PI + (i + 0.5) * span).split(" ");
    return `<circle class="emb" fill="#ff7ae8" id="em-${k}" cx="${e[0]}" cy="${e[1]}" r="1.9" aria-hidden="true"/>`; }).join("") +
  ORDER.map((k, i) => { const m = Math.PI + (i + 0.5) * span, deg = m * 180 / Math.PI, flip = m < 1.5 * Math.PI;
    return `<text id="bt-${k}" text-anchor="middle" dominant-baseline="central" transform="translate(${pt((RO + RI) / 2 + 2, m).replace(" ", ",")}) rotate(${flip ? deg + 180 : deg})">${BASS[k].n}</text>`; }).join("") +
  `<image class="dball day" href="assets/dial-ball.webp" x="${CX - 56.25}" y="${CY - 56.25}" width="112.5" height="112.5" clip-path="url(#domec)" aria-hidden="true"/>` +
  `<image class="dball night" href="assets/dial-ball-night.webp" x="${CX - 56.25}" y="${CY - 56.25}" width="112.5" height="112.5" clip-path="url(#domec)" aria-hidden="true"/>` +
  `<circle class="dled" id="dled" r="2.1" fill="#ff7ae8" aria-hidden="true"/>`;
// 고른 칸: 플라즈마 줄기(칸 모양으로 잘림)와 가운데 바늘을 그 칸으로 옮긴다
const TAG = { reese: "BASS · SC+", "808": "BASS · SC", "303": "BASS · SC", lead: "LEAD", sld: "LEAD", ssaw: "POLY", stld: "LEAD · STUTTER", brss: "POLY · SAMPLE", crush: "POLY · PLUCK", felt: "POLY · SAMPLE", ep: "POLY · FM" };
const dialSel = () => { const i = Math.max(0, ORDER.indexOf(bs.p)), m0 = Math.PI + (i + 0.5) * span;
  $("dselp").setAttribute("d", sector(Math.PI + i * span + 0.016, Math.PI + (i + 1) * span - 0.016, RO - 0.6, RI + 0.6));
  document.querySelectorAll("#bps .fil path").forEach((p, k) => { let d = "";
    for (let s = 0; s <= 14; s++) { const r = RI + 4 + (RO - RI - 8) * s / 14, a = m0 + Math.sin(s * 0.9 + k * 1.7) * span * 0.34 * (0.4 + s / 14) + (k - 2.5) * span * 0.05; d += (s ? " L" : "M") + pt(r, a); }
    p.setAttribute("d", d); p.style.setProperty("--fd", (1.4 + k * 0.23).toFixed(2) + "s"); });
  const n = pt(59, m0).split(" "); $("dled").setAttribute("cx", n[0]); $("dled").setAttribute("cy", n[1]);   // 볼 고리 위의 작은 표시등이 고른 칸을 가리킨다
  if (!$("vread")) return;
  $("vnum").textContent = String(i + 1).padStart(2, "0"); $("vname").textContent = BASS[bs.p].n; $("vtag").textContent = TAG[bs.p] || "";
  $("vtag").classList.toggle("hard", !!BASS[bs.p].hardSC); };
const PLZ = ORDER.filter(k => BASS[k].bass).map(k => $("pz-" + k));
const reduceMo = matchMedia("(prefers-reduced-motion: reduce)");
window.__plasma = (delay, rel) => setTimeout(() => {   // 사이드체인이 눌리는 순간(소리와 같은 때)에 맞춰 터뜨린다
  const dur = Math.max(0.3, Math.min(0.7, rel * 1.9));
  PLZ.forEach(g => { g.classList.remove("go"); g.style.setProperty("--plz", dur + "s"); g.classList.toggle("cur", g.id === "pz-" + bs.p); void g.getBoundingClientRect(); if (!reduceMo.matches) g.classList.add("go"); });
}, Math.max(0, delay));
// 베이스 칸의 분홍 불씨: 킥이 들어올 때마다(사이드체인과 같은 때) 확 밝아졌다 가라앉는다
window.__ember = delay => setTimeout(() => { if (reduceMo.matches) return; document.querySelectorAll("#bps .emb").forEach(e => { e.classList.remove("go"); void e.getBoundingClientRect(); e.classList.add("go"); }); }, Math.max(0, delay));
const bpaint = () => { ORDER.forEach(k => { const on = bs.p === k, w = $("bp-" + k); w.classList.toggle("on", on); w.setAttribute("aria-checked", on); w.setAttribute("fill", on ? "url(#dplasma)" : "transparent"); w.setAttribute("stroke", on ? "#fff" : "none"); w.tabIndex = on ? 0 : -1; $("bt-" + k).classList.toggle("on", on); const em = $("em-" + k); if (em) em.classList.toggle("on", on); }); dialSel();
  $("ov").textContent = "C" + bs.oct; $("tone").value = bs.tone; $("len").value = bs.len;
  Object.keys(NAMES).forEach(n => keyEl(n).setAttribute("aria-label", LET[n] + bs.oct)); bsave(); };
const pick = p => { if (p === bs.p || !BASS[p]) return;   // 소리마다 마지막 옥타브, 톤, 길이를 따로 기억한다
  bs.octs = { ...(bs.octs || {}), [bs.p]: bs.oct }; bs.sets = { ...(bs.sets || {}), [bs.p]: { tone: bs.tone, len: bs.len } };
  bs.p = p; bs.oct = bs.octs[bs.p] ?? BASS[bs.p].oct ?? 2; const k = bs.sets[bs.p] || {}; bs.tone = k.tone ?? 0.4; bs.len = k.len ?? 0.4; bpaint(); splash(p); };
const SPLASH = { reese: "리즈 베이스", "808": "808 베이스", "303": "303 애시드 베이스", lead: "사각파 리드", sld: "사인파 리드", ssaw: "수퍼쏘우", stld: "스터터 리드", brss: "브라스", crush: "쫀쫀 플럭", felt: "펠트 피아노", ep: "일렉 피아노" };
let splashT = 0;
const splash = p => { const el = $("splash"); el.innerHTML = `<span class="tx">${SPLASH[p] || BASS[p].n}</span>`;
  el.classList.remove("out"); el.classList.add("show"); clearTimeout(splashT);
  splashT = setTimeout(() => { el.classList.add("out"); el.classList.remove("show"); }, 900); };
const dial = $("bps");
let dialId = null;
const dialAt = e => { const r = dial.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 340 - CX, y = (e.clientY - r.top) / r.height * 186 - CY;
  if (y > 6 || Math.hypot(x, y) < RI * 0.8) return null; let a = Math.atan2(y, x); if (a < 0) a += 2 * Math.PI; if (a < Math.PI) a = x < 0 ? Math.PI : 2 * Math.PI - 0.001;
  return ORDER[Math.min(ORDER.length - 1, Math.floor((a - Math.PI) / span))]; };
dial.addEventListener("pointerdown", e => { const p = dialAt(e); if (!p) return; e.preventDefault(); dialId = e.pointerId; try { dial.setPointerCapture(e.pointerId); } catch (x) {} pick(p); });
dial.addEventListener("pointermove", e => { if (e.pointerId !== dialId) return; const p = dialAt(e); if (p) pick(p); });
["pointerup", "pointercancel"].forEach(ev => dial.addEventListener(ev, e => { if (e.pointerId === dialId) dialId = null; }));
dial.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault();
  pick(ORDER[(ORDER.indexOf(bs.p) + d + ORDER.length) % ORDER.length]); $("bp-" + bs.p).focus(); });
$("od").addEventListener("click", () => { bs.oct = Math.max(0, bs.oct - 1); bpaint(); });
$("ou").addEventListener("click", () => { bs.oct = Math.min(6, bs.oct + 1); bpaint(); });
$("tone").addEventListener("input", e => { bs.tone = +e.target.value; bsave(); });
$("len").addEventListener("input", e => { bs.len = +e.target.value; bsave(); });
