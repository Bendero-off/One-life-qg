# Jarvis — architecture conversationnelle gratuite

## État au 23 décembre 2026

- Le site GitHub Pages est une interface statique.
- L'historique de Jarvis et les souvenirs importés sont conservés dans le navigateur (IndexedDB).
- Le mode local répond naturellement à quelques intentions et recherche des passages de mémoire, mais ne remplace pas un grand modèle de langage.
- Le serveur Cloudflare Worker est maintenant préparé pour **Cloudflare Workers AI**, sans clé OpenAI.
- Le déploiement du Worker, le binding `AI` et le secret `JARVIS_ACCESS_TOKEN` restent à configurer dans le compte Cloudflare.
- Le modèle retenu est `@cf/zai-org/glm-4.7-flash`, disponible dans le catalogue Workers AI Free avec une allocation annoncée de 10 000 Neurons par jour.
- Aucun secret ou contenu personnel ne doit être ajouté au dépôt public.

## Architecture

1. **Interface** : reçoit les messages et affiche les réponses.
2. **Mémoire locale** : conserve les échanges et importe l'archive ChatGPT dans IndexedDB.
3. **Récupération** : isole la conversation Jarvis en cours et recherche jusqu'à 8 extraits mémoire pertinents si l'utilisateur a activé cette transmission.
4. **Serveur privé** : vérifie le jeton d'accès, limite la taille des messages et appelle Workers AI.
5. **Modèle conversationnel** : reçoit le message, les 14 derniers tours de la conversation active et les extraits explicitement autorisés.
6. **Second avis** : un second appel au modèle peut critiquer une réponse. Il consomme une part supplémentaire du quota quotidien et reste désactivé par défaut.
7. **Mode de secours** : si le serveur ou le quota gratuit est indisponible, Jarvis reste en mode local et l'indique.

## Contrat de requête

Le navigateur envoie au Worker :
- le message actuel ;
- jusqu'à 14 tours récents de la conversation Jarvis active ;
- au maximum 8 extraits de mémoire, uniquement si l'utilisateur a activé cette option ;
- un indicateur facultatif de second avis.

L'archive ChatGPT complète n'est jamais transmise à chaque message.

## Confidentialité et sécurité

- Le jeton d'accès est un secret Cloudflare et ne doit jamais être commité.
- Aucune clé API OpenAI n'est utilisée.
- Les messages et les 14 derniers tours sont transmis à Cloudflare lorsque le cerveau conversationnel est activé.
- Les extraits d'archives sont transmis uniquement avec le consentement explicite correspondant dans les réglages.
- Le modèle GLM-4.7-Flash est annoncé par Cloudflare avec une politique Zero Data Retention ; vérifier les conditions du fournisseur avant d'envoyer des données très sensibles.
- Rester sur Workers Free. L'allocation gratuite est limitée ; les appels échouent lorsque le quota est épuisé. Ne jamais activer Workers Paid pour contourner la limite.
- Aucun paiement, abonnement, achat, publication ou engagement externe ne peut être déclenché par le modèle.
- Le Worker exige un jeton privé et vérifie l'origine autorisée. Le contrôle CORS n'est pas à lui seul une authentification ; le jeton est indispensable.

## Modèle de coût

Workers AI Free annonce 10 000 Neurons par jour. Le quota se réinitialise chaque jour. Les appels au second avis consomment également ce quota. Le Worker ne possède aucun mécanisme de facturation OpenAI et ne bascule pas automatiquement vers une offre payante.

## Critères d'acceptation

- Aucune clé ou donnée privée dans le dépôt public.
- Le fil conversationnel courant est transmis sans mélanger les anciennes conversations importées.
- Les souvenirs d'archive sont désactivables.
- Une question simple ne déclenche pas automatiquement un second avis.
- Jarvis distingue les souvenirs, les faits, les hypothèses et les inconnues.
- En cas d'absence de serveur ou de quota, le mode local continue à fonctionner.
