/* 전역 로우패스: 드럼·건반·원샷 모든 소리가 스피커 직전에 이 필터 하나를 지난다(오디오 맥락마다 하나씩, 함께 움직인다) */
window.__gfs = []; window.__gLevel = 0;
window.__gout = c => { if (!c.__gf) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 20000; f.Q.value = .7; f.connect(c.destination); c.__gf = f; __gfs.push(f); } return c.__gf; };
window.__setUnder = L => { __gLevel = L; const fr = 20000 * Math.pow(240 / 20000, L);
  __gfs.forEach(f => { const t = f.context.currentTime; f.frequency.setTargetAtTime(fr, t, .035); f.Q.setTargetAtTime(.7 + L * 2.4, t, .06); }); };
