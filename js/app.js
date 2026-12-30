"use strict";

const CLE_FICHIER = "one-life-qg-fichiers";
const CLE_SAUVEGARDE_AUTO = "one-life-qg-sauvegarde-auto";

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

function lireSauvegardeAutomatique() {
  try {
    const sauvegarde = JSON.parse(localStorage.getItem(CLE_SAUVEGARDE_AUTO) || "null");
    if (!sauvegarde || !Array.isArray(sauvegarde.fichiers)) return null;
    if (typeof sauvegarde.sauvegardeLe !== "string" || Number.isNaN(Date.parse(sauvegarde.sauvegardeLe))) return null;
    return sauvegarde;
  } catch (_) {
    return null;
  }
}

function actualiserEtatSauvegarde() {
  const etat = $("#etat-sauvegarde");
  const bouton = $("#restaurer-sauvegarde");
  if (!etat || !bouton) return;

  const sauvegarde = lireSauvegardeAutomatique();
  bouton.disabled = !sauvegarde;
  etat.textContent = sauvegarde
    ? `Dernière sauvegarde automatique : ${dateLisible(sauvegarde.sauvegardeLe)}. Conservée sur cet appareil.`
    : "La sauvegarde automatique sera créée après ton prochain enregistrement.";
}

function enregistrerFichiers(fichiers) {
  const contenuActuel = localStorage.getItem(CLE_FICHIER);
  if (contenuActuel !== null) {
    try {
      const fichiersActuels = JSON.parse(contenuActuel);
      if (Array.isArray(fichiersActuels)) {
        const sauvegarde = {
          format: "one-life-qg-auto",
          version: 1,
          sauvegardeLe: new Date().toISOString(),
          fichiers: fichiersActuels
        };
        try {
          localStorage.setItem(CLE_SAUVEGARDE_AUTO, JSON.stringify(sauvegarde));
        } catch (_) {
          // La sauvegarde secondaire ne doit pas bloquer l'enregistrement principal.
        }
      }
    } catch (_) {
      // Ne pas remplacer une sauvegarde saine par des données illisibles.
    }
  }

  localStorage.setItem(CLE_FICHIER, JSON.stringify(fichiers));
  actualiserEtatSauvegarde();
}

function restaurerSauvegardeAutomatique() {
  const sauvegarde = lireSauvegardeAutomatique();
  if (!sauvegarde) {
    afficherToast("Aucune sauvegarde automatique disponible.");
    return;
  }

  const date = dateLisible(sauvegarde.sauvegardeLe);
  if (!window.confirm(`Restaurer la sauvegarde du ${date} ? Les fichiers actuellement affichés seront remplacés.`)) return;

  const fichiersActuels = lireFichiers();
  try {
    localStorage.setItem(CLE_SAUVEGARDE_AUTO, JSON.stringify({
      format: "one-life-qg-auto",
      version: 1,
      sauvegardeLe: new Date().toISOString(),
      fichiers: fichiersActuels
    }));
    localStorage.setItem(CLE_FICHIER, JSON.stringify(sauvegarde.fichiers));
    actualiserListeFichiers();
    actualiserEtatSauvegarde();
    afficherToast("Sauvegarde restaurée.");
  } catch (_) {
    afficherToast("Restauration impossible : espace de stockage insuffisant.");
  }
}

function telechargerSauvegarde() {
  const sauvegarde = {
    format: "one-life-qg",
    version: 2,
    exporteLe: new Date().toISOString(),
    fichiers: lireFichiers(),
    journalQuotidien: window.OneLifeDaily?.exporter() || null,
    projets: window.OneLifeProjects?.exporter() || []
  };
  const blob = new Blob([JSON.stringify(sauvegarde, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = `one-life-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
  afficherToast("Sauvegarde téléchargée.");
}

function normaliserFichierImporte(fichier) {
  if (!fichier || typeof fichier !== "object" || Array.isArray(fichier)) return null;
  if (typeof fichier.nom !== "string" || typeof fichier.contenu !== "string") return null;
  const nom = fichier.nom.trim().slice(0, 100);
  if (!nom) return null;
  const modifieLe = typeof fichier.modifieLe === "string" && !Number.isNaN(Date.parse(fichier.modifieLe))
    ? fichier.modifieLe
    : new Date().toISOString();
  return {
    id: typeof fichier.id === "string" && fichier.id ? fichier.id : identifiant(),
    nom,
    contenu: fichier.contenu,
    modifieLe
  };
}

async function importerFichiers(event) {
  const champ = event.currentTarget;
  const selections = [...(champ.files || [])];
  if (!selections.length) return;

  let ajoutes = 0;
  let ignores = 0;
  const fichiersExistants = lireFichiers();
  const ids = new Set(fichiersExistants.map(fichier => fichier.id));

  for (const fichier of selections) {
    try {
      if (fichier.size > 5 * 1024 * 1024) {
        ignores += 1;
        continue;
      }

      const contenu = await fichier.text();
      const extension = fichier.name.toLowerCase().split(".").pop();

      if (extension === "txt" || extension === "md") {
        fichiersExistants.unshift({
          id: identifiant(),
          nom: fichier.name.replace(/\.(txt|md)$/i, "").slice(0, 100) || "Document importé",
          contenu,
          modifieLe: new Date().toISOString()
        });
        ajoutes += 1;
        continue;
      }

      if (extension !== "json") {
        ignores += 1;
        continue;
      }

      const donnees = JSON.parse(contenu);
      const liste = Array.isArray(donnees) ? donnees : donnees?.fichiers;
      if (!Array.isArray(liste)) {
        ignores += 1;
        continue;
      }
      if (donnees?.format === "one-life-qg" && Array.isArray(donnees.projets) && window.OneLifeProjects) {
        if (window.confirm("Cette sauvegarde contient aussi des projets. Les ajouter à ton suivi ?")) window.OneLifeProjects.importer(donnees.projets);
      }
      if (donnees?.format === "one-life-qg" && donnees.journalQuotidien && window.OneLifeDaily) {
        if (window.confirm("Cette sauvegarde contient aussi ton carnet quotidien. Restaurer les journées enregistrées ?")) {
          window.OneLifeDaily.importer(donnees.journalQuotidien);
        }
      }

      for (const element of liste) {
        const normalise = normaliserFichierImporte(element);
        if (!normalise) {
          ignores += 1;
          continue;
        }
        if (ids.has(normalise.id)) normalise.id = identifiant();
        ids.add(normalise.id);
        fichiersExistants.unshift(normalise);
        ajoutes += 1;
      }
    } catch (_) {
      ignores += 1;
    }
  }

  if (ajoutes) {
    try {
      enregistrerFichiers(fichiersExistants);
      actualiserListeFichiers();
    } catch (_) {
      afficherToast("Import impossible : espace de stockage insuffisant.");
      champ.value = "";
      return;
    }
  }

  champ.value = "";
  afficherToast(ajoutes
    ? `${ajoutes} fichier(s) importé(s)${ignores ? ` ; ${ignores} ignoré(s)` : ""}.`
    : "Aucun fichier valide à importer.");
}

async function exporterPackMemoires() {
  try {
    const memoires = await window.JarvisMemory.lireMemoires();
    const pack = { format: "one-life-jarvis-memory", version: 1, exportedAt: new Date().toISOString(), memories: memoires };
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = "jarvis-souvenirs-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.append(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
    afficherToast("Pack de souvenirs exporté. Garde-le privé.");
  } catch (_) {
    afficherToast("Export des souvenirs impossible.");
  }
}

async function importerPackMemoires(event) {
  const champ = event.currentTarget;
  const fichier = champ.files?.[0];
  if (!fichier) return;
  try {
    if (fichier.size > 5 * 1024 * 1024) throw new Error("Fichier trop volumineux.");
    const donnees = JSON.parse(await fichier.text());
    if (!window.confirm("Importer ces souvenirs dans Jarvis ? Les clés identiques seront remplacées.")) return;
    const nombre = await window.JarvisMemory.importerMemoires(donnees);
    await actualiserMemoires();
    afficherToast(nombre + " souvenir(s) importé(s).");
  } catch (erreur) {
    afficherToast(erreur.message === "Fichier trop volumineux." ? erreur.message : "Import impossible : fichier invalide ou non reconnu.");
  } finally {
    champ.value = "";
  }
}

function libelleStatutMemoire(status) {
  return ({ active: "Actif", to_verify: "À vérifier", outdated: "Périmé", archived: "Archivé" })[status] || "Actif";
}

async function actualiserMemoires() {
  const liste = $("#liste-memoires");
  const etat = $("#etat-memoires");
  if (!liste || !etat || !window.JarvisMemory) return;
  etat.textContent = "Lecture de la mémoire locale…";
  try {
    const memoires = await window.JarvisMemory.lireMemoires();
    liste.replaceChildren();
    if (!memoires.length) {
      etat.textContent = "Aucun souvenir structuré enregistré. Tu peux en ajouter dans la conversation avec « mémoire noter : … ».";
      return;
    }
    const query = ($("#recherche-memoires")?.value || "").trim().toLocaleLowerCase("fr");
    const tries = [...memoires]
      .filter(item => !query || [item.key, item.category, item.status, item.value?.texte, item.value?.description]
        .some(value => String(value || "").toLocaleLowerCase("fr").includes(query)))
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    etat.textContent = query
      ? tries.length + " résultat(s) sur " + memoires.length + " souvenir(s)."
      : tries.length + " souvenir(s) sur cet appareil.";
    if (!tries.length) {
      const empty = document.createElement("p");
      empty.className = "field-hint";
      empty.textContent = "Aucun souvenir ne correspond à cette recherche.";
      liste.append(empty);
      return;
    }
    for (const item of tries) {
      const carte = document.createElement("article");
      carte.className = "memory-card";
      const titre = document.createElement("strong");
      titre.className = "memory-card-title";
      titre.textContent = item.value?.texte || item.value?.description || JSON.stringify(item.value);
      const meta = document.createElement("p");
      meta.className = "field-hint memory-card-meta";
      meta.textContent = (item.category || "observation") + " · " + libelleStatutMemoire(item.status) + " · " + (item.updatedAt ? dateLisible(item.updatedAt) : "date inconnue");
      const cle = document.createElement("code");
      cle.className = "memory-card-key";
      cle.textContent = "Clé : " + item.key;
      const actions = document.createElement("div");
      actions.className = "memory-card-actions";
      const ajouterAction = (label, action, classe = "button button-secondary button-small") => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = classe;
        bouton.textContent = label;
        bouton.dataset.memoryAction = action;
        bouton.dataset.memoryKey = item.key;
        actions.append(bouton);
      };
      ajouterAction("Modifier", "edit");
      if (item.status === "active") ajouterAction("À vérifier", "verify");
      if (item.status !== "active") ajouterAction("Confirmer", "confirm");
      if (item.status !== "archived") ajouterAction("Archiver", "archive");
      if (item.status !== "outdated") ajouterAction("Marquer périmé", "outdated");
      if (item.status === "archived") ajouterAction("Réactiver", "reactivate");
      ajouterAction("Supprimer", "delete", "button button-danger button-small");
      carte.append(titre, meta, cle, actions);
      liste.append(carte);
    }
  } catch (_) {
    etat.textContent = "Impossible de lire la mémoire locale pour le moment.";
  }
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

const CLE_CONVERSATION = "jarvis-conversation-v1";
const CLE_MIGRATION_MEMOIRE = "jarvis-memory-migrated-v1";
const MAX_MESSAGES_AFFICHES = 100;

function afficherMessageDansChat(message, utilisateur = false) {
  const messages = $("#messages-assistant");
  const element = document.createElement("div");
  element.className = `chat-message${utilisateur ? " chat-message-user" : ""}`;
  element.textContent = message;
  messages.appendChild(element);
  while (messages.children.length > MAX_MESSAGES_AFFICHES) messages.firstElementChild.remove();
  messages.scrollTop = messages.scrollHeight;
}

function ajouterMessage(message, utilisateur = false) {
  afficherMessageDansChat(message, utilisateur);
  if (window.JarvisMemory) {
    window.JarvisMemory.ajouter(message, utilisateur).catch(() => {
      afficherToast("Mémoire indisponible : vérifie le stockage de ce navigateur.");
    });
  } else {
    try {
      const anciens = JSON.parse(localStorage.getItem(CLE_CONVERSATION) || "[]");
      anciens.push({ texte: message, utilisateur });
      localStorage.setItem(CLE_CONVERSATION, JSON.stringify(anciens.slice(-40)));
    } catch (_) {}
  }
}

async function chargerConversation() {
  const messages = $("#messages-assistant");
  messages.replaceChildren();
  let historique = [];

  if (window.JarvisMemory) {
    try {
      if (localStorage.getItem(CLE_MIGRATION_MEMOIRE) !== "oui") {
        let anciens = [];
        try {
          const donnees = JSON.parse(localStorage.getItem(CLE_CONVERSATION) || "[]");
          if (Array.isArray(donnees)) anciens = donnees.filter(item => item && typeof item.texte === "string");
        } catch (_) {}
        if (anciens.length) await window.JarvisMemory.importerAnciens(anciens);
        localStorage.setItem(CLE_MIGRATION_MEMOIRE, "oui");
      }
      historique = await window.JarvisMemory.lireRecents(MAX_MESSAGES_AFFICHES);
    } catch (_) {
      afficherToast("La mémoire longue durée n’a pas pu être ouverte.");
    }
  }

  if (!historique.length) {
    try {
      const donnees = JSON.parse(localStorage.getItem(CLE_CONVERSATION) || "[]");
      if (Array.isArray(donnees)) historique = donnees.filter(item => item && typeof item.texte === "string").slice(-MAX_MESSAGES_AFFICHES);
    } catch (_) {}
  }

  if (!historique.length) {
    ajouterMessage("Salut capitaine ! Pose-moi une question comme tu le ferais avec ton copilote. Si je ne sais pas, je te le dirai franchement.");
    return;
  }

  historique.forEach(item => afficherMessageDansChat(item.texte, item.utilisateur));
}


function telechargerJson(nom, donnees) {
  const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}

async function exporterDebriefCopilote() {
  const statut = $("#etat-pont-copilotes");
  try {
    const debrief = await window.JarvisMemory.creerDebrief();
    const date = new Date().toISOString().slice(0, 10);
    telechargerJson("jarvis-debrief-prive-" + date + ".json", debrief);
    statut.textContent = "Débrief prêt : " + debrief.messages.length + " messages et " + debrief.memories.length + " souvenirs structurés. Joins ce JSON à une nouvelle conversation ChatGPT.";
    afficherToast("Débrief privé préparé.");
  } catch (erreur) {
    statut.textContent = "Impossible de préparer le débrief : " + erreur.message;
  }
}

async function importerDebriefCopilote(event) {
  const champ = event.currentTarget;
  const fichier = champ.files?.[0];
  if (!fichier) return;
  const statut = $("#etat-pont-copilotes");
  statut.textContent = "Import du débrief en cours…";
  try {
    if (fichier.size > 10 * 1024 * 1024) throw new Error("Le fichier dépasse 10 Mo.");
    const donnees = JSON.parse(await fichier.text());
    const resultat = await window.JarvisMemory.importerDebrief(donnees);
    await chargerConversation();
    statut.textContent = resultat.messages + " messages et " + resultat.memories + " souvenirs importés dans Jarvis.";
    afficherToast("Transmission reçue par Jarvis.");
  } catch (erreur) {
    statut.textContent = "Import impossible : " + erreur.message;
  } finally {
    champ.value = "";
  }
}

async function importerArchiveChatGPT(event) {
  const champ = event.currentTarget;
  const fichier = champ.files?.[0];
  if (!fichier) return;
  const statut = $("#etat-import-chatgpt");
  statut.textContent = "Lecture de l’archive en cours…";
  try {
    const donnees = JSON.parse(await fichier.text());
    if (donnees?.format === "one-life-jarvis-memory") {
      const nombre = await window.JarvisMemory.importerMemoires(donnees);
      statut.textContent = `${nombre} souvenir(s) de départ importé(s) dans la mémoire privée de Jarvis.`;
      afficherToast("Souvenirs Jarvis importés.");
    } else {
      const resultat = await window.JarvisMemory.importerExportChatGPT(donnees);
      statut.textContent = `${resultat.conversations} conversation(s) importée(s), ${resultat.messages} message(s) ajoutés. Les archives déjà importées sont ignorées.`;
      afficherToast("Import ChatGPT terminé.");
      await chargerConversation();
    }
  } catch (erreur) {
    statut.textContent = "Import impossible : sélectionne le fichier conversations.json original de ton export ChatGPT.";
    afficherToast("Archive ChatGPT non reconnue.");
  } finally {
    champ.value = "";
  }
}

function normaliserCommande(texte) {
  return texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function motsConversation(texte) {
  const stop = new Set(["avec","dans","pour","mais","alors","cette","cela","ceci","comme","quoi","quel","quelle","quels","quelles","est","suis","sont","être","avoir","faire","mon","ma","mes","ton","ta","tes","notre","vous","nous","elle","elles","lui","leur","leurs","des","les","une","uns","sur","sous","entre","chez","plus","moins","très","tout","tous","toute","toutes","aussi","encore","juste","peux","peut","veux","veut","vais","fait","faire","comment","pourquoi","quand","avec","alors","parce","que","qui","quoi","donc","estce","cest","dans","depuis","vers","après","avant"]);
  return [...new Set(normaliserCommande(texte).split(/[^a-z0-9]+/).filter(mot => mot.length > 2 && !stop.has(mot)))].slice(0, 10);
}

async function retrouverContexteLocal(texte) {
  if (!window.JarvisMemory) return [];
  try {
    if (window.JarvisMemory.rechercherPertinent) {
      return await window.JarvisMemory.rechercherPertinent(motsConversation(texte), 5);
    }
    const resultats = await Promise.all(motsConversation(texte).map(mot => window.JarvisMemory.rechercher(mot, 80)));
    const candidats = new Map();
    for (const liste of resultats) {
      for (const item of liste) {
        if (item.texte === texte) continue;
        const cle = item.id || [item.createdAt, item.texte].join("|");
        const precedent = candidats.get(cle) || { item, score: 0 };
        precedent.score += 1;
        candidats.set(cle, precedent);
      }
    }
    return [...candidats.values()].sort((a, b) => b.score - a.score).slice(0, 5).map(resultat => resultat.item);
  } catch (_) {
    return [];
  }
}

async function repondreConversationLocale(texte, reponse) {
  const question = normaliserCommande(texte);
  const memoires = window.JarvisMemory ? await window.JarvisMemory.lireMemoires().catch(() => []) : [];
  const souvenirs = memoires.map(item => {
    const valeur = item?.value;
    if (typeof valeur === "string") return valeur;
    if (typeof valeur?.texte === "string") return valeur.texte;
    if (typeof valeur?.description === "string") return valeur.description;
    return "";
  }).filter(Boolean);

  if (/\b(salut|bonjour|bonsoir|coucou|hey|yo|tu es la|t es la|on peut parler|parler a mon assistant|parler avec toi|tu peux me parler)\b/.test(question)) {
    reponse("Oui, je suis là capitaine. ❤️🏴‍☠️ Parle-moi normalement, je t'écoute. Je fonctionne gratuitement en mode local : je peux retrouver des souvenirs, lire tes fichiers et piloter ton QG. Je n'ai pas encore un grand modèle de langage embarqué, donc je serai parfois limité, mais je ne vais plus te répondre comme un menu de commandes.");
    return true;
  }

  if (/\b(premieres questions|premiere question|devine|tu penses que je vais te demander)\b/.test(question)) {
    reponse("Je parierais que tu vas me tester sur trois choses : est-ce que je connais ton histoire, est-ce que je me souviens de nos projets, et est-ce que je sais te contredire quand il le faut. C'est une déduction, pas un souvenir certain. À toi de me mettre à l'épreuve. 🏴‍☠️");
    return true;
  }

  if (/\b(qui je suis|ce que tu sais de moi|qu est ce que tu sais sur moi|tu me connais|mon profil|mon histoire)\b/.test(question)) {
    const passages = await retrouverContexteLocal(texte);
    const base = souvenirs.slice(0, 10);
    const extraits = passages.map(item => item.texte).filter(Boolean).slice(0, 5);
    const contenu = [...base, ...extraits].filter(Boolean);
    reponse(contenu.length
      ? "Je peux m'appuyer sur ces éléments enregistrés (ils peuvent être incomplets) :\n• " + contenu.map(item => String(item).slice(0, 420)).join("\n• ") + "\nJe sépare ces traces de mes déductions : je ne prétends pas tout savoir de toi."
      : "Je ne veux pas inventer une histoire pour faire semblant de te connaître. Importe ton export ChatGPT ou le pack privé de souvenirs dans « Importer notre histoire », et je pourrai retrouver ce qui y est enregistré.");
    return true;
  }

  if (/\b(projet|one life|jarvis|qg|construisons|construit)\b/.test(question)) {
    const passages = await retrouverContexteLocal(texte);
    reponse("Notre chantier actuel, c'est One Life QG : un espace personnel avec conversation, mémoire locale, notes et fichiers. Le mode gratuit peut déjà retrouver des passages et exécuter des actions prévues. En revanche, sans modèle génératif, je ne peux pas encore raisonner avec la souplesse de ChatGPT. " +
      (passages.length ? "J'ai retrouvé " + passages.length + " passage(s) de notre historique qui semblent liés : " + passages.slice(0, 3).map(item => "« " + item.texte.slice(0, 180) + " »").join(" ; ") : "Je n'ai pas retrouvé de passage précis dans la mémoire locale pour cette formulation."));
    return true;
  }

  if (/\b(comment tu vas|ca va|comment vas tu|tu vas bien)\b/.test(question)) {
    reponse("Je suis opérationnel et prêt à t'aider, capitaine. Je n'ai pas d'humeur ou de ressentis humains, mais je peux rester concentré sur notre mission. Et toi, qu'est-ce qui se passe ?");
    return true;
  }

  if (/\b(que sais tu faire|tes capacites|tes fonctions|aide|help|commandes)\b/.test(question)) {
    reponse("Tu peux me parler naturellement. Pour le moment, je peux créer une note avec « note : titre | contenu », chercher ou ouvrir tes fichiers, afficher tes souvenirs, retrouver un mot dans l'historique, et naviguer dans le QG. Je peux aussi retrouver des passages de mémoire liés à ta question. Pour une conversation libre avec raisonnement approfondi, il manque encore un modèle IA génératif gratuit et réellement disponible.");
    return true;
  }

  const passages = await retrouverContexteLocal(texte);
  if (passages.length) {
    reponse("Je t'écoute. J'ai retrouvé quelques passages qui semblent liés à ce que tu viens de dire :\n" +
      passages.slice(0, 3).map(item => "• " + item.texte.slice(0, 260)).join("\n") +
      "\nEst-ce bien de ça que tu parles ? Je préfère te demander plutôt que d'inventer une réponse.");
  } else {
    reponse("Je t'écoute, capitaine. ❤️ Tu peux m'expliquer ça avec tes mots. Je peux garder le fil de notre échange et chercher dans les souvenirs importés, mais je préfère être franc : sans modèle de langage embarqué ou service IA gratuit disponible, je ne peux pas encore analyser n'importe quelle situation comme ChatGPT. Je ne te renvoie plus vers une liste de commandes.");
  }
  return true;
}

async function traiterCommande(commande) {
  const texte = commande.trim();
  const normalisee = normaliserCommande(texte);
  if (!texte) return;
  ajouterMessage(texte, true);
  const fichiers = lireFichiers();
  const reponse = message => ajouterMessage(message);

  if (/^(mes projets|liste des projets|suivi projets|quels projets)\b/.test(normalisee)) {
    const projets = window.OneLifeProjects?.lire().filter(item => item.status !== "archived") || [];
    reponse(projets.length
      ? "Voici tes projets suivis :\\n" + projets.map(item => "• " + item.title + " — " + ({ active: "en cours", paused: "en pause", completed: "terminé" }[item.status] || item.status) + (item.nextStep ? " ; prochaine étape : " + item.nextStep : "") + (item.dueDate ? " ; échéance : " + item.dueDate : "")).join("\\n")
      : "Aucun projet n'est encore suivi. Tu peux en créer un avec : projet : Nom | Objectif | Prochaine étape | AAAA-MM-JJ");
  } else if (/^projet\s*[:：]/i.test(texte)) {
    const details = texte.slice(texte.indexOf(":") + 1).split("|").map(value => value.trim());
    if (!details[0]) reponse("Donne au moins un nom. Format : projet : Nom | Objectif | Prochaine étape | AAAA-MM-JJ");
    else {
      try {
        const projet = window.OneLifeProjects.creer({ title: details[0], objective: details[1] || "", nextStep: details[2] || "", dueDate: details[3] || "" });
        reponse("Projet créé : « " + projet.title + " ». Je suivrai son objectif et sa prochaine étape dans le QG.");
      } catch (error) { reponse("Je n'ai pas pu créer le projet : " + error.message); }
    }
  } else if (/^projet étape\s*[:：]/i.test(texte)) {
    const details = texte.slice(texte.indexOf(":") + 1).split("|").map(value => value.trim());
    const projet = window.OneLifeProjects?.lire().find(item => item.title.toLocaleLowerCase("fr") === (details[0] || "").toLocaleLowerCase("fr"));
    if (!projet || !details[1]) reponse("Format attendu : projet étape : Nom exact | Nouvelle prochaine étape");
    else {
      window.OneLifeProjects.modifier(projet.id, { nextStep: details[1] }, "Prochaine étape mise à jour");
      reponse("Prochaine étape actualisée pour « " + projet.title + " ».");
    }
  } else if (/^(aide|help|commandes|que sais tu faire)\b/.test(normalisee)) {
    reponse("Bien sûr. Tu peux me parler normalement. Je peux créer des notes, retrouver tes fichiers et tes anciens messages, lire les souvenirs importés et naviguer dans ton QG. Pour créer une note : « note : titre | contenu ». Pour un projet : « projet : Nom | Objectif | Prochaine étape | AAAA-MM-JJ ». Pour voir tes projets : « mes projets ». Pour modifier une étape : « projet étape : Nom exact | Nouvelle étape ». Pour le reste, formule simplement ta demande ; si je ne peux pas encore le faire en mode local, je te le dirai clairement.");
  } else if (/^(note|memo)\s*[:：]/.test(normalisee)) {
    const deuxPoints = texte.indexOf(":");
    const separateur = texte.indexOf("|", deuxPoints + 1);
    const titre = separateur >= 0 ? texte.slice(deuxPoints + 1, separateur).trim() : "";
    const contenu = separateur >= 0 ? texte.slice(separateur + 1).trim() : "";
    if (!titre || !contenu) reponse("Format attendu : note : Mon idée | Le contenu de ma note.");
    else {
      fichiers.unshift({ id: identifiant(), nom: titre.slice(0, 100), contenu, modifieLe: new Date().toISOString() });
      try {
        enregistrerFichiers(fichiers);
        actualiserListeFichiers();
        reponse(`C’est enregistré : « ${titre} ». Tu peux la retrouver dans Fichiers.`);
      } catch (_) { reponse("Je n’ai pas pu enregistrer cette note : l’espace de stockage est peut-être plein."); }
    }
  } else if (/^(chercher|rechercher|trouve)\s+/.test(normalisee)) {
    const terme = texte.replace(/^(chercher|rechercher|trouve)\s+/i, "").trim().toLowerCase();
    const resultats = fichiers.filter(f => `${f.nom} ${f.contenu}`.toLowerCase().includes(terme));
    if (!resultats.length) reponse(`Je n’ai trouvé aucun fichier contenant « ${terme} ».`);
    else reponse(`J’ai trouvé ${resultats.length} résultat(s) : ${resultats.slice(0, 8).map(f => f.nom).join(" ; ")}.`);
  } else if (/^(ouvrir|modifier)\s+/.test(normalisee)) {
    const terme = texte.replace(/^(ouvrir|modifier)\s+/i, "").trim().toLowerCase();
    const fichier = fichiers.find(f => f.nom.toLowerCase().includes(terme));
    if (!fichier) reponse(`Je ne trouve pas de fichier dont le nom contient « ${terme} ».`);
    else { naviguer("fichiers"); ouvrirEditeur(fichier); reponse(`J’ai ouvert « ${fichier.nom} » dans l’éditeur.`); }
  } else if (normalisee.includes("nouveau fichier") || normalisee.includes("creer un fichier")) {
    naviguer("fichiers"); ouvrirEditeur(); reponse("Éditeur ouvert. Donne un titre et écris ton contenu.");
  } else if (normalisee.includes("liste") || normalisee.includes("mes fichiers") || normalisee.includes("combien de fichiers")) {
    naviguer("fichiers");
    reponse(fichiers.length ? `Tu as ${fichiers.length} fichier(s) : ${fichiers.slice(0, 10).map(f => f.nom).join(" ; ")}.` : "Tu n’as encore aucun fichier enregistré.");
  } else if (normalisee.includes("parametre") || normalisee.includes("reglage")) {
    naviguer("parametres"); reponse("Les paramètres sont ouverts.");
  } else if (normalisee.includes("tableau")) {
    naviguer("tableau"); reponse("Tableau de bord ouvert.");
  } else if (normalisee.includes("accueil")) {
    naviguer("accueil"); reponse("Retour à l’accueil.");
  } else if (/^memoire\s+noter(?:\s+(?:profil|preference|objectif|projet|decision|observation|a-verifier))?\s*[:：]/.test(normalisee)) {
    const correspondance = texte.match(/^mémoire\s+noter(?:\s+(profil|préférence|preference|objectif|projet|décision|decision|observation|a-vérifier|a-verifier))?\s*[:：]\s*([\s\S]*)$/i);
    const valeur = correspondance?.[2]?.trim() || "";
    const typeSaisi = (correspondance?.[1] || "observation").toLocaleLowerCase("fr").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");
    const category = typeSaisi === "preference" ? "preference" : typeSaisi === "decision" ? "decision" : typeSaisi === "a-verifier" ? "observation" : typeSaisi;
    const status = typeSaisi === "a-verifier" ? "to_verify" : "active";
    if (!valeur) reponse("Écris le souvenir après les deux-points, par exemple « mémoire noter projet : … ».");
    else window.JarvisMemory.enregistrerMemoire("note-" + Date.now(), { type: category, texte: valeur }, { category, status })
      .then(() => reponse(status === "to_verify" ? "Je conserve cette information comme un point à vérifier." : "Je conserve ce souvenir dans la catégorie « " + category + " »."))
      .catch(() => reponse("Je n’ai pas réussi à enregistrer cette mémoire."));
  } else if (/^memoire\s+profil\b/.test(normalisee)) {
    window.JarvisMemory.lireMemoires().then(memoires => {
      const visibles = memoires.filter(item => item.status !== "archived");
      const lignes = visibles.map(item => {
        const statut = item.status === "to_verify" ? "À vérifier" : item.status === "outdated" ? "Périmé" : "Actif";
        return "[" + (item.key || "clé inconnue") + " · " + (item.category || "observation") + " · " + statut + "] " + (item.value?.texte || item.value?.description || JSON.stringify(item.value));
      }).filter(Boolean);
      reponse(lignes.length ? "Mémoire structurée :\\n" + lignes.join("\\n") : "Aucun souvenir structuré actif.");
    }).catch(() => reponse("Je n’ai pas réussi à lire les souvenirs."));
  } else if (/^memoire\s+verifier\s+/.test(normalisee)) {
    const cle = texte.replace(/^mémoire\s+vérifier\s+/i, "").trim();
    window.JarvisMemory.mettreAJourMemoire(cle, { status: "active", confirmed: true })
      .then(ok => reponse(ok ? "Souvenir confirmé et réactivé." : "Je ne trouve pas cette clé de mémoire."))
      .catch(() => reponse("Impossible de confirmer ce souvenir."));
  } else if (/^memoire\s+archiver\s+/.test(normalisee)) {
    const cle = texte.replace(/^mémoire\s+archiver\s+/i, "").trim();
    window.JarvisMemory.mettreAJourMemoire(cle, { status: "archived" })
      .then(ok => reponse(ok ? "Souvenir archivé. Il ne sera plus utilisé pour le contexte." : "Je ne trouve pas cette clé de mémoire."))
      .catch(() => reponse("Impossible d’archiver ce souvenir."));
  } else if (/^memoire\s+supprimer\s+/.test(normalisee)) {
    const cle = texte.replace(/^mémoire\s+supprimer\s+/i, "").trim();
    if (!cle) reponse("Indique la clé exacte à supprimer.");
    else if (!window.confirm("Supprimer définitivement ce souvenir de la mémoire locale ?")) reponse("Suppression annulée.");
    else window.JarvisMemory.supprimerMemoire(cle).then(() => reponse("Souvenir supprimé de la mémoire locale."))
      .catch(() => reponse("Impossible de supprimer ce souvenir."));
  } else if (/^(historique|memoire)\s+(chercher|rechercher)\s+/.test(normalisee)) {
    const terme = texte.replace(/^(historique|mémoire|memoire)\s+(chercher|rechercher)\s+/i, "").trim();
    if (!terme) reponse("Indique un mot ou une expression à retrouver.");
    else if (!window.JarvisMemory) reponse("La mémoire longue durée n’est pas disponible dans cette version.");
    else {
      window.JarvisMemory.rechercher(terme, 20).then(resultats => {
        reponse(resultats.length
          ? `J’ai retrouvé ${resultats.length} passage(s) contenant « ${terme} » : ${resultats.slice(0, 8).map(item => item.texte.slice(0, 180)).join(" | ")}`
          : `Je n’ai retrouvé aucun passage contenant « ${terme} ».`);
      }).catch(() => reponse("Je n’ai pas réussi à consulter la mémoire."));
    }
  } else if (/^(memoire|historique)\s+(combien|statut|etat)\b/.test(normalisee)) {
    if (!window.JarvisMemory) reponse("La mémoire longue durée n’est pas disponible.");
    else window.JarvisMemory.compter().then(nombre => reponse(`Ma mémoire contient actuellement ${nombre} message(s). Les anciens échanges restent stockés sur cet appareil.`))
      .catch(() => reponse("Je n’ai pas réussi à compter les souvenirs."));
  } else if (normalisee.includes("effacer la conversation") || normalisee.includes("oublier la conversation")) {
    if (window.confirm("Effacer tout l’historique de Jarvis sur cet appareil ? Cette action est irréversible.")) {
      const effacement = window.JarvisMemory ? window.JarvisMemory.effacer() : Promise.resolve();
      effacement.then(() => {
        localStorage.removeItem(CLE_CONVERSATION);
        localStorage.setItem(CLE_MIGRATION_MEMOIRE, "oui");
        $("#messages-assistant").replaceChildren();
        ajouterMessage("Historique effacé. Je repars de zéro.");
      }).catch(() => reponse("Je n’ai pas réussi à effacer la mémoire."));
    }
  } else if (window.JarvisAI?.estConfigure()) {
    reponse("Je réfléchis avec le modèle externe…");
    window.JarvisAI.repondre(texte).then(resultat => {
      reponse(resultat.answer);
      if (resultat.second_opinion_used && resultat.review?.critique) {
        reponse("SECOND AVIS INDÉPENDANT — " + resultat.review.model + "\\n" + resultat.review.critique);
      }
    }).catch(erreur => {
      reponse("Je n’ai pas pu joindre le serveur IA : " + erreur.message);
    });
  } else if (await repondreConversationLocale(texte, reponse)) {
    return;
  } else {
    reponse("Je t'écoute. Je peux retrouver des souvenirs et piloter les fonctions déjà disponibles dans le QG.");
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

function enregistrerServiceWorker() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;

  navigator.serviceWorker.register("./sw.js")
    .catch(erreur => console.warn("Le mode hors ligne n’a pas pu être activé.", erreur));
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

  $("#restaurer-sauvegarde")?.addEventListener("click", restaurerSauvegardeAutomatique);
  $("#exporter-fichiers")?.addEventListener("click", telechargerSauvegarde);
  $("#ouvrir-import-fichiers")?.addEventListener("click", () => $("#import-fichiers")?.click());
  $("#import-fichiers")?.addEventListener("change", importerFichiers);

  chargerConversation();
  $("#formulaire-assistant")?.addEventListener("submit", envoyerCommande);
  $("#import-chatgpt")?.addEventListener("change", importerArchiveChatGPT);
  actualiserMemoires();
  $("#actualiser-memoires")?.addEventListener("click", actualiserMemoires);
  $("#recherche-memoires")?.addEventListener("input", actualiserMemoires);
  $("#exporter-memoires")?.addEventListener("click", exporterPackMemoires);
  $("#importer-memoires")?.addEventListener("change", importerPackMemoires);
  $("#liste-memoires")?.addEventListener("click", async event => {
    const bouton = event.target.closest("[data-memory-action]");
    if (!bouton) return;
    const { memoryAction: action, memoryKey: key } = bouton.dataset;
    if (action === "delete" && !window.confirm("Supprimer définitivement ce souvenir de cet appareil ?")) return;
    const changements = {
      confirm: { status: "active", confirmed: true },
      verify: { status: "to_verify" },
      archive: { status: "archived" },
      outdated: { status: "outdated" },
      reactivate: { status: "active" }
    };
    try {
      if (action === "delete") await window.JarvisMemory.supprimerMemoire(key);
      else if (action === "edit") {
        const souvenir = (await window.JarvisMemory.lireMemoires()).find(item => item.key === key);
        const ancienTexte = souvenir?.value?.texte || souvenir?.value?.description || "";
        const nouveauTexte = window.prompt("Corriger ce souvenir :", ancienTexte);
        if (nouveauTexte === null) return;
        if (!nouveauTexte.trim()) {
          afficherToast("Un souvenir ne peut pas être vide.");
          return;
        }
        await window.JarvisMemory.mettreAJourMemoire(key, { value: { ...(souvenir.value || {}), texte: nouveauTexte.trim() } });
      } else await window.JarvisMemory.mettreAJourMemoire(key, changements[action]);
      await actualiserMemoires();
      afficherToast(action === "delete" ? "Souvenir supprimé." : "Souvenir mis à jour.");
    } catch (_) {
      afficherToast("La modification de ce souvenir a échoué.");
    }
  });
  $("#exporter-debrief")?.addEventListener("click", exporterDebriefCopilote);
  $("#importer-debrief")?.addEventListener("change", importerDebriefCopilote);
  $("#enregistrer-connexion-ia")?.addEventListener("click", () => {
    const config = window.JarvisAI?.enregistrerConfig();
    const token = sessionStorage.getItem("jarvis-ai-token");
    const status = $("#etat-connexion-ia");
    if (!config) return;
    if (config.active && (!config.endpoint || !token)) {
      status.textContent = "Configuration incomplète : ajoute l’adresse du serveur et le jeton privé, puis réenregistre.";
      return;
    }
    status.textContent = config.active
      ? "Configuration enregistrée. Les appels API peuvent être facturés séparément ; aucun appel n’est fait avant ton prochain message."
      : "IA externe désactivée. Jarvis reste en mode local.";
    afficherToast("Configuration IA enregistrée sur cet appareil.");
  });
  window.JarvisAI?.afficherConfig();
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
  actualiserEtatSauvegarde();
  ouvrirDepuisAdresse();
  enregistrerServiceWorker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiser);
} else {
  initialiser();
}
