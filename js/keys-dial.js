const ORDER = ["reese", "808", "303", "lead", "sld", "ssaw", "stld", "brss", "crush", "felt", "ep"], CX = 170, CY = 176, RO = 168, RI = 62;
const pt = (r, a) => (CX + r * Math.cos(a)).toFixed(1) + " " + (CY + r * Math.sin(a)).toFixed(1);
const span = Math.PI / ORDER.length;
// 베이스 칸(REESEBS·808BS·303BS) 안에는 플라즈마 층을 깔아 둔다: 킥이 사이드체인으로 베이스를 누를 때마다 칸 안쪽에서 빛이 번져 나간다
const PLZ_DEFS = `<defs><radialGradient id="plzg"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".22" stop-color="#7ff3ff" stop-opacity="1"/>` +
  `<stop offset=".55" stop-color="#8f4dff" stop-opacity=".9"/><stop offset=".85" stop-color="#f04df0" stop-opacity=".35"/><stop offset="1" stop-color="#f04df0" stop-opacity="0"/></radialGradient>` +
  `<filter id="plzf" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".6"/></filter></defs>`;
$("bps").innerHTML = PLZ_DEFS + ORDER.map((k, i) => { const a0 = Math.PI + i * span + 0.012, a1 = Math.PI + (i + 1) * span - 0.012, m = (a0 + a1) / 2, deg = m * 180 / Math.PI, flip = m < 1.5 * Math.PI;
  const d = `M${pt(RI, a0)} L${pt(RO, a0)} A${RO} ${RO} 0 0 1 ${pt(RO, a1)} L${pt(RI, a1)} A${RI} ${RI} 0 0 0 ${pt(RI, a0)} Z`, c = pt(RI + (RO - RI) * 0.38, m).split(" ");
  const plz = BASS[k].bass ? `<clipPath id="cl-${k}"><path d="${d}"/></clipPath><g class="plz" id="pz-${k}" clip-path="url(#cl-${k})" aria-hidden="true"><g filter="url(#plzf)">` +
    `<circle class="pa" cx="${c[0]}" cy="${c[1]}" r="60" fill="url(#plzg)"/><circle class="pb" cx="${c[0]}" cy="${c[1]}" r="46" fill="url(#plzg)"/></g></g>` : "";
  return `<path class="wd" id="bp-${k}" data-p="${k}" role="radio" tabindex="-1" aria-label="${BASS[k].n}" d="${d}"/>` + plz +
    `<text id="bt-${k}" text-anchor="middle" dominant-baseline="central" transform="translate(${pt((RO + RI) / 2, m).replace(" ", ",")}) rotate(${flip ? deg + 180 : deg})">${BASS[k].n}</text>`; }).join("") +
  `<circle class="hub" cx="${CX}" cy="${CY}" r="7"/>`;
const PLZ = ORDER.filter(k => BASS[k].bass).map(k => $("pz-" + k));
const reduceMo = matchMedia("(prefers-reduced-motion: reduce)");
window.__plasma = (delay, rel) => setTimeout(() => {   // 사이드체인이 눌리는 순간(소리와 같은 때)에 맞춰 터뜨린다
  const dur = Math.max(0.3, Math.min(0.7, rel * 1.9));
  PLZ.forEach(g => { g.classList.remove("go"); g.style.setProperty("--plz", dur + "s"); g.classList.toggle("cur", g.id === "pz-" + bs.p); void g.getBoundingClientRect(); if (!reduceMo.matches) g.classList.add("go"); });
}, Math.max(0, delay));
const bpaint = () => { ORDER.forEach(k => { const on = bs.p === k, w = $("bp-" + k); w.classList.toggle("on", on); w.setAttribute("aria-checked", on); w.tabIndex = on ? 0 : -1; $("bt-" + k).classList.toggle("on", on); });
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
