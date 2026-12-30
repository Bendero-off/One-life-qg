# One Life — Quartier général

**One Life** est une application web personnelle entièrement en français, conçue pour iPhone et les écrans plus grands.

## Fonctionnalités

- Page d’accueil et tableau de bord
- Pilotage de projets : objectif, prochaine étape, échéance, statut, historique, pause/reprise et archivage
- Quartier général du jour : mission principale, trois priorités cochables et notes quotidiennes sauvegardées localement
- Carnet des 90 dernières journées actives : les missions, priorités terminées et notes ne disparaissent plus au changement de date
- Export complet et restauration du carnet quotidien avec les fichiers personnels
- Gestion locale des fichiers : créer, modifier et supprimer
- Import de sauvegardes JSON et de notes TXT/Markdown
- Export de tous les fichiers, du journal quotidien et des projets dans une sauvegarde JSON
- Copie automatique de l’état précédent avant chaque enregistrement
- Restauration de la dernière sauvegarde automatique, après confirmation
- Paramètres et préférences
- Assistant conversationnel local, avec connexion facultative à Cloudflare Workers AI sur quota gratuit
- Recherche mémoire classée par pertinence dans toute l’archive locale (pas seulement les derniers messages), avec priorité aux correspondances fortes et aux messages de l’utilisateur
- Recherche locale de quelques extraits mémoire pertinents avant transmission au modèle IA (jamais l’archive complète par défaut)
- Second avis facultatif via un second appel au modèle, consommant le quota gratuit
- Historique de conversation persistant dans IndexedDB, sans plafond fixe de 40 messages
- Recherche dans l’historique complet enregistré et affichage des 100 messages les plus récents
- Import local de l’archive ChatGPT (`conversations.json`) avec dédoublonnage par conversation
- Mémoire structurée avec catégories, statuts actif/à vérifier/périmé/archivé, dates et niveau de confiance
- Interface de gestion des souvenirs sur iPhone : consulter les clés, rechercher dans les souvenirs, corriger le texte, confirmer, signaler comme incertain, réactiver, marquer périmé, archiver ou supprimer avec confirmation
- Export et import autonomes d’un pack de souvenirs structurés JSON, avec confirmation avant remplacement
- Commandes Jarvis pour noter un souvenir par catégorie : `mémoire noter projet : …`, `mémoire noter objectif : …`, `mémoire noter a-verifier : …`\n- Commandes Jarvis pour consulter, confirmer, archiver et supprimer un souvenir par sa clé exacte
- Import de souvenirs structurés privés depuis un pack JSON personnel
- Pont bidirectionnel gratuit de débrief : export privé des 200 derniers messages et souvenirs structurés vers ChatGPT, puis import d’un débrief dans Jarvis
- Interface responsive et navigation mobile
- Mise en cache des ressources essentielles pour une utilisation hors ligne après le premier chargement

## Utilisation

### Commandes de pilotage des projets

- `projet : Nom | Objectif | Prochaine étape | AAAA-MM-JJ` — créer un projet (l’objectif, l’étape et l’échéance sont facultatifs).
- `mes projets` — consulter les projets actifs, en pause et terminés.
- `projet étape : Nom exact | Nouvelle étape` — mettre à jour la prochaine action.

Les projets peuvent aussi être modifiés, mis en pause, repris, terminés ou archivés depuis l’interface. Ils sont conservés localement et inclus dans la sauvegarde complète.

## Utilisation

Ouvre simplement `index.html` dans ton navigateur.

Les fichiers créés dans l’application sont enregistrés localement dans le navigateur avec `localStorage`. L’historique de Jarvis est conservé dans IndexedDB : il n’est plus limité à 40 messages. Tu peux importer l’archive `conversations.json` fournie par l’export ChatGPT, ou un pack JSON privé de souvenirs Jarvis. Les imports restent sur l’appareil et les conversations déjà importées sont ignorées. Les données restent propres à ce navigateur et ne sont pas synchronisées avec GitHub ni automatiquement transférées vers un autre appareil. La capacité dépend de l’espace de stockage accordé par le navigateur ; ce n’est donc pas une mémoire illimitée ni une sauvegarde cloud. Après un premier chargement réussi en HTTPS, un service worker met en cache l’interface et ses ressources essentielles pour permettre de rouvrir l’application hors connexion. Les changements publiés nécessitent une connexion pour être récupérés.

### Sauvegardes et récupération

- **Sauvegarde automatique :** avant chaque enregistrement, l’application tente de conserver une copie de l’état précédent dans le stockage local du navigateur.
- **Restauration :** le bouton de restauration remplace les fichiers affichés par cette copie, après confirmation. L’état présent juste avant la restauration est conservé comme sauvegarde automatique.
- **Export conseillé :** utilise régulièrement « Exporter tout » et conserve le fichier JSON dans un emplacement séparé (par exemple un espace cloud ou un ordinateur).
- **Import :** les fichiers JSON, TXT et Markdown de 5 Mo maximum chacun peuvent être importés. Les notes TXT/Markdown deviennent des fichiers de l’application.

**Limite importante :** la copie automatique locale ne protège pas contre l’effacement des données du navigateur, la perte de l’appareil ou une panne du stockage. Pour une sauvegarde indépendante, garde un export JSON hors de l’appareil.

## Prochaine étape : Jarvis à double avis

La constitution comportementale de Jarvis est documentée dans [`docs/constitution-jarvis.md`](docs/constitution-jarvis.md). L'architecture cible et ses règles de sécurité sont documentées dans [`docs/architecture-double-avis.md`](docs/architecture-double-avis.md). Le protocole d'évaluation du réviseur et les scénarios de test sont dans [`docs/protocole-testeur-jarvis.md`](docs/protocole-testeur-jarvis.md).

**Important :** ces documents préparent la connexion, mais aucune IA externe ni double consultation n'est encore active. GitHub Pages ne peut pas protéger une clé API ; un serveur privé authentifié est nécessaire. Aucun secret ou souvenir personnel ne doit être commité dans ce dépôt public.

## Vérifications automatiques

Le workflow GitHub Actions `.github/workflows/quality.yml` vérifie :

- la syntaxe JavaScript de `js/app.js` avec `node --check` ;
- la présence des commandes et contrôles principaux avec `scripts/check-app.mjs`.

Ces contrôles sont des vérifications statiques. Ils ne remplacent pas un test manuel dans Safari ou un autre navigateur.

## Structure

- `index.html` — structure de l’application
- `css/styles.css` — mise en page responsive
- `js/app.js` — navigation, fichiers, sauvegardes, paramètres et assistant
- `js/memory.js` — mémoire persistante et recherche d’historique avec IndexedDB
- `manifest.webmanifest` — métadonnées d’installation de l’application
- `sw.js` — cache des ressources et repli hors ligne
- `assets/one-life-icon.svg` — icône de l’application
- `scripts/check-app.mjs` — contrôles statiques
- `.github/workflows/quality.yml` — workflow de vérification

## Démonstration GitHub Pages

Dans les paramètres du dépôt GitHub, va dans **Pages**, puis dans **Source**, sélectionne **Deploy from a branch**. Choisis la branche `main`, le dossier `/ (root)`, puis enregistre.
