"use strict";

(() => {
  const KEY = "one-life-qg-daily-command-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  };

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "null");
      return value && typeof value === "object" ? value : { date: today(), mission: "", tasks: [], notes: "" };
    } catch (_) {
      return { date: today(), mission: "", tasks: [], notes: "" };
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

    (Array.isArray(data.tasks) ? data.tasks : []).forEach(task => {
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
  }

  function updateTask(id, patch) {
    const data = read();
    data.tasks = data.tasks.flatMap(task => task.id !== id ? [task] : (patch ? [{ ...task, ...patch }] : []));
    save(data);
    render();
  }

  function init() {
    if (!$("#daily-command")) return;
    const data = read();
    if (data.date !== today()) {
      data.date = today();
      data.mission = "";
      data.tasks = [];
      data.notes = "";
      save(data);
    }
    render();

    $("#daily-mission").addEventListener("change", event => {
      const current = read(); current.mission = event.target.value.trim(); save(current);
    });
    $("#daily-notes").addEventListener("change", event => {
      const current = read(); current.notes = event.target.value; save(current);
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

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
