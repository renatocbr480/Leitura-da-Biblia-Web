"use strict";
/* Shell offline: a página abre sem internet (dados em cache no
   navegador + Bíblia indexada). Sincronização precisa de internet.
   Os scripts versionados (?v=12) e os do Firebase entram no cache já
   na instalação — sem isso, abrir offline depois da primeira visita
   caía em branco porque o index pede app.js?v=12 e o cache só tinha
   app.js sem versão, e o login nem carregava. */
const CACHE = "leitura-biblia-web-v13";
const SHELL = ["./", "./index.html", "./app.js?v=12", "./logic.js?v=12",
  "./manifest.webmanifest", "./icon.svg",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  /* Firebase/Drive/APIs: sempre rede (dados frescos, sem cache),
     menos os scripts do Firebase, que são shell. */
  const isFirebaseScript = url.hostname.endsWith("gstatic.com")
    && url.pathname.includes("/firebasejs/");
  if (url.origin !== self.location.origin && !isFirebaseScript) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put("./index.html", copy));
        return res;
      })
      .catch(() => caches.match("./index.html", { ignoreSearch: true })));
    return;
  }
  /* Shell da rede primeiro: quem já abriu pega a versão corrigida na
     hora; o cache só entra sem internet (ignorando o ?v=). */
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
