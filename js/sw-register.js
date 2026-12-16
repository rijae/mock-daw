/* 홈 화면에 설치한 뒤에는 인터넷 없이도 열리게: 처음 연 뒤 파일을 기기에 저장해 둔다 */
if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
