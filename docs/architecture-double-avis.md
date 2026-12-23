# Jarvis — architecture de la double consultation

## État honnête au 23 décembre 2026

- Le site GitHub Pages est une interface statique.
- L'historique et les souvenirs importés sont conservés dans le navigateur (IndexedDB).
- L'assistant actuel exécute des commandes locales : il n'est pas encore relié à un modèle de langage.
- Aucune clé API, aucun secret et aucun contenu personnel ne doivent être ajoutés à ce dépôt public.
- La double consultation n'est pas active tant qu'un serveur privé n'a pas été déployé et configuré.

## Architecture cible

1. **Jarvis (assistant principal)** reçoit le message et les extraits de mémoire strictement pertinents.
2. **Mémoire locale** recherche les passages utiles dans IndexedDB. L'archive complète ne doit pas être envoyée à chaque requête.
3. **Déclencheur de second avis** : Jarvis sollicite le réviseur uniquement si le sujet est important, ambigu, contradictoire, incertain ou engage une décision significative. Les demandes simples ne déclenchent pas ce coût supplémentaire.
4. **Réviseur indépendant** reçoit la question, la réponse provisoire et les seuls extraits nécessaires. Il cherche les erreurs, les hypothèses non fondées, les contradictions et les risques oubliés.
5. **Synthèse** : Jarvis présente une réponse finale, signale les désaccords réels et distingue faits, souvenirs et interprétations.
6. **Testeur** : une tâche séparée évalue Jarvis sur des questions de mémoire et des scénarios simulés. Il ne doit jamais inventer un souvenir manquant ; il doit répondre « je ne sais pas » et demander une vérification.

## Contrat de requête prévu

Le navigateur enverra au serveur privé un objet de la forme :

```json
{
  "message": "Question actuelle de l'utilisateur",
  "memory_context": [
    {
      "text": "Extrait pertinent de mémoire",
      "kind": "fact",
      "date": "2026-12-23"
    }
  ],
  "request_second_opinion": true
}
```

Le serveur renverra une réponse structurée :

```json
{
  "answer": "Réponse finale de Jarvis",
  "second_opinion_used": true,
  "review": {
    "concerns": [],
    "disagreements": [],
    "confidence": "medium"
  }
}
```

Ces exemples décrivent le contrat ; ils ne constituent pas encore une connexion opérationnelle.

## Sécurité non négociable

- La clé OpenAI reste dans une variable secrète du serveur, jamais dans le navigateur, Git ou un fichier public.
- Le serveur doit exiger une authentification, limiter les requêtes et appliquer un plafond de dépense.
- Le navigateur ne transmet que les extraits utiles, pas l'archive entière par défaut.
- Les données personnelles ne sont transmises au fournisseur que lorsque la fonction est activée et que l'utilisateur en est informé.
- Aucun paiement, abonnement, achat ou action externe ne peut être déclenché par le modèle.
- Prévoir un interrupteur général « IA externe : désactivée » et un interrupteur « second avis : désactivé ».
- En cas d'absence de serveur, de quota ou d'erreur, Jarvis reste en mode local et l'indique clairement.

## Ordre de réalisation

1. Stabiliser et tester l'import et la recherche de mémoire locale.
2. Créer le serveur privé (hors GitHub Pages) avec authentification et secrets.
3. Tester le serveur avec des données fictives, sans archive personnelle.
4. Connecter l'interface au serveur, avec les deux interrupteurs désactivés par défaut.
5. Ajouter le réviseur indépendant et le journal des avis (sans stocker de données sensibles inutilement).
6. Construire le banc de test : exactitude mémoire, distinction fait/interprétation, refus d'inventer, qualité des scénarios, détection des contradictions.
7. N'activer les appels payants qu'après configuration explicite d'un budget maximal.

## Critères d'acceptation

- Aucune clé dans le dépôt, le bundle front-end ou le navigateur.
- Une requête simple ne déclenche pas automatiquement un second appel.
- Les réponses distinguent ce qui est sourcé, inféré ou inconnu.
- Les souvenirs contradictoires sont présentés comme tels, sans choisir arbitrairement.
- Le testeur peut signaler une erreur et enregistrer un résultat daté.
- Le mode local fonctionne même si l'API est indisponible.
