"use strict";

(() => {
  const DB_NAME = "one-life-jarvis-memory";
  const DB_VERSION = 1;
  const STORE = "messages";

  function ouvrir() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB indisponible"));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
          store.createIndex("createdAt", "createdAt", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Ouverture impossible"));
    });
  }

  async function transaction(mode, action) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result;
      try { result = action(store); } catch (error) { db.close(); reject(error); return; }
      tx.oncomplete = () => { db.close(); resolve(result?.result); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Transaction impossible")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Transaction annulée")); };
    });
  }

  async function ajouter(texte, utilisateur = false) {
    const record = { texte: String(texte), utilisateur: Boolean(utilisateur), createdAt: new Date().toISOString() };
    return transaction("readwrite", store => store.add(record));
  }

  async function lireRecents(limite = 100) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).index("createdAt").openCursor(null, "prev");
      const items = [];
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor && items.length < limite) {
          items.push(cursor.value);
          cursor.continue();
        } else {
          db.close();
          resolve(items.reverse());
        }
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Lecture impossible")); };
    });
  }

  async function rechercher(terme, limite = 30) {
    const db = await ouvrir();
    const cible = String(terme).toLocaleLowerCase("fr");
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).index("createdAt").openCursor(null, "prev");
      const items = [];
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || items.length >= limite) {
          db.close();
          resolve(items.reverse());
          return;
        }
        if (String(cursor.value.texte).toLocaleLowerCase("fr").includes(cible)) items.push(cursor.value);
        cursor.continue();
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Recherche impossible")); };
    });
  }

  async function compter() {
    return transaction("readonly", store => store.count());
  }

  async function importerAnciens(messages) {
    if (!Array.isArray(messages) || !messages.length) return 0;
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      messages.forEach(item => {
        if (item && typeof item.texte === "string") {
          store.add({
            texte: item.texte,
            utilisateur: Boolean(item.utilisateur),
            createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString()
          });
        }
      });
      tx.oncomplete = () => { db.close(); resolve(messages.length); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Migration impossible")); };
    });
  }

  async function effacer() {
    return transaction("readwrite", store => store.clear());
  }

  window.JarvisMemory = { ajouter, lireRecents, rechercher, compter, importerAnciens, effacer };
})();