/* 넓은 화면(노트북·데스크톱): 드럼과 건반·원샷을 두 기둥으로 나란히 놓는다.
   기둥 상자는 늘 만들어 두되, 좁은 화면에서는 display:contents라 없는 것처럼 지금 차례 그대로 위아래로 쌓인다(15-desktop.css) */
(() => {
  const wrap = document.querySelector(".wrap"), dsh = $("drum-body").previousElementSibling, keys = document.querySelector("section.bass:not(.shot)"), shot = document.querySelector("section.shot");
  if (wrap && dsh && keys && shot) {
    const a = document.createElement("div"), b = document.createElement("div"); a.className = "col col-a"; b.className = "col col-b";
    dsh.before(a); a.append(dsh, $("drum-body")); keys.before(b); b.append(keys, shot);
  }
  // 단축키 안내: 머리말의 단추나 ? 키로 열고, Esc나 바깥을 누르면 닫는다
  const btn = $("kbdHelp"), card = $("kbdCard");
  const show = on => { card.hidden = !on; btn.setAttribute("aria-expanded", on); };
  btn.addEventListener("click", e => { e.stopPropagation(); show(card.hidden); });
  document.addEventListener("click", e => { if (!card.hidden && !card.contains(e.target)) show(false); });
  document.addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input,textarea")) return;
    if (e.key === "?") { e.preventDefault(); show(card.hidden); }
    else if (e.key === "Escape" && !card.hidden) show(false); });
})();
