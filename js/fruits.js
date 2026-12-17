// 배경 복셀 과일: 정육면체를 2:1 등각으로 쌓아 SVG로 그린다. 보는 쪽은 +x, +y, +z 세 면
{
const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
const pick = (...c) => c[Math.floor(rng() * c.length)];
const shade = (h, k) => "#" + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).map(c => Math.max(0, Math.min(255, Math.round(k <= 1 ? c * k : c + (255 - c) * (k - 1))))).map(c => c.toString(16).padStart(2, "0")).join("");
const render = V => {
  const has = (x, y, z) => V.has(x + "," + y + "," + z), P = (x, y, z) => [(x - y) * 6, (x + y) * 3 - z * 7], polys = [];
  const items = [...V].map(([k, c]) => [k.split(",").map(Number), c]).sort((a, b) => (a[0][0] + a[0][1] + a[0][2]) - (b[0][0] + b[0][1] + b[0][2]) || a[0][2] - b[0][2]);
  for (const [[x, y, z], c] of items) {
    if (!has(x, y, z + 1)) polys.push([[[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], shade(c, 1.14)]);
    if (!has(x + 1, y, z)) polys.push([[[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]], shade(c, 0.74)]);
    if (!has(x, y + 1, z)) polys.push([[[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], shade(c, 0.9)]);
  }
  const pts = polys.flatMap(([q]) => q.map(p => P(...p))), x0 = Math.min(...pts.map(p => p[0])) - 1, y0 = Math.min(...pts.map(p => p[1])) - 1,
    w = Math.max(...pts.map(p => p[0])) - x0 + 1, h = Math.max(...pts.map(p => p[1])) - y0 + 1;
  let out = "", cur = null, d = "";
  const flush = () => { if (d) out += `<path fill="${cur}" stroke="${cur}" stroke-width=".5" stroke-linejoin="round" d="${d}"/>`; };
  for (const [q, c] of polys) { if (c !== cur) { flush(); cur = c; d = ""; } d += "M" + q.map(p => { const [a, b] = P(...p); return (a - x0) + " " + (b - y0); }).join("L") + "Z"; }
  flush();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${out}</svg>`;
};
const put = (V, x, y, z, c) => V.set(x + "," + y + "," + z, c);
const ellipsoid = (rx, ry, rz, col, tip = 0) => { const V = new Map();
  for (let x = -rx - tip; x <= rx + tip; x++) for (let y = -ry; y <= ry; y++) for (let z = -rz; z <= rz; z++) {
    const e = (x / (rx + .5)) ** 2 + (y / (ry + .5)) ** 2 + (z / (rz + .5)) ** 2;
    if (e <= 1 || (tip && Math.abs(x) > rx && y === 0 && z === 0)) put(V, x, y, z, col(x, y, z)); }
  return V; };
const lemon = () => { const V = ellipsoid(8, 6, 6, () => pick("#ffd83a", "#ffd83a", "#ffe566"), 2);
  put(V, -11, 0, 0, "#e9be1c"); put(V, -3, 0, 7, "#7a5a2c"); put(V, -3, 0, 8, "#7a5a2c");
  [[-2, 1, 8], [-1, 1, 8], [-1, 2, 8], [0, 2, 9], [0, 1, 8], [1, 2, 9], [1, 3, 9], [2, 3, 9], [-2, 0, 8]].forEach(p => put(V, ...p, pick("#4caf3a", "#5cc24a", "#43a033"))); return V; };
const lime = () => { const V = ellipsoid(6, 6, 6, () => pick("#7cc43b", "#7cc43b", "#8fd651")); put(V, 0, 0, 7, "#5a7a2a"); return V; };
const slice = (rind, pith, flesh, glass) => { const V = new Map(), R = 8; V.glass = new Set();
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const r = Math.hypot(x, y); if (r > R + .4) continue;
    for (let z = 0; z < 2; z++) { let c;
      if (r > R - .8) c = pick(...rind);
      else if (r > R - 1.8 || (z === 1 && r < 1)) c = pith;
      else { const a = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 45; c = z === 1 && (a < 6 || a > 39) ? pith : pick(...flesh); if (glass && c !== pith) V.glass.add(x + "," + y + "," + z); }
      put(V, x, y, z, c); } }
  return V; };
const wedge = () => { const V = new Map(), R = 10;
  for (let x = -R; x <= R; x++) for (let z = 0; z <= R; z++) { const r = Math.hypot(x, z); if (r > R + .4) continue;
    for (let y = 0; y < 3; y++) put(V, x, y, z, r > R - 1 ? pick("#1f6b2a", "#24782f", "#1a5f25") : r > R - 2 ? "#8fd16a" : r > R - 2.8 ? "#e9f7d6" : pick("#f0485a", "#f0485a", "#ff6170")); }
  [[-5, 3], [-2, 5], [2, 5], [5, 3], [0, 2], [-3, 1], [3, 1], [0, 6]].forEach(([x, z]) => put(V, x, 2, z, "#1c1c22"));
  return V; };
const whole = () => ellipsoid(9, 7, 7, (x, y, z) => Math.floor(Math.atan2(y, z) * 6 / Math.PI + x * .15) % 2 === 0 ? "#1e6a2a" : "#45a141");
const F = { "f-lemon": lemon, "f-lslice": () => slice(["#f7cc22", "#ffd83a"], "#fff8dc", ["#ffe873", "#fff08f", "#ffe25c"], true),   /* 레몬 속살은 반투명 유리 */ "f-lime": lime,
  "f-mslice": () => slice(["#5fae2e", "#6dbb38"], "#f2fbe0", ["#b8e86a", "#c6ef7e", "#a9df59"]), "f-wedge": wedge, "f-whole": whole, "f-wedge2": wedge };
// WebGL로 진짜 3차원 복셀을 그린다: 과일마다 정육면체의 드러난 면만 모아 한 덩어리 메시로 만들고, 제 축을 중심으로 천천히 돌린다.
// 자리와 크기는 CSS로 배치해 둔 빈 <i> 상자(옆으로 떠다니는 애니메이션 포함)를 매 프레임 읽어 맞춘다. WebGL이 안 되면 예전 SVG 그림으로 그린다
const fruitsEl = document.querySelector(".fruits"), cvs = document.createElement("canvas");
const gl = cvs.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
if (!gl) document.querySelectorAll(".fruits i").forEach(el => { const k = [...el.classList].find(c => F[c]); if (k) el.innerHTML = render(F[k]()); });
else {
  fruitsEl.classList.add("gl"); fruitsEl.prepend(cvs);
  const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn("shader", gl.getShaderInfoLog(o)); return o; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec3 aP,aN,aC;uniform mat3 uR;uniform vec2 uCt,uV;uniform float uS;uniform vec3 uL;uniform vec2 uK;varying vec3 vC;varying float vL,vH,vF,vS;
    void main(){vec3 p=uR*aP*uS;vec3 n=uR*aN;vec2 s=uCt+vec2(p.x,-p.y);gl_Position=vec4(s.x/uV.x*2.-1.,1.-s.y/uV.y*2.,-p.z/4000.,1.);
    float d=max(dot(n,uL),0.);vL=uK.x+uK.y*d+.06*max(n.z,0.);float rv=max(dot(reflect(-uL,n),vec3(0.,0.,1.)),0.);vH=pow(rv,10.)*.45*uK.y;vS=pow(rv,48.)*uK.y;vF=1.-abs(n.z);vC=aC;}`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;uniform vec3 uLc;uniform float uG;varying vec3 vC;varying float vL,vH,vF,vS;void main(){vec3 c=vC*vL*uLc;
    if(uG<.5){gl_FragColor=vec4(min(c+vH*uLc,1.),1.);return;}
    /* 유리: 정면은 비쳐 보이고, 비스듬한 면일수록 진해지며, 빛 쪽에 또렷한 반짝임. 미리 곱한 알파로 내보낸다 */
    float a=clamp(.6+.32*vF*vF+vS*.3,0.,.96);vec3 tint=vec3(1.,.92,.35)*(.75+.35*vL)*uLc;vec3 g=tint*a+uLc*(vS*1.2+vH*.4)*min(1.,a*2.);
    gl_FragColor=vec4(min(g,vec3(a)),a);}`));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.warn("link", gl.getProgramInfoLog(prog)); gl.useProgram(prog);
  const L = n => gl.getAttribLocation(prog, n), U = n => gl.getUniformLocation(prog, n), uR = U("uR"), uCt = U("uCt"), uV = U("uV"), uS = U("uS"), uL = U("uL"), uK = U("uK"), uLc = U("uLc"), uG = U("uG");
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // 복셀 좌표 (x, y, z: z가 위) → 모델 좌표 (X=x, Y=z 위, Z=y 앞)
  const DIRS = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const mesh = V => { const pos = [], nor = [], col = [], idx = [], gidx = [], G = V.glass || new Set(); let mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9];
    for (const [k] of V) { const v = k.split(",").map(Number); for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[a]); mx[a] = Math.max(mx[a], v[a] + 1); } }
    const c0 = mn.map((m, a) => (m + mx[a]) / 2); let R2 = 0;
    for (const [k, c] of V) { const [x, y, z] = k.split(",").map(Number), rgb = hex(c), isG = G.has(k);
      for (const [dx, dy, dz] of DIRS) { const nk = (x + dx) + "," + (y + dy) + "," + (z + dz);
        // 불투명 복셀: 빈칸이나 유리 쪽으로 난 면을 그린다(유리 너머로 보이게). 유리 복셀: 빈칸 쪽 면만 그린다
        if (V.has(nk) && (isG || !G.has(nk))) continue;
        // 면의 네 꼭짓점(복셀 좌표)
        const q = []; for (const [u, w] of [[0,0],[1,0],[1,1],[0,1]]) {
          const pt = dx ? [x + (dx > 0 ? 1 : 0), y + u, z + w] : dy ? [x + u, y + (dy > 0 ? 1 : 0), z + w] : [x + u, y + w, z + (dz > 0 ? 1 : 0)]; q.push(pt); }
        const b = pos.length / 3;
        for (const pt of q) { const X = pt[0] - c0[0], Y = pt[2] - c0[2], Z = pt[1] - c0[1]; pos.push(X, Y, Z); nor.push(dx, dz, dy); col.push(...rgb); R2 = Math.max(R2, X * X + Y * Y + Z * Z); }
        (isG ? gidx : idx).push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    const buf = (d, T = Float32Array, tgt = gl.ARRAY_BUFFER) => { const o = gl.createBuffer(); gl.bindBuffer(tgt, o); gl.bufferData(tgt, new T(d), gl.STATIC_DRAW); return o; };
    return { p: buf(pos), n: buf(nor), c: buf(col), i: buf(idx, Uint16Array, gl.ELEMENT_ARRAY_BUFFER), count: idx.length,
      gi: gidx.length ? buf(gidx, Uint16Array, gl.ELEMENT_ARRAY_BUFFER) : null, gcount: gidx.length, r: Math.sqrt(R2) }; };
  // 과일마다 짝지은 악기: 통레몬=킥, 레몬 조각=스네어, 라임=카우벨, 라임 조각=캐스터네츠 / 밤: 통수박=킥, 수박 조각=스네어·캐스터네츠
  const INSTOF = { "f-lemon": "k", "f-lslice": "s", "f-lime": "c", "f-mslice": "t", "f-whole": "k", "f-wedge": "s", "f-wedge2": "t" };
  const JUICE = { "f-lemon": ["#ffe14a", "#fff3a0", "#ffd21f"], "f-lslice": ["#ffe873", "#fff8dc", "#ffd83a"], "f-lime": ["#9be35a", "#d7f7a8", "#6dbb38"], "f-mslice": ["#b8e86a", "#f2fbe0", "#8fd651"],
    "f-whole": ["#ff6170", "#ffd1d6", "#45a141"], "f-wedge": ["#ff6170", "#f0485a", "#1c1c22"], "f-wedge2": ["#ff6170", "#f0485a", "#1c1c22"] };
  const M = {}; const items = [...document.querySelectorAll(".fruits i")].map((el, n) => { const k = [...el.classList].find(c => F[c]);
    const key = k === "f-wedge2" ? "f-wedge" : k; if (!M[key]) M[key] = mesh(F[key]());
    return { el, k, inst: INSTOF[k] || "k", kb: -1e9, hb: -1e9, tb: -1e9, m: M[key], spin: (n % 2 ? -1 : 1) * (0.18 + 0.05 * (n % 3)), tilt: key === "f-lslice" ? 1.05 : 0.3 + 0.08 * (n % 4),   /* 유리 레몬 조각은 단면이 보이게 더 눕힌다 */ ph: n * 1.7, swing: key === "f-wedge" }; });   // 납작한 수박 조각은 한 바퀴 돌지 않고 앞뒤로 흔들려 단면이 늘 보이게
  const rot = (ay, ax, az) => { const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax), cz = Math.cos(az), sz = Math.sin(az);
    // Rz · Rx · Ry (열 우선)
    const Ry = [cy,0,-sy, 0,1,0, sy,0,cy], Rx = [1,0,0, 0,cx,sx, 0,-sx,cx], Rz = [cz,sz,0, -sz,cz,0, 0,0,1];
    const mul = (A, B) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; return o; };
    return new Float32Array(mul(Rz, mul(Rx, Ry))); };
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); 
  const reduce = matchMedia("(prefers-reduced-motion: reduce)"), LIGHT = { x: 0, y: 0 }, KICK = { at: -1e9, ang: 0, base: 0 };
  // 재생 직후 덤으로 도는 각: 초당 약 7바퀴(44 rad/s)를 0.15초 유지하다 0.6초 꼴로 잦아든다. 시간의 함수로 바로 계산해 화면 주사율과 상관없이 같은 빠르기
  const kickAng = e => e <= 0 ? 0 : e < .15 ? 44 * e : 44 * .15 + 44 * .6 * (1 - Math.exp(-(e - .15) / .6));
  { const pb = document.getElementById("play"); pb.addEventListener("click", () => { if (pb.getAttribute("aria-pressed") !== "true") { const n = performance.now(); KICK.base += kickAng((n - KICK.at) / 1000); KICK.at = n; } }, true); }   /* 재생 처리보다 먼저(캡처 단계) 보고, 지금 멈춰 있으면 = 이번 누름이 재생 시작 */   /* 재생이 시작될 때만 */
  let W = 0, H = 0, dpr = 1, t0 = performance.now();
  // 하늘의 천체: 화면 전체를 덮는 삼각형 하나에 조각 셰이더로 그린다. 낮에는 아주 큰 태양과 거기서 퍼져 나와 일렁이는 육각형 무늬, 밤에는 실제 사진의 회색 보름달
  const skyP = gl.createProgram();
  gl.attachShader(skyP, sh(gl.VERTEX_SHADER, `attribute vec2 aQ;void main(){gl_Position=vec4(aQ,0.,1.);}`));
  gl.attachShader(skyP, sh(gl.FRAGMENT_SHADER, `precision highp float;uniform vec2 uC,uS;uniform float uR,uT,uD,uM,uMok;uniform sampler2D uMoon;
    float hd(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
    float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*vn(p);p=p*2.03+17.;a*=.5;}return v;}
    void main(){vec2 f=gl_FragCoord.xy;vec2 q=f-uC;float d=length(q),R=uR;vec3 c=vec3(0.);float a=0.;
    if(uM<.5){
      /* 낮: 사진 속 한낮의 해처럼 하얗게 타는 작은 심과 넓은 빛무리, 가늘고 날카로운 별빛 살, 빛무리 속 일렁이는 육각형, 화면 쪽으로 늘어선 육각형 렌즈 고스트 */
      float core=smoothstep(R*.30,R*.12,d);   /* 해의 원은 작게, 경계는 살짝 흐릿하게 */
      float bloom=exp(-d/(R*.30))*.95+exp(-d/(R*1.5))*.5+exp(-d/(R*4.))*.09;   /* 먼 햇무리는 옅게: 하늘 전체가 뿌옇게 바래지 않도록 */
      /* 빛살을 사진처럼: ① 조리개 날 7장이 만드는 회절 스파이크 14줄 — 긴 줄·짧은 줄이 번갈아, 폭은 거의 일정하고 멀어질수록 1/거리로 흐려지며 바깥쪽은 무지갯빛
         ② 눈·렌즈의 미세한 결이 만드는 가늘고 촘촘한 글레어 줄무늬(원 위의 노이즈라 이음매 없음). pow·cos 대신 fract·exp 몇 번으로 싸게 */
      float ang=atan(q.y,q.x);vec2 dv=q/max(d,.001);
      float sa=ang*2.2282+uT*.0035,si=floor(sa+.5),pr=abs(sa-si)*.4488*d,lg=fract(si*.5)<.25?1.:.55,wd=(1.1+d*.0035)*uD;
      float spike=exp(-pr*pr/(wd*wd))*lg*(.88+.12*sin(uT*.8+si*1.7))*(R*1.9/(d+R*.35))*exp(-d/(R*8.*lg))*smoothstep(R*.1,R*.3,d);
      float g1=vn(dv*38.+vec2(uT*.02,0.)),g2=vn(dv*150.+vec2(7.,-uT*.015));
      float streak=(g1*g1*g1*.4+g2*g2*g2*g2*.45)*exp(-d/(R*1.1))*smoothstep(R*.12,R*.38,d);
      float fr=smoothstep(R*.5,R*2.5,d)*.22,ph=d/(R*.9);vec3 rc=1.+fr*vec3(sin(ph),sin(ph+2.1),sin(ph+4.2));
      float ray=spike+streak;vec3 rayc=rc*spike+vec3(1.,.98,.93)*streak;
      /* 육각형 렌즈 플레어: 해에서 화면 가운데를 지나 반대편까지 이어지는 줄 위에 조리개 모양(육각형) 빛 고스트가 늘어선다.
         크기·색이 제각각이고, 천천히 숨 쉬듯 밝아졌다 어두워지며 살짝 돌아 일렁인다 */
      vec2 dir=uS*.5-uC;float gh=0.;vec3 ghc=vec3(0.);
      for(int k=0;k<7;k++){float fk=float(k);float tk=.38+fk*.27;float rk=R*(.22+.30*fract(fk*.618+.2))*(k==4?1.9:1.);vec2 pk=uC+dir*tk;
        vec2 v0=f-pk;if(dot(v0,v0)>rk*rk*.39)continue;   /* 고스트 밖의 픽셀은 바로 건너뛴다 */
        float an=.26+fk*.4+sin(uT*.3+fk)*.06;vec2 v=f-pk;v=mat2(cos(an),-sin(an),sin(an),cos(an))*v;float hk=hd(v/rk);
        float br=.75+.25*sin(uT*(.7+fk*.13)+fk*2.1);
        float fill=smoothstep(.5,.46,hk)*(k==4?.06:.13)*(.55+.45*smoothstep(0.,.5,hk)),rim=smoothstep(.035,0.,abs(hk-.475))*(k==4?.16:.2);
        float sh2=(fill+rim)*br;vec3 col=k==0?vec3(1.,.85,.5):k==1?vec3(.55,1.,.75):k==2?vec3(.5,.85,1.):k==3?vec3(.8,.7,1.):k==4?vec3(.6,.95,1.):k==5?vec3(1.,.75,.55):vec3(.6,1.,.9);
        gh+=sh2;ghc+=sh2*col;}
      float hex=0.;
      vec3 warm=vec3(1.,.97,.88);
      c=vec3(1.)*core+warm*bloom*(1.-core)+rayc+ghc;a=clamp(core+bloom+ray+gh,0.,1.);c=min(c,vec3(a));
    }else{
      /* 밤: NASA가 찍은 실제 보름달 사진을 그대로 입힌 회색 보름달, 부드러운 달무리, 반짝이는 별 */
      vec2 m=q/R;float disk=smoothstep(R,R-1.5*uD,d);vec2 o=uC+vec2(R*.40,R*.20);float cut=smoothstep(R*.9,R*.9-2.*uD,length(f-o));float cres=disk;
      float mare=smoothstep(.45,.7,fbm(m*1.2+3.));float crat=fbm(m*5.5+9.);float pits=smoothstep(.62,.74,vn(m*11.))*.12;
      float mu=sqrt(max(0.,1.-dot(m,m)));float tone=(.86+.12*crat)*(1.-.15*mare)-pits*.6;tone*=.72+.28*pow(mu,.5);
      /* 사진이 준비되면 실제 달 표면으로: 그림자 경계(명암선) 쪽은 어둡게 */
      float ph=texture2D(uMoon,vec2(.5+m.x*.5,.5-m.y*.5)).r;float term=1.;
      tone=mix(tone,ph*1.08*term*(.85+.15*pow(mu,.4)),uMok);
      vec3 mc=vec3(.96,.975,1.)*tone;
      float glow=exp(-max(d-R,0.)/(R*.7))*.22+exp(-max(d-R,0.)/(R*2.5))*.08;
      vec2 sc=floor(f/(26.*uD));float hs=h1(sc);vec2 sp=(sc+.25+.5*vec2(h1(sc+3.),h1(sc+9.)))*26.*uD;float sd=length(f-sp);
      float tw=.55+.45*sin(uT*(1.2+hs*2.)+hs*40.);float big=step(.985,hs);
      float star=step(.93,hs)*(smoothstep(1.6*uD,0.,sd)+big*(smoothstep(1.2*uD,0.,abs(f.x-sp.x))+smoothstep(1.2*uD,0.,abs(f.y-sp.y)))*exp(-sd/(7.*uD)))*tw;
      star*=smoothstep(uS.y*.25,uS.y*.75,f.y)*(1.-disk);
      vec3 gc=vec3(.8,.88,1.);
      c=mc*cres+gc*glow*(1.-cres)+vec3(.9,.95,1.)*star;a=clamp(cres+glow*(1.-cres)+star,0.,1.);c=min(c,vec3(a));
    }
    gl_FragColor=vec4(c,a);}`));
  gl.linkProgram(skyP);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const moonTex = gl.createTexture(); let moonOk = 0;
  { const img = new Image(); img.onload = () => { gl.bindTexture(gl.TEXTURE_2D, moonTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); moonOk = 1; };
    if (window.MOON_SRC) img.src = window.MOON_SRC; }
  const sMoon = gl.getUniformLocation(skyP, "uMoon"), sMok = gl.getUniformLocation(skyP, "uMok");
  const sQ = gl.getAttribLocation(skyP, "aQ"), sC = gl.getUniformLocation(skyP, "uC"), sR = gl.getUniformLocation(skyP, "uR"), sT = gl.getUniformLocation(skyP, "uT"), sD = gl.getUniformLocation(skyP, "uD"), sM = gl.getUniformLocation(skyP, "uM"), sS = gl.getUniformLocation(skyP, "uS");
  // 아끼기: 하늘은 캔버스의 0.75배 크기 텍스처에 초당 30번만 그리고, 과일을 그리는 매 프레임에는 그 텍스처를 한 장 붙이기만 한다
  const SKYS = .75; let skyTex = null, skyFb = null, skW = 0, skH = 0, skyLast = -1e9, skyKey = "";
  const blitP = gl.createProgram();
  gl.attachShader(blitP, sh(gl.VERTEX_SHADER, `attribute vec2 aQ;varying vec2 vU;void main(){vU=aQ*.5+.5;gl_Position=vec4(aQ,0.,1.);}`));
  gl.attachShader(blitP, sh(gl.FRAGMENT_SHADER, `precision mediump float;uniform sampler2D uT;varying vec2 vU;void main(){gl_FragColor=texture2D(uT,vU);}`));
  gl.linkProgram(blitP); const bQ = gl.getAttribLocation(blitP, "aQ"), bT = gl.getUniformLocation(blitP, "uT");
  const skyPass = (t, now) => { const tw = Math.max(1, Math.round(cvs.width * SKYS)), th = Math.max(1, Math.round(cvs.height * SKYS)), key = tw + "x" + th + document.documentElement.dataset.mode;
    if (tw !== skW || th !== skH) { if (!skyTex) { skyTex = gl.createTexture(); skyFb = gl.createFramebuffer(); }
      gl.bindTexture(gl.TEXTURE_2D, skyTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      skW = tw; skH = th; skyKey = ""; }
    if (key !== skyKey || now - skyLast >= (reduce.matches ? 250 : (now - (window.__sunKick || -1e9) < 260 ? 0 : 32))) { skyKey = key; skyLast = now;
      gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.viewport(0, 0, skW, skH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      drawSky(t, dpr * skW / cvs.width); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cvs.width, cvs.height); }
    gl.useProgram(blitP); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, skyTex); gl.uniform1i(bT, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(bQ); gl.vertexAttribPointer(bQ, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(bQ);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.useProgram(prog); };
  const drawSky = (t, k) => { const dark = document.documentElement.dataset.mode === "dark", mn = Math.min(W, H);
    const cx = (dark ? .76 : .74) * W, cy = (dark ? .1 : .07) * H, r = (dark ? Math.max(48, mn * .16) : Math.max(110, mn * .3)) * (1 + .09 * Math.max(0, 1 - (performance.now() - (window.__sunKick || -1e9)) / 240) ** 2);
    gl.useProgram(skyP); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(sC, cx * k, (H - cy) * k); gl.uniform1f(sR, r * k); gl.uniform1f(sT, t); gl.uniform1f(sD, k); gl.uniform1f(sM, dark ? 1 : 0); gl.uniform2f(sS, W * k, H * k);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, moonTex); gl.uniform1i(sMoon, 0); gl.uniform1f(sMok, moonOk);
    gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(sQ); gl.vertexAttribPointer(sQ, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(sQ);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.useProgram(prog); };
  // ── 과일과 놀기 ──
  // 1) 드럼이 울리면 과일이 반응한다(위의 그리기에서 kb/hb를 읽는다). 킥에는 해(밤엔 달)도 한 번 크게 숨 쉰다
  addEventListener("moui:hit", e => { const n = performance.now(), h = e.detail.hits;
    if (h.includes("k")) { items.forEach(it => it.kb = n); window.__sunKick = n; }
    items.forEach(it => { if (h.includes(it.inst)) it.hb = n; }); });
  // 2) 화면 가장자리에 보이는 과일을 톡 치면 짝지은 악기가 울리고 과즙이 튄다. 재생 중 박자에 맞춰 치면 콤보
  const juice = document.createElement("div"); juice.className = "juice"; juice.setAttribute("aria-hidden", "true"); fruitsEl.after(juice);
  let combo = 0, lastOk = 0;
  const burst = (x, y, cols, big) => { if (reduce.matches) return; const ps = [];
    for (let i = 0; i < (big ? 22 : 14); i++) { const d = document.createElement("i"), a = Math.random() * Math.PI * 2, v = (big ? 260 : 190) * (.45 + Math.random() * .7), sz = 5 + Math.random() * (big ? 9 : 6);
      d.style.cssText = `width:${sz}px;height:${sz}px;background:${cols[i % cols.length]}`; juice.append(d); ps.push({ d, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, r: Math.random() * 360 }); }
    const t0 = performance.now(); let last = t0;
    const step = n => { const dt = Math.min(.05, (n - last) / 1000), e = (n - t0) / 1000; last = n;
      ps.forEach(p => { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vx * dt; p.d.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r}deg) scale(${Math.max(0, 1 - e / .85)})`; });
      if (e < .85) requestAnimationFrame(step); else ps.forEach(p => p.d.remove()); };
    requestAnimationFrame(step); };
  const bubble = (x, y, text) => { const b = document.createElement("span"); b.className = "combo"; b.textContent = text; b.style.left = x + "px"; b.style.top = y + "px";
    document.body.append(b); setTimeout(() => b.remove(), 950); };
  document.addEventListener("pointerdown", e => {
    if (e.target.closest("button,input,label,a,output,[role],.fb,.sh,.note,.mini,.toast,.deck,.mode,.rnd,svg,h1,p")) return;
    const dark = document.documentElement.dataset.mode === "dark";
    for (const it of items) { if (dark !== it.el.classList.contains("d")) continue; const r = it.el.getBoundingClientRect(); if (!r.width) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) > r.width * .48) continue;
      const n = performance.now(); it.tb = n; it.hb = n; window.__moui && window.__moui.hit(it.inst);
      const c = window.__moui && window.__moui.clock(); let ok = false;
      if (c) { const sd = c.sd, ph = ((c.next - c.now) % sd + sd) % sd, off = Math.min(ph, sd - ph); ok = off < .07; }
      if (ok) { combo = n - lastOk < 2500 ? combo + 1 : 1; lastOk = n; } else combo = 0;
      burst(e.clientX, e.clientY, JUICE[it.k] || ["#fff"], ok);
      if (ok && combo >= 2) bubble(e.clientX, e.clientY - 24, `박자 딱 ×${combo}`); else if (ok) bubble(e.clientX, e.clientY - 24, "박자 딱");
      break; } });
  const frame = now => {
    const w = innerWidth, h = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    if (w !== W || h !== H) { W = w; H = h; cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr); }
    gl.viewport(0, 0, cvs.width, cvs.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const t = reduce.matches ? 0 : (now - t0) / 1000; if (!window.__skyGPU) skyPass(t, now);
    { const dark = document.documentElement.dataset.mode === "dark"; LIGHT.x = (dark ? .76 : .74) * W; LIGHT.y = (dark ? .1 : .07) * H;
      gl.useProgram(prog);
      if (dark) { gl.uniform3f(uLc, .78, .85, 1.); gl.uniform2f(uK, .42, .5); }   /* 달빛: 차갑고 은은하게 */
      else { gl.uniform3f(uLc, 1., .96, .86); gl.uniform2f(uK, .5, .7); } }     /* 햇빛: 따뜻하고 또렷하게 */
    gl.uniform2f(uV, W, H);
    // 재생을 누르면 잠깐 빠르게 돈다: 덤으로 도는 각을 매 프레임 쌓는다(덤 속도는 아래)
    KICK.ang = reduce.matches ? 0 : KICK.base + kickAng((now - KICK.at) / 1000);
    const setup = it => { const r = it.el.getBoundingClientRect(); if (!r.width) return false;
      // 박자 반응: 킥이면 모든 과일이 둥, 제 악기가 울리면 그 과일이 통통 튀며 살짝 갸웃, 손으로 두드리면 크게 출렁이며 한 바퀴
      const ev = (dt, d) => dt < 0 || dt > d || reduce.matches ? 0 : (1 - dt / d) ** 2;
      const kB = ev(now - it.kb, 180), hB = ev(now - it.hb, 300), tB = ev(now - it.tb, 520), bump = 1 + kB * .06 + hB * .12 + tB * .16 * Math.cos((now - it.tb) / 55);
      const sg = it.spin < 0 ? -1 : 1, m = it.m, a = (it.swing ? Math.sin(t * it.spin * 2.2 + it.ph + KICK.ang * .6) * .8 : t * it.spin + it.ph + sg * KICK.ang) + sg * (1 - ev(now - it.tb, 700)) * (now - it.tb < 700 ? Math.PI * 2 : 0);
      gl.uniformMatrix3fv(uR, false, rot(a, it.tilt + Math.sin(t * .5 + it.ph) * .12, Math.sin(t * .37 + it.ph) * .08 + hB * .22 * Math.sin((now - it.hb) / 45)));
      const fx = r.left + r.width / 2, fy = r.top + r.height / 2 - hB * r.height * .05; gl.uniform2f(uCt, fx, fy); gl.uniform1f(uS, r.width / 2 / m.r * bump);
      // 빛은 하늘의 해(밤에는 달) 쪽에서 온다: 과일에서 천체를 향한 화면 방향에 앞쪽 성분을 더한 빛 방향
      { const lx = LIGHT.x - fx, ly = fy - LIGHT.y, ln = Math.hypot(lx, ly) || 1, k = .78;
        const v = [lx / ln * k, ly / ln * k, .62], vl = Math.hypot(...v); gl.uniform3f(uL, v[0] / vl, v[1] / vl, v[2] / vl); }
      for (const [nm, b] of [["aP", m.p], ["aN", m.n], ["aC", m.c]]) { const l = L(nm); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); }
      return true; };
    gl.uniform1f(uG, 0);
    for (const it of items) if (setup(it)) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.m.i); gl.drawElements(gl.TRIANGLES, it.m.count, gl.UNSIGNED_SHORT, 0); }
    const glassy = items.filter(it => it.m.gi);
    if (glassy.length) { gl.uniform1f(uG, 1); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const it of glassy) if (setup(it)) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.m.gi); gl.drawElements(gl.TRIANGLES, it.m.gcount, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(uG, 0); }
    ["aP", "aN", "aC"].forEach(nm => gl.disableVertexAttribArray(L(nm)));
    if (!document.hidden) requestAnimationFrame(frame); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) requestAnimationFrame(frame); });
  requestAnimationFrame(frame);
}
}
