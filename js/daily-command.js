"use strict";

(() => {
  const KEY = "one-life-qg-daily-command-v1";
  const MAX_HISTORY = 90;
  const $ = (selector, root = document) => root.querySelector(selector);
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  };
  const emptyDay = date => ({ date, mission: "", tasks: [], notes: "" });

  function normaliseDay(value, fallbackDate = today()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return emptyDay(fallbackDate);
    return {
      date: typeof value.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.date) ? value.date : fallbackDate,
      mission: typeof value.mission === "string" ? value.mission.slice(0, 140) : "",
      tasks: (Array.isArray(value.tasks) ? value.tasks : []).filter(task => task && typeof task.text === "string")
        .slice(0, 3).map(task => ({ id: String(task.id || Math.random().toString(36).slice(2)), text: task.text.slice(0, 100), done: Boolean(task.done) })),
      notes: typeof value.notes === "string" ? value.notes.slice(0, 12000) : ""
    };
  }

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!value || typeof value !== "object" || Array.isArray(value)) return { ...emptyDay(today()), history: [] };
      return { ...normaliseDay(value), history: (Array.isArray(value.history) ? value.history : [])
        .map(item => normaliseDay(item, "")).filter(item => item.date && item.date !== value.date)
        .sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_HISTORY) };
    } catch (_) {
      return { ...emptyDay(today()), history: [] };
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function renderHistory(data) {
    const host = $("#daily-history");
    if (!host) return;
    host.replaceChildren();
    const history = (data.history || []).slice(0, 7);
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "field-hint";
      empty.textContent = "Tes journées précédentes apparaîtront ici au fil du temps.";
      host.append(empty);
      return;
    }
    for (const day of history) {
      const card = document.createElement("article");
      card.className = "daily-history-card";
      const heading = document.createElement("strong");
      heading.textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        .format(new Date(day.date + "T12:00:00"));
      const mission = document.createElement("p");
      mission.textContent = day.mission ? "Mission : " + day.mission : "Aucune mission principale notée.";
      const progress = document.createElement("p");
      const total = day.tasks.length;
      const done = day.tasks.filter(task => task.done).length;
      progress.textContent = total ? done + " / " + total + " priorité(s) terminée(s)" : "Aucune priorité notée.";
      card.append(heading, mission, progress);
      if (day.notes.trim()) {
        const notes = document.createElement("p");
        notes.className = "daily-history-notes";
        notes.textContent = "Notes : " + day.notes;
        card.append(notes);
      }
      host.append(card);
    }
  }

  function render() {
    const data = read();
    const mission = $("#daily-mission");
    const notes = $("#daily-notes");
    const list = $("#daily-task-list");
    const count = $("#daily-task-count");
    if (!mission || !notes || !list || !count) return;
    mission.value = data.mission || "";
    notes.value = data.notes || "";
    list.replaceChildren();

    data.tasks.forEach(task => {
      const item = document.createElement("li");
      item.className = "daily-task" + (task.done ? " is-done" : "");
      const label = document.createElement("label");
      label.className = "daily-task-label";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(task.done);
      checkbox.setAttribute("aria-label", "Marquer comme terminée : " + task.text);
      checkbox.addEventListener("change", () => updateTask(task.id, { done: checkbox.checked }));
      const text = document.createElement("span");
      text.textContent = task.text;
      label.append(checkbox, text);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "daily-task-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Supprimer : " + task.text);
      remove.addEventListener("click", () => updateTask(task.id, null));
      item.append(label, remove);
      list.append(item);
    });

    const total = data.tasks.length;
    const done = data.tasks.filter(task => task.done).length;
    count.textContent = total ? done + " / " + total + " terminée(s)" : "Aucune priorité ajoutée";
    $("#daily-date").textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    $("#daily-progress").style.width = (total ? Math.round(done / total * 100) : 0) + "%";
    renderHistory(data);
  }

  function updateTask(id, patch) {
    const data = read();
    data.tasks = data.tasks.flatMap(task => task.id !== id ? [task] : (patch ? [{ ...task, ...patch }] : []));
    if (save(data)) render();
    else if ($("#daily-task-hint")) $("#daily-task-hint").textContent = "Stockage indisponible : modification non enregistrée.";
  }

  function archiverJourPrecedent() {
    const data = read();
    if (data.date === today()) return data;
    if (data.date && (data.mission || data.tasks.length || data.notes.trim())) {
      data.history = [normaliseDay(data), ...data.history.filter(day => day.date !== data.date)]
        .sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_HISTORY);
    }
    const current = { ...emptyDay(today()), history: data.history };
    save(current);
    return current;
  }

  function exporter() {
    const data = read();
    return { format: "one-life-daily-command", version: 1, ...data };
  }

  function importer(value) {
    if (!value || value.format !== "one-life-daily-command" || value.version !== 1) {
      throw new Error("Format de journal quotidien non reconnu.");
    }
    const current = normaliseDay(value);
    const history = (Array.isArray(value.history) ? value.history : [])
      .map(item => normaliseDay(item, "")).filter(item => item.date && item.date !== current.date)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_HISTORY);
    const imported = { ...current, history };
    if (imported.date !== today()) {
      if (imported.mission || imported.tasks.length || imported.notes.trim()) {
        imported.history = [normaliseDay(imported), ...history.filter(day => day.date !== imported.date)].slice(0, MAX_HISTORY);
      }
      Object.assign(imported, emptyDay(today()));
    }
    if (!save(imported)) throw new Error("Stockage indisponible.");
    render();
    return true;
  }

  function init() {
    if (!$("#daily-command")) return;
    archiverJourPrecedent();
    render();

    $("#daily-mission").addEventListener("change", event => {
      const current = read(); current.mission = event.target.value.trim();
      if (!save(current)) $("#daily-task-hint").textContent = "Stockage indisponible : mission non enregistrée.";
    });
    $("#daily-notes").addEventListener("change", event => {
      const current = read(); current.notes = event.target.value;
      if (!save(current)) $("#daily-task-hint").textContent = "Stockage indisponible : notes non enregistrées.";
    });
    $("#daily-task-form").addEventListener("submit", event => {
      event.preventDefault();
      const input = $("#daily-task-input");
      const value = input.value.trim();
      const current = read();
      if (!value) return;
      if (current.tasks.length >= 3) {
        $("#daily-task-hint").textContent = "Trois priorités, pas davantage. Termine ou retire-en une avant d’en ajouter.";
        return;
      }
      current.tasks.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2,7), text: value.slice(0,100), done: false });
      if (save(current)) {
        input.value = "";
        $("#daily-task-hint").textContent = "Priorité enregistrée.";
        render();
      } else {
        $("#daily-task-hint").textContent = "Stockage indisponible : la priorité n’a pas été enregistrée.";
      }
    });
  }

  window.OneLifeDaily = { exporter, importer, lire: read };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();