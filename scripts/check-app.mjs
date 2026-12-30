import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("index.html", "utf8");
const js = readFileSync("js/app.js", "utf8");
const memory = readFileSync("js/memory.js", "utf8");
const daily = readFileSync("js/daily-command.js", "utf8");
const serviceWorker = readFileSync("sw.js", "utf8");

const requiredControls = [
  "exporter-fichiers",
  "ouvrir-import-fichiers",
  "import-fichiers",
  "restaurer-sauvegarde",
  "etat-sauvegarde"
];

for (const id of requiredControls) {
  assert.match(html, new RegExp(`id=["']${id}["']`), `Contrôle HTML manquant : ${id}`);
}

const requiredHandlers = [
  '$("#exporter-fichiers")?.addEventListener("click", telechargerSauvegarde)',
  '$("#ouvrir-import-fichiers")?.addEventListener("click", () => $("#import-fichiers")?.click())',
  '$("#import-fichiers")?.addEventListener("change", importerFichiers)',
  '$("#restaurer-sauvegarde")?.addEventListener("click", restaurerSauvegardeAutomatique)'
];

for (const handler of requiredHandlers) {
  assert.ok(js.includes(handler), `Événement JavaScript manquant : ${handler}`);
}

for (const fn of [
  "function telechargerSauvegarde()",
  "async function importerFichiers(event)",
  "function restaurerSauvegardeAutomatique()",
  "function actualiserEtatSauvegarde()"
]) {
  assert.ok(js.includes(fn), `Fonction attendue absente : ${fn}`);
}

assert.ok(html.includes('src="js/memory.js" defer'), "Le module de mémoire doit être chargé avant l’assistant.");
assert.ok(html.includes('src="js/ai.js" defer'), "Le client IA doit être chargé avant l’assistant.");
assert.ok(html.includes('id="ia-externe-active"'), "L’activation explicite de l’IA externe doit être disponible.");
assert.ok(html.includes('id="ia-memoire-autorisee"'), "Le consentement aux extraits mémoire doit être explicite.");
assert.ok(html.includes('id="ia-second-avis"'), "Le contrôle du second avis doit être présent.");
assert.ok(memory.includes("indexedDB.open(DB_NAME, DB_VERSION)"), "La mémoire persistante doit utiliser IndexedDB.");
assert.ok(memory.includes("importerExportChatGPT"), "L’import de conversations ChatGPT doit être disponible.");
assert.ok(memory.includes("importerMemoires"), "L’import de souvenirs privés doit être disponible.");
assert.ok(html.includes('id="import-chatgpt"'), "Le contrôle d’import de mémoire doit être présent.");
assert.ok(js.includes("importerArchiveChatGPT"), "Le gestionnaire d’import doit être présent.");
assert.ok(js.includes("MAX_MESSAGES_AFFICHES = 100"), "L’interface doit limiter uniquement le nombre de messages affichés.");
assert.ok(js.includes("historique|memoire"), "Les commandes de recherche mémoire doivent être présentes.");
assert.ok(serviceWorker.includes('"./js/memory.js"'), "Le module mémoire doit être mis en cache hors ligne.");
assert.ok(serviceWorker.includes('"./js/ai.js"'), "Le client IA doit être mis en cache hors ligne.");
assert.ok(js.includes("window.JarvisAI.repondre(texte)"), "L’assistant doit pouvoir appeler le client IA.");
assert.ok(js.includes("5 * 1024 * 1024"), "La limite de taille d'import de 5 Mo doit rester active.");
assert.ok(js.includes("one-life-qg-sauvegarde-auto"), "La clé de sauvegarde automatique doit être définie.");
assert.ok(js.includes('navigator.serviceWorker.register("./sw.js")'), "Le service worker doit être enregistré.");
assert.ok(serviceWorker.includes('caches.open(CACHE_NAME)'), "Le cache hors ligne doit être initialisé.");
assert.ok(serviceWorker.includes('requete.mode === "navigate"'), "La navigation doit disposer d’un repli hors ligne.");

console.log("Contrôles One Life QG : OK");

assert.ok(html.includes('id="exporter-debrief"'), "Le bouton de débrief vers ChatGPT doit être présent.");
assert.ok(html.includes('id="importer-debrief"'), "L’import de débrief vers Jarvis doit être présent.");
assert.ok(js.includes("exporterDebriefCopilote"), "L’export de débrief doit être branché.");
assert.ok(js.includes("importerDebriefCopilote"), "L’import de débrief doit être branché.");
assert.ok(memory.includes("creerDebrief") && memory.includes("importerDebrief"), "La mémoire doit prendre en charge les deux sens du pont.");

assert.ok(js.includes("async function repondreConversationLocale"), "Le mode local doit reconnaître quelques questions conversationnelles.");
assert.ok(js.includes("premieres questions"), "Jarvis doit pouvoir deviner les premières questions.");
assert.ok(js.includes("lireMemoires()"), "Jarvis doit pouvoir répondre à partir de ses souvenirs structurés.");

assert.ok(html.includes('id="titre-assistant">Parle à Jarvis</h1>'), "La conversation Jarvis doit être le premier bloc de l’espace assistant.");
assert.ok(html.indexOf('class="chat-panel chat-panel-primary"') < html.indexOf('id="titre-pont-copilotes"'), "La conversation doit apparaître avant les réglages et le pont.");
assert.ok(readFileSync("css/styles.css", "utf8").includes("--accent: #c62828"), "La palette rouge doit être active.");

assert.ok(js.includes("async function retrouverContexteLocal"), "La conversation locale doit rechercher des souvenirs pertinents.");
assert.ok(js.includes("Je t'écoute, capitaine."), "Le mode local doit répondre naturellement aux messages libres.");
assert.ok(js.includes("Je ne te renvoie plus vers une liste de commandes."), "Le mode local doit éviter le blocage sur les commandes.");
assert.ok(serviceWorker.includes("one-life-qg-static-v26"), "Le cache doit être renouvelé après les changements conversationnels.");

const aiClient = readFileSync("js/ai.js", "utf8");
const worker = readFileSync("cloudflare/worker.js", "utf8");
const workerConfig = readFileSync("cloudflare/wrangler.jsonc", "utf8");
assert.ok(aiClient.includes("lireConversationCourante(14)"), "Le client doit envoyer le contexte conversationnel récent.");
assert.ok(aiClient.includes("history,"), "Le client doit transmettre l'historique au Worker.");
assert.ok(worker.includes("env.AI.run(model"), "Le Worker doit utiliser le binding Workers AI, sans clé OpenAI.");
assert.ok(worker.includes("@cf/zai-org/glm-4.7-flash"), "Le modèle gratuit GLM-4.7-Flash doit être configuré.");
assert.ok(workerConfig.includes('"binding": "AI"'), "Le binding Workers AI doit être déclaré.");
assert.ok(!worker.includes("OPENAI_API_KEY"), "Aucune clé API OpenAI ne doit être nécessaire.");

assert.ok(memory.includes("lireConversationCourante"), "La mémoire doit isoler la conversation Jarvis des archives importées.");
assert.ok(aiClient.includes("lireConversationCourante(14)"), "Le modèle doit recevoir le fil de la conversation active, pas les messages d'anciennes conversations.");

assert.ok(html.includes('src="js/daily-command.js" defer'), "Le module du quartier général du jour doit être chargé.");
assert.ok(html.includes('id="daily-mission"'), "La mission principale du jour doit être disponible.");
assert.ok(html.includes('id="daily-task-form"'), "Le formulaire des trois priorités doit être présent.");
assert.ok(html.includes('id="daily-notes"'), "La zone de notes du jour doit être présente.");
assert.ok(serviceWorker.includes('"./js/daily-command.js"'), "Le module du jour doit être mis en cache hors ligne.");
assert.ok(readFileSync("js/daily-command.js", "utf8").includes("current.tasks.length >= 3"), "Le tableau doit limiter les priorités à trois.");

assert.ok(memory.includes("rechercherPertinent"), "La mémoire doit classer les souvenirs pertinents dans toute l’archive.");
assert.ok(js.includes("window.JarvisMemory.rechercherPertinent"), "La conversation locale doit utiliser la recherche pertinente.");
assert.ok(aiClient.includes("window.JarvisMemory.rechercherPertinent"), "Le cerveau IA doit utiliser la recherche pertinente.");

assert.ok(html.includes('id="exporter-memoires"') && html.includes('id="importer-memoires"'), "L’export et l’import des souvenirs doivent être accessibles.");
assert.ok(js.includes("exporterPackMemoires") && js.includes("importerPackMemoires"), "Les flux d’import/export mémoire doivent être gérés.");
assert.ok(html.includes('id="liste-memoires"') && js.includes("actualiserMemoires"), "La mémoire doit être consultable et modifiable depuis l’interface.");
assert.ok(js.includes("data-memory-action") && js.includes("window.confirm"), "Les actions mémoire doivent être accessibles et la suppression confirmée.");
assert.ok(js.includes('ajouterAction("Modifier", "edit")') && js.includes("nouveauTexte.trim()"), "Un souvenir doit pouvoir être corrigé depuis l’interface.");
assert.ok(js.includes('ajouterAction("À vérifier", "verify")') && js.includes('verify: { status: "to_verify" }'), "Un souvenir doit pouvoir être signalé comme incertain.");
assert.ok(js.includes("typeSaisi") && js.includes("category"), "Les nouveaux souvenirs doivent être classés par catégorie.");
assert.ok(memory.includes("mettreAJourMemoire") && memory.includes("supprimerMemoire"), "Les souvenirs doivent pouvoir être révisés et supprimés.");
assert.ok(memory.includes("CATEGORIES_MEMOIRE") && memory.includes("STATUTS_MEMOIRE"), "Les souvenirs doivent avoir des catégories et statuts explicites.");
assert.ok(aiClient.includes('item.status === "archived" || item.status === "outdated"'), "Les souvenirs archivés ou périmés ne doivent pas alimenter le contexte IA.");
assert.ok(js.includes("archiver") && js.includes("supprimer"), "Les commandes d’archivage et de suppression doivent être disponibles.");

assert.ok(daily.includes("MAX_HISTORY = 90") && daily.includes("function renderHistory"), "Le journal doit conserver et afficher les journées précédentes.");
assert.ok(daily.includes("window.OneLifeDaily = { exporter, importer, lire: read }"), "Le journal quotidien doit exposer son export et son import.");
assert.ok(html.includes('id="daily-history"'), "L’historique des journées doit être visible.");
assert.ok(js.includes("journalQuotidien: window.OneLifeDaily?.exporter() || null"), "La sauvegarde complète doit inclure le journal quotidien.");
assert.ok(js.includes("window.OneLifeDaily.importer(donnees.journalQuotidien)"), "La restauration doit pouvoir récupérer le journal quotidien.");

assert.ok(html.includes('id="recherche-memoires"'), "La mémoire doit proposer une recherche locale.");
assert.ok(js.includes('$("#recherche-memoires")?.addEventListener("input", actualiserMemoires)'), "La recherche mémoire doit filtrer au fil de la saisie.");
assert.ok(js.includes("Aucun souvenir ne correspond à cette recherche."), "La recherche mémoire doit afficher un état vide clair.");

assert.ok(html.includes('id="titre-projets"') && html.includes('id="liste-projets"'), "Le suivi des projets doit être visible.");
assert.ok(html.includes('src="js/projects.js" defer'), "Le module de projets doit être chargé.");
const projects = readFileSync("js/projects.js", "utf8");
assert.ok(projects.includes("function creer(data)") && projects.includes("function modifier(projectId"), "Les projets doivent pouvoir être créés et modifiés.");
assert.ok(projects.includes("function exporter()") && projects.includes("function importer(data"), "Les projets doivent pouvoir être sauvegardés et restaurés.");
assert.ok(projects.includes("textContent"), "Les contenus de projets doivent être rendus sans injection HTML.");
assert.ok(aiClient.includes("window.OneLifeProjects.lire()"), "Le client IA doit pouvoir retrouver les projets pertinents.");
assert.ok(js.includes("projets: window.OneLifeProjects?.exporter() || []"), "La sauvegarde complète doit inclure les projets.");
assert.ok(js.includes("window.OneLifeProjects.importer(donnees.projets)"), "La restauration doit pouvoir importer les projets.");
assert.ok(serviceWorker.includes('"./js/projects.js"'), "Le module projets doit être mis en cache hors ligne.");

assert.ok(js.includes("mes projets") && js.includes("projet étape"), "Jarvis doit pouvoir consulter les projets et actualiser leur prochaine étape.");
assert.ok(js.includes("projet : Nom | Objectif | Prochaine étape"), "Jarvis doit documenter la commande de création de projet.");
assert.ok(readFileSync("cloudflare/worker.js", "utf8").includes("65536"), "Le Worker doit limiter la taille des requêtes.");
