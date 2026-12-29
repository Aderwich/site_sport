# FAVVD — Prototype local

## Compétitions et qualifications

Dans chaque espace de gestion, ouvrir « Compétitions ».

1. La Fédération crée une compétition nationale pour une saison et fixe la date limite des demandes de remplacement.
2. Elle définit les épreuves par catégorie d’âge et sexe. En technique, elle indique le nom et le nombre de participants. En combat, elle renseigne la plage de poids en kilogrammes. Elle fixe les quotas par wilaya et les limites de participation.
3. La Ligue crée sa qualification en choisissant la compétition nationale de référence. Les épreuves proviennent de la Fédération.
4. Le Club inscrit ses athlètes confirmés pour la saison. Les membres d’une équipe doivent appartenir au même club. Pour le combat, le poids saisi est un poids déclaré.
5. La Ligue renseigne les classements et publie les résultats définitifs. Les participants dans les quotas sont ajoutés automatiquement à la compétition nationale, avec leur équipe.
6. Le Club peut demander un remplacement avant la date limite. La Fédération accepte ou refuse. Pour un motif commençant par « Blessure », un certificat est demandé.

Les modalités de la pesée officielle restent à définir. Les justificatifs de démonstration peuvent être déposés au format PDF, PNG ou JPEG, jusqu’à 1 Mo. Les limites de participation s’appliquent lorsqu’elles sont définies par la Fédération.

## Mise à jour

Arrêter l’ancien serveur avec Ctrl+C avant de lancer cette version. Décompresser l’archive dans un nouveau dossier, ouvrir le dossier FAVVD dans Visual Studio Code et lancer `Lancer-FAVVD.bat` ou `python server.py`.

Pour conserver une base de démonstration existante, copier son fichier `data.sqlite3` dans le nouveau dossier après avoir arrêté les serveurs. Les tables complémentaires sont créées au démarrage.

## Espace Club et saisons

L’assurance est marquée depuis le menu ⋮. Un athlète sans assurance marquée affiche « Non assuré ». Après la date de fin de saison, la couverture affichée expire automatiquement. Elle n’est pas reportée à la saison suivante. Les athlètes confirmés par le Club apparaissent dans « Athlètes engagés » pour la saison choisie.

Dans « Tous les athlètes », la colonne Assurance se règle pour la saison choisie. Sélectionner plusieurs dossiers puis ouvrir le menu ⋮ permet de les confirmer ensemble ou de créer et télécharger un bordereau de licences PDF. Le bordereau est un récapitulatif des dossiers sélectionnés.

Dans « Connexion », choisir Club puis explorer le tableau de bord de démonstration. L’accueil affiche les statistiques de la saison sélectionnée et permet leur export CSV. Les rubriques Athlètes permettent de créer et modifier un dossier, confirmer un retour pour une nouvelle saison, archiver ou restaurer un dossier et enregistrer un engagement à un événement.

Les confirmations saisonnières se font dans l’ordre Club, Ligue, Fédération. Dans les espaces Ligue et Fédération, « Validations saisonnières » présente les dossiers à confirmer. La Fédération peut définir les saisons et les plages de naissance dans « Saisons et catégories ». Les plages initiales sont des exemples à remplacer par les règles fédérales.

La saison de démonstration va du 1er août au 31 juillet. Les statistiques comptent les dossiers confirmés par le Club pour la saison choisie. La catégorie est calculée à partir de la date de naissance et des plages de cette saison. Les champs du responsable apparaissent pour les mineurs selon l’âge de 18 ans retenu pour la démonstration.

Les comptes et la connexion restent en démonstration. Utiliser uniquement des données fictives pendant les essais, en particulier pour les informations des mineurs et de santé.

La nouvelle maquette d’accueil s’affiche à l’adresse principale du serveur. Elle est aussi disponible dans `web/accueil.html`. Les photos d’actualité sont référencées sur le site de la fédération et peuvent nécessiter une connexion. Une illustration de remplacement s’affiche si elles ne chargent pas.

## Annuaire public

La Fédération crée et met à jour les fiches des clubs. La Ligue consulte les clubs de sa wilaya et le Club consulte sa propre fiche. Les informations de rattachement sont renseignées par la Fédération.

Le bouton « Connexion » ouvre la maquette des trois espaces Fédération, Ligue et Club. Les boutons de cette maquette ouvrent les tableaux de bord de démonstration. La connexion à des comptes réels n’est pas intégrée.

Les icônes Ligue et Club de l’accueil ouvrent l’annuaire public. Une ligue affiche ses événements passés et à venir ainsi que ses clubs. La liste des clubs mène aux fiches avec emplacement et coordonnées publiques.

Depuis le tableau de bord Fédération de démonstration, les rubriques « Ligues » et « Clubs » permettent de créer les fiches. La ligue porte automatiquement le nom de la wilaya. Le choix de la wilaya lors de la création d’un club détermine son rattachement à la ligue.

Dans l’espace de gestion de démonstration, la Fédération renseigne les fiches des clubs. Les espaces Ligue et Fédération permettent de créer leurs événements respectifs. Les données initiales sont des exemples.

Site public et trois espaces de gestion de démonstration pour la Fédération algérienne de Vovinam Viet Vo Dao.

## Démarrage avec Visual Studio Code

1. Installer Python 3.11 ou plus récent.
2. Ouvrir le dossier FAVVD dans Visual Studio Code.
3. Ouvrir le terminal dans ce dossier.
4. Exécuter `python server.py`.
5. Ouvrir http://127.0.0.1:8000 dans le navigateur.

Sous Windows, `py server.py` peut remplacer `python server.py`. Pour arrêter le serveur, utiliser Ctrl+C. La base SQLite est créée au premier lancement.

## Option Java

Avec un JDK 17 ou plus récent et Python installé, lancer `java Gateway.java` depuis le dossier du projet. Java sert de point d’entrée et transmet les requêtes à l’application Python. Le port 8000 doit être libre ainsi que le port 8001. Ne pas lancer les deux modes simultanément.

Si la commande Python porte un autre nom, définir la variable d’environnement PYTHON sur le chemin de son exécutable avant le lancement Java.

## Essayer les trois niveaux

Ouvrir « Espace de gestion », puis choisir Fédération, Ligue ou Club. Le sélecteur permet de changer de ligue ou de club pour explorer les données d’exemple.

- Fédération : créer les ligues et les clubs, définir les épreuves nationales et traiter les validations.
- Ligue : consulter les clubs de sa wilaya, créer ses événements et publier les résultats des qualifications.
- Club : ajouter un athlète et soumettre une demande de licence.

Pour tester le circuit complet, créer une demande au niveau Club, choisir sa ligue et la valider, puis passer à Fédération pour la validation finale.

## Organisation

- server.py : application Python et stockage SQLite.
- web/index.html : structure de la page.
- web/style.css : présentation adaptée aux écrans.
- web/app.js : navigation et interactions.
- competitions.py et web/competitions.js : compétitions, inscriptions et qualifications.
- web/hero.svg : illustration originale de démonstration.
- Gateway.java : lancement facultatif avec Java.

## Périmètre

Les noms, événements et statistiques sont fictifs. La sélection libre des rôles sert à la démonstration locale. Aucun compte réel ni processus officiel de délivrance de licence n’est mis en place. Ne pas utiliser ce prototype avec des données personnelles réelles ni le publier tel quel. Les règles de validation, les langues supplémentaires et les autres modules du cahier des charges restent à définir et à réaliser avant une mise en production.

Les contenus sont conservés dans data.sqlite3. Pour repartir des données initiales, arrêter l’application puis supprimer ce fichier, ce qui efface les modifications de démonstration.
