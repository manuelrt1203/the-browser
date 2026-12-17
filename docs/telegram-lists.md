# Listes privées des titres Telegram — 30 novembre 2026

Dans la conversation privée avec @Thebrowser365_bot :

- `/liste` : aide et choix du canal.
- `/liste public` ou `/liste normal` : films et séries du canal public.
- `/liste premium` : films et séries connus dans le canal Premium.
- `/liste public films`, `/liste public séries`, `/liste premium films`, `/liste premium séries` : filtre par type.
- `/liste public films 2` : accès direct à une page ; les boutons Précédent/Suivant permettent aussi de naviguer.

Les listes sont triées, dédupliquées par type/ID TMDB et affichées par pages de20titres. Une série ne paraît qu’une fois, quel que soit le nombre d’épisodes. Les années distinguent les versions d’un même titre. La sélection manuelle du site n’est pas utilisée comme preuve de présence d’une publication.

## Autorisation et isolation

Activation par `TELEGRAM_LIST_ENABLED=1` en Production seulement. Autorisation : compte inscrit dans `TELEGRAM_LIST_ADMIN_IDS`, propriétaire Telegram actuel de l’un des deux canaux configurés, ou opérateur déjà explicitement autorisé par `TELEGRAM_COPY_ADMIN_IDS`. `TELEGRAM_LIST_ADMIN_IDS` accorde seulement la lecture des listes, sans donner de droit de copie. Contrôle effectué à chaque commande/callback. Les administrateurs ordinaires ne sont pas autorisés par défaut. Réponses privées uniquement ; aucune publication ou copie de média dans les canaux.12demandes/minute par utilisateur, traces de limitation expirant après60s.

En cas de refus, seul l’identifiant du compte demandeur est affiché dans sa conversation privée, pour permettre au responsable de vérifier la configuration. Aucune inscription automatique d’un inconnu et aucun choix fondé sur le fait d’être seul à discuter avec le bot. Diagnostic d’autorisation en lecture : `GET /api/telegram/list/readiness`, avec l’authentification de maintenance existante. Il vérifie l’identité du bot et les propriétaires via la configuration réellement déployée ; renvoie seulement des booléens et nombres de comptes, sans identifiant personnel. Une réponse prête atteste les autorisations du propriétaire, pas un test de tous les médias ou du stockage.

Les callbacks sont bornés aux deux canaux et aux filtres autorisés, sans URL/ID de canal fourni par le client. Les boutons modifient le message de liste existant après acquittement du callback. Noms limités en longueur, messages sous4096caractères, pas de `parse_mode` HTML/Markdown. Aucun lien Premium, fichier, clé API ou référence `file_id` n’est retourné dans les listes.

L’index Premium `the-browser:{telegram-list:ID_PREMIUM}:posts` contient seulement les références de titres, versions et nombre d’entrées à vérifier. Les nouvelles publications et éditions Premium reçues par le webhook existant l’alimentent. Lua protège contre les retries et mises à jour anciennes. Cet index n’est pas lu par le catalogue public ; une publication Premium ne crée jamais une fiche publique.

## Ce que la liste sait réellement

Public : publications déjà présentes dans l’index synchronisé du canal public, annonces et médias identifiés.

Premium : index privé des publications reçues depuis l’activation, plus reçus durables de copies confirmées par le bot. Lecture bornée de `the-browser:telegram-copy:SOURCE:PREMIUM:*`, sans nouveau transfert. Seuls les reçus `copied` avec identifiants source/destination/message cohérents sont retenus ; affiches et réservations incertaines exclues. Compatibilité avec l’ancien script (`seriesId`) et le worker (`kind`, `titleId`). Une édition Premium observée prévaut sur l’ancien reçu du même message.

**Telegram ne permet pas au bot de relire tout l’historique.** Les anciens envois manuels peuvent manquer ; les suppressions ne sont pas notifiées. Les listes indiquent donc « inventaire connu du bot », avec les publications non identifiées à vérifier. Pas d’affirmation de lecture/présence physique actuelle de toutes les vidéos. Un export du canal serait nécessaire pour compléter les anciens ajouts manuels non enregistrés.

## Compléter les anciens ajouts du Premium

Dans Telegram Desktop sur ordinateur : ouvrir le canal Premium, menu ⋮ → Exporter l’historique de la discussion, sélectionner toute la période et le format JSON. Décocher photos, vidéos et fichiers ; le `result.json` suffit. L’export du seul canal Premium évite d’inclure les autres conversations. Si le menu n’est pas disponible, ne pas modifier la protection du canal automatiquement : vérifier d’abord les options du client.

Outil de maintenance préparé :

```sh
node --experimental-strip-types scripts/import-telegram-premium.mjs /chemin/result.json
node --experimental-strip-types scripts/import-telegram-premium.mjs /chemin/result.json --apply
```

Simulation par défaut, rapport privé dans `/tmp` (ou `--report CHEMIN`). Exports individuels et globaux acceptés, mais seul l’ID Premium configuré est sélectionné ; un export public ou d’un autre canal est refusé. L’ensemble du plan est résolu via TMDB avant toute écriture ; panne TMDB → aucune application. Avec `--apply`, contrôle du bot et du canal, puis écriture dans le seul index Premium. Une mise à jour plus récente reçue par webhook prévaut ; réimport idempotent. Aucun chemin média de l’export n’est ouvert ni téléchargé, aucune vidéo ou publication envoyée, aucun `file_id` stocké. Les entrées non reconnues restent dans le rapport, sans masquer les copies déjà confirmées.

La demande du2décembre concerne bien le Premium : inventaire réel88copies et1série (Chris), donc pas un problème de pagination. Aucun export Premium disponible dans le workspace au contrôle ; l’import réel attend `result.json`. L’outil est testé sur des données isolées et ne rend pas à lui seul l’historique complet. Les ambiguïtés résiduelles seront à examiner après réception de l’export.

Validation de l’outil :192tests unitaires,13résultats Redis isolé, lint/TypeScript et build réussis. Mauvais canal refusé, simulation sans écriture, panne TMDB sans application, copies confirmées conservées, import privé idempotent et édition récente protégée. Protection du contenu Premium constatée active : si Telegram Desktop masque l’export, ne pas la modifier automatiquement ; une autre fourniture autorisée des métadonnées sera nécessaire. Aucun import de production effectué et aucun média envoyé.

### Premier export réel reçu

Le2décembre, result.json contient bien Streaming Premium, private_channel, correspondant à l’ID configuré. Ce bloc comprend61messages du21au23novembre, IDs319–384, portant sur MobLand et The Ark. Simulation puis application contrôlée :25publications identifiées importées,36entrées non identifiées laissées dans le rapport privé (dont1sticker). Références TMDB retenues : MobLand247718/2025 et The Ark47663/2023.35publications restent à vérifier, principalement pour l’homonymie de The Ark.

Contrôle après import :3séries connues (les2ajouts + Chris conservé),113publications connues. Aucune vidéo téléchargée/envoyée, aucune publication modifiée, aucun ajout au catalogue public. Le bloc d’export ne contient pas les anciens messages Chris ni les autres anciens films/titres signalés ; il ne suffit pas à confirmer l’historique intégral. Compléter avec les publications manquantes, sans effacer les anciens reçus confirmés sur la base de cet extrait. La commande lit les nouvelles données immédiatement ; aucun changement de code/déploiement requis.

## Vérifications

Lecture réelle sans envoi : public1067publications/112titres (78films,34séries) ; Premium88copies confirmées de Tout le monde déteste Chris, soit1série. Aucune copie supplémentaire ni message de test envoyé à un utilisateur réel.

188tests unitaires ;11résultats d’intégration Redis réel isolé pour rôles, données privées, reçus anciens/nouveaux, absence de doublons, éditions, ordre des événements et limitation. Parcours HTTP webhook/Redis isolé réussi : secret invalide refusé, canaux étrangers ignorés, publication/édition Premium indexée, commandes et callbacks du propriétaire, autre membre refusé, aucune référence Premium dans le catalogue public. Paiements et commande de copie existante conservés dans ce parcours. Lint ciblé et build réussis.

Livré sur main289f356 et Production dpl_2XVbrxBxVPAoeAm4DSBF6Arzmu5J Ready, SHA Git vérifié via API Vercel. Activation Production vérifiée, menu propriétaire copier/copie/liste confirmé. Bot administrateur dans les deux canaux ; webhook existant conservé,0update en attente et aucune erreur. Site200/112cartes ; readiness privé Stripe/SasPay et maintenance fraîche200. Aucun message de test envoyé dans Telegram ; premier essai humain via `/liste` encore à observer.

## Refus signalé par le propriétaire — 2 décembre 2026

Le propriétaire signale un refus et confirme être seul à discuter avec le bot. Le compte du propriétaire commun aux deux canaux a été relu via `getChatAdministrators` puis ajouté explicitement à `TELEGRAM_LIST_ADMIN_IDS` en Production. Les autres opérateurs éventuels sont conservés ; `TELEGRAM_COPY_ADMIN_IDS` n’est pas modifié. L’identifiant du compte réellement refusé n’a pas été conservé par l’ancien code : les clés de limitation expiraient après60s, donc la cause précise du refus initial ne peut pas être affirmée. Le nouveau message de refus donne l’identifiant utile pour un rapprochement éventuel.

189tests unitaires,12résultats Redis isolé, HTTP webhook/paiements et diagnostic privé réussis, lint/TypeScript/build réussis. Vérifications couvrant notamment opérateur de liste sans rôle creator, autre compte refusé, absence d’élargissement du droit de copie, diagnostic anonyme401 et absence d’ID personnel dans ses réponses.

Correctif mainaef4581 livré sur dpl_EM17BCtVJwNaUqn8UfMc6TiZxmA1 Ready. Diagnostic Production authentifié200 : enabled/ready/botVerified=true,1propriétaire et1propriétaire autorisé ; cache privé interdit, appel anonyme401. Paiements Stripe/SasPay vérifiés et maintenance fraîche. La nouvelle commande humaine reste à observer ; un refus résiduel doit être rapproché de l’ID désormais affiché au demandeur, pas du nombre de personnes discutant avec le bot.

### Rapprochement du compte demandeur

Le responsable fournit ensuite son identifiant affiché par le bot. Telegram lui donne le statut `administrator` dans les deux canaux ; ce compte est distinct du `creator` initialement autorisé. Ajout explicite de ce compte à `TELEGRAM_LIST_ADMIN_IDS` Production, sans retirer les autres comptes ni modifier les permissions de copie. Valeur effective relue et prédicat d’autorisation testé avec succès pour le compte fourni, sans exposer son identifiant dans le dépôt. Menu `/liste` installé pour ce compte, anciennes commandes conservées. Aucun changement de code applicatif nécessaire ; configuration chargée par le déploiement Git5a8ac2e, dpl_7PdaJBqEAUXNTbq7CaBkpyJcFhaE Ready. Aucune commande simulée transmise à Telegram ; prochain essai humain à observer.

## Identification Premium du17décembre2026

Pour préparer l’image promotionnelle réunissant toutes les affiches, audit de l’index privé :178publications,26cas non identifiés/en attente. Corrections metadata seulement :463→film1497463,465→film1281331,467→film1153576,468→film1280115 (confirmation explicite du responsable). Les suffixes [VF]_1/_44/_100 ont été retirés seulement de la recherche TMDB, sans renommer les vrais fichiers. Références uniques vérifiées et comparaison atomique de l’ancienne valeur avant écriture ; textes, noms, versions et dates conservés. Preuves de légende/fichier exacts enregistrées pour les échos. Aucun envoi, édition ou suppression Telegram ni modification du catalogue public.

Résultat relu :16titres connus (8films/8séries),22publications restant sans texte/nom de fichier :396–412,426,435,455–457. L’export fourni auparavant ne contient que319–384 ; aucun reçu de copie ou preuve privée pour les22. Export JSON récent du seul Premium ou métadonnées exactes nécessaires ; ne pas leur attribuer les titres des messages voisins. Liste des liens privée /workspace/premium-identification/publications-a-identifier.md et contrôle /workspace/premium-identification/applied-report.json. Affiche complète en attente de cette identification, non publiée.

### Complément confirmé : Trinity, Lupin et messages hors titres

Le responsable confirme Trinity2026/TMDB294607 et Lupin2021/TMDB96677 avec Omar Sy. Références de17publications396–412 mises à jour dans l’index privé, textes/fichiers/dates conservés. Les fichiers LupinS04 restent tels quels ; aucune saison officielle4inventée. Photo426confirmée Tulsa King153312, mise à jour humaine conservée.435/455/456/457 confirmés simples messages : archives et exclusion atomique de l’index de titres uniquement, sans supprimer les publications Telegram. Contrôle final :18titres (8films/10séries),0entrée à identifier dans l’index connu. Rapports privés /workspace/premium-identification/series-confirmed-report.json et final-inventory-confirmed.json. Affiche PNG des18titres créée, non envoyée dans Telegram ; /workspace/premium-promo/The-Browser-Premium.png et légende prête associée.
