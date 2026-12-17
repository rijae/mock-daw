/* 겹마다 색 보정(포토샵의 조정 레이어처럼): 물은 투명하니 뒤에 있는 것의 색을 머금고, 빛을 받는 쪽은 그 빛의 색으로 물든다.
   - 물보라: 위쪽은 하늘빛을, 아래쪽은 뒤 풀밭의 초록을 비쳐 머금고(굴절), 해·달이 있는 오른쪽 위 가장자리에 빛이 번지며(라이트 랩), 왼쪽 아래 그늘 쪽은 살짝 차분하게
   - 앞 풀밭: 오른쪽 위에서 오는 빛 쪽은 따뜻하고 밝게, 반대쪽은 서늘하게. 능선 끝은 하늘빛이 살짝 감돌게(대기)
   - 앞 물방울: 화면(screen) 합성으로 뒤 장면을 밝히기만 하게
   그림은 캔버스에서 한 번 보정해 두고, 낮/밤이 바뀔 때만 다시 만든다 */
(() => {
  const sprayImg = document.querySelector(".spray img"), grass = document.querySelector(".grass"); if (!grass) return;
  const sprayOrig = null, gm = getComputedStyle(grass).backgroundImage.match(/url\("?(.*?)"?\)/), grassOrig = gm && gm[1];
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const lin = (x, W, H, d, stops) => { const g = x.createLinearGradient(d[0] * W, d[1] * H, d[2] * W, d[3] * H); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const rad = (x, W, H, cx, cy, r, stops) => { const g = x.createRadialGradient(cx * W, cy * H, 0, cx * W, cy * H, r * Math.max(W, H)); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const grade = (img, ops) => { const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    for (const op of ops) { const f = op.g(x, W, H);
      if (op.t === "tint") { x.globalCompositeOperation = "source-atop"; x.fillStyle = f; x.fillRect(0, 0, W, H); }   // 그림이 있는 곳에만 색을 덧칠
      else { const o = document.createElement("canvas"); o.width = W; o.height = H; const y = o.getContext("2d"); y.drawImage(img, 0, 0); y.globalCompositeOperation = "source-in"; y.fillStyle = op.g(y, W, H); y.fillRect(0, 0, W, H);
        x.globalCompositeOperation = "lighter"; x.globalAlpha = op.a || 1; x.drawImage(o, 0, 0); x.globalAlpha = 1; } }   // 빛 번짐은 더해서 밝힌다
    x.globalCompositeOperation = "source-over"; return c; };
  const blob = c => new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b)), "image/webp", .9));
  // 물을 두 겹으로 나눈다: 반짝이는 결(밝은 부분)은 "스크린"으로 더해 빛나게, 물의 몸은 "소프트 라이트"로 뒤의 풀·하늘을 비치면서 살짝 맑게
  const split = c => { const W = c.width, H = c.height, d = c.getContext("2d").getImageData(0, 0, W, H), a = d.data;
    const gl = new ImageData(W, H), bd = new ImageData(W, H), g = gl.data, b = bd.data;
    for (let i = 0; i < a.length; i += 4) { const L = (a[i] * .299 + a[i + 1] * .587 + a[i + 2] * .114) / 255, t = Math.min(1, Math.max(0, (L - .72) / .2)), k = t * t * (3 - 2 * t);
      g[i] = a[i]; g[i + 1] = a[i + 1]; g[i + 2] = a[i + 2]; g[i + 3] = a[i + 3] * k;
      b[i] = a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; b[i + 3] = Math.min(255, a[i + 3] * (1 - k) * 1.9); }
    const mk = id => { const o = document.createElement("canvas"); o.width = W; o.height = H; o.getContext("2d").putImageData(id, 0, 0); return o; };
    return [mk(bd), mk(gl)]; };
  const R = {
    spray: {
      light: [
        { t: "tint", g: (x, W, H) => lin(x, W, H, [0, 0, 0, 1], [[0, "rgba(40,150,255,.20)"], [.45, "rgba(90,200,240,.12)"], [.8, "rgba(80,175,70,.22)"], [1, "rgba(60,150,45,.30)"]]) },   // 위는 하늘, 아래는 풀밭을 비쳐 머금는다
        { t: "tint", g: (x, W, H) => lin(x, W, H, [1, 0, 0, 1], [[0, "rgba(255,240,205,.16)"], [.5, "rgba(255,255,255,0)"], [1, "rgba(10,60,120,.14)"]]) },   // 해 쪽은 따뜻하게, 반대쪽 그늘은 차분하게
        { t: "glow", a: .55, g: (x, W, H) => rad(x, W, H, 1.05, -.15, .75, [[0, "rgba(255,246,220,.85)"], [.45, "rgba(255,240,210,.25)"], [1, "rgba(255,240,210,0)"]]) },   // 해 쪽 가장자리로 빛이 번진다
      ],
      dark: [
        { t: "tint", g: (x, W, H) => lin(x, W, H, [0, 0, 0, 1], [[0, "rgba(60,110,190,.16)"], [.5, "rgba(50,120,160,.12)"], [1, "rgba(30,110,70,.2)"]]) },
        { t: "tint", g: (x, W, H) => lin(x, W, H, [1, 0, 0, 1], [[0, "rgba(215,230,255,.18)"], [.55, "rgba(0,0,0,0)"], [1, "rgba(0,10,30,.16)"]]) },
        { t: "glow", a: .7, g: (x, W, H) => rad(x, W, H, 1.0, -.2, .8, [[0, "rgba(205,225,255,.75)"], [.5, "rgba(170,200,255,.18)"], [1, "rgba(170,200,255,0)"]]) },   // 달빛이 은빛으로 맺힌다
      ] },
    grass: {
      light: [
        { t: "tint", g: (x, W, H) => lin(x, W, H, [1, 0, 0, .9], [[0, "rgba(255,238,190,.20)"], [.55, "rgba(255,255,255,0)"], [1, "rgba(0,50,90,.16)"]]) },
        { t: "tint", g: (x, W, H) => lin(x, W, H, [0, .3, 0, 1], [[0, "rgba(150,215,255,.06)"], [.2, "rgba(150,215,255,0)"], [1, "rgba(0,40,0,.14)"]]) },   // 풀잎 끝엔 하늘빛이 아주 살짝, 발치는 짙게(풀잎이 뿌옇게 바래지 않도록 옅게)
      ],
      dark: [
        { t: "tint", g: (x, W, H) => lin(x, W, H, [1, 0, 0, .9], [[0, "rgba(190,215,255,.24)"], [.6, "rgba(0,0,0,0)"], [1, "rgba(0,10,30,.22)"]]) },
        { t: "tint", g: (x, W, H) => lin(x, W, H, [0, .62, 0, 1], [[0, "rgba(120,170,255,.22)"], [.3, "rgba(0,0,0,0)"], [1, "rgba(0,10,20,.2)"]]) },
      ] } };
  const cache = {}; let busy = 0;
  const apply = async () => { const m = document.documentElement.dataset.mode === "dark" ? "dark" : "light", t = ++busy;
    try { if (!cache[m]) { const gi = grassOrig ? await load(grassOrig) : null;
        cache[m] = { g: gi ? await blob(grade(gi, R.grass[m])) : null }; }
      if (t !== busy) return; if (cache[m].g) grass.style.backgroundImage = `url("${cache[m].g}")`;
      document.documentElement.classList.add("graded"); } catch (e) {} };
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  apply(); })();
