"use strict";

(() => {
  const KEY = "jarvis-ai-settings-v1";

  function lireConfig() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function enregistrerConfig() {
    const endpoint = document.querySelector("#ia-api-url")?.value.trim().replace(/\/+$/, "") || "";
    const token = document.querySelector("#ia-access-token")?.value.trim() || "";
    const active = Boolean(document.querySelector("#ia-externe-active")?.checked);
    const memory = Boolean(document.querySelector("#ia-memoire-autorisee")?.checked);
    const secondOpinion = Boolean(document.querySelector("#ia-second-avis")?.checked);
    localStorage.setItem(KEY, JSON.stringify({ endpoint, active, memory, secondOpinion }));
    if (token) sessionStorage.setItem("jarvis-ai-token", token);
    return { endpoint, token, active, memory, secondOpinion };
  }

  function afficherConfig() {
    const config = lireConfig();
    const url = document.querySelector("#ia-api-url");
    const active = document.querySelector("#ia-externe-active");
    const memory = document.querySelector("#ia-memoire-autorisee");
    const second = document.querySelector("#ia-second-avis");
    if (url) url.value = config.endpoint || "";
    if (active) active.checked = config.active === true;
    if (memory) memory.checked = config.memory === true;
    if (second) second.checked = config.secondOpinion === true;
  }

  function estConfigure() {
    const config = lireConfig();
    return config.active === true &&
      typeof config.endpoint === "string" &&
      /^https:\/\//i.test(config.endpoint) &&
      Boolean(sessionStorage.getItem("jarvis-ai-token"));
  }

  function motsCles(message) {
    return [...new Set(String(message).toLocaleLowerCase("fr")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter(mot => mot.length >= 4))].slice(0, 5);
  }

  async function chercherContexte(message) {
    const config = lireConfig();
    if (config.memory !== true || !window.JarvisMemory) return [];
    let resultats = [];
    if (window.JarvisMemory.rechercherPertinent) {
      resultats = await window.JarvisMemory.rechercherPertinent(motsCles(message), 6);
    } else {
      const mots = motsCles(message);
      const trouves = new Map();
      for (const mot of mots) {
        const liste = await window.JarvisMemory.rechercher(mot, 4);
        for (const item of liste) {
          const cle = item.id || item.texte;
          if (!trouves.has(cle)) trouves.set(cle, item);
        }
      }
      resultats = [...trouves.values()];
    }

    try {
      if (window.OneLifeProjects) {
        const projets = window.OneLifeProjects.lire().filter(item => item.status !== "archived");
        const termes = motsCles(message);
        const pertinents = projets.map(item => {
          const texte = [item.title, item.objective, item.nextStep].join(" ").toLocaleLowerCase("fr");
          const score = termes.reduce((total, mot) => total + (texte.includes(mot) ? 1 : 0), 0);
          return { item, score };
        }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
        for (const { item } of pertinents) {
          resultats.push({
            texte: "[PROJET " + item.status.toUpperCase() + "] " + item.title +
              (item.objective ? " — Objectif : " + item.objective : "") +
              (item.nextStep ? " — Prochaine étape : " + item.nextStep : "") +
              (item.dueDate ? " — Échéance : " + item.dueDate : ""),
            createdAt: item.updatedAt,
            source: "projet-suivi"
          });
        }
      }
      const memoires = await window.JarvisMemory.lireMemoires();
      const mots = motsCles(message);
      for (const item of memoires) {
        if (item.status === "archived" || item.status === "outdated") continue;
        const texte = item.value?.texte || item.value?.description || "";
        const cible = texte.toLocaleLowerCase("fr");
        if (texte && mots.some(mot => cible.includes(mot))) {
          resultats.push({ texte: (item.status === "to_verify" ? "[À VÉRIFIER] " : "") + texte, createdAt: item.updatedAt, source: "souvenir-structure", status: item.status || "active", category: item.category || "observation" });
        }
      }
    } catch (_) {}

    const uniques = new Map();
    for (const item of resultats) {
      const texte = String(item.texte || "").trim();
      if (texte && !uniques.has(texte)) uniques.set(texte, item);
    }
    return [...uniques.values()].slice(0, 8).map(item => ({
      kind: item.source || "historique",
      date: item.createdAt || "",
      text: String(item.texte || "").slice(0, 1200)
    }));
  }

  function demanderSecondAvis(message, config) {
    if (config.secondOpinion !== true) return false;
    return /\b(double avis|second avis|contre.?avis|vérifie|verifie|important|urgent|décision|decision|contrat|juridique|plainte|argent|budget|paiement|santé|sante|sécurité|securite|logement|travail|emploi|engagement|risque|contradiction)\b/i.test(message);
  }

  async function repondre(message) {
    const config = lireConfig();
    if (!estConfigure()) throw new Error("L’IA externe n’est pas configurée ou activée.");
    const memoryContext = await chercherContexte(message);
    const recent = window.JarvisMemory ? await window.JarvisMemory.lireConversationCourante(14).catch(() => []) : [];
    const history = recent.map(item => ({
      role: item.utilisateur ? "user" : "assistant",
      content: String(item.texte || "").slice(0, 1800)
    })).filter(item => item.content);
    const response = await fetch(config.endpoint + "/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + sessionStorage.getItem("jarvis-ai-token")
      },
      body: JSON.stringify({
        message,
        history,
        memory_context: memoryContext,
        request_second_opinion: demanderSecondAvis(message, config)
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Le serveur Jarvis a refusé la demande.");
    return data;
  }

  window.JarvisAI = {
    lireConfig,
    enregistrerConfig,
    afficherConfig,
    estConfigure,
    repondre
  };
})();
