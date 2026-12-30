"use strict";

(() => {
  const DB_NAME = "one-life-jarvis-memory";
  const DB_VERSION = 2;
  const STORE = "messages";
  const MEMORIES = "memories";
  const IMPORTS = "imports";

  function ouvrir() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB indisponible"));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
          store.createIndex("createdAt", "createdAt", { unique: false });
        }
        if (!db.objectStoreNames.contains(MEMORIES)) db.createObjectStore(MEMORIES, { keyPath: "key" });
        if (!db.objectStoreNames.contains(IMPORTS)) db.createObjectStore(IMPORTS, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Ouverture impossible"));
    });
  }

  async function ajouter(texte, utilisateur = false, details = {}) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const request = tx.objectStore(STORE).add({
        texte: String(texte), utilisateur: Boolean(utilisateur),
        createdAt: details.createdAt || new Date().toISOString(),
        source: details.source || "jarvis",
        conversation: details.conversation || "jarvis-live"
      });
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Enregistrement impossible")); };
    });
  }

  async function lireRecents(limite = 100) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).index("createdAt").openCursor(null, "prev");
      const items = [];
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor && items.length < limite) { items.push(cursor.value); cursor.continue(); }
        else { db.close(); resolve(items.reverse()); }
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Lecture impossible")); };
    });
  }

  async function lireConversationCourante(limite = 14) {
    const db = await ouvrir();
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
        const item = cursor.value;
        if (!item.conversation || item.conversation === "jarvis-live") items.push(item);
        cursor.continue();
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Lecture de la conversation courante impossible")); };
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
        if (!cursor || items.length >= limite) { db.close(); resolve(items.reverse()); return; }
        if (String(cursor.value.texte).toLocaleLowerCase("fr").includes(cible)) items.push(cursor.value);
        cursor.continue();
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Recherche impossible")); };
    });
  }

  function normaliserRecherche(texte) {
    return String(texte || "").toLocaleLowerCase("fr")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  async function rechercherPertinent(termes, limite = 8) {
    const requete = Array.isArray(termes) ? termes.join(" ") : String(termes || "");
    const mots = [...new Set(normaliserRecherche(requete).split(/\s+/).filter(mot => mot.length >= 3))];
    if (!mots.length) return [];
    const phrase = normaliserRecherche(requete);
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).openCursor();
      const candidats = [];
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const item = cursor.value;
          const contenu = normaliserRecherche(item.texte);
          let score = 0;
          for (const mot of mots) {
            if (contenu.includes(mot)) score += mot.length >= 7 ? 3 : 2;
          }
          if (phrase.length >= 8 && contenu.includes(phrase)) score += 8;
          if (item.utilisateur) score += 1;
          if (score > 0) {
            const ageJours = Math.max(0, (Date.now() - Date.parse(item.createdAt || 0)) / 86400000);
            score += Math.max(0, 1.5 - ageJours / 365);
            candidats.push({ item, score });
          }
          cursor.continue();
          return;
        }
        db.close();
        candidats.sort((a, b) => b.score - a.score ||
          String(b.item.createdAt || "").localeCompare(String(a.item.createdAt || "")));
        resolve(candidats.slice(0, Math.max(1, Math.min(20, Number(limite) || 8))).map(entry => entry.item));
      };
      request.onerror = () => { db.close(); reject(request.error || new Error("Recherche pertinente impossible")); };
    });
  }

  async function compter() {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).count();
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); reject(request.error); };
    });
  }

  async function importerAnciens(messages) {
    if (!Array.isArray(messages) || !messages.length) return 0;
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      messages.forEach(item => {
        if (item && typeof item.texte === "string") store.add({
          texte: item.texte, utilisateur: Boolean(item.utilisateur),
          createdAt: item.createdAt || new Date().toISOString(), source: "ancienne-memoire"
        });
      });
      tx.oncomplete = () => { db.close(); resolve(messages.length); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Migration impossible")); };
    });
  }

  function texteMessage(message) {
    const parts = message?.content?.parts;
    if (Array.isArray(parts)) return parts.map(part => typeof part === "string" ? part : (part?.text || "")).filter(Boolean).join("\n");
    if (typeof message?.content?.text === "string") return message.content.text;
    return "";
  }

  async function importerExportChatGPT(donnees) {
    const conversations = Array.isArray(donnees) ? donnees : donnees?.conversations;
    if (!Array.isArray(conversations)) throw new Error("Format attendu : conversations.json.");
    const db = await ouvrir();
    let messagesAjoutes = 0;
    let conversationsImportees = 0;
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE, IMPORTS], "readwrite");
      const store = tx.objectStore(STORE);
      const imports = tx.objectStore(IMPORTS);
      const dejaImportees = imports.getAllKeys();
      dejaImportees.onsuccess = () => {
        const ids = new Set(dejaImportees.result);
        for (const conversation of conversations) {
          const conversationId = String(conversation?.id || conversation?.conversation_id || "");
          if (!conversationId || ids.has(conversationId)) continue;
          const mapping = conversation?.mapping || {};
          const items = Object.values(mapping).map(node => node?.message).filter(Boolean)
            .filter(message => ["user", "assistant"].includes(message?.author?.role))
            .map(message => ({
              id: message.id || "",
              text: texteMessage(message),
              role: message.author.role,
              time: Number(message.create_time || 0)
            }))
            .filter(item => item.text.trim())
            .sort((a, b) => a.time - b.time);
          for (const item of items) {
            store.add({
              texte: item.text,
              utilisateur: item.role === "user",
              createdAt: item.time ? new Date(item.time * 1000).toISOString() : new Date().toISOString(),
              source: "export-chatgpt",
              conversation: conversationId,
              conversationTitle: String(conversation.title || "Conversation importée"),
              externalMessageId: item.id
            });
            messagesAjoutes++;
          }
          imports.put({ id: conversationId, importedAt: new Date().toISOString(), count: items.length });
          ids.add(conversationId);
          conversationsImportees++;
        }
      };
      tx.oncomplete = () => { db.close(); resolve({ conversations: conversationsImportees, messages: messagesAjoutes }); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Import interrompu")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Import annulé")); };
    });
  }

  async function importerMemoires(donnees) {
    if (donnees?.format !== "one-life-jarvis-memory" || !Array.isArray(donnees.memories)) {
      throw new Error("Format de mémoire Jarvis non reconnu.");
    }
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORIES, "readwrite");
      const store = tx.objectStore(MEMORIES);
      let count = 0;
      for (const item of donnees.memories) {
        if (!item || typeof item.key !== "string" || !item.key.trim() || !item.value) continue;
        store.put({
          ...item,
          key: item.key,
          value: item.value,
          category: CATEGORIES_MEMOIRE.includes(item.category) ? item.category : "observation",
          status: STATUTS_MEMOIRE.includes(item.status) ? item.status : "active",
          confidence: Number.isFinite(item.confidence) ? Math.max(0, Math.min(1, item.confidence)) : 0.7,
          createdAt: item.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          source: "memory-pack"
        });
        count++;
      }
      tx.oncomplete = () => { db.close(); resolve(count); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Import mémoire impossible")); };
    });
  }

  const CATEGORIES_MEMOIRE = ["profil", "preference", "objectif", "projet", "decision", "observation"];
  const STATUTS_MEMOIRE = ["active", "to_verify", "outdated", "archived"];

  async function enregistrerMemoire(key, value, metadata = {}) {
    if (typeof key !== "string" || !key.trim()) throw new Error("Clé de mémoire invalide.");
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORIES, "readwrite");
      const store = tx.objectStore(MEMORIES);
      const request = store.get(key);
      request.onsuccess = () => {
        const precedent = request.result || {};
        const now = new Date().toISOString();
        const category = CATEGORIES_MEMOIRE.includes(metadata.category) ? metadata.category : (precedent.category || "observation");
        const status = STATUTS_MEMOIRE.includes(metadata.status) ? metadata.status : (precedent.status || "active");
        store.put({ ...precedent, ...metadata, key, value, category, status,
          confidence: Number.isFinite(metadata.confidence) ? Math.max(0, Math.min(1, metadata.confidence)) : (precedent.confidence ?? 0.7),
          createdAt: precedent.createdAt || now, updatedAt: now,
          confirmedAt: status === "active" && metadata.confirmed === true ? now : (precedent.confirmedAt || null),
          source: metadata.source || precedent.source || "jarvis-local" });
      };
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Enregistrement mémoire impossible")); };
    });
  }

  async function mettreAJourMemoire(key, changes = {}) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORIES, "readwrite");
      const store = tx.objectStore(MEMORIES);
      const request = store.get(key);
      request.onsuccess = () => {
        if (!request.result) return;
        const item = request.result;
        const status = STATUTS_MEMOIRE.includes(changes.status) ? changes.status : item.status || "active";
        store.put({ ...item, ...changes, key, status,
          confidence: Number.isFinite(changes.confidence) ? Math.max(0, Math.min(1, changes.confidence)) : item.confidence,
          updatedAt: new Date().toISOString(),
          confirmedAt: changes.confirmed === true ? new Date().toISOString() : item.confirmedAt || null });
      };
      tx.oncomplete = () => { db.close(); resolve(Boolean(request.result)); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Mise à jour mémoire impossible")); };
    });
  }

  async function supprimerMemoire(key) {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORIES, "readwrite");
      tx.objectStore(MEMORIES).delete(key);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Suppression mémoire impossible")); };
    });
  }

  async function lireMemoires() {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEMORIES, "readonly");
      const request = tx.objectStore(MEMORIES).getAll();
      request.onsuccess = () => { db.close(); resolve(request.result || []); };
      request.onerror = () => { db.close(); reject(request.error); };
    });
  }

  async function creerDebrief() {
    const db = await ouvrir();
    const [messages, memoires] = await Promise.all([
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const request = tx.objectStore(STORE).index("createdAt").openCursor(null, "prev");
        const items = [];
        request.onsuccess = () => {
          const cursor = request.result;
          if (cursor && items.length < 200) { items.push(cursor.value); cursor.continue(); }
          else resolve(items.reverse());
        };
        request.onerror = () => reject(request.error || new Error("Lecture de l’historique impossible"));
      }),
      new Promise((resolve, reject) => {
        const tx = db.transaction(MEMORIES, "readonly");
        const request = tx.objectStore(MEMORIES).getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error || new Error("Lecture des souvenirs impossible"));
      })
    ]);
    db.close();
    return {
      format: "one-life-jarvis-bridge",
      version: 1,
      exportedAt: new Date().toISOString(),
      purpose: "Débrief privé à transmettre à ChatGPT pour reprendre le fil du travail avec l’utilisateur.",
      rules: [
        "Distinguer les faits datés, les décisions, les hypothèses et les interprétations.",
        "Ne jamais présenter une hypothèse comme un souvenir certain.",
        "Ne pas envoyer ce fichier à un dépôt public."
      ],
      messages,
      memories: memoires
    };
  }

  async function importerDebrief(donnees) {
    if (donnees?.format !== "one-life-jarvis-bridge" || donnees.version !== 1 ||
        !Array.isArray(donnees.messages) || !Array.isArray(donnees.memories)) {
      throw new Error("Fichier de transmission Jarvis non reconnu.");
    }
    const importId = "bridge-" + String(donnees.exportedAt || "unknown");
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE, MEMORIES, IMPORTS], "readwrite");
      const imports = tx.objectStore(IMPORTS);
      const check = imports.get(importId);
      let addedMessages = 0;
      let addedMemories = 0;
      check.onsuccess = () => {
        if (check.result) return;
        const store = tx.objectStore(STORE);
        for (const item of donnees.messages) {
          if (!item || typeof item.texte !== "string" || !item.texte.trim()) continue;
          store.add({
            texte: item.texte,
            utilisateur: Boolean(item.utilisateur),
            createdAt: item.createdAt || new Date().toISOString(),
            source: "jarvis-bridge",
            conversation: "bridge-" + importId
          });
          addedMessages++;
        }
        const memoryStore = tx.objectStore(MEMORIES);
        for (const item of donnees.memories) {
          if (!item || typeof item.key !== "string" || !item.value) continue;
          memoryStore.put({
            ...item,
            category: CATEGORIES_MEMOIRE.includes(item.category) ? item.category : "observation",
            status: STATUTS_MEMOIRE.includes(item.status) ? item.status : "active",
            confidence: Number.isFinite(item.confidence) ? Math.max(0, Math.min(1, item.confidence)) : 0.7,
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            source: "jarvis-bridge"
          });
          addedMemories++;
        }
        imports.put({ id: importId, importedAt: new Date().toISOString(), count: addedMessages });
      };
      tx.oncomplete = () => { db.close(); resolve({ messages: addedMessages, memories: addedMemories }); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Import du débrief impossible")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Import du débrief annulé")); };
    });
  }

  async function effacer() {
    const db = await ouvrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE, MEMORIES, IMPORTS], "readwrite");
      tx.objectStore(STORE).clear();
      tx.objectStore(MEMORIES).clear();
      tx.objectStore(IMPORTS).clear();
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  window.JarvisMemory = { ajouter, lireRecents, lireConversationCourante, rechercher, rechercherPertinent, compter, importerAnciens, importerExportChatGPT, importerMemoires, enregistrerMemoire, mettreAJourMemoire, supprimerMemoire, lireMemoires, creerDebrief, importerDebrief, effacer };
})();