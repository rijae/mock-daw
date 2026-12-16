window.addEventListener("hashchange", () => { if (fromHash()) { remember(); paint(); } });
paint();
