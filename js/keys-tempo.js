const hits = [];
let lastEst = 0;
const estimate = () => {
  const now = performance.now() / 1000, on = hits.filter(x => now - x < 6);
  if (on.length < 6) return { why: "건반을 일정하게 6번 이상 쳐 주세요" };
  const iois = on.slice(1).map((x, i) => x - on[i]).filter(d => d >= 0.12 && d <= 1.5);
  if (iois.length < 5) return { why: "간격이 너무 짧거나 길어요" };
  const sorted = [...iois].sort((a, b) => a - b), unit0 = sorted[Math.floor(sorted.length * 0.25)];   // 가장 짧은 축의 간격을 한 박 조각으로 본다
  const ks = iois.map(d => Math.max(1, Math.round(d / unit0))), unit = iois.reduce((a, b) => a + b, 0) / ks.reduce((a, b) => a + b, 0);
  const err = iois.reduce((a, d, i) => a + Math.abs(d - ks[i] * unit), 0) / iois.length / unit;
  if (err > 0.14) return { why: "리듬이 고르지 않아 아직 추정할 수 없어요" };
  const cands = [0.25, 0.5, 1, 2].map(m => 60 / unit * m).filter(b => b >= 60 && b <= 180);   // 그 조각이 16분·8분·4분·2분음표 중 무엇인지: 지금 템포에 가장 가까운 쪽
  if (!cands.length) return { why: "템포 범위(60~180) 밖이에요" };
  const bpmEst = Math.round(cands.reduce((a, b) => (Math.abs(b - st.bpm) < Math.abs(a - st.bpm) ? b : a)));
  return { bpm: bpmEst };
};
const tstat = $("tstat");
const applyTempo = v => { st.bpm = Math.min(180, Math.max(60, v)); bpm.value = st.bpm; bpmv.textContent = st.bpm; save(); changed(); if (meta) meta(); };
const onset = () => { hits.push(performance.now() / 1000); if (hits.length > 32) hits.shift();
  if (!bs.auto) return; const r = estimate(); if (!r.bpm) return;
  if (Math.abs(r.bpm - lastEst) <= 2 && Math.abs(r.bpm - st.bpm) > 1) { applyTempo(r.bpm); tstat.textContent = "자동으로 " + r.bpm + " BPM에 맞췄어요"; }   // 두 번 연속 비슷하게 나와야 바꾼다
  else if (Math.abs(r.bpm - st.bpm) <= 1) tstat.textContent = "지금 템포 " + st.bpm + " BPM과 맞아요";
  lastEst = r.bpm; };
const autoT = $("autoT");
autoT.checked = !!bs.auto;
autoT.addEventListener("change", () => { bs.auto = autoT.checked; lastEst = 0; bsave(); tstat.textContent = bs.auto ? "건반 리듬을 듣고 있어요" : "건반을 일정하게 6번 이상 치면 드럼 템포를 추정해요"; });
bpaint();
