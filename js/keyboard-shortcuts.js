document.addEventListener("keydown", e => { if (e.code === "Space" && !e.target.closest("button,input")) { e.preventDefault(); $("play").click(); } });
