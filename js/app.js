"use strict";

const CLE_FICHIER = "one-life-qg-fichiers";

const $ = (selecteur, parent = document) => parent.querySelector(selecteur);
const $$ = (selecteur, parent = document) => [...parent.querySelectorAll(selecteur)];

const identifiant = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function lireFichiers() {
  try {
    return JSON.parse(localStorage.getItem(CLE_FICHIER) || "[]");
  } catch (_) {
    return [];
  }
}

function enregistrerFichiers(fichiers) {
  localStorage.setItem(CLE_FICHIER, JSON.stringify(fichiers));
}

function afficherToast(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

function naviguer(sectionId) {
  $$(".vue").forEach(vue => {
    vue.hidden = vue.id !== sectionId;
  });

  $$("[data-section]").forEach(lien => {
    const actif = lien.dataset.section === sectionId;
    if (actif) lien.setAttribute("aria-current", "page");
    else lien.removeAttribute("aria-current");
  });

  const titres = {
    accueil: ["Accueil", "Bienvenue dans ton quartier général"],
    tableau: ["Tableau de bord", "Vue d’ensemble de tes activités"],
    fichiers: ["Fichiers", "Créer et gérer tes documents"],
    parametres: ["Paramètres", "Personnaliser ton application"],
    assistant: ["Assistant", "Piloter l’application en français"]
  };

  const titre = titres[sectionId] || titres.accueil;
  $("#titre-page").textContent = titre[0];
  $("#sous-titre-page").textContent = titre[1];
  window.history.replaceState(null, "", `#${sectionId}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function ouvrirDepuisAdresse() {
  const section = window.location.hash.slice(1);
  naviguer(document.getElementById(section) ? section : "accueil");
}

function echapperHtml(texte) {
  const conteneur = document.createElement("div");
  conteneur.textContent = texte;
  return conteneur.innerHTML;
}

function dateLisible(dateIso) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(dateIso));
}

function actualiserListeFichiers() {
  const conteneur = $("#liste-fichiers");
  if (!conteneur) return;

  const fichiers = lireFichiers();
  $("#nombre-fichiers").textContent = String(fichiers.length);
  $("#nombre-fichiers-page").textContent = String(fichiers.length);

  if (!fichiers.length) {
    conteneur.innerHTML = `
      <div class="empty-state">
        <strong>Aucun fichier pour le moment</strong>
        Crée ton premier document avec le bouton « Nouveau fichier ».
      </div>`;
    return;
  }

  conteneur.innerHTML = fichiers.map(fichier => `
    <article class="file-card">
      <div class="file-info">
        <p class="file-name">${echapperHtml(fichier.nom)}</p>
        <p class="file-date">Modifié le ${dateLisible(fichier.modifieLe)}</p>
      </div>
      <div class="file-actions">
        <button class="button button-secondary button-small" type="button" data-action="modifier" data-id="${fichier.id}">Modifier</button>
        <button class="button button-danger button-small" type="button" data-action="supprimer" data-id="${fichier.id}">Supprimer</button>
      </div>
    </article>`).join("");
}

function ouvrirEditeur(fichier = null) {
  $("#id-fichier").value = fichier?.id || "";
  $("#nom-fichier").value = fichier?.nom || "";
  $("#contenu-fichier").value = fichier?.contenu || "";
  $("#titre-editeur").textContent = fichier ? "Modifier le fichier" : "Nouveau fichier";
  $("#editeur-fichier").hidden = false;
  $("#nom-fichier").focus();
  $("#editeur-fichier").scrollIntoView({ behavior: "smooth", block: "start" });
}

function fermerEditeur() {
  $("#editeur-fichier").hidden = true;
  $("#formulaire-fichier").reset();
}

function supprimerFichier(id) {
  const fichiers = lireFichiers();
  const fichier = fichiers.find(element => element.id === id);
  if (!fichier) return;

  if (!window.confirm(`Supprimer « ${fichier.nom} » ?`)) return;

  enregistrerFichiers(fichiers.filter(element => element.id !== id));
  actualiserListeFichiers();
  afficherToast("Fichier supprimé.");
}

function enregistrerFichier(event) {
  event.preventDefault();

  const id = $("#id-fichier").value;
  const nom = $("#nom-fichier").value.trim();
  const contenu = $("#contenu-fichier").value;

  if (!nom) {
    afficherToast("Ajoute un nom de fichier.");
    $("#nom-fichier").focus();
    return;
  }

  const fichiers = lireFichiers();
  if (id) {
    const index = fichiers.findIndex(element => element.id === id);
    if (index !== -1) {
      fichiers[index] = { ...fichiers[index], nom, contenu, modifieLe: new Date().toISOString() };
    }
  } else {
    fichiers.unshift({
      id: identifiant(),
      nom,
      contenu,
      modifieLe: new Date().toISOString()
    });
  }

  enregistrerFichiers(fichiers);
  actualiserListeFichiers();
  fermerEditeur();
  afficherToast(id ? "Fichier modifié." : "Fichier créé.");
}

function ajouterMessage(message, utilisateur = false) {
  const messages = $("#messages-assistant");
  const element = document.createElement("div");
  element.className = `chat-message${utilisateur ? " chat-message-user" : ""}`;
  element.textContent = message;
  messages.appendChild(element);
  messages.scrollTop = messages.scrollHeight;
}

function traiterCommande(commande) {
  const texte = commande.trim();
  const commandeNormalisee = texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  if (!texte) return;
  ajouterMessage(texte, true);

  if (commandeNormalisee.includes("nouveau fichier") || commandeNormalisee.includes("creer un fichier")) {
    naviguer("fichiers");
    ouvrirEditeur();
    ajouterMessage("Je t’ai ouvert l’éditeur pour créer un nouveau fichier.");
  } else if (commandeNormalisee.includes("liste") || commandeNormalisee.includes("mes fichiers")) {
    naviguer("fichiers");
    const nombre = lireFichiers().length;
    ajouterMessage(nombre ? `Tu as ${nombre} fichier${nombre > 1 ? "s" : ""} enregistré${nombre > 1 ? "s" : ""}.` : "Tu n’as encore aucun fichier enregistré.");
  } else if (commandeNormalisee.includes("parametre") || commandeNormalisee.includes("reglage") || commandeNormalisee.includes("réglage")) {
    naviguer("parametres");
    ajouterMessage("Les paramètres sont ouverts.");
  } else if (commandeNormalisee.includes("tableau") || commandeNormalisee.includes("accueil")) {
    naviguer(commandeNormalisee.includes("tableau") ? "tableau" : "accueil");
    ajouterMessage("Je t’ai ouvert la section demandée.");
  } else if (commandeNormalisee.includes("aide") || commandeNormalisee.includes("commande")) {
    ajouterMessage("Je comprends : « nouveau fichier », « mes fichiers », « paramètres », « tableau de bord » ou « accueil ».");
  } else {
    ajouterMessage("Je n’ai pas compris cette commande. Écris « aide » pour voir les commandes disponibles.");
  }
}

function envoyerCommande(event) {
  event.preventEvent?.();
  event.preventDefault();
  const champ = $("#commande-assistant");
  const commande = champ.value;
  champ.value = "";
  traiterCommande(commande);
}

function chargerParametres() {
  $("#mode-compact").checked = localStorage.getItem("one-life-qg-mode-compact") === "oui";
  $("#notifications").checked = localStorage.getItem("one-life-qg-notifications") !== "non";
}

function appliquerParametres() {
  const modeCompact = $("#mode-compact").checked;
  localStorage.setItem("one-life-qg-mode-compact", modeCompact ? "oui" : "non");
  localStorage.setItem("one-life-qg-notifications", $("#notifications").checked ? "oui" : "non");
  document.body.classList.toggle("mode-compact", modeCompact);
  afficherToast("Paramètres enregistrés.");
}

function initialiser() {
  $$("[data-section]").forEach(lien => {
    lien.addEventListener("click", event => {
      event.preventDefault();
      naviguer(lien.dataset.section);
    });
  });

  $("#nouveau-fichier")?.addEventListener("click", () => ouvrirEditeur());
  $("#nouveau-fichier-tableau")?.addEventListener("click", () => ouvrirEditeur());
  $("#annuler-fichier")?.addEventListener("click", fermerEditeur);
  $("#formulaire-fichier")?.addEventListener("submit", enregistrerFichier);

  $("#liste-fichiers")?.addEventListener("click", event => {
    const bouton = event.target.closest("[data-action]");
    if (!bouton) return;

    if (bouton.dataset.action === "supprimer") {
      supprimerFichier(bouton.dataset.id);
    } else if (bouton.dataset.action === "modifier") {
      const fichier = lireFichiers().find(element => element.id === bouton.dataset.id);
      if (fichier) ouvrirEditeur(fichier);
    }
  });

  $("#formulaire-assistant")?.addEventListener("submit", envoyerCommande);
  $$("[data-commande]").forEach(bouton => {
    bouton.addEventListener("click", () => traiterCommande(bouton.dataset.commande));
  });

  $("#enregistrer-parametres")?.addEventListener("click", appliquerParametres);
  $("#reinitialiser-parametres")?.addEventListener("click", () => {
    $("#mode-compact").checked = false;
    $("#notifications").checked = true;
    localStorage.removeItem("one-life-qg-mode-compact");
    localStorage.setItem("one-life-qg-notifications", "oui");
    document.body.classList.remove("mode-compact");
    afficherToast("Paramètres réinitialisés.");
  });

  window.addEventListener("hashchange", ouvrirDepuisAdresse);
  chargerParametres();
  document.body.classList.toggle("mode-compact", localStorage.getItem("one-life-qg-mode-compact") === "oui");
  actualiserListeFichiers();
  ouvrirDepuisAdresse();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiser);
} else {
  initialiser();
}
