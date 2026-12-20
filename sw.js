"use strict";
/* Shell offline: a página abre sem internet (dados em cache no
   navegador + Bíblia indexada). Sincronização precisa de internet. */
const CACHE = "leitura-biblia-web-v2";
const SHELL = ["./", "./index.html", "./app.js", "./logic.js",
  "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  /* Firebase/Drive/APIs: sempre rede (dados frescos, sem cache) */
  if (url.origin !== self.location.origin
      && !url.hostname.endsWith("gstatic.com")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put("./index.html", copy));
        return res;
      })
      .catch(() => caches.match("./index.html")));
    return;
  }
  /* Shell da rede primeiro: quem já abriu pega a versão corrigida na
     hora; o cache só entra sem internet. */
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request)));
});
