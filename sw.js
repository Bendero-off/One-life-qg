"use strict";

const CACHE_NAME = "one-life-qg-static-v26";
const RESSOURCES = [
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./js/memory.js",
  "./js/ai.js",
  "./js/daily-command.js",
  "./js/projects.js",
  "./manifest.webmanifest",
  "./assets/one-life-icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(RESSOURCES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(noms => Promise.all(
        noms
          .filter(nom => nom.startsWith("one-life-qg-") && nom !== CACHE_NAME)
          .map(nom => caches.delete(nom))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const requete = event.request;
  if (requete.method !== "GET") return;

  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;

  const dansPortee = url.href.startsWith(self.registration.scope);
  if (!dansPortee) return;

  if (requete.mode === "navigate") {
    event.respondWith(
      fetch(requete)
        .then(reponse => {
          if (reponse.ok) {
            const copie = reponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copie));
          }
          return reponse;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match("./index.html")) || Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(requete).then(copie => {
      if (copie) return copie;
      return fetch(requete).then(reponse => {
        if (reponse.ok) {
          const sauvegarde = reponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(requete, sauvegarde));
        }
        return reponse;
      });
    })
  );
});
