/* 떠 있는 재생 막대와 되돌리기 알림: 원래 버튼들을 대신 눌러 주고, 원래 버튼의 상태를 그대로 비춘다 */
(() => { const $ = id => document.getElementById(id), mini = $("mini"), tr = document.querySelector(".transport");
  const play = $("play"), bpm = $("bpm"), tap = $("tap"), undo = $("undo"), mb = $("mbpm"), mv = $("mbpmv");
  if (!mini || !tr || !play) return;
  const sync = () => { const on = play.getAttribute("aria-pressed") === "true";
    $("mplay").setAttribute("aria-pressed", on); $("mplay").setAttribute("aria-label", on ? "정지" : "재생"); $("mpi").setAttribute("d", $("pi").getAttribute("d"));
    if (document.activeElement !== mb) mb.value = bpm.value; mv.textContent = bpm.value;
    $("mtapn").textContent = $("tapn").textContent; $("mtap").classList.toggle("n", tap.classList.contains("n")); $("mundo").disabled = undo.disabled; };
  new MutationObserver(sync).observe(play, { attributes: true }); new MutationObserver(sync).observe($("pi"), { attributes: true });
  new MutationObserver(sync).observe(tap, { attributes: true, subtree: true, childList: true, characterData: true });
  new MutationObserver(sync).observe(undo, { attributes: true }); new MutationObserver(sync).observe($("bpmv"), { childList: true, characterData: true, subtree: true });
  $("mplay").addEventListener("click", () => play.click());
  mb.addEventListener("input", () => { bpm.value = mb.value; bpm.dispatchEvent(new Event("input", { bubbles: true })); mv.textContent = mb.value; });
  $("mtap").addEventListener("pointerdown", e => { e.preventDefault(); tap.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })); });
  $("mtap").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); tap.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); } });
  $("mundo").addEventListener("click", () => undo.click());
  // 위쪽 재생 줄이 화면 위로 사라졌을 때만 보인다
  const show = v => { mini.classList.toggle("show", v); if (v) mini.removeAttribute("inert"); else mini.setAttribute("inert", ""); };
  new IntersectionObserver(([e]) => show(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 }).observe(tr);
  sync();
  // 모두 지우기 → 알림 "모두 지웠어요 · 되돌리기"(5초)
  const toast = $("toast"); let tt = 0;
  const hide = () => { toast.classList.remove("show"); clearTimeout(tt); };
  $("clear").addEventListener("click", () => { toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(hide, 5000); });
  $("toastu").addEventListener("click", () => { undo.click(); hide(); });
})();
