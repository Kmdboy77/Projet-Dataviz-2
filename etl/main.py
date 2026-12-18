# main.py : c'est le fichier qu'on lance (bouton play, ou "python etl/main.py" dans un terminal).
# Il fait les 3 étapes de l'ETL dans l'ordre : extract.py télécharge les fichiers, transform.py les nettoie,
# load.py les met dans la base data/covid.db et écrit les données du site.
# Si une étape se passe mal, on affiche le problème et on s'arrête. Avec --force, on retélécharge tout depuis Internet.
import sys
from extract import extraire
from load import charger
from transform import transformer

try:
    print("=== ETAPE 1/3 : EXTRACT (téléchargement et vérification des fichiers) ===")
    chemins = extraire("--force" in sys.argv)
    print("\n=== ETAPE 2/3 : TRANSFORM (nettoyage, vagues, contrôle qualité) ===")
    resultats = transformer(chemins)
    print("\n=== ETAPE 3/3 : LOAD (chargement dans la base SQL data/covid.db) ===")
    charger(resultats)
except Exception as erreur:
    print("\nERREUR :", erreur)
    print("Le programme s'est arrêté : il faut corriger le problème indiqué puis relancer main.py")
    sys.exit(1)

print("\nTerminé. La base est dans data/covid.db, le site dans frontend/index.html.")
