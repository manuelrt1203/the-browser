# Vercel Web Analytics

Le propriétaire demande la mesure des consultations avec le package officiel @vercel/analytics. Version installée :2.0.1, une seule nouvelle dépendance. Web Analytics est déjà activé sur le projet Vercel the-browser ; aucun autre produit ni abonnement activé.

## Intégration

Le layout racine inclut WebAnalytics, composant client qui utilise Analytics depuis @vercel/analytics/next. Aucun script en développement local ; chargement dans les builds optimisés NODE_ENV=production. Les pages et transitions Next sont mesurées automatiquement. Aucune clé secrète ou variable supplémentaire à configurer.

Le hook analyticsPageView retire les paramètres et fragments des URL de page, y compris les références ?order= et les recherches du catalogue, ainsi que d’éventuelles informations de connexion présentes dans l’URL. Les événements personnalisés et URL invalides sont refusés. Aucun nom, e-mail ou identifiant Telegram ajouté par l’intégration ; aucun appel identify, group ou enableCookie. La page Confidentialité décrit le service et les données agrégées. La CSP existante reste inchangée : script et collecte sur la même origine.

## Consulter les données

Vercel → projet the-browser → Analytics. Visiter le site publié et naviguer entre quelques pages ; la présentation des données peut prendre un court délai. Un bloqueur de contenu peut empêcher le chargement du script. Le développement local et les robots peuvent ne pas émettre de consultations : le script Vercel ignore notamment les navigateurs headless.

## Validation livrée

Source9dbb488, dpl_Hfypnu8zbiGTptmMAcYqzGau7Q2V Ready.247tests unitaires, lint ciblé et build réussis. Vérification navigateur isolé avec profil de test simulant un navigateur ordinaire : consultations de /, /support et /confidentialite acceptées HTTP200, navigation Next conservée, un seul script, retrait effectif des paramètres/fragments synthétiques, événement personnalisé de test bloqué, aucun cookie d’analyse/attribution ajouté et aucune erreur CSP. Ce contrôle émet quelques visites synthétiques ; il ne constitue pas un relevé de vrais visiteurs ni une lecture des chiffres agrégés dans le tableau de bord.

Documentation officielle consultée : https://vercel.com/docs/analytics/quickstart et https://vercel.com/docs/analytics/redacting-sensitive-data.

Après validation, l’API du projet confirme webAnalytics.hasData=true. Les données sont présentes ; aucun nombre précis de visiteurs réels n’est affirmé. Tableau de bord : https://vercel.com/manuels-projects-d0a3bea0/the-browser/analytics.
