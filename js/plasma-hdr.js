// 사이드체인 플라즈마(HDR, WebGPU): 킥에 베이스가 눌리는 순간, 다이얼의 베이스 칸(REESEBS·808BS·303BS) 안쪽에서
// 가는 전기 줄기(필라멘트)가 얽힌 빛 덩어리가 터져 칸 밖으로 번져 나간다. 확장 톤매핑으로 그려 HDR 화면에서는 심과 가장 밝은 줄기가
// 일반 흰색보다 더 밝게 빛난다. WebGPU가 없거나 실패하면 keys-dial.js의 SVG 플라즈마가 그대로 쓰인다
(async () => {
  try {
    if (!navigator.gpu || !window.__plasma) return;
    const svg = $("bps"), host = svg.parentElement;
    let adapter = await navigator.gpu.requestAdapter();
    if (!adapter) { await new Promise(r => setTimeout(r, 1500)); adapter = await navigator.gpu.requestAdapter(); }   // 막 열렸을 때 GPU가 늦게 준비되는 기기도 있어 한 번 더
    if (!adapter) return;
    const device = await adapter.requestDevice(), cvs = document.createElement("canvas"); cvs.className = "plzgpu"; cvs.setAttribute("aria-hidden", "true");
    const ctx = cvs.getContext("webgpu"); if (!ctx) return;
    const cfg = { device, format: "rgba16float", alphaMode: "premultiplied", colorSpace: "display-p3", toneMapping: { mode: "extended" } };
    let hdr = 1; try { ctx.configure(cfg); } catch (e) { delete cfg.toneMapping; ctx.configure(cfg); hdr = 0; }
    const code = `
struct U { size: vec2f, c: vec2f, ri: f32, ro: f32, span: f32, t: f32, age: f32, dur: f32, sel: f32, dark: f32, hdr: f32, px: f32, pad: vec2f };
@group(0) @binding(0) var<uniform> u: U;
const PI = 3.14159265;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.)); return vec4f(p[i], 0., 1.); }
fn h1(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn vn(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2f(1., 0.)), f.x), mix(h1(i + vec2f(0., 1.)), h1(i + vec2f(1., 1.)), f.x), f.y); }
fn fbm(p0: vec2f) -> f32 { var v = 0.; var a = .5; var p = p0; for (var k = 0; k < 5; k++) { v += a * vn(p); p = p * 2.03 + vec2f(13.1, 7.7); a *= .5; } return v; }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let q = pos.xy - u.c; let r = length(q);
  var ang = atan2(q.y, q.x); if (ang < 0.) { ang += 2. * PI; }
  let s = (ang - PI) / u.span; let i = floor(s);
  if (i < 0. || i > 2. || r < u.ri || r > u.ro) { return vec4f(0.); }
  let k = u.age / u.dur; if (k < 0. || k >= 1.) { return vec4f(0.); }
  // 칸 모양으로 자르기: 칸 사이 틈(0.012rad)과 안·바깥 둘레는 1.5px 부드럽게
  let fu = s - i; let side = min(fu, 1. - fu) * u.span * r;
  let mask = smoothstep(.012 * r, .012 * r + 1.5 * u.px, side) * smoothstep(0., 1.5 * u.px, r - u.ri) * smoothstep(0., 1.5 * u.px, u.ro - r);
  // 칸 안쪽(안 둘레 쪽 38%)의 한 점에서 터진다
  let am = PI + (i + .5) * u.span; let sz = u.ro - u.ri;
  let o = u.c + (u.ri + .38 * sz) * vec2f(cos(am), sin(am));
  let lp = (pos.xy - o) / sz; let d = length(lp);
  let ease = 1. - pow(1. - k, 3.); let fade = pow(1. - k, 1.4);
  // 이리저리 휘감긴 결(도메인 와핑) 위에 '능선 잡음'을 날카롭게 깎아 가는 전기 줄기를 만든다
  let w = vec2f(fbm(lp * 3.2 + vec2f(u.t * .9, i * 5.3)), fbm(lp * 3.2 + vec2f(-u.t * .7, 3.1 + i * 5.3)));
  let n = fbm(lp * 6. + w * 2.2 + vec2f(0., u.t * 1.1));
  let fil = pow(1. - abs(2. * n - 1.), 22.);
  let fil2 = pow(1. - abs(2. * fbm(lp * 13. + w * 3. - vec2f(u.t * 1.6, 0.)) - 1.), 34.);   // 더 가는 잔줄기
  let R = mix(.05, 1.55, ease); let dw = d + (w.x - .5) * .3;
  let shell = exp(-pow((dw - R) / (.03 + .08 * k), 2.));                                     // 번져 나가는 앞머리
  let inside = smoothstep(R, R * .15, dw);
  let core = exp(-d * d / (.005 + .035 * k)) * (1. - k);                                       // 하얗게 타는 심
  var e = core * 1.8 + shell * (.18 + 2.4 * fil + 1.2 * fil2) * fade + inside * (fil * 1.9 + fil2 * 1.5) * fade + inside * exp(-d * 3.) * .1 * fade;
  let spk = step(.992, h1(floor(pos.xy / (1.5 * u.px)) + floor(u.t * 40.))) * (fil + fil2) * inside * fade;   // 줄기 위에서 반짝 튀는 불티
  e += spk * 2.5;
  e *= select(.62, 1., abs(i - u.sel) < .5) * mask;                                           // 지금 고른 베이스 칸이 가장 밝다
  if (e < .002) { return vec4f(0.); }
  // 색: 옅은 곳은 자홍·보라, 짙어질수록 하늘색, 가장 센 곳은 흰빛
  var col = mix(vec3f(.86, .22, .92), vec3f(.48, .30, 1.), smoothstep(0., .3, e));
  col = mix(col, vec3f(.40, .93, 1.), smoothstep(.28, .8, e)); col = mix(col, vec3f(1.), smoothstep(.8, 1.7, e));
  let a = clamp(e, 0., 1.);
  // 미리 곱한 알파로: 보통은 그 색으로 덮고, 1을 넘는 만큼은 빛으로 더한다(HDR 화면에서는 흰색보다 밝게, 밤에는 더 환하게 더한다)
  let extra = col * max(0., e - 1.) * (.6 + u.hdr * 2.4) + col * e * u.dark * .55;
  return vec4f(col * a + extra, a);
}`;
    const mod = device.createShaderModule({ code });
    const pipe = device.createRenderPipeline({ layout: "auto", vertex: { module: mod, entryPoint: "vs" }, fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba16float" }] }, primitive: { topology: "triangle-list" } });
    const ub = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
    const arr = new Float32Array(16), t0 = performance.now();
    // 다이얼 위에 꼭 맞게 겹친다(다이얼 크기·자리가 바뀌면 따라간다). 화소는 기기 배율 2배까지만
    host.style.position = host.style.position || "relative"; host.append(cvs);
    let W = 0, H = 0, dpr = 1;
    const place = () => { const a = svg.getBoundingClientRect(), b = host.getBoundingClientRect(); W = a.width; H = a.height; dpr = Math.min(2, devicePixelRatio || 1);
      Object.assign(cvs.style, { left: a.left - b.left + "px", top: a.top - b.top + "px", width: W + "px", height: H + "px" });
      const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr)); if (cvs.width !== cw || cvs.height !== ch) { cvs.width = cw; cvs.height = ch; } };
    new ResizeObserver(place).observe(svg); place();
    let kickAt = -1e9, dur = .4, raf = 0, live = true;
    const draw = now => {
      const age = (now - kickAt) / 1000, k = W / 340 * dpr;   // 다이얼 그림 좌표(340×186)를 캔버스 화소로
      arr.set([cvs.width, cvs.height, CX * k, CY * k, RI * k, RO * k, span, (now - t0) / 1000, age, dur, ORDER.indexOf(bs.p), document.documentElement.dataset.mode === "dark" ? 1 : 0, hdr, dpr, 0, 0]);
      device.queue.writeBuffer(ub, 0, arr);
      const enc = device.createCommandEncoder(), pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
      pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.draw(3); pass.end(); device.queue.submit([enc.finish()]);
      return age < dur; };
    // 아끼기: 터진 뒤 사라질 때까지만 그린다(평소엔 GPU를 쉬게 둔다)
    const loop = now => { raf = 0; if (!live) return; const more = draw(now) || now < kickAt; if (more && !document.hidden) raf = requestAnimationFrame(loop); };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)"), svgPlasma = window.__plasma;
    window.__plasma = (delay, rel) => { if (!live) return svgPlasma(delay, rel); if (reduce.matches) return;
      kickAt = performance.now() + Math.max(0, delay); dur = Math.max(.32, Math.min(.75, rel * 1.9)); if (!raf) raf = requestAnimationFrame(loop); };
    document.documentElement.classList.add("plz-gpu");   // SVG 플라즈마는 숨긴다
    device.lost.then(() => { live = false; cvs.remove(); document.documentElement.classList.remove("plz-gpu"); });
  } catch (e) { console.warn("HDR plasma off", e); }
})();
