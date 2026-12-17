/* 뚜껑 필터(맥북): 화면 뚜껑을 '문턱'보다 더 접을수록 물이 차오르고 전역 로우패스가 닫힌다(왼쪽을 꾹 눌렀을 때와 같은 효과).
   맥북(2019년 16인치 프로 이후, 애플 실리콘 에어·프로)의 경첩에 있는 뚜껑 각도 센서를 WebHID로 읽는다. 그래서 Chrome·Edge에서만 된다.
   - 켤 때의 각도가 기준이다. 그보다 더 열면 기준이 따라 올라간다
   - 기준에서 DEAD도까지는 아무 일 없고(문턱), 거기서 SPAN도 더 접으면 물이 가득 찬다
   - 한 번 허락하면 다음부터는 열 때 묻지 않고 단추만 누르면 된다 */
(() => {
  const btn = document.getElementById("lidBtn");
  if (!btn || !navigator.hid || !window.__tideExt) return;
  const mac = /mac/i.test(navigator.userAgentData?.platform || navigator.platform || "") && navigator.maxTouchPoints < 2;
  if (!mac) return;
  btn.hidden = false;
  const DEAD = 8, SPAN = 45;
  const F = [{ vendorId: 0x05ac, productId: 0x8104, usagePage: 0x0020, usage: 0x008a }];
  const tx = btn.querySelector(".tx");
  let dev = null, on = false, ref = null, ang = null, lastIn = 0, poll = 0;
  const label = (s) => { tx.textContent = s; };
  const feed = a => { if (!(a >= 0 && a <= 360)) return; ang = a;
    if (!on) return;
    if (ref === null || a > ref) ref = a;
    const v = Math.max(0, Math.min(1, (ref - DEAD - a) / SPAN));
    window.__tideExt(v > 0 ? .12 + v * .88 : 0);
    label("뚜껑 " + Math.round(a) + "°"); };
  const onIn = e => { lastIn = performance.now(); if (e.data.byteLength >= 2) feed(e.data.getUint16(0, true)); };
  // 입력 보고가 오지 않는 기기도 있어서, 조용하면 특징 보고(ID 1)를 직접 읽는다(앞 1바이트는 보고 ID)
  const tick = async () => { if (!on || !dev?.opened) return;
    if (performance.now() - lastIn > 400) try { const d = await dev.receiveFeatureReport(1); if (d.byteLength >= 3) feed(d.getUint16(1, true)); else if (d.byteLength >= 2) feed(d.getUint16(0, true)); } catch (e) {} };
  const open = async d => { dev = d; if (!dev.opened) await dev.open(); dev.addEventListener("inputreport", onIn); };
  const start = async () => {
    try {
      if (!dev) { const got = (await navigator.hid.getDevices()).find(d => d.vendorId === 0x05ac && d.productId === 0x8104)
          || (await navigator.hid.requestDevice({ filters: F }))[0];
        if (!got) { label("센서를 못 골랐어요"); setTimeout(() => !on && label("뚜껑 필터"), 2200); return; }
        await open(got); }
      on = true; ref = null; btn.setAttribute("aria-pressed", "true"); label("뚜껑 …");
      if (ang !== null) feed(ang);
      clearInterval(poll); poll = setInterval(tick, 80); tick();
    } catch (e) { dev = null; label("이 맥에선 못 읽어요"); setTimeout(() => !on && label("뚜껑 필터"), 2600); }
  };
  const stop = () => { on = false; clearInterval(poll); window.__tideExt(0); btn.setAttribute("aria-pressed", "false"); label("뚜껑 필터"); };
  btn.addEventListener("click", () => on ? stop() : start());
  navigator.hid.addEventListener("disconnect", e => { if (e.device === dev) { dev = null; stop(); } });
  window.__lid = { feed, state: () => ({ on, ref, ang }) };   // 확인용
})();
