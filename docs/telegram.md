# Catalogue synchronisé avec Telegram

Site : https://the-browser-one.vercel.app/ — canal : @TheBrowser365 — bot : @Thebrowser365_bot.

## Fonctionnement

`POST /api/telegram` accepte les publications et leurs modifications du seul canal configuré, après vérification du secret Telegram. Les messages sont enregistrés séparément ; une modification remplace la contribution du message et le catalogue est dédupliqué avec la sélection manuelle. Un titre de la sélection manuelle reste présent même si un message Telegram le remplace.

Les liens TMDB sont reconnus directement. Pour les légendes ou noms de fichier, les marqueurs de saison, épisode et format sont retirés. Les titres déjà connus sont associés localement ; les autres sont recherchés via TMDB, avec correspondance exacte unique obligatoire. Les lignes ambiguës sont conservées dans `pending`, sans publication d’un résultat arbitraire. Le catalogue est rechargé à la prochaine lecture après invalidation du cache ; un onglet déjà ouvert doit être actualisé.

### Mulan I / II — correction du30novembre2026, version8

Le propriétaire confirme le dessin animé de1998. « Mulan I »/« Mulan 1 » sont associés à Mulan Disney1998 (TMDB10674), « Mulan II »/« Mulan 2 » au film Disney2004 (TMDB12242). Les détails et la collection commune87236 ont été vérifiés. Une année explicite2020 conserve la recherche du remake, et les numéros des autres œuvres ne sont pas supprimés globalement.

Trois entrées existantes réanalysées sans changer le contenu Telegram : annonce1263, fichiers1264 et1266. L’annonce1265 était déjà correcte. Les fiches privilégient désormais les liens des fichiers1264/1266. Une nouvelle publication est reconnue par les mêmes alias ; aucune vidéo transférée, modifiée ou téléchargée par cette correction.

Livré : main0a011dc, Production dpl_Fd8deGWo3Qs6ofA96hiC7a5g7Txc Ready.184tests unitaires, lint ciblé et build réussis. Vérification Chromium des vrais assets Production : recherche « Mulan » avec les2films, affiches chargées, années1998/2004 et liens vidéo corrects,320/390px sans débordement. Aucun changement de webhook, secret, paiement ni canal.

### Export public et notation1x01 — 2 décembre2026, version9

L’export fourni contient265publications du canal public Streaming ; fusion avec l’index existant, sans retirer les messages absents de l’export.243publications de cet export rétablies, dont l’annonce et les240épisodes Violetta (3saisons de80), ainsi que Pocahontas Disney1995 et À la recherche du bonheur2006/Will Smith, versions confirmées par le responsable.4fichiers publics déjà stockés sont également réanalysés : Dune2021, The Batman2022,2parties de Waiting to Exhale.

Le parseur reconnaît1x01/2X80/3×05, les années séparées par underscores et Torrent911.org. Les ratios16x9 et résolutions1920x1080 ne deviennent pas des épisodes. Les fichiers contenant plusieurs épisodes n’en inventent pas un seul. Recherche sans type avec année : film ET série, filtre d’année adapté à chaque endpoint, jusqu’à5pages ;3pages sans année. Résultats homonymes toujours en attente. L’identité de Violetta2012 est recoupée avec les3×80épisodes TMDB, distincts de la minisérie2011 à2épisodes.

Application247publications, public1326messages,241publications Violetta dont240épisodes vérifiés ; dates/numéros de livraison protégés, aucune vidéo ou publication Telegram modifiée.206tests unitaires, HTTP webhook/paiements isolé, lint et build réussis. Kraken2026 reste en attente d’identification entre les deux films homonymes, sans déduction de popularité.

Livré : maina91ada6, Production dpl_2k6ECCGvzbhANjetBLnyV1Dabp6w Ready. Inventaire public120titres (85films/35séries), Premium inchangé3séries. Site200/120cartes. Chromium Production : sixfiches, affiches chargées et liens des fichiers1282/1262/1052/1270/1277/1249 validés, Violetta240épisodes et annonce séparée, filtre saison3→80liens,320/390px. Paiements Stripe/SasPay vérifiés et maintenance fraîche. /liste public est réparti en6pages de20titres.

### Audit de présence complet des références connues — 2 décembre2026

L’audit inclut aussi les fichiers anciens conservés dans le texte sans champ fileName : Coming2America2021, message1056, est rétabli vers Un prince à New York2 (TMDB484718) par le moteur version9 existant. Une seule entrée réanalysée, cache invalidé via l’endpoint authentifié, aucune modification de code/webhook ou de média.

Après correction :1326publications,121titres identifiés (86films/35séries),121cartes réellement rendues. Les121liens principaux et1268liens de publications du catalogue rendu sont comparés aux références source :0titre absent et0différence. Fiche du film restauré, affiche et lien1056 vérifiés dans Chromium Production. L’inventaire passe à7pages dans le bot. Rapports hors dépôt : /workspace/audit-catalogue-public.csv, .json et .md.

Kraken2026 reste à désambiguïser ; Kraken2025 déjà affiché est une autre œuvre. Le clip AMV/rap et les messages techniques ne sont pas des titres TMDB de film/série. Périmètre du contrôle : index public enregistré, données du catalogue et rendu réel ; pas de relecture de l’historique Telegram non accessible à la Bot API ni de contrôle de lecture de chaque vidéo.

## Stockage durable sur Vercel

Connecter une base **Upstash Redis** au projet Vercel via Marketplace/Storage. Le backend accepte `KV_REST_API_URL` et `KV_REST_API_TOKEN`, ou `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`. Utiliser la paire complète d’une seule convention, dans les environnements Vercel appropriés (Production, Preview si nécessaire). Ne jamais utiliser de préfixe `NEXT_PUBLIC_` pour les secrets.

Les publications sont stockées dans le hash Redis `the-browser:telegram:ID_DU_CANAL`. Un script Lua effectue comparaison de version et écriture atomiquement : les fonctions Vercel peuvent traiter des messages simultanément sans perte de mise à jour. Les retries et événements anciens ne remplacent pas une version plus récente. Les lectures utilisent `cache: no-store` au niveau REST ; le cache Next du catalogue est invalidé après chaque livraison acceptée.

Une indisponibilité Redis fait échouer le webhook en HTTP 503 pour permettre à Telegram de réessayer. **Aucun repli vers `/tmp` ni fichier local n’est autorisé sur Vercel.** Le fichier local reste disponible uniquement pour le développement sur une seule instance Node.

## Variables du projet

- `TELEGRAM_CHANNEL_ID=-1004339801492` (issu de l’export ; vérifié par le script via `getChat`).
- `TELEGRAM_WEBHOOK_SECRET` : secret réel côté serveur, aléatoire, de 1 à 256 caractères parmi lettres, chiffres, `_` et `-`.
- `TMDB_READ_TOKEN` : accès API TMDB.
- Paire de variables REST Redis ci-dessus.

Le script d’enregistrement demande également `TELEGRAM_BOT_TOKEN` et `SITE_URL=https://the-browser-one.vercel.app`. Le bot doit être administrateur du canal. Réutiliser le bot et les secrets existants lorsqu’ils sont déjà configurés. Les secrets de Vercel ne sont pas automatiquement disponibles dans cette machine cloud ; ne jamais les copier dans le dépôt ni les envoyer dans le chat.

## Import de l’historique

L’export fourni contient 855 publications du canal Streaming. Elles sont conservées localement dans `/workspace/telegram-data/telegram-catalogue.json`. Seul ce canal a été importé, sans lecture des autres conversations ni téléchargement des médias. L’import local a reconnu 472 références, soit 30 titres uniques ; les autres lignes restent à vérifier.

Pour importer les publications dans Redis, exécuter depuis la racine du dépôt avec les variables Redis et `TELEGRAM_CHANNEL_ID` injectées dans le processus :

```sh
node --experimental-strip-types scripts/import-telegram.mjs CHEMIN_EXPORT.json 4339801492
```

L’import ne remplace pas une publication plus récente déjà reçue par webhook. Un second passage est idempotent. L’export n’est pas versionné, et sa présence dans la machine de développement ne constitue pas un import en production.

## Activation et contrôle

1. Configurer Redis et les variables serveur dans Vercel.
2. Déployer cette version du code. Le dépôt lié à Vercel et la branche de production déterminent le déclenchement du déploiement.
3. Importer l’historique vers Redis avec la commande ci-dessus.
4. Vérifier l’état actuel du bot et du webhook depuis un processus disposant des secrets :

   ```sh
   node scripts/telegram-webhook.mjs
   ```

5. Si le webhook n’est pas encore associé à cette application :

   ```sh
   node scripts/telegram-webhook.mjs --register
   ```

   Le script vérifie l’identité du bot, le canal, son rôle d’administrateur et la santé du stockage avant de modifier le webhook. Il refuse de remplacer une autre URL existante ; `--replace` ne doit être utilisé qu’après vérification. Les événements en attente sont conservés. Aucun message n’est envoyé au canal.

6. Publier un lien TMDB puis modifier la publication ; vérifier le catalogue après les deux opérations et relancer le contrôle du webhook. L’endpoint `GET /api/telegram`, protégé par le même en-tête secret, renvoie uniquement l’état du stockage et le nombre de publications, jamais leur contenu.

## Limites et validation

La Bot API ne transmet pas les suppressions de messages et ne permet pas de relire l’historique du canal. Les suppressions nécessitent donc une gestion distincte ; l’import couvre l’historique fourni. Les commandes de conversation et réponses aux utilisateurs dans Telegram ne sont pas implémentées ici. Les liens « Où regarder » restent les offres légales TMDB ; aucun média n’est téléchargé.

`npm test` vérifie le parsing, le stockage local, le contrat REST Redis, les erreurs et le refus du disque éphémère sur Vercel. Les tests Redis utilisent une simulation HTTP : ils ne remplacent pas le test de la base réelle et de Lua en production. Vérifier aussi `npm run lint`, `npx --no-install tsc --noEmit` et `npm run build`. La compilation nécessite l’accès à Google Fonts.

## Reconnaissance et audit, version 2

L’import et le webhook utilisent maintenant le même moteur (`telegram-resolution.ts`). Ils lisent séparément **la légende et `file_name`**, recoupent les indices de titre, de type et d’année, puis vérifient la fiche TMDB. La saison et l’épisode sont conservés seulement lorsque l’épisode existe dans TMDB. Le site compte les couples saison/épisode uniques identifiés ; il ne prétend pas que les vidéos ont été vérifiées ou sont lisibles sur le site.

Les anciennes associations erronées sont retirées de la sélection et bloquées pour les messages Redis non réanalysés : A Different World/60 Minutes, Let It Shine/Superman contre l’Élite, Raging Fire/Sooryavanshi et Kill Zone/La Mariée aux cheveux blancs. Les confusions de version Moana (2026)/Vaiana (2016) et Dragon Ball Super/film Battle of Gods sont également retirées. Les remplaçants sont recherchés et vérifiés, sans nouvel ID deviné.

Après déploiement et mise à jour du dépôt local, commencer par une simulation :

```sh
node --env-file=.env.production.local --experimental-strip-types scripts/import-telegram.mjs "/chemin/result.json" 4339801492 --dry-run --minimum-coverage 99
```

Le fichier `.telegram-import-report.json` contient les messages à examiner, les motifs et les candidats éventuels. Un code de sortie 1 signifie que le seuil n’est pas atteint ou qu’une opération a échoué. Aucun message Redis n’est modifié avec `--dry-run`. Les erreurs TMDB (authentification, réseau ou limitation) arrêtent la résolution et sont comptées séparément, sans convertir une panne en « titre introuvable ».

Pour appliquer les correspondances vérifiées et conserver les cas ambigus en attente :

```sh
node --env-file=.env.production.local --experimental-strip-types scripts/import-telegram.mjs "/chemin/result.json" 4339801492
```

Le nouvel import réanalyse les anciens enregistrements au lieu de les ignorer. Il ne remplace jamais un message dont la date de modification est plus récente, ni un événement différent arrivé dans la même seconde avec un numéro Telegram plus récent. Le numéro de livraison existant est conservé lors d’une réanalyse du même contenu. L’import invalide ensuite le cache via `/api/telegram/revalidate`, protégé par le même secret ; si cette étape échoue, il le signale sans masquer les données déjà sauvegardées.

Pour les cas ambigus, un fichier de corrections **validées par une personne** peut associer un ID de message de l’export à son lien TMDB exact :

```json
{
  "2": "https://www.themoviedb.org/tv/94997"
}
```

Passer ce fichier avec `--overrides corrections.json` lors de la simulation puis de l’import. Le détail TMDB est toujours demandé avant publication. Une correction manuelle identifie le titre ; elle ne certifie pas le contenu de la vidéo et n’ajoute pas automatiquement un numéro d’épisode.

### Mesurer l’objectif de 99 %

`mediaCoveragePercent` est le pourcentage de publications vidéo reconnues sans cas en attente. Ce n’est **pas** un taux d’exactitude. `precisionPercent` reste `null` tant qu’aucune vérité terrain indépendante n’a été validée. Les tests de régression couvrent les graphies de l’export, les remakes, les contradictions, l’import, les doublons et les réanalyses ; leur réussite ne démontre pas 99 % d’exactitude sur le catalogue réel.

L’option `--offline` produit les candidats de l’export sans accès TMDB, sans écriture Redis et sans prétendre valider les œuvres. Les rapports contiennent des métadonnées du canal ; ils sont ignorés par Git et doivent être conservés localement.

### Échec global de sauvegarde

Si le bilan indique `failed: 855` et `imported: 0`, les titres reconnus ne prouvent pas que les données ont été enregistrées. Vérifier le stockage sans écrire :

```sh
node --env-file=.env.production.local scripts/check-catalogue-storage.mjs
```

Le contrôle lit les publications et exécute la logique de migration avec l’écriture HSET supprimée du script. Il n’affiche ni les messages ni les secrets. Les erreurs Redis fournissent le statut HTTP et une cause expurgée des jetons connus. L’import effectue désormais ce contrôle avant les recherches TMDB et s’arrête sur une erreur globale de stockage au lieu de répéter la même erreur pour chaque publication.

## Corrections issues du premier rapport réel (version 3)

Le rapport de version 2 contient 348 publications à examiner et 538 motifs, dont des répétitions. Les nouvelles règles ignorent les lignes techniques/promotions explicites (langue, taille, qualité, appels à rejoindre un canal, etc.) et gardent le nom du fichier prioritaire dans le budget de traitement. Elles traitent les suffixes `Film VF`, les variantes de Superman & Lois, The Punisher accompagné d’une saison, les épisodes annoncés en groupe et les titres français/anglais sans rapprochement approximatif.

Pour un titre déjà répertorié, le détail de l’ID est vérifié en premier : nom, type et année restent obligatoires, puis une recherche prend le relais en cas d’incohérence. Pour les recherches, l’année est envoyée au bon endpoint TMDB et une recherche en anglais peut compléter une absence de correspondance française. Une ambiguïté française n’est jamais remplacée par un seul résultat anglais. Les détails sont vérifiés dans la langue de la correspondance et le titre original est conservé pour la vérification à l’affichage.

Le propriétaire a confirmé A Different World **2026** et Lanterns **DC/HBO 2026**. Les IDs issus des candidats de son rapport sont encore contrôlés auprès de TMDB à chaque résolution ; ils ne sont pas considérés comme valides sur leur seule présence dans la sélection.

Le bilan fournit désormais `titleCoveragePercent` (publications vidéo dont le titre est reconnu) séparément de `mediaCoveragePercent` (reconnaissance complète, sans point en attente, y compris les épisodes). Aucun des deux ne constitue une précision validée à 99 %. Les contradictions de numéro d’épisode et les différences entre saisons déclarées et organisation TMDB restent à examiner ; les épisodes ne sont jamais renumérotés automatiquement.

## Rapport version 3 : traitement des derniers cas (version 4)

Les sept conflits Harry Potter provenaient de « Abonne Toi », interprété comme un titre ; cette ligne est désormais ignorée. Les variantes ordinales françaises et les alias de la sélection sont canonisés. Une annonce de saison sans titre n’est pas recherchée comme une œuvre.

Pour Teen Wolf, si texte et fichier valident la même série mais divergent sur l’épisode ou la saison, le titre est conservé **sans aucun numéro certifié**, et le motif `episodes-contradictoires` reste au rapport. Une contradiction sur l’œuvre elle-même continue de bloquer la publication. Cela améliore la couverture des titres sans maquiller la couverture complète des épisodes.

Brothers (2009) est identifié par l’indice explicite Tobey Maguire (écrit McGuire dans la légende) : le casting de l’ID candidat est vérifié via TMDB avant utilisation du raccourci. Swapped est désambiguïsé par le titre français explicite « Aventures croisées ». Les IDs issus du rapport sont toujours vérifiés sur leurs détails.

Le rapport fourni contient exactement 28 publications des Carnets de l’apothicaire avec numérotation non confirmée (24 de saison 2, quatre de saison 3). Aucune renumérotation automatique n’est appliquée. Mutiny (2026), The Runner (2026) et Hope demandent encore des précisions d’identification ; aucun homonyme n’est choisi au classement de popularité.

### Confirmations du propriétaire (version 5)

Le propriétaire a précisé Jason Statham pour Mutiny, Gal Gadot pour The Runner et Michael Fassbender pour Hope. La résolution recherche la personne par son nom exact, croise sa filmographie avec le titre et l’année, puis revérifie le détail et le casting du film retenu. Une filmographie ambiguë ou un casting incohérent restent en attente ; aucun ID de ces trois films n’est supposé.

Les textes Telegram des six messages Teen Wolf ont été vérifiés par le propriétaire en regardant les vidéos. `src/data/telegram-corrections.ts` conserve les six identifiants et les textes/noms de fichiers exacts. La priorité au texte ne s’applique que si le canal, l’identifiant et les deux sources correspondent encore à cette vérification, et si l’épisode du texte a pu être validé par TMDB. Un autre message, une modification de l’une des sources ou un désaccord sur l’œuvre revient au traitement prudent normal.

## Dernier rapport : version 6

Le rapport version 5 confirme 99,35 % de couverture des titres, 95,59 % de reconnaissance complète, et 36 publications en revue. Parmi ces publications, 28 portent sur les numéros des épisodes des Carnets de l’apothicaire ; les huit autres concernent des titres ou variantes de titre. Ce ne sont pas 36 films manquants.

Les légendes bilingues séparées par ` / ` sont traitées comme deux titres candidats. Une année explicitement présentée dans la ligne documentaire (`2023 ‧ ...`) peut compléter un titre sans année ; elle n’écrase pas une année déjà identifiée. Une traduction ambiguë n’est corroborée par un autre titre que si la fiche TMDB déjà vérifiée contient effectivement ce nom et fait partie des candidats de l’ambiguïté. Les noms vérifiés sont conservés comme provenance ; un résultat indépendant sans ce nom ne supprime jamais une ambiguïté.

Les annonces regroupant plusieurs épisodes ne certifient plus par erreur le premier épisode de la liste. Les homonymes restant sans version confirmée et les différences d’organisation des saisons restent en revue. Aucune de ces modifications ne constitue une mesure de précision à 99 %.

## Confirmations finales du propriétaire (version 7)

Le propriétaire a confirmé les versions 2017 de La Belle et la Bête (Emma Watson), 2021 des Éternels (Marvel), 2014 de Maléfique (Angelina Jolie), 2011 du Flingueur (Jason Statham) et 2023 de La Petite Sirène. Les détails TMDB des IDs retenus continuent d’être vérifiés ; les indices de casting confirmés restent des contraintes de résolution.

Le message 20 concerne explicitement **Avatar en dessin animé (2005)**. Un indice de version limité au canal, à l’ID et au texte exacts permet de le résoudre sans transformer les autres publications Avatar, notamment celles qui portent l’année 2024.

Le propriétaire a déclaré avoir regardé les 28 vidéos des Carnets de l’apothicaire. Le registre de confirmation humaine contient leur ID, leur texte et leur nom de fichier exacts. Après validation de l’identité de la série par TMDB, une numérotation non disponible dans TMDB peut être conservée dans **`sourceEpisode`**, avec `verifiedBy: "owner"`. Elle n’est jamais écrite dans les champs `season` et `episode` réservés à TMDB. Le site affiche séparément les épisodes référencés par TMDB et ceux vérifiés dans le canal. Si TMDB confirme ensuite la numérotation, les champs ordinaires sont utilisés sans double attribution de provenance.

Le rapport distingue `ownerVerifiedMediaPosts` : le nombre de vidéos dont la vérification d’épisode provient du propriétaire. La reconnaissance complète inclut désormais ces vérifications humaines explicites, sans prétendre que TMDB les confirme. `precisionPercent` reste non mesuré pour l’ensemble du catalogue. Si les sources changent ou si l’ID de la série diffère, cette exception ne s’applique plus.

## Navigation du catalogue et liens de messages

Le catalogue est trié alphabétiquement avec la collation française (accents/casse ignorés pour l’ordre, chiffres triés naturellement). Les remakes de même titre sont départagés par année. La recherche et les filtres conservent cet ordre.

Les liens du canal public sont construits depuis les IDs Redis : `https://t.me/TheBrowser365/MESSAGE_ID`. Aucune recherche Telegram par nom et aucun secret de bot ne sont transmis au navigateur. La concordance entre la clé du message et son ID est vérifiée avant de générer le lien. Pour un autre canal numérique, le lien interne `t.me/c/...` exige l’accès à ce canal.

Le clic sur une affiche privilégie une publication avec un fichier vidéo. Pour une série, la première publication disponible est choisie par saison/épisode, puis ID de message. Le volet « Choisir un épisode » fournit les liens vers les publications de chaque épisode identifié ; les numéros vérifiés dans le canal sont libellés comme tels. Les doublons d’épisode privilégient un message avec fichier. Un message sans numéro est présenté comme une publication et ne reçoit aucun numéro inventé.

Si aucun message n’est associé au titre, aucun lien Telegram n’est fabriqué : la fiche indique les offres légales. Ces offres restent également accessibles séparément sur les fiches liées au canal. Aucun réimport n’est requis pour créer ces liens : les IDs de messages sont déjà enregistrés.

## Connexion des comptes Premium — ajout au webhook existant

Le code sait maintenant associer une session du site à l’identité Telegram numérique. Il est désactivé par défaut (`PREMIUM_TELEGRAM_AUTH_ENABLED=0`). Avec le drapeau activé et Redis configuré, `/premium` propose la connexion. Le site génère un lien `/start` à usage unique valable dix minutes ; le bot demande ensuite **une confirmation explicite** via un bouton privé. Appuyer sur « Démarrer » seul n’authentifie pas le navigateur. Le compte confirmant doit être celui qui a ouvert le lien dans Telegram. Une réponse de webhook Bot API affiche la demande au seul utilisateur qui l’a initiée ; aucun envoi en masse.

Les commandes privées et `callback_query` passent par le même `POST /api/telegram`, uniquement après validation du secret de webhook existant. Les publications et modifications du canal public gardent leur traitement d’origine. Aucun nouveau webhook ni changement d’URL n’est nécessaire. Le script `scripts/telegram-webhook.mjs --register`, à lancer seulement après déploiement du code et avec `PREMIUM_TELEGRAM_AUTH_ENABLED=1`, ajoute `message` et `callback_query` aux abonnements existants sans retirer les types connus ni supprimer les mises à jour en attente. Sans `--register`, il reste un diagnostic. Ce script n’a pas été exécuté en écriture pendant le développement.

Les jetons de navigateur sont aléatoires, en cookie HttpOnly/SameSite=Lax et Secure en HTTPS ; Redis ne conserve que leurs hashes SHA-256. Les demandes expirent en dix minutes et une confirmation consomme le code une seule fois. La session dure au maximum 24 heures (durée technique de connexion, pas durée d’abonnement). La déconnexion la révoque dans Redis. `SITE_URL` doit correspondre à l’origine exacte du site/preview pour les contrôles anti-CSRF. Les espaces test/réel et les noms de cookies sont distincts (`PREMIUM_ENVIRONMENT=test` par défaut).

Le flux réel nécessite que le code soit déployé sur l’URL déjà enregistrée chez Telegram et utilise la même base Redis que le site. Le paiement Stripe reste un pilote local ; cette connexion ne donne pas encore d’invitation ou d’accès payant automatique au canal privé.

## Publications d’autres canaux — correction du 16 novembre 2026

Après validation du secret, une publication du canal privé Premium ou d’un autre canal est acquittée HTTP 200 avec ignored=true, sans écriture dans le catalogue. Cela évite des retries inutiles quand le bot administre plusieurs canaux. Un mauvais secret reste refusé HTTP 401. L’erreur 403 récente observée dans getWebhookInfo est compatible avec l’ancien refus des autres canaux, mais le contenu de la livraison n’a pas été inspecté ; la disparition de l’erreur et de l’attente reste à contrôler après déploiement.

## Rotation progressive du secret — préparée le 16 novembre 2026

Le propriétaire ne peut plus récupérer l’ancien secret et a autorisé son remplacement. Le code accepte désormais temporairement TELEGRAM_WEBHOOK_SECRET (actuel) et TELEGRAM_WEBHOOK_SECRET_NEXT (nouveau) pour les publications, le diagnostic et la revalidation du cache. Aucun secret vide n’est accepté. Cette compatibilité permet de laisser le secret actuel dans Vercel sans le lire.

Ordre d’application après connexion administrateur Vercel :

1. Ajouter le nouveau secret dans le champ sensible TELEGRAM_WEBHOOK_SECRET_NEXT, en conservant le champ actuel tel quel, puis déployer le code acceptant les deux valeurs.
2. Vérifier que le diagnostic du site accepte le nouveau secret et que les publications actuelles continuent de fonctionner. Un nouveau secret est préparé hors dépôt dans un fichier privé, jamais imprimé.
3. Basculer Telegram seulement après cette vérification, via `node scripts/telegram-webhook.mjs --register --rotate-secret`, avec NEXT injecté et l’activation Premium appropriée. Le script refuse la rotation sans --register, refuse un NEXT absent, contrôle la santé du site avant setWebhook, conserve l’URL et les notifications existantes, et ne supprime pas les mises à jour en attente.
4. Contrôler les livraisons, puis remplacer la valeur principale dans Vercel par la nouvelle et retirer le champ NEXT lors d’un déploiement final. Ne plus conserver inutilement l’ancien secret accepté.

À ce stade : préparation et tests uniquement, aucune valeur Vercel ou configuration Telegram changée. Le réseau bloque encore la connexion officielle Vercel tant que les domaines déjà préparés ne sont pas appliqués.


## Copie ponctuelle d’une série vers le Premium

`scripts/copy-telegram-series.mjs ID_TMDB` prépare la liste sans envoi. Il sélectionne uniquement les publications vidéo déjà identifiées pour cette série dans le catalogue du canal source et les ordonne par saison/épisode/message. Les variables serveur existantes TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID, TELEGRAM_PREMIUM_CHANNEL_ID et Redis sont requises ; --poster utilise aussi TMDB_READ_TOKEN.

Avec --apply, le script vérifie les deux canaux et les droits du bot puis appelle copyMessage pour chaque vidéo, en conservant les légendes et les originaux, sans notification sonore. --poster ajoute préalablement l’affiche française TMDB et une légende indiquant le nombre de saisons/épisodes. Aucun automatisme dans le webhook ni transfert d’une autre série.

Le registre durable the-browser:telegram-copy:SOURCE:DESTINATION:MESSAGE contient les identifiants source/copie et permet de sauter les copies déjà confirmées. Une réservation sans expiration précède chaque envoi : après une réponse ambiguë ou un arrêt, rapprocher le message dans le canal avec son identifiant Premium exact avant de reprendre ; un statut seul sans identifiant numérique confirmé ne suffit pas. Aucun retry réseau aveugle. Seuls les rejets429 avec retry_after raisonnable sont réessayés. Ce registre évite les doublons de ce script, mais ne peut pas détecter des copies manuelles antérieures non enregistrées, la Bot API ne permettant pas de relire tout l’historique.

Les médias sont copiés par Telegram, sans téléchargement des vidéos dans le site. Les droits d’accès Premium et la synchronisation du catalogue public ne sont pas modifiés par cet outil.


Copie exécutée le19novembre2026 à la demande du propriétaire : Tout le monde déteste Chris (TMDB252),88 épisodes des saisons1–4 vers Streaming Premium (-1003958043288), affiche TMDB en message4. Une interruption sur S04E03 a nécessité une remise en ordre : épisodes3–22 confirmés en messages92–111,19 anciennes copies4–22 retirées après confirmation de leurs remplacements. Audit du registre terminé :88 épisodes uniques,22 par saison et ordre conservé. Sources publiques inchangées.


## Commandes privées de copie — propriétaire du canal

En Production, TELEGRAM_COPY_ENABLED=1 active /copier TITRE (film ou série du canal public) et /copie (suivi). Les messages doivent provenir d’une conversation privée avec l’utilisateur lui-même ; les groupes, messages de bots et autres membres sont exclus. Le rôle creator est relu via getChatMember sur les canaux Premium et source ; un administrateur ordinaire n’est pas autorisé. TELEGRAM_COPY_ADMIN_IDS permet une liste explicite de comptes opérateurs supplémentaires, côté serveur uniquement. Le rôle est vérifié à la demande et à chaque reprise.

Exemples : /copier série Tout le monde déteste Chris, /copier film John Wick : Chapitre 4. Variantes sans slash et suffixe « vers le canal premium » acceptés. La recherche s’appuie sur les titres/alias/années déjà identifiés et sur les fichiers vidéo du catalogue. En cas d’homonyme, le bot propose des commandes /copier film-ID ou serie-ID ; aucun homonyme choisi arbitrairement. Aucun canal de destination n’est accepté dans le message : source et destination restent configurées sur le serveur.

Le webhook enregistre la demande atomiquement et répond immédiatement. Le traitement démarre avec after() dans Next, avec budget de100s et maxDuration300s. La file Redis the-browser:{telegram-copy-jobs}:queue et les checkpoints permettent une continuation par POST /api/telegram/copy/run, protégé par l’authentification de maintenance. Une tâche cron-job.org dédiée chaque minute assure les reprises après fin de budget ou interruption. Verrou global de240s, une seule copie à la fois, déduplication des update_id et d’une tâche active par titre. Les vidéos et affiches réutilisent le registre durable des copies opérateur, donc Chris n’est pas renvoyé.

Affiche TMDB et vidéos envoyées silencieusement ; légendes d’origine conservées. Le bot répond au demandeur à la fin et /copie reste disponible. Un429 explicite remet l’envoi en attente après retry_after ; un envoi sans réponse confirmée reste réservé et suspend le titre, sans retry aveugle. La reprise d’un tel envoi exige son identifiant Premium exact après rapprochement. Les erreurs de rôles ou d’envoi ne donnent aucun droit Premium ni ne suppriment les originaux.

Configuration vérifiée le19novembre2026 : TELEGRAM_COPY_ENABLED=1 en Production, menu privé copier/copie installé pour l’unique propriétaire, propriétaire réel autorisé, webhook existant inchangé et messages privés actifs sans erreur. Tâche cron-job.org8900469 activée chaque minute, première exécution réelle HTTP200 ; maintenance d’expiration8897858 conservée. Worker anonyme401, lecture privée200 (file vide), exécution privée200 idle. Aucun faux message de propriétaire injecté ni nouveau média envoyé pour valider la fonctionnalité. Le premier essai humain en conversation privée reste à observer.

## Listes privées des titres public et Premium — 30 novembre 2026

Commande `/liste`, filtres films/séries et pagination réservés au propriétaire/opérateurs. Le Premium dispose d’un index séparé, alimenté par ses nouvelles publications et les reçus de copie confirmés ; aucun titre privé ajouté au site public. Fonctionnement, limites historiques et vérifications : [docs/telegram-lists.md](telegram-lists.md).

Livraison finale :01a6f7e puis992e179 sur main, dpl_HdmWtrqnRWs1wXCxjgTsTRnAo7WW Ready sur le site public. 155 tests habituels,8 résultats Redis isolé et parcours HTTP webhook/paiements réussis ; lint, TypeScript et build réussis. Correspondances réelles vérifiées sans envoi : Chris88 vidéos et John Wick : Chapitre4 disponible.

## Contrôle des nouveautés — 8 décembre 2026

1528publications publiques reçues. Version10 du moteur : normalisation des séparateurs avant extraction saison/épisode, préservation des lots et des années explicites, H2O2006 (3×26épisodes) vérifié et distinct du téléfilm2004, suppression du suffixe techniqueHD. Dragon Ball Super : Beerus312359/2026 est distinct de Dragon Ball Super62715/2015 ; alias erroné supprimé. Les fichiers Erai_raws à épisode nu ne reçoivent pas de saison inventée.

Simulation complète puis67associations ciblées corrigées, dates/textes/update_id conservés : H2O51fichiers + annonce + publication1584 confirmée par le responsable commeS03E05 ;3épisodes Stranger ThingsS05E05–07 ;10publicationsBeerus dont9mal attribuées ; fichier1725 L’Homme à la hotte. Aucun message ou média envoyé/modifié dans Telegram.215tests, HTTP webhook/paiements isolé et build réussis ; lint0erreur. Kraken2026 reste à préciser et le clipAMV reste hors catalogue. L’audit porte sur les métadonnées reçues et le vrai rendu du site, pas sur les suppressions/historiques non transmis par Telegram.

Livré : mainf392cf3, dpl_kMd6CQ1PaTk7RrqFrA1ANWVFNiCe Ready. Contrôle réel126cartes,126liens principaux et1444liens de publications conformes ; Chromium5fiches/affiches/liens, H2O78épisodes et Stranger ThingsS05E05–07.

## Kraken français confirmé — 8 décembre 2026

Confirmation du responsable : Kraken2026 est le film d’horreur français TMDB1571766, pays/langue/genre/année vérifiés. Associations1206/1207 corrigées dans le seul index public ; pas de préférence globale pour ce titre homonyme. Cache invalidé200 ;127titres,127cartes et1446liens de publications conformes. Chromium : affiche et lien1207, ancien Kraken2025/1258151 distinct et conservé. Aucun code applicatif modifié ni média envoyé/téléchargé. La précédente ambiguïté Kraken2026 est résolue.

## Organisation sur place — 9 décembre 2026

Choix du responsable : légendes uniformes et sommaires, conservation des messages/liens, pas de republication ni suppression des vidéos. Le vrai nom du fichier attaché ne change pas. scripts/organise-telegram.mjs prépare un plan privé (simulation par défaut) ; scripts/queue-telegram-organisation.mjs PLAN --apply alimente la file durable validée, uniquement pour les deux canaux configurés. Ne pas lancer deux variantes en concurrence : le verrou commun protège le traitement.

Le worker src/lib/telegram-organisation-worker.ts reprend via le cron de copie existant, après réponse HTTP avec after(). Chaque série dispose d’un sommaire illustré et de liens par saison ; les catalogues des deux canaux sont distincts et épinglés sans notification. Les liens dirigent vers les publications existantes. L’index Premium conserve désormais texte/fileName/numéros, jamais file_id. Ses anciens enregistrements incomplets nécessitent un export récent.

Les429 suspendent durablement la tâche ; une réponse incertaine à une nouvelle publication conserve la réservation et bloque l’envoi jusqu’au rapprochement. Les modifications de légendes sont idempotentes, les éditions humaines récentes restent prioritaires. Sommaires/notifications sans copie de vidéo, protection du contenu conservée ; aucune suppression ni modification d’adhésion/paiement. Un refus d’édition est rapporté, pas compté comme réussite.220tests unitaires,22résultats Redis listes/organisation, HTTP webhook/paiements, lint et build validés.

### Complément de reconnaissance et échos d’édition

Version11 : préfixes Série/Wiflix, label explicite de série et numéro SxxExx sur une autre ligne du même message. Blacklist2013/46952 :135vidéos + affiche rétablies,218épisodes uniques sur10saisons vérifiés, pas de déduction par voisinage. Le worker accepte un rafraîchissement idempotent des sommaires déjà confirmés et conserve leurs IDs. Reçus d’édition liés à la légende et au fichier exacts pour éviter qu’un écho Telegram ne perde les associations ou numéros corrigés. Un changement de fichier invalide le reçu ; une édition humaine plus récente n’est pas écrasée.224tests unitaires,24résultats Redis listes/organisation, HTTP et build/lint validés.

## Annulation des sommaires — instruction du propriétaire, 9 décembre 2026

Légendes uniquement ; laisser les épisodes et leur ordre tels quels. Tous les ajouts de navigation ont été retirés :168nouveaux messages (150public/18Premium), zéro original supprimé, deux affiches originales conservées et boutons retirés. Traitement arrêté et file active vide ; ancien travail archivé, ne pas le reprendre automatiquement. Les paragraphes sur la création de sommaires sont historiques et annulés. Le worker et les outils sont limités aux légendes ; aucune tâche d’index, affiche de navigation ou épinglage n’est autorisée. Les légendes déjà corrigées et les corrections d’identification restent en place.

## Reprise légendes uniquement — 9 décembre 2026

Nouvelle instruction explicite du propriétaire après l’annulation : reprendre seulement les légendes. Les1303tâches archivées retenues sont toutes de typecaption et visent des messages d’origine du canal public ; aucune tâche d’index, poster ou pin n’est réactivée. Le code9a754d7 déployé interdit ces tâches ainsi que les méthodes d’envoi, copie, suppression et épinglage dans ce worker.113publications Premium documentées sont déjà traitées ; les41sans métadonnées suffisantes restent intactes. La file reprend par l’ordonnanceur de maintenance existant, avec éditions idempotentes, pauses429 et priorité aux modifications humaines récentes. Aucun déplacement ni republication de fichier.

### Pause explicite des légendes — 9 décembre 2026

457tâches préservées dans la clé paused-by-owner-2026-12-09 du préfixe d’organisation ; file active vide et aucun traitement en cours. Attendre une nouvelle demande explicite avant restauration de ces seules légendes et retrait de not-before. Ne pas restaurer cancelled-layout ni les sommaires. Les autres services du bot restent indépendants.

### Reprise après pause — 9 décembre 2026

Sur nouvelle demande explicite « on reprend »,457tâches de légendes contrôlées et restaurées atomiquement depuis paused-by-owner-2026-12-09 ; barrière retirée, maintenance réveillée. Les tâches de navigation restent interdites, et aucune autre archive ne doit être restaurée.

### Fin du lot de légendes — 9 décembre 2026

File vide et étatcomplete vérifiés à18:33UTC ; dernière action18:17:27UTC.1192légendes traitées ;528publications écartées (indisponibles/non modifiables ou modifiées depuis préparation). Ne pas confondre fin de file et réussite sur toutes les publications, ni restaurer une ancienne file. Les41publications Premium sans métadonnées suffisantes restent hors lot. Aucun nouvel ajout de navigation.

## Nouveautés publiques et noms promotionnels — 9 décembre 2026, soirée

Version12 : ordinales espacées/underscores, variantes Extraction01/02, noms promotionnels ciblés NinjaCondor/The7Grandmasters et préfixe Cinema Time. Beast2022 avec Idris Elba confirmé par le responsable, règle bornée aux deux sources2141/2142 ; aucun choix arbitraire pour les autres homonymes. Une année explicite différente garde sa requête d’origine.11associations publiques corrigées, dont le conflit2208 S05E01/S04E01 signalé sans numéro certifié. Aucun message Telegram modifié/envoyé et aucune reprise de la file de légendes.237tests unitaires, HTTP isolé, lint et build validés.

Livraison du correctif soirée : main040c239, dpl_Ecog1uNsPE55NbF6vPMnskxwD9RX Ready.139titres/cartes,139liens principaux et1742liens de publications conformes ; Chromium10fiches/affiches/liens, Mes premières fois40épisodes sur4saisons. File de légendes vide, aucun message Telegram modifié.

Recherche du site étendue aux noms originaux TMDB et alias publics vérifiés, pour retrouver les œuvres dont le titre affiché est français (Extraction/Tyler Rake, Never Have I Ever/Mes premières fois). Aucun fichier ni titre privé introduit.238tests unitaires, lint et build validés localement.

Extension de recherche livrée : source52421b9, dpl_2mk83k1caj8KB64S5gKbCSU9BwfA Ready. Cinq recherches Chromium réelles validées, audit Production final139titres/cartes et1742liens,0manquant/écart. Aucun appel de modification Telegram.

## Réception privée avant publication dans le canal gratuit

Sur demande du responsable : récupérer les médias envoyés au bot, retirer les anciennes légendes et légender correctement les épisodes avant publication dans le public. L’ancien webhook ignorait ces médias privés et ne permet pas de relire les envois déjà acquittés : le responsable doit renvoyer le lot après activation.

La réception exige Vercel Production, TELEGRAM_INBOX_ENABLED=1 et un identifiant explicitement présent dans TELEGRAM_INBOX_ADMIN_IDS. Le compte émetteur doit être humain et le chat privé doit correspondre à ce même identifiant. Les vidéos, documents et photos sont stockés comme métadonnées privées dans the-browser:{telegram-inbox}:ID : identifiants de fichiers, nom, légende source, groupe d’album et numéros/date du message. Le hash expire après sept jours d’inactivité. Les messages texte de connexion, coordonnées du profil et liens intégrés aux légendes ne sont pas enregistrés.

Éditions plus récentes protégées contre les livraisons anciennes ; reprises identiques sans doublon. Aucune vidéo téléchargée, aucun contenu ajouté au catalogue public ou publié dans Telegram par cette réception. Après renvoi, examiner le lot, vérifier titre/saison/épisode et préparer des copies avec nouvelles légendes vers le seul canal public demandé. Ne pas réactiver les anciens sommaires ou files de légendes.

Réception livrée : source8beb8a8, dpl_zQJDPNprpq6MZwkh1LHkLxkBxsu6 Ready. Deux paramètres de Production relus, un seul opérateur configuré. edited_message ajouté aux événements en préservant URL/secret/file existants.243tests unitaires, Redis isolé réel, parcours HTTP existant, lint ciblé et build réussis. Au contrôle, boîte privée vide : il reste à renvoyer les vrais fichiers et à traiter le lot demandé ; aucune publication ni nouvelle légende appliquée à ce stade.

## Publication White Collar depuis la réception privée

Sur demande du responsable, les médias privés White Collar sont publiés dans le public avec nouvelles légendes, sans reprise de l’ancienne organisation.81épisodes de6saisons et5affiches originales ;14annexes publicitaires/APK écartées. Les3épisodes absents initialement sont renvoyés et ajoutés ; doublonS04E05 ignoré. Identité des médias réutilisés et légendes de réponse vérifiées, reçus privés persistants pour éviter les doubles envois. Aucun lien publicitaire transmis dans les légendes.

Le type média Telegram est conservé comme mediaType dans ChannelPost et pris en compte pour les liens et plans de copie. Un fichier reconnu par Telegram comme vidéo reste un fichier vidéo même si son nom a une extension manquante/mal formée (S04E01mkv). Le nom original n’est pas falsifié. Les anciennes données sans ce champ gardent leur détection par extension.245tests unitaires, lint ciblé et build validés ; contrôle Production à consigner.

Publication finale et ordre corrigé : e704200, dpl_AGFd1KjYBvaMu7jWHG3wpSEWbscP Ready. Sur instruction explicite de classement,37copies de ce lot des saisons4à6 republiées dans l’ordre et anciennes37copies supprimées après confirmations ; aucun autre contenu touché. Index et reçus privés remplacés. Vérification réelle :81épisodes uniques dans l’ordre chronologique1→6,5affiches, aucun doublon. Saison4 commence2494, épisodes2495–2510 ; saison5 commence2511, saison6 commence2524. Chromium du site après rafraîchissement :81liens, saison4 avec ses16épisodes correctement triés et nouveaux liens. Les anciens IDs2457–2493 ne doivent pas être réintroduits.

## Tracker : légendes corrigées sur les dernières publications publiques

52messages2531–2582,49épisodes et3affiches, corrigés sur place selon la demande du responsable. IdentitéTracker2024/TMDB211288 confirmée par les saisons et les3affiches, homonyme2001 non choisi. Légendes canoniques « Tracker (2024) — SxxExx », preuves exactes privées et références publiques mises à jour. IDs/fichiers inchangés, ordre1→2→3 vérifié, aucun envoi/suppression ni reprise d’ancienne file d’organisation. Les vidéos sans extension restent reconnues grâce au mediaType Telegram déjà livré.

Vérification réelle :49épisodes13/14/22,3affiches,52liens publics,0doublon. S02E15–S02E20 non reçus, aucun lien inventé. Chromium Production : ficheTracker2024, affiche chargée,49liens et14épisodes correctement triés pourS2. Cache invalidé200. Aucun changement de code applicatif ni de webhook pour cette opération.

## Tracker : lot remplacé et saisons1–3 complètes — 17 décembre2026

Nouveau lot envoyé au bot par le responsable :55documents MP4 et3affiches. Contrôle des noms de fichiers, des identités uniques et des saisons TMDB211288 :13épisodes enS1,20enS2,22enS3 ; aucun doublon ni manque pour ces trois saisons. S02E15–S02E20 sont désormais reçus et publiés. La saison4 est hors de ce lot.

Remplacement autorisé terminé :58envois2583–2640 confirmés par Telegram avant suppression des52anciennes publications2531–2582. Légendes « Tracker (2024) — SxxExx », affiches originales « Tracker (2024) » et ordre strict des saisons/épisodes. Identifiants de fichiers réutilisés côté serveur, sans téléchargement des épisodes ni réencodage ; type document et nom du fichier conservés. Réservations avant envoi et reçus privés persistants ; seuls les rejets429 explicites ont été réessayés après attente. Suppression limitée à l’ancien lot vérifié, puis nettoyage de ces seuls champs Redis.

Résultat :55épisodes/3affiches ; premier épisode2584, affiches2583/2597/2618, S2E01–E20 de2598à2617, dernier S3E22à2640. Cache catalogue invalidé via Vercel CLI ; rendu public et58liens comparés à l’index. Chromium : fiche2024 unique/affiche chargée,55épisodes,20enS2 et aucun débordement390/320. Inventaire de copie55. Aucun changement de code, webhook, déploiement, Premium ou autre titre. Rapports et reprise dans /workspace/telegram-tracker-replacement/ ; ne pas relancer les anciens plans visant2531–2582. Aucun test de lecture intégrale des médias effectué.


## Saisons nommées Has Fallen — version13, 22 décembre2026

Paris Has Fallen et Apollo Has Fallen partagent l’identité TMDB232018 : saison1 de2024 et saison2 de2026. La reconnaissance des noms Paris/Apollo/Apolo est limitée à ces noms vérifiés, aux années correspondantes et aux saisons compatibles ; les fichiers Apollo « Saison1 » sont normalisés vers la saison2 TMDB. Les épisodes restent vérifiés via leur endpoint TMDB. Une année différente, une saison incompatible ou un fichier générique ne reçoit pas automatiquement cette attribution.

Le catalogue présente une fiche par saison publiée : `serie-232018-s1` et `serie-232018-s2`, avec affiche, année, synopsis, épisodes et publications propres à cette saison. Les photos conservent leur rattachement à une saison sans inventer d’épisode. L’ancien lien canonique peut ouvrir une saison disponible ; les favoris historiques Has Fallen sont migrés vers les deux fiches. Les liens source et les identifiants TMDB stockés ne changent pas. Countdown2025/TMDB256317 est également un titre vérifié pour lever l’homonymie avec le film2025.

## Vitrine Premium sans liens — 24 décembre2026

La page `/premium#contenu-premium` présente publiquement les affiches/titres/années du Premium, dans une section distincte du catalogue gratuit. Recherche française et titres originaux, filtres Films/Séries, cartes sans lien, bouton, lecteur ou dialogue. Le navigateur reçoit uniquement `id` TMDB, `title`, `aliases`, `kind`, `year`, `poster` ; jamais les publications, IDs de messages/canal, légendes, fichiers ou destinations Telegram du Premium. Une série affichée ne promet pas toutes ses saisons/épisodes.

Sources serveur : index Premium validé et reçus de copie confirmés via l’inventaire existant, dédoublonnés par type/ID. L’affiche520 de In the Grey/Les Spécialistes2026, déjà confirmée par le responsable pour le visuel promotionnel, est incluse seulement si canal/ID/texte exacts concordent et si le message est encore une affiche sans référence. Aucun rattachement de la vidéo générique521 ni modification de l’index par cette exception d’affichage. Les messages techniques et médias non identifiés restent exclus.

Cache `premium-showcase` en profil minutes ; invalidé après une publication/édition Premium, y compris les retries. Les copies sans écho `channel_post` remontent par les reçus confirmés au rafraîchissement du cache. Les suppressions non signalées par Telegram restent une limite de l’inventaire. Aucun webhook distant, secret, accès membre, paiement ou contenu Telegram modifié par cette vitrine.

Validation initiale :37titres/23films/14séries, toutes les années et affiches recoupées auprès de TMDB ;267tests existants et5nouveaux contrôles de projection/confidentialité/recherche réussis ; lint ciblé sans erreur/avertissement et build réussis. Chromium réel sur build de production local :inventaire exact37, filtres23/14, recherche nom original/accents, état vide/réinitialisation, aucune action au clic ni lien dans la galerie, pas d’ID canal ou nom de fichier privé dans le HTML, affiches chargées et aucun débordement à1280/768/390/320px. Preuves privées :`/workspace/premium-showcase/`.
