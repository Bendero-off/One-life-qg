# Déployer le serveur privé de Jarvis

Ce dossier contient le serveur Cloudflare Worker. Il n'est pas déployé automatiquement par GitHub Pages.

## Ce que fait le serveur

- Protège l'accès avec un secret distinct de la clé OpenAI.
- Appelle l'API OpenAI Responses depuis le serveur, jamais depuis le navigateur.
- N'envoie que le message actuel et au maximum 8 extraits mémoire transmis par l'interface.
- N'enregistre pas l'état des réponses côté API (`store: false`).
- Lance un second avis uniquement si `request_second_opinion: true`.
- N'exécute aucun outil, achat ou paiement.

Le second avis est un appel API distinct, pas cette conversation ChatGPT en direct. Les deux rôles utilisent le modèle configuré ; on pourra choisir deux modèles différents après le premier test.

## Pré-requis et coûts

Cloudflare Workers propose une offre gratuite avec des limites. L'utilisation de l'API OpenAI est facturée séparément de ChatGPT. N'ajoute aucun moyen de paiement et n'active aucun crédit payant sans avoir décidé d'un plafond. Sources : [limites Workers](https://developers.cloudflare.com/workers/platform/limits/) et [facturation API OpenAI](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform).

## Déploiement (à faire dans ton compte Cloudflare)

1. Crée/ouvre un compte sur [Cloudflare](https://dash.cloudflare.com/).
2. Depuis un ordinateur ou un terminal, installe Wrangler et connecte-toi : `npm install -g wrangler`, puis `wrangler login`.
3. Dans le dossier `cloudflare` du dépôt cloné, crée les secrets :
   - `npx wrangler secret put OPENAI_API_KEY` puis colle ta clé OpenAI dans le terminal Cloudflare.
   - `npx wrangler secret put JARVIS_ACCESS_TOKEN` puis colle un mot de passe long et aléatoire que tu conserves dans ton gestionnaire de mots de passe.
4. Déploie avec `npx wrangler deploy`.
5. Cloudflare affichera une URL `https://one-life-jarvis-api.<ton-compte>.workers.dev`. Ne partage pas les secrets dans ChatGPT, GitHub ou une capture d'écran.

## À ne pas faire

- Ne jamais mettre `OPENAI_API_KEY` dans `index.html`, `js/*.js`, GitHub Pages ou un fichier commité.
- Ne pas activer les appels API tant que l'URL et le jeton privé ne sont pas configurés dans les réglages de Jarvis.
- Ne pas importer l'archive ChatGPT dans une page publique ni transmettre toute l'archive à chaque message.

## Test de santé

Ouvre `https://<ton-worker>.workers.dev/health`. La réponse attendue est `{"ok":true,"service":"one-life-jarvis-api","mode":"ready"}`. Ce test ne prouve pas encore que les secrets OpenAI sont valides ; il vérifie uniquement que le Worker répond.
