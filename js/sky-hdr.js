// HDR 하늘(WebGPU): 확장 톤매핑(extended)으로 그리면 HDR 화면에서 해의 심·빛살·렌즈 플레어·달·별이 일반 흰색보다 밝게 빛나고,
// 하늘 그라데이션은 Display P3 색역으로 더 선명해진다. WebGPU가 없거나 실패하면 지금의 WebGL 하늘이 그대로 그린다
(async () => {
  try {
    if (!navigator.gpu) return;
    const cvs = document.querySelector(".skygpu"), adapter = await navigator.gpu.requestAdapter(); if (!adapter) return;
    const device = await adapter.requestDevice(), ctx = cvs.getContext("webgpu"); if (!ctx) return;
    const cfg = { device, format: "rgba16float", alphaMode: "premultiplied", colorSpace: "display-p3", toneMapping: { mode: "extended" } };
    try { ctx.configure(cfg); } catch (e) { delete cfg.toneMapping; ctx.configure(cfg); }
    const code = `
struct U { c: vec2f, s: vec2f, r: f32, t: f32, d: f32, m: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var mtex: texture_2d<f32>;
@group(0) @binding(2) var msmp: sampler;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.)); return vec4f(p[i], 0., 1.); }
fn hd(p: vec2f) -> f32 { let a = abs(p); return max(dot(a, vec2f(.5, .8660254)), a.x); }
fn h1(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn vn(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2f(1., 0.)), f.x), mix(h1(i + vec2f(0., 1.)), h1(i + vec2f(1., 1.)), f.x), f.y); }
fn fbm(p0: vec2f) -> f32 { var v = 0.; var a = .5; var p = p0; for (var k = 0; k < 5; k++) { v += a * vn(p); p = p * 2.03 + 17.; a *= .5; } return v; }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn grad4(v: f32, c0: vec3f, c1: vec3f, c2: vec3f, c3: vec3f, p1: f32, p2: f32) -> vec3f {
  if (v < p1) { return mix(c0, c1, v / p1); } if (v < p2) { return mix(c1, c2, (v - p1) / (p2 - p1)); } return mix(c2, c3, (v - p2) / (1. - p2)); }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let f = vec2f(pos.x, u.s.y - pos.y); let C = u.c; let q = f - C; let d = length(q); let R = u.r; let T = u.t; let D = u.d;
  let v = pos.y / u.s.y;
  if (u.m < .5) {
    let sky = grad4(v, vec3f(.0, .30, 1.), vec3f(.04, .55, 1.), vec3f(.36, .76, 1.), vec3f(.62, .88, 1.), .38, .72);   // 낮 하늘: 빨강·초록을 덜어 파랑의 순도를 높였다(더 쨍한 하늘색)
    let core = ss(R * .30, R * .12, d);
    let bloom = exp(-d / (R * .30)) * .95 + exp(-d / (R * 1.5)) * .5 + exp(-d / (R * 4.)) * .09;   // 먼 햇무리는 옅게: 하늘 전체가 뿌옇게 바래지 않도록
    // 빛살을 사진처럼: 조리개 날 7장의 회절 스파이크 14줄(긴·짧은 줄 번갈아, 폭 일정, 1/거리로 흐려짐, 바깥은 무지갯빛) + 가늘고 촘촘한 글레어 줄무늬
    let ang = atan2(q.y, q.x); let dv = q / max(d, .001);
    let sa = ang * 2.2282 + T * .0035; let si = floor(sa + .5); let pr = abs(sa - si) * .4488 * d;
    let lg = select(.55, 1., fract(si * .5) < .25); let wd = (1.1 + d * .0035) * D;
    let spike = exp(-pr * pr / (wd * wd)) * lg * (.88 + .12 * sin(T * .8 + si * 1.7)) * (R * 1.9 / (d + R * .35)) * exp(-d / (R * 8. * lg)) * ss(R * .1, R * .3, d);
    let g1 = vn(dv * 38. + vec2f(T * .02, 0.)); let g2 = vn(dv * 150. + vec2f(7., -T * .015));
    let streak = (g1 * g1 * g1 * .4 + g2 * g2 * g2 * g2 * .45) * exp(-d / (R * 1.1)) * ss(R * .12, R * .38, d);
    let fr = ss(R * .5, R * 2.5, d) * .22; let ph = d / (R * .9); let rc = vec3f(1.) + fr * vec3f(sin(ph), sin(ph + 2.1), sin(ph + 4.2));
    let ray = spike + streak; let rayc = rc * spike + vec3f(1., .98, .93) * streak;
    let dir = u.s * .5 - C; var gh = 0.; var ghc = vec3f(0.);
    for (var k = 0; k < 7; k++) { let fk = f32(k); let tk = .38 + fk * .27; var rk = R * (.22 + .30 * fract(fk * .618 + .2)); if (k == 4) { rk *= 1.9; }
      let pk = C + dir * tk; let w0 = f - pk; if (dot(w0, w0) > rk * rk * .39) { continue; }
      let an = .26 + fk * .4 + sin(T * .3 + fk) * .06; var w = f - pk; w = mat2x2f(cos(an), sin(an), -sin(an), cos(an)) * w; let hk = hd(w / rk);
      let br = .75 + .25 * sin(T * (.7 + fk * .13) + fk * 2.1);
      var fa = .13; var ra = .2; if (k == 4) { fa = .06; ra = .16; }
      let sh2 = (ss(.5, .46, hk) * fa * (.55 + .45 * ss(0., .5, hk)) + ss(.035, 0., abs(hk - .475)) * ra) * br;
      var col = vec3f(.6, 1., .9);
      if (k == 0) { col = vec3f(1., .85, .5); } else if (k == 1) { col = vec3f(.55, 1., .75); } else if (k == 2) { col = vec3f(.5, .85, 1.); }
      else if (k == 3) { col = vec3f(.8, .7, 1.); } else if (k == 4) { col = vec3f(.6, .95, 1.); } else if (k == 5) { col = vec3f(1., .75, .55); }
      gh += sh2; ghc += sh2 * col; }
    let warm = vec3f(1., .96, .86);
    // HDR: 해의 심은 일반 흰색의 4배, 빛살 2배, 심 가까운 빛무리도 흰색 위로 밝게
    let light = vec3f(1.) * core * 4. + warm * bloom * (1. - core) * (1. + 1.4 * exp(-d / (R * .5))) + rayc * 2. + ghc * 1.35;
    let a = clamp(core + bloom + ray + gh, 0., 1.);
    return vec4f(sky * (1. - a * .7) + light, 1.);
  }
  let sky = grad4(v, vec3f(.015, .11, .218), vec3f(.04, .235, .388), vec3f(.055, .334, .429), vec3f(.09, .33, .42), .45, .8);
  let m = q / R; let disk = ss(R, R - 1.5 * D, d); let o = C + vec2f(R * .40, R * .20); let cut = ss(R * .9, R * .9 - 2. * D, length(f - o)); let cres = disk;
  let mare = ss(.45, .7, fbm(m * 1.2 + 3.)); let crat = fbm(m * 5.5 + 9.); let pits = ss(.62, .74, vn(m * 11.)) * .12;
  let mu = sqrt(max(0., 1. - dot(m, m)));
  // NASA 달 사진의 표면: 화면 크기에 맞는 밉맵 단계에서 읽고, 명암선 쪽은 어둡게
  let lod = max(0., log2(512. / max(2. * R, 1.)));
  let ph = textureSampleLevel(mtex, msmp, vec2f(.5 + m.x * .5, .5 - m.y * .5), lod).r;
  let term = 1.;
  let tone = ph * 1.08 * term * (.85 + .15 * pow(mu, .4));
  let mc = vec3f(.96, .975, 1.) * tone;
  let glow = exp(-max(d - R, 0.) / (R * .7)) * .22 + exp(-max(d - R, 0.) / (R * 2.5)) * .08;
  let sc = floor(f / (26. * D)); let hs = h1(sc); let sp = (sc + .25 + .5 * vec2f(h1(sc + 3.), h1(sc + 9.))) * 26. * D; let sd = length(f - sp);
  let tw = .55 + .45 * sin(T * (1.2 + hs * 2.) + hs * 40.); let big = step(.985, hs);
  var star = step(.93, hs) * (ss(1.6 * D, 0., sd) + big * (ss(1.2 * D, 0., abs(f.x - sp.x)) + ss(1.2 * D, 0., abs(f.y - sp.y))) * exp(-sd / (7. * D))) * tw;
  star *= ss(u.s.y * .25, u.s.y * .75, f.y) * (1. - disk);
  let gc = vec3f(.8, .88, 1.);
  // HDR: 달은 흰색의 1.6배, 별은 2.4배로 반짝
  let light = mc * cres * 1.6 + gc * glow * (1. - cres) + vec3f(.9, .95, 1.) * star * 2.4;
  return vec4f(sky * (1. - cres) + light, 1.);
}`;
    const mod = device.createShaderModule({ code });
    const info = mod.getCompilationInfo ? await mod.getCompilationInfo() : null;
    if (info && info.messages.some(m => m.type === "error")) { console.warn("sky shader", info.messages.map(m => m.message).join(" | ")); return; }
    const pipe = device.createRenderPipeline({ layout: "auto", vertex: { module: mod, entryPoint: "vs" }, fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba16float" }] }, primitive: { topology: "triangle-list" } });
    const ub = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    // 달 사진을 512부터 1까지 밉맵으로 올린다(작게 그려져도 지글거리지 않게)
    const LV = 10, mtex = device.createTexture({ size: [512, 512], format: "rgba8unorm", mipLevelCount: LV, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    try { const img = new Image(); img.src = window.MOON_SRC; await img.decode();
      for (let l = 0; l < LV; l++) { const n = 512 >> l, c = document.createElement("canvas"); c.width = c.height = n; c.getContext("2d").drawImage(img, 0, 0, n, n);
        device.queue.copyExternalImageToTexture({ source: c }, { texture: mtex, mipLevel: l }, [n, n]); }
    } catch (e) { for (let l = 0; l < LV; l++) { const n = 512 >> l; device.queue.writeTexture({ texture: mtex, mipLevel: l }, new Uint8Array(n * n * 4).fill(190), { bytesPerRow: n * 4 }, [n, n]); } }
    const msmp = device.createSampler({ magFilter: "linear", minFilter: "linear", mipmapFilter: "linear" });
    const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: mtex.createView() }, { binding: 2, resource: msmp }] });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)"), t0 = performance.now(), arr = new Float32Array(8);
    cvs.classList.add("on"); window.__skyGPU = true;
    // 아끼기: 하늘은 부드럽고 천천히 변하니 기기 화소의 1.5배까지만, 초당 30번(동작 줄이기면 초당 4번)만 새로 그린다. 크기·테마가 바뀌면 바로
    let lastDraw = -1e9, lastKey = "";
    const frame = now => {
      const W = innerWidth, H = innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      const dark = document.documentElement.dataset.mode === "dark", mn = Math.min(W, H), key = cw + "x" + ch + dark;
      if (key === lastKey && now - lastDraw < (reduce.matches ? 250 : (now - (window.__sunKick || -1e9) < 260 ? 0 : 32))) { if (!document.hidden) requestAnimationFrame(frame); return; }
      lastKey = key; lastDraw = now;
      if (cvs.width !== cw || cvs.height !== ch) { cvs.width = cw; cvs.height = ch; }
      const cx = (dark ? .76 : .74) * W, cy = (dark ? .1 : .07) * H, r = (dark ? Math.max(48, mn * .16) : Math.max(110, mn * .3)) * (1 + .09 * Math.max(0, 1 - (performance.now() - (window.__sunKick || -1e9)) / 240) ** 2);
      arr.set([cx * dpr, (H - cy) * dpr, cw, ch, r * dpr, reduce.matches ? 0 : (now - t0) / 1000, dpr, dark ? 1 : 0]); device.queue.writeBuffer(ub, 0, arr);
      const enc = device.createCommandEncoder(), pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
      pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.draw(3); pass.end(); device.queue.submit([enc.finish()]);
      if (!document.hidden) requestAnimationFrame(frame); };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) requestAnimationFrame(frame); });
    device.lost.then(() => { window.__skyGPU = false; cvs.classList.remove("on"); });
    requestAnimationFrame(frame);
  } catch (e) { window.__skyGPU = false; console.warn("WebGPU sky off", e); }
})();
