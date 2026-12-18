# extract.py : étape 1 de l'ETL (Extract), on récupère les données brutes.
# SOURCES donne les 4 fichiers à télécharger et leur lien : Our World in Data (la vaccination),
# Santé publique France (France entière, puis par département) et les contours des départements (IGN).
# telecharger() télécharge un fichier dans data/raw, verifier() regarde qu'il contient bien les colonnes dont on a besoin.
# extraire() fait ça pour les 4 fichiers. Si un fichier est déjà là, on ne le retélécharge pas (sauf avec --force).
import json
import sys
from pathlib import Path
import pandas as pd
import requests

DOSSIER_RAW = Path(__file__).parent.parent / "data" / "raw"
SOURCES = {
    "covid_raw.csv": "https://raw.githubusercontent.com/owid/covid-19-data/master/public/data/owid-covid-data.csv",
    "spf_raw.csv": "https://www.data.gouv.fr/fr/datasets/r/f335f9ea-86e3-4ffa-9684-93c009d5e617",
    "spf_departements_raw.csv": "https://www.data.gouv.fr/fr/datasets/r/5c4e1452-3850-4b59-b11c-3dd51d7fb8b5",
    "departements.geojson": "https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements-version-simplifiee.geojson",
}
COLONNES_OBLIGATOIRES = {
    "covid_raw.csv": ["iso_code", "date", "people_vaccinated_per_hundred",
                      "people_fully_vaccinated_per_hundred", "total_boosters_per_hundred"],
    "spf_raw.csv": ["date", "pos", "incid_hosp", "incid_dchosp", "hosp", "rea"],
    "spf_departements_raw.csv": ["dep", "date", "hosp", "dchosp"],
}

def verifier(chemin, nom):
    if nom.endswith(".geojson"):
        carte = json.loads(chemin.read_text(encoding="utf-8"))
        if len(carte["features"]) < 90:
            raise Exception("Le fichier " + nom + " ne contient pas tous les départements.")
        return
    colonnes = pd.read_csv(chemin, nrows=0).columns
    for colonne in COLONNES_OBLIGATOIRES[nom]:
        if colonne not in colonnes:
            raise Exception("La colonne " + colonne + " manque dans " + nom + ". La source a sûrement changé de format.")

def telecharger(nom, url):
    print("  Téléchargement de", nom, "...")
    try:
        reponse = requests.get(url, timeout=120)
    except requests.exceptions.RequestException:
        raise Exception("Impossible de télécharger " + nom + " : pas de connexion Internet ou serveur injoignable.")
    if reponse.status_code != 200:
        raise Exception("Le serveur a répondu " + str(reponse.status_code) + " pour " + nom + " : le lien a peut-être changé.")
    temporaire = DOSSIER_RAW / (nom + ".tmp")
    temporaire.write_bytes(reponse.content)
    try:
        verifier(temporaire, nom)
    except Exception:
        temporaire.unlink()
        raise
    temporaire.replace(DOSSIER_RAW / nom)
    print("  OK :", round(len(reponse.content) / 1000000, 1), "Mo")

def extraire(forcer=False):
    DOSSIER_RAW.mkdir(parents=True, exist_ok=True)
    chemins = {}
    for nom, url in SOURCES.items():
        chemin = DOSSIER_RAW / nom
        if chemin.exists() and not forcer:
            verifier(chemin, nom)
            print("  Déjà présent et vérifié :", nom)
        else:
            telecharger(nom, url)
        chemins[nom] = chemin
    return chemins

if __name__ == "__main__":
    extraire("--force" in sys.argv)
