# Atlas des possibles — v1.0.0

Application personnelle, statique et installable en français. Données : instantané de 51 notes d'Obsidian, le 2 décembre 2026. Aucune synchronisation, base de données distante, télémétrie ou permission sensible.

## Déploiement
Le répertoire **dist** contient tout ce qu'il faut publier sur un hébergement HTTPS statique. Aucune compilation ni dépendance npm. Les chemins sont relatifs. GitHub Pages : créer un dépôt public, copier le contenu de dist à sa racine, puis Paramètres > Pages > déployer depuis la branche main, racine. Cloudflare Pages : créer un projet Direct Upload gratuit et glisser une archive du contenu de dist. Les visiteurs n'ont besoin d'aucun compte.

## Installer sur Redmi
Ouvre l'adresse finale dans Chrome, attends le message « Prêt hors connexion », puis utilise le menu Chrome et « Ajouter à l’écran d’accueil » ou « Installer l'application ». La première ouverture doit être en ligne, puis l'intégralité des notes de l'instantané est mise en cache. Les pièces jointes non comprises dans les 51 notes ne sont pas incluses. Le stockage du navigateur peut être effacé par Android.

## Lancer sur ordinateur
Décompresse le dossier. Avec Python 3, exécute `python -m http.server 8765 --directory dist` depuis le répertoire du projet. Ouvre http://localhost:8765/ dans Chrome. Ne double-clique pas index.html : les données et le service worker nécessitent HTTP/HTTPS. Le localhost du PC n'est pas accessible à distance depuis le téléphone.

## Maintenir
Les titres, Markdown, familles et relations sont dans dist/notes.json. Les IDs sont des identifiants locaux ; les liens et rétroliens contiennent uniquement des IDs de l'instantané. Les champs autresLiens et autresRetroliens sont des compteurs hors périmètre. Pour modifier les notes, édite le JSON sans changer ces IDs et adapte catalogue.html (repli sans JavaScript). CSS dans style.css, navigation et lecture dans app.js, projection et gestes dans sphere.js. La version est définie dans le JSON, le pied de page et le service worker. À chaque changement, donne au cache un nouveau nom, par exemple atlas-des-possibles-v1.0.1, puis republie tous les fichiers. Le nouveau cache est utilisé après fermeture des onglets de l'ancienne version, sans interruption forcée.

## Crédits et licences
Code, graphisme et icônes originaux créés pour Amor. Aucun moteur 3D, police téléchargée ou bibliothèque tierce. Polices système et rendu Canvas. Le contenu appartient à Amor. L'Atlas est un catalogue indépendant et ne représente pas un produit officiel Notion ou Obsidian.
