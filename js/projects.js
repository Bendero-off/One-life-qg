"use strict";

(() => {
  const KEY = "one-life-qg-projects-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const now = () => new Date().toISOString();
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : "p-" + Date.now() + "-" + Math.random().toString(36).slice(2));
  const statuses = ["active", "paused", "completed", "archived"];

  function normaliser(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const title = String(item.title || "").trim().slice(0, 120);
    if (!title) return null;
    const status = statuses.includes(item.status) ? item.status : "active";
    return {
      id: String(item.id || id()),
      title,
      objective: String(item.objective || "").slice(0, 800),
      nextStep: String(item.nextStep || "").slice(0, 500),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate || "")) ? item.dueDate : "",
      status,
      createdAt: item.createdAt || now(),
      updatedAt: item.updatedAt || now(),
      history: (Array.isArray(item.history) ? item.history : []).slice(-40).map(entry => ({
        at: String(entry.at || now()),
        action: String(entry.action || "Mise à jour").slice(0, 160)
      }))
    };
  }

  function lire() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "[]");
      return (Array.isArray(data) ? data : []).map(normaliser).filter(Boolean);
    } catch (_) { return []; }
  }

  function ecrire(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); return true; }
    catch (_) { return false; }
  }

  function creer(data) {
    const item = normaliser({ ...data, id: id(), createdAt: now(), updatedAt: now(), history: [{ at: now(), action: "Projet créé" }] });
    if (!item) throw new Error("Le titre du projet est obligatoire.");
    const items = lire();
    items.unshift(item);
    if (!ecrire(items)) throw new Error("Stockage local indisponible.");
    afficher();
    return item;
  }

  function modifier(projectId, changes, action = "Projet mis à jour") {
    const items = lire();
    const index = items.findIndex(item => item.id === projectId);
    if (index < 0) throw new Error("Projet introuvable.");
    const updated = normaliser({ ...items[index], ...changes, id: items[index].id, updatedAt: now(),
      history: [...items[index].history, { at: now(), action }].slice(-40) });
    items[index] = updated;
    if (!ecrire(items)) throw new Error("Stockage local indisponible.");
    afficher();
    return updated;
  }

  function supprimer(projectId) {
    const items = lire().filter(item => item.id !== projectId);
    if (!ecrire(items)) throw new Error("Stockage local indisponible.");
    afficher();
  }

  function exporter() { return lire(); }

  function importer(data, remplacer = false) {
    if (!Array.isArray(data)) throw new Error("Liste de projets invalide.");
    const incoming = data.map(normaliser).filter(Boolean);
    const current = remplacer ? [] : lire();
    const ids = new Set(current.map(item => item.id));
    for (const item of incoming) {
      if (ids.has(item.id)) item.id = id();
      ids.add(item.id);
      current.push(item);
    }
    if (!ecrire(current)) throw new Error("Import impossible : stockage local indisponible.");
    afficher();
    return incoming.length;
  }

  function afficher() {
    const host = $("#liste-projets");
    const count = $("#compteur-projets");
    if (!host) return;
    const items = lire().filter(item => item.status !== "archived");
    if (count) count.textContent = items.length + " projet(s) suivi(s)";
    host.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "field-hint";
      empty.textContent = "Aucun projet suivi pour le moment. Ajoute un projet et Jarvis gardera son objectif, sa prochaine étape et son évolution.";
      host.append(empty);
      return;
    }
    for (const item of items) {
      const card = document.createElement("article");
      card.className = "project-card";
      const head = document.createElement("div");
      head.className = "project-card-heading";
      const title = document.createElement("h3");
      title.textContent = item.title;
      const status = document.createElement("span");
      status.className = "project-status";
      status.textContent = ({ active: "En cours", paused: "En pause", completed: "Terminé", archived: "Archivé" })[item.status];
      head.append(title, status);
      card.append(head);
      if (item.objective) {
        const objective = document.createElement("p");
        objective.textContent = item.objective;
        card.append(objective);
      }
      const next = document.createElement("p");
      next.className = "project-next-step";
      next.textContent = item.nextStep ? "Prochaine étape : " + item.nextStep : "Prochaine étape à définir.";
      card.append(next);
      if (item.dueDate) {
        const due = document.createElement("p");
        due.className = "field-hint";
        due.textContent = "Échéance : " + new Intl.DateTimeFormat("fr-FR").format(new Date(item.dueDate + "T12:00:00"));
        card.append(due);
      }
      const actions = document.createElement("div");
      actions.className = "project-actions";
      for (const [label, action] of [["Modifier", "edit"], [item.status === "paused" ? "Reprendre" : "Mettre en pause", "toggle"], [item.status === "completed" ? "Réouvrir" : "Terminer", "complete"], ["Archiver", "archive"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-secondary button-small";
        button.textContent = label;
        button.dataset.projectAction = action;
        button.dataset.projectId = item.id;
        actions.append(button);
      }
      card.append(actions);
      host.append(card);
    }
  }

  function init() {
    $("#formulaire-projet")?.addEventListener("submit", event => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form).entries());
      try {
        creer(data);
        form.reset();
        $("#etat-projets").textContent = "Projet enregistré sur cet appareil.";
      } catch (error) { $("#etat-projets").textContent = error.message; }
    });
    $("#liste-projets")?.addEventListener("click", event => {
      const button = event.target.closest("[data-project-action]");
      if (!button) return;
      const item = lire().find(project => project.id === button.dataset.projectId);
      if (!item) return;
      const action = button.dataset.projectAction;
      try {
        if (action === "edit") {
          const title = prompt("Nom du projet :", item.title);
          if (title === null) return;
          const objective = prompt("Objectif :", item.objective);
          if (objective === null) return;
          const nextStep = prompt("Prochaine étape concrète :", item.nextStep);
          if (nextStep === null) return;
          const dueDate = prompt("Échéance (AAAA-MM-JJ, facultatif) :", item.dueDate);
          if (dueDate === null) return;
          modifier(item.id, { title, objective, nextStep, dueDate }, "Objectif ou prochaine étape modifiés");
        } else if (action === "toggle") modifier(item.id, { status: item.status === "paused" ? "active" : "paused" }, item.status === "paused" ? "Projet repris" : "Projet mis en pause");
        else if (action === "complete") modifier(item.id, { status: item.status === "completed" ? "active" : "completed" }, item.status === "completed" ? "Projet rouvert" : "Projet terminé");
        else if (action === "archive" && confirm("Archiver ce projet ? Son historique sera conservé.")) modifier(item.id, { status: "archived" }, "Projet archivé");
        afficher();
      } catch (error) { $("#etat-projets").textContent = error.message; }
    });
    afficher();
  }

  window.OneLifeProjects = { lire, creer, modifier, supprimer, exporter, importer, afficher };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();