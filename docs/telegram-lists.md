# Listes privées des titres Telegram — 30 novembre 2026

Dans la conversation privée avec @Thebrowser365_bot :

- `/liste` : aide et choix du canal.
- `/liste public` ou `/liste normal` : films et séries du canal public.
- `/liste premium` : films et séries connus dans le canal Premium.
- `/liste public films`, `/liste public séries`, `/liste premium films`, `/liste premium séries` : filtre par type.
- `/liste public films 2` : accès direct à une page ; les boutons Précédent/Suivant permettent aussi de naviguer.

Les listes sont triées, dédupliquées par type/ID TMDB et affichées par pages de20titres. Une série ne paraît qu’une fois, quel que soit le nombre d’épisodes. Les années distinguent les versions d’un même titre. La sélection manuelle du site n’est pas utilisée comme preuve de présence d’une publication.

## Autorisation et isolation

Activation par `TELEGRAM_LIST_ENABLED=1` en Production seulement. Même politique que `/copier` : propriétaire Telegram actuel de l’un des deux canaux configurés, ou opérateur déjà explicitement autorisé par `TELEGRAM_COPY_ADMIN_IDS`. Rôle vérifié à chaque commande/callback. Les administrateurs ordinaires ne sont pas autorisés par défaut. Réponses privées uniquement ; aucune publication ou copie de média dans les canaux.12demandes/minute par utilisateur, traces de limitation expirant après60s.

Les callbacks sont bornés aux deux canaux et aux filtres autorisés, sans URL/ID de canal fourni par le client. Les boutons modifient le message de liste existant après acquittement du callback. Noms limités en longueur, messages sous4096caractères, pas de `parse_mode` HTML/Markdown. Aucun lien Premium, fichier, clé API ou référence `file_id` n’est retourné dans les listes.

L’index Premium `the-browser:{telegram-list:ID_PREMIUM}:posts` contient seulement les références de titres, versions et nombre d’entrées à vérifier. Les nouvelles publications et éditions Premium reçues par le webhook existant l’alimentent. Lua protège contre les retries et mises à jour anciennes. Cet index n’est pas lu par le catalogue public ; une publication Premium ne crée jamais une fiche publique.

## Ce que la liste sait réellement

Public : publications déjà présentes dans l’index synchronisé du canal public, annonces et médias identifiés.

Premium : index privé des publications reçues depuis l’activation, plus reçus durables de copies confirmées par le bot. Lecture bornée de `the-browser:telegram-copy:SOURCE:PREMIUM:*`, sans nouveau transfert. Seuls les reçus `copied` avec identifiants source/destination/message cohérents sont retenus ; affiches et réservations incertaines exclues. Compatibilité avec l’ancien script (`seriesId`) et le worker (`kind`, `titleId`). Une édition Premium observée prévaut sur l’ancien reçu du même message.

**Telegram ne permet pas au bot de relire tout l’historique.** Les anciens envois manuels peuvent manquer ; les suppressions ne sont pas notifiées. Les listes indiquent donc « inventaire connu du bot », avec les publications non identifiées à vérifier. Pas d’affirmation de lecture/présence physique actuelle de toutes les vidéos. Un export du canal serait nécessaire pour compléter les anciens ajouts manuels non enregistrés.

## Vérifications

Lecture réelle sans envoi : public1067publications/112titres (78films,34séries) ; Premium88copies confirmées de Tout le monde déteste Chris, soit1série. Aucune copie supplémentaire ni message de test envoyé à un utilisateur réel.

188tests unitaires ;11résultats d’intégration Redis réel isolé pour rôles, données privées, reçus anciens/nouveaux, absence de doublons, éditions, ordre des événements et limitation. Parcours HTTP webhook/Redis isolé réussi : secret invalide refusé, canaux étrangers ignorés, publication/édition Premium indexée, commandes et callbacks du propriétaire, autre membre refusé, aucune référence Premium dans le catalogue public. Paiements et commande de copie existante conservés dans ce parcours. Lint ciblé et build réussis.

Livré sur main289f356 et Production dpl_2XVbrxBxVPAoeAm4DSBF6Arzmu5J Ready, SHA Git vérifié via API Vercel. Activation Production vérifiée, menu propriétaire copier/copie/liste confirmé. Bot administrateur dans les deux canaux ; webhook existant conservé,0update en attente et aucune erreur. Site200/112cartes ; readiness privé Stripe/SasPay et maintenance fraîche200. Aucun message de test envoyé dans Telegram ; premier essai humain via `/liste` encore à observer.
