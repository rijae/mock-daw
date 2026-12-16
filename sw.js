// 모의DAW 오프라인 캐시: 처음 연 뒤에는 인터넷 없이도 열린다. 새 버전을 올리면 VERSION만 바꾸면 된다
const VERSION = "moui-daw-v1";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 페이지는 인터넷이 되면 새로 받고(바로 최신), 안 되면 저장본으로. 나머지는 저장본 먼저
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  if (req.mode === "navigate") { e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put("./index.html", cp)); return r; }).catch(() => caches.match("./index.html"))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
