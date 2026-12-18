# load.py : étape 3 de l'ETL (Load), on charge les tableaux dans la base de données SQL data/covid.db (SQLite).
# TABLES crée les 6 tables : jours, departements, hopital_par_departement, vagues, evenements et qualite.
# charger() vide la base, crée les tables et y ajoute les lignes préparées par transform.py.
# Ensuite exporter_pour_le_site() relit la base avec des requêtes SQL (PERIODE regroupe les jours par semaine, mois ou année)
# et écrit le résultat dans frontend/js/donnees.js, parce qu'une page web ouverte directement ne peut pas lire un fichier .db.
import json
import sqlite3
from pathlib import Path
import pandas as pd

PROJET = Path(__file__).parent.parent
BASE = PROJET / "data" / "covid.db"
TABLES = """
CREATE TABLE jours (
    date TEXT PRIMARY KEY,
    cas_positifs REAL,
    admissions_hopital REAL,
    deces_hopital REAL,
    personnes_hospitalisees REAL,
    personnes_en_reanimation REAL,
    pct_vaccines_1_dose REAL,
    pct_vaccines_complets REAL,
    doses_rappel_pour_100 REAL
);
CREATE TABLE departements (code TEXT PRIMARY KEY, nom TEXT, longitude REAL, latitude REAL);
CREATE TABLE hopital_par_departement (
    code_departement TEXT REFERENCES departements(code),
    date TEXT,
    personnes_hospitalisees REAL,
    deces_hopital_cumules REAL,
    PRIMARY KEY (code_departement, date)
);
CREATE TABLE vagues (
    numero INTEGER PRIMARY KEY,
    debut TEXT,
    fin TEXT,
    date_pic TEXT,
    admissions_par_jour_au_pic REAL,
    deces_pour_100_admissions REAL,
    pct_vaccines_complets_au_pic REAL
);
CREATE TABLE evenements (date TEXT, date_fin TEXT, categorie TEXT, nom TEXT, description TEXT, source TEXT, verifie TEXT);
CREATE TABLE qualite (verification TEXT PRIMARY KEY, problemes_trouves INTEGER);
"""
PERIODE = """SELECT MIN(date) AS date, ROUND(AVG(admissions_hopital), 1) AS admissions_hopital,
    ROUND(AVG(cas_positifs), 1) AS cas_positifs,
    MAX(pct_vaccines_1_dose) AS pct_vaccines_1_dose, MAX(pct_vaccines_complets) AS pct_vaccines_complets,
    MAX(doses_rappel_pour_100) AS doses_rappel_pour_100 FROM jours GROUP BY {} ORDER BY date"""

def carte(base):
    deps = pd.read_sql("SELECT * FROM departements ORDER BY code", base)
    hopital = pd.read_sql("SELECT * FROM hopital_par_departement ORDER BY date", base)
    dates = sorted(hopital["date"].unique())
    liste = []
    for _, dep in deps.iterrows():
        lignes = hopital[hopital["code_departement"] == dep["code"]].set_index("date").reindex(dates)
        fiche = dep.to_dict()
        for colonne in ["personnes_hospitalisees", "deces_hopital_cumules"]:
            fiche[colonne] = [None if pd.isna(x) else x for x in lignes[colonne]]
        liste.append(fiche)
    return {"dates": dates, "liste": liste}

def exporter_pour_le_site(base):
    def requete(sql):
        return pd.read_sql(sql, base).to_json(orient="records", force_ascii=False)
    texte = "// Fichier écrit par etl/load.py à partir de la base data/covid.db.\n"
    for nom, groupe in [("donneesJour", "date"), ("donneesSemaine", "date(date, 'weekday 0')"),
                        ("donneesMois", "substr(date, 1, 7)"), ("donneesAnnee", "substr(date, 1, 4)")]:
        texte += "var " + nom + " = " + requete(PERIODE.format(groupe)) + ";\n"
    texte += "var vagues = " + requete("SELECT * FROM vagues ORDER BY numero") + ";\n"
    texte += "var evenements = " + requete("SELECT * FROM evenements ORDER BY date") + ";\n"
    texte += "var departements = " + json.dumps(carte(base), ensure_ascii=False) + ";\n"
    (PROJET / "frontend" / "js" / "donnees.js").write_text(texte, encoding="utf-8")
    contour = (PROJET / "data" / "raw" / "departements.geojson").read_text(encoding="utf-8")
    texte_carte = "// Contours des départements (IGN), écrits par etl/load.py.\nvar contourFrance = " + contour + ";\n"
    (PROJET / "frontend" / "js" / "carte-france.js").write_text(texte_carte, encoding="utf-8")

def charger(resultats):
    BASE.unlink(missing_ok=True)
    base = sqlite3.connect(BASE)
    base.execute("PRAGMA foreign_keys = ON")
    base.executescript(TABLES)
    for table in ["jours", "departements", "hopital_par_departement", "vagues", "evenements", "qualite"]:
        resultats[table].to_sql(table, base, if_exists="append", index=False)
        print("   table", table, ":", base.execute("SELECT COUNT(*) FROM " + table).fetchone()[0], "lignes")
    base.commit()
    exporter_pour_le_site(base)
    print("   Données du site écrites : frontend/js/donnees.js")
    base.close()
