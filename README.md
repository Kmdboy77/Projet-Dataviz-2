# COVID-19 en France (2020-2023), Projet Dataviz 2

**Sujet :** COVID-19, comprendre l'évolution de la pandémie et l'impact des mesures sanitaires en France.

**Problématique :** dans quelle mesure les mesures sanitaires et la campagne de vaccination ont-elles accompagné l'évolution de la pandémie de COVID-19 en France entre 2020 et 2023 ?

Notre projet a deux parties. D'abord un programme en Python, qu'on appelle un ETL, qui va chercher les données sur Internet, les nettoie et les range dans une base de données SQL. Ensuite un site tout simple en HTML, CSS et JavaScript, sur une seule page, avec 4 graphiques. Pour dessiner les graphiques on utilise la librairie Apache ECharts.

## Comment lancer le projet

Il faut d'abord installer les librairies Python, une seule fois :

```
python3 -m pip install -r requirements.txt
```

Ensuite on lance l'ETL avec le bouton play sur `etl/main.py`, ou dans un terminal :

```
python3 etl/main.py
```

Le programme affiche les 3 étapes et le nombre de lignes de chaque table. Si on ajoute `--force`, il retélécharge tous les fichiers depuis Internet. Après ça, il suffit d'ouvrir `frontend/index.html` dans un navigateur, en double-cliquant dessus.

## D'où viennent les données

On utilise trois sources.

- **Santé publique France** (sur data.gouv.fr). C'est l'agence de santé de l'État. On prend deux fichiers : un pour la France entière avec une ligne par jour (cas positifs, admissions à l'hôpital, morts à l'hôpital, personnes hospitalisées, personnes en réanimation), et un autre avec les mêmes chiffres par département, pour la carte.
- **Our World in Data**. C'est un site de l'université d'Oxford qui rassemble les données de tous les pays. On en garde seulement la France et seulement la vaccination : le pourcentage de personnes avec au moins une dose, le pourcentage de personnes complètement vaccinées (en général deux doses) et le nombre de doses de rappel pour 100 habitants.
- **Les contours des départements** (IGN, fichier france-geojson), pour dessiner la carte de France.

On a aussi écrit nous-mêmes le fichier `data/evenements.csv`. Il contient les grands événements (les trois confinements, le début de la vaccination, le pass sanitaire, les variants), chacun avec sa date et sa source, par exemple le décret qui l'a mis en place.

Une règle qu'on a suivie partout : quand une donnée manque, on la laisse vide. On ne la remplace jamais par 0, parce que ce serait inventer un chiffre.

## Les dossiers

```
etl/        le programme Python (4 fichiers, chacun fait moins de 100 lignes)
data/
  raw/            les fichiers téléchargés, tels quels
  evenements.csv  les événements écrits à la main avec leur source
  covid.db        la base de données SQL créée par l'ETL
frontend/
  index.html      la page du site
  css/style.css   la mise en page
  js/             un fichier par graphique, plus les données écrites par l'ETL
```

Dans `data/raw`, le fichier `compact.csv` est une autre version des données d'Our World in Data qu'on avait téléchargée au début. L'ETL ne s'en sert pas.

## L'ETL, étape par étape

**Extract (`extract.py`).** On télécharge les 4 fichiers et on les met dans `data/raw`. Pour chaque fichier, on vérifie qu'il contient bien les colonnes dont on a besoin. Si une source change de format, le programme s'arrête et dit quelle colonne manque.

**Transform (`transform.py`).** On fait un grand tableau avec une ligne pour chacun des 1 461 jours de 2020 à 2023. On met côte à côte les chiffres de Santé publique France et la vaccination d'Our World in Data, et on donne aux colonnes des noms en français qui disent ce qu'elles contiennent. Pour la carte, on calcule le centre de chaque département et on garde ses chiffres chaque dimanche. Pour les vagues, on fait la moyenne des admissions sur 7 jours, ce qui enlève l'effet du week-end, et on cherche les pics de cette courbe avec la fonction `find_peaks` de la librairie scipy. On trouve 8 vagues. Pour finir, on fait un contrôle qualité : on vérifie par exemple qu'il n'y a pas de pourcentage au-dessus de 100, pas de valeur négative, et pas plus de personnes en réanimation qu'à l'hôpital. Toutes les vérifications donnent 0 problème.

**Load (`load.py`).** On crée la base `data/covid.db` avec ses 6 tables et on y range les tableaux. La base est refaite à chaque lancement. Ensuite on relit la base avec des requêtes SQL pour préparer les données du site. On a besoin de cette étape parce qu'une page web ouverte par double-clic n'a pas le droit de lire un fichier `.db`. Les résultats des requêtes sont donc écrits dans `frontend/js/donnees.js`, que la page charge.

**`main.py`** lance les trois étapes dans l'ordre. Si une étape a un problème, il affiche le problème et s'arrête.

## La base de données

La base `data/covid.db` est une base SQLite. C'est une vraie base de données relationnelle, mais elle tient dans un seul fichier et elle est déjà intégrée à Python. Elle contient 6 tables. Pour la regarder, on peut ouvrir le fichier dans VS Code avec l'extension SQLite Viewer et choisir la table dans la liste à gauche. On peut aussi taper `sqlite3 data/covid.db` dans un terminal, puis `.tables` pour voir les tables et `SELECT * FROM vagues;` pour lire une table.

**`jours`**, 1 461 lignes, une ligne par jour pour la France entière.

| Colonne | Ce qu'elle contient | Source |
|---|---|---|
| `date` | le jour, écrit 2020-03-17 (clé primaire : un même jour ne peut pas être là deux fois) | |
| `cas_positifs` | les personnes testées positives au Covid ce jour-là | Santé publique France |
| `admissions_hopital` | les personnes qui entrent à l'hôpital pour le Covid ce jour-là | Santé publique France |
| `deces_hopital` | les personnes mortes du Covid à l'hôpital ce jour-là | Santé publique France |
| `personnes_hospitalisees` | toutes les personnes qui sont à l'hôpital pour le Covid ce jour-là, les nouvelles et celles qui étaient déjà là | Santé publique France |
| `personnes_en_reanimation` | parmi elles, celles qui sont en réanimation | Santé publique France |
| `pct_vaccines_1_dose` | le pourcentage de la population qui a reçu au moins une dose | Our World in Data |
| `pct_vaccines_complets` | le pourcentage de la population complètement vaccinée | Our World in Data |
| `doses_rappel_pour_100` | le nombre de doses de rappel faites, pour 100 habitants | Our World in Data |

**`departements`**, 96 lignes, une par département de métropole : `code` (75 pour Paris), `nom`, `longitude` et `latitude` (le centre du département, là où on pose son rond sur la carte).

**`hopital_par_departement`**, 16 416 lignes, une par département et par semaine : `code_departement`, `date` (le dimanche), `personnes_hospitalisees` et `deces_hopital_cumules` (tous les morts du Covid à l'hôpital depuis mars 2020 jusqu'à ce dimanche). La colonne `code_departement` est une clé étrangère : elle renvoie à la table `departements`, et SQLite refuse un code de département qui n'existe pas.

**`vagues`**, 8 lignes, une par vague trouvée par `transform.py` : `debut`, `fin`, `date_pic` (le jour le plus fort), `admissions_par_jour_au_pic`, `deces_pour_100_admissions` et `pct_vaccines_complets_au_pic`.

**`evenements`**, 19 lignes : le contenu de `data/evenements.csv`.

**`qualite`**, 7 lignes : chaque vérification du contrôle qualité et le nombre de problèmes trouvés.

## Les graphiques, et d'où vient chacun

**1. L'épidémie dans le temps** (`js/temps.js`). Il utilise la table `jours`. La courbe orange, ce sont les admissions à l'hôpital. Les trois courbes vertes, ce sont les trois étapes de la vaccination. Les zones roses, ce sont les confinements, qui viennent de la table `evenements`. Les boutons Par jour, Par semaine, Par mois et Par année regroupent les jours avec une requête SQL (`GROUP BY`) dans `load.py`. Par semaine, un point est la moyenne des admissions de tous les jours de la semaine.

**2. Les vagues** (`js/vagues.js`). Il utilise la table `vagues`. Une barre par vague, et sa hauteur est le nombre d'admissions par jour au pic de la vague. La bulle au survol donne aussi la part de la population complètement vaccinée à ce moment-là.

**3. Les territoires** (`js/carte.js`). Il utilise les tables `departements` et `hopital_par_departement`. Un rond par département, et sa taille dépend du nombre de morts à l'hôpital depuis mars 2020. Le bouton Lecture fait défiler les semaines avec la fonction JavaScript `setInterval`, une semaine toutes les 0,2 seconde. Les boutons V1 à V8 vont directement au pic d'une vague.

**4. Jour après jour** (`js/calendrier.js`). Il utilise la colonne `cas_positifs` de la table `jours`. Un carré par jour, et plus il est foncé, plus il y a eu de cas positifs.

Le fichier `js/outils.js` contient de petites fonctions qui servent à tous les graphiques, par exemple pour écrire les dates et les nombres à la française.

## Bibliographie

- Santé publique France, indicateurs Covid-19 en France par jour : https://www.data.gouv.fr/fr/datasets/r/f335f9ea-86e3-4ffa-9684-93c009d5e617
- Santé publique France, données hospitalières par département : https://www.data.gouv.fr/fr/datasets/r/5c4e1452-3850-4b59-b11c-3dd51d7fb8b5
- Our World in Data, Coronavirus (COVID-19) data : https://github.com/owid/covid-19-data
- Grégoire David, contours des départements (source IGN) : https://github.com/gregoiredavid/france-geojson
- Dates des confinements et des mesures : décrets et communiqués cités dans `data/evenements.csv`
- Outils : Apache ECharts 5.5.1, Python (pandas, scipy), SQLite

## Les limites de nos données

- Les cas positifs dépendent du nombre de tests. On testait beaucoup moins le dimanche et au début de l'épidémie, donc ce chiffre n'est pas le nombre réel de malades.
- Sur la carte, on compte des personnes. Un département avec beaucoup d'habitants a donc forcément un plus gros rond.
- Quand la vaccination monte et que la part des morts à l'hôpital baisse, ça montre que les deux vont ensemble. Ça ne prouve pas que le vaccin en est la seule cause : les variants et les soins ont aussi changé.
- Les données de Santé publique France s'arrêtent fin juin 2023, donc la fin de 2023 est vide.
- Certains événements de `data/evenements.csv` sont encore marqués « à vérifier » dans la colonne `verifie`.
