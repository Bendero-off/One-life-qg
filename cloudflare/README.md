# Déployer le cerveau conversationnel gratuit de Jarvis

Ce dossier contient le serveur privé qui relie Jarvis à **Cloudflare Workers AI**. Il n'utilise plus l'API OpenAI et ne demande aucune clé OpenAI.

## Ce que nous avons choisi

- Modèle principal : `@cf/zai-org/glm-4.7-flash`, multilingue, optimisé pour le dialogue, le suivi d'instructions et les échanges multi-tours.
- Offre Cloudflare Workers AI Free : allocation de 10 000 Neurons par jour.
- Quand le quota gratuit est épuisé, les requêtes gratuites échouent jusqu'à la remise à zéro quotidienne. Ne pas passer à Workers Paid.
- Les appels de second avis consomment eux aussi le quota ; l'option reste désactivée par défaut.
- Le serveur envoie au modèle le message, jusqu'à 14 tours récents et au maximum 8 extraits mémoire choisis par Jarvis si l'utilisateur a activé cette option.
- Le modèle GLM-4.7-Flash est annoncé avec une politique Zero Data Retention par Cloudflare.
- Un jeton privé protège l'accès au Worker. Aucune clé API OpenAI n'est nécessaire.

Sources officielles :
- [Quota et tarification Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Modèle GLM-4.7-Flash](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/)
- [Binding Workers AI](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/)

## Déploiement dans Cloudflare

1. Ouvre [Cloudflare Dashboard](https://dash.cloudflare.com/) et connecte-toi ou crée un compte gratuit.
2. Va dans **Workers & Pages**, puis crée un Worker nommé `one-life-jarvis-api` ou connecte le dépôt GitHub `Bendero-off/One-life-qg` avec le dossier racine `cloudflare`.
3. Le fichier `wrangler.jsonc` déclare déjà le binding AI nommé `AI`. Si tu crées le Worker depuis le tableau de bord sans importer cette configuration, ouvre **Settings → Bindings → Add → Workers AI**, nom du binding : `AI`, puis enregistre.
4. Dans **Settings → Variables and Secrets**, ajoute un secret nommé `JARVIS_ACCESS_TOKEN`. Choisis un long mot de passe aléatoire et conserve-le dans un endroit privé.
5. Déploie le Worker. Aucune variable `OPENAI_API_KEY`, aucun crédit API OpenAI et aucune carte bancaire pour l'API OpenAI ne sont nécessaires.
6. L'adresse du Worker ressemble à `https://one-life-jarvis-api.<ton-compte>.workers.dev`. Ouvre cette adresse suivie de `/health`. Le résultat doit indiquer `"mode":"workers-ai-ready"`.
7. Dans Jarvis, ouvre **Assistant → Cerveau conversationnel gratuit**. Colle l'adresse du Worker et le même `JARVIS_ACCESS_TOKEN`, active le cerveau conversationnel, puis enregistre.

## Déploiement automatique depuis GitHub

Le dépôt contient aussi le workflow `.github/workflows/deploy-cloudflare.yml`. Une modification de `cloudflare/**` sur `main` déclenche le déploiement du Worker et configure son secret privé. Pour l'activer une seule fois :

1. Dans Cloudflare, crée un API Token avec le modèle **Edit Cloudflare Workers**, limité au compte qui héberge Jarvis. Le jeton doit pouvoir modifier/déployer les Workers.
2. Récupère l'Account ID du même compte Cloudflare.
3. Dans GitHub, ouvre **Settings → Secrets and variables → Actions → New repository secret** pour le dépôt `Bendero-off/One-life-qg`.
4. Ajoute ces trois secrets :
   - `CLOUDFLARE_API_TOKEN` : le jeton API Cloudflare.
   - `CLOUDFLARE_ACCOUNT_ID` : l'identifiant du compte Cloudflare.
   - `JARVIS_ACCESS_TOKEN` : un long jeton aléatoire privé choisi pour protéger Jarvis.
5. Le prochain push qui modifie `cloudflare/**`, ou le lancement manuel du workflow **Déployer le cerveau Jarvis sur Cloudflare**, déploiera le Worker et poussera le secret `JARVIS_ACCESS_TOKEN` dans Cloudflare.
6. Récupère l'URL `workers.dev` affichée dans les logs de déploiement. Dans Jarvis, renseigne cette URL et exactement le même `JARVIS_ACCESS_TOKEN` dans **Assistant → Cerveau conversationnel gratuit**.

Les secrets restent dans les coffres GitHub Actions et Cloudflare : ils ne doivent jamais être ajoutés aux fichiers du dépôt, ni envoyés dans une conversation.

## Protection contre les dépenses

- Reste sur l'offre **Workers Free**.
- N'active pas Workers Paid.
- Le quota gratuit de Workers AI est de 10 000 Neurons par jour. Lorsqu'il est atteint, les appels gratuits sont refusés ; Jarvis ne doit pas basculer vers une facturation payante.
- Ne crée pas de clé OpenAI et ne renseigne aucun moyen de paiement pour ce projet.
- Le second avis est facultatif et augmente la consommation du quota.

## Confidentialité

Le message et les 14 derniers tours de conversation sont transmis à Cloudflare Workers AI quand le cerveau conversationnel est activé. Les extraits de l'archive ChatGPT ne sont transmis que si l'utilisateur coche explicitement l'option correspondante. Ne jamais placer le fichier de souvenirs privé, l'archive ChatGPT ou le jeton secret dans le dépôt GitHub public.
