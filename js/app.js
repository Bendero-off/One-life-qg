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
    version: 1,
    exporteLe: new Date().toISOString(),
    fichiers: lireFichiers()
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

async function repondreConversationLocale(texte, reponse) {
  const question = normaliserCommande(texte);

  if (/\b(salut|bonjour|bonsoir|tu es la|t es la|on peut parler|parler a mon assistant|parler avec toi|tu peux me parler)\b/.test(question)) {
    reponse("Oui capitaine, je suis là. ❤️🏴‍☠️ Mais je dois être transparent : sans connexion à un modèle IA, je ne peux pas encore tenir une conversation libre. Je peux gérer les commandes et quelques questions prévues. Pour discuter vraiment, il faudra connecter le modèle — sans activer de dépense sans ton accord.");
    return true;
  }

  if (/\b(premieres questions|premiere question|devine|tu penses que je vais te demander)\b/.test(question)) {
    reponse("Je parierais sur trois tests : « Tu sais qui je suis ? », « Qu’est-ce que tu as retenu de mon histoire et de mes projets ? » et « Est-ce que tu sais me contredire plutôt que simplement me dire oui ? » C’est une déduction à partir de notre échange, pas une certitude. À toi de me noter. 🏴‍☠️");
    return true;
  }

  if (/\b(qui je suis|ce que tu sais de moi|qu est ce que tu sais sur moi|tu me connais)\b/.test(question)) {
    if (!window.JarvisMemory) {
      reponse("Je n’ai pas accès à ma mémoire longue durée dans cette version. Je peux seulement consulter les messages visibles ici.");
      return true;
    }
    try {
      const memoires = await window.JarvisMemory.lireMemoires();
      const lignes = memoires.map(item => {
        const valeur = item?.value;
        if (typeof valeur === "string") return valeur;
        if (typeof valeur?.texte === "string") return valeur.texte;
        if (typeof valeur?.description === "string") return valeur.description;
        return "";
      }).filter(Boolean);
      if (!lignes.length) {
        reponse("Je ne veux pas faire semblant de te connaître. Pour l’instant, je n’ai pas encore reçu de souvenirs structurés. Importe le fichier de souvenirs privé dans le pont entre copilotes, puis repose-moi la question.");
      } else {
        reponse("Voilà ce que mes souvenirs structurés me permettent de dire : " + lignes.slice(0, 12).join(" • ") + " Je distingue ces souvenirs de ce que je pourrais seulement supposer.");
      }
    } catch (_) {
      reponse("Je n’arrive pas à ouvrir ma mémoire locale pour le moment.");
    }
    return true;
  }

  if (/\b(quels sont nos projets|notre projet|one life|jarvis)\b/.test(question) &&
      /\b(projet|construisons|construit|sais tu)\b/.test(question)) {
    reponse("Je sais que mon rôle ici est de t’aider à construire One Life QG : un espace personnel avec fichiers, notes, mémoire locale et, plus tard, une vraie conversation intelligente. Je peux te dire ce qui est déjà codé, mais je ne dois pas prétendre que les fonctions non connectées marchent déjà.");
    return true;
  }

  return false;
}

async function traiterCommande(commande) {
  const texte = commande.trim();
  const normalisee = normaliserCommande(texte);
  if (!texte) return;
  ajouterMessage(texte, true);
  const fichiers = lireFichiers();
  const reponse = message => ajouterMessage(message);

  if (/^(aide|help|commandes|que sais tu faire)\b/.test(normalisee)) {
    reponse("Voici mes commandes : « nouveau fichier » ; « note : titre | contenu » pour enregistrer directement ; « mes fichiers » ; « chercher mot-clé » ; « ouvrir nom » ; « paramètres » ; « tableau de bord » ; « accueil ».");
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
  } else if (/^memoire\\s+noter\\s*[:：]/.test(normalisee)) {
    const valeur = texte.replace(/^mémoire\\s+noter\\s*[:：]/i, "").trim();
    if (!valeur) reponse("Écris ce que tu veux conserver après « mémoire noter : ».");
    else window.JarvisMemory.enregistrerMemoire("note-" + Date.now(), { type: "observation", texte: valeur })
      .then(() => reponse("Je conserve cette observation dans ma mémoire locale."))
      .catch(() => reponse("Je n’ai pas réussi à enregistrer cette mémoire."));
  } else if (/^memoire\\s+profil\b/.test(normalisee)) {
    window.JarvisMemory.lireMemoires().then(memoires => {
      const lignes = memoires.map(item => item.value?.texte || JSON.stringify(item.value)).filter(Boolean);
      reponse(lignes.length ? "Souvenirs structurés : " + lignes.join(" | ") : "Aucun souvenir structuré importé pour le moment.");
    }).catch(() => reponse("Je n’ai pas réussi à lire les souvenirs."));
  } else if (/^(historique|memoire)\\s+(chercher|rechercher)\\s+/.test(normalisee)) {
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
  } else if (await repondreConversationLocale(texte, reponse)) {
    return;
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
  } else {
    reponse("Je n’ai pas encore cette compétence. Écris « aide » pour voir mes commandes. L’IA externe n’est pas configurée ou activée ; je reste en mode local.");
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
