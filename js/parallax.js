/* 스크롤 시차: 가까운 풀밭은 조금, 카메라 앞 물방울은 더 많이 위로 밀린다(최대 18px / 60px) */
(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const r = document.documentElement; let q = 0;
  addEventListener("scroll", () => { if (q) return; q = requestAnimationFrame(() => { q = 0; const y = scrollY;
    r.style.setProperty("--pg", -Math.min(18, y * .012) + "px"); r.style.setProperty("--pd", -Math.min(60, y * .04) + "px"); }); }, { passive: true }); })();
