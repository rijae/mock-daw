{ const FK = "mini-beat-fold-v1"; let fold = {}; try { fold = JSON.parse(localStorage.getItem(FK) || "{}") || {}; } catch (e) {}
  const setF = (b, open) => { b.setAttribute("aria-expanded", open); b.setAttribute("aria-label", b.parentElement.querySelector("h2").textContent + (open ? " 접기" : " 펼치기")); const body = $(b.getAttribute("aria-controls")); body.classList.toggle("closed", !open); body.inert = !open; };
  document.documentElement.classList.add("no-anim");   // 처음 열 때는 움직임 없이 기억된 상태로
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("no-anim")));
  document.querySelectorAll(".fold").forEach(b => { setF(b, !fold[b.dataset.f]);
    b.addEventListener("click", () => { const open = b.getAttribute("aria-expanded") !== "true"; fold[b.dataset.f] = !open; setF(b, open); try { localStorage.setItem(FK, JSON.stringify(fold)); } catch (e) {} });
    // 제목 행 아무 곳이나 눌러도 접고 편다. 재생·템포·TAP 같은 조작 칸을 누를 때는 그대로 둔다
    b.parentElement.addEventListener("click", e => { if (e.target.closest(".fold, .transport, .mstat, button, input, label, a")) return; b.click(); }); }); }
