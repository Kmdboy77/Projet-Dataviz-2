# transform.py : étape 2 de l'ETL (Transform), on nettoie et on prépare les tableaux de la base.
# france_par_jour() fait un tableau avec un jour par ligne (2020 à 2023) : l'hôpital et les tests viennent de Santé publique France,
# la vaccination de Our World in Data. On renomme les colonnes en français. Une valeur manquante reste vide, on ne met jamais 0.
# departements() calcule le centre de chaque département (pour la carte) et garde ses chiffres de l'hôpital chaque dimanche.
# vagues() trouve les 8 vagues sur la moyenne des admissions sur 7 jours, et qualite() vérifie qu'il n'y a pas de valeur impossible.
import json
from pathlib import Path
import pandas as pd
from scipy.signal import find_peaks

DEBUT, FIN = "2020-01-01", "2023-12-31"
SPF = {"pos": "cas_positifs", "incid_hosp": "admissions_hopital", "incid_dchosp": "deces_hopital",
       "hosp": "personnes_hospitalisees", "rea": "personnes_en_reanimation"}
OWID = {"people_vaccinated_per_hundred": "pct_vaccines_1_dose", "people_fully_vaccinated_per_hundred": "pct_vaccines_complets",
        "total_boosters_per_hundred": "doses_rappel_pour_100"}
SPF_DEP = {"dep": "code_departement", "hosp": "personnes_hospitalisees", "dchosp": "deces_hopital_cumules"}
EVENEMENTS = {"end_date": "date_fin", "category": "categorie", "label": "nom", "check": "verifie"}

def france_par_jour(chemin_spf, chemin_owid):
    jours = pd.date_range(DEBUT, FIN, name="date")
    spf = pd.read_csv(chemin_spf, usecols=["date"] + list(SPF), parse_dates=["date"]).set_index("date")
    owid = pd.read_csv(chemin_owid, usecols=["iso_code", "date"] + list(OWID), parse_dates=["date"])
    owid = owid[owid["iso_code"] == "FRA"].drop(columns="iso_code").set_index("date")
    for source, tableau in [("Santé publique France", spf), ("Our World in Data", owid)]:
        if tableau.index.duplicated().any():
            raise Exception(source + " contient deux fois la même date : il faut regarder le fichier brut.")
    absentes = len(jours.difference(owid.index))
    jour = spf.reindex(jours).join(owid).rename(columns=SPF | OWID)
    return jour[list(SPF.values()) + list(OWID.values())].round(2), absentes

def departements(chemin_csv, chemin_carte):
    lignes = []
    for dep in json.loads(Path(chemin_carte).read_text(encoding="utf-8"))["features"]:
        morceaux = dep["geometry"]["coordinates"]
        if dep["geometry"]["type"] == "Polygon":
            morceaux = [morceaux]
        points = pd.DataFrame(max(morceaux, key=lambda morceau: len(morceau[0]))[0])
        lignes.append({"code": dep["properties"]["code"], "nom": dep["properties"]["nom"],
                       "longitude": round(points[0].mean(), 3), "latitude": round(points[1].mean(), 3)})
    deps = pd.DataFrame(lignes)
    hopital = pd.read_csv(chemin_csv, usecols=["date"] + list(SPF_DEP), dtype={"dep": str}, parse_dates=["date"])
    hopital = hopital[hopital["dep"].isin(deps["code"]) & (hopital["date"].dt.dayofweek == 6)].rename(columns=SPF_DEP)
    hopital["date"] = hopital["date"].dt.strftime("%Y-%m-%d")
    return deps, hopital[["code_departement", "date", "personnes_hospitalisees", "deces_hopital_cumules"]].round(1)

def pour_100(morts, admissions):
    if morts.notna().all() and admissions.notna().all():
        return round(100 * morts.sum() / admissions.sum(), 1)
    return None

def vagues(jour):
    adm = jour["admissions_hopital"].rolling(7).mean().dropna()
    pics, _ = find_peaks(adm.values, prominence=0.2 * adm.max(), distance=42)
    lignes, debut = [], adm.index[0]
    for i, p in enumerate(pics):
        fin = adm.iloc[p:pics[i + 1] + 1].idxmin() - pd.Timedelta(days=1) if i + 1 < len(pics) else adm.index[-1]
        v = jour.loc[debut:fin]
        lignes.append({"numero": i + 1, "debut": str(debut.date()), "fin": str(fin.date()), "date_pic": str(adm.index[p].date()),
                       "admissions_par_jour_au_pic": round(adm.iloc[p], 1),
                       "deces_pour_100_admissions": pour_100(v["deces_hopital"], v["admissions_hopital"]),
                       "pct_vaccines_complets_au_pic": jour.loc[:adm.index[p], "pct_vaccines_complets"].max()})
        debut = fin + pd.Timedelta(days=1)
    return pd.DataFrame(lignes)

def qualite(j, hopital, evenements):
    verifs = {
        "plus de vaccinés complets que de vaccinés 1 dose": (j["pct_vaccines_complets"] > j["pct_vaccines_1_dose"]).sum(),
        "pourcentage de vaccinés au-dessus de 100": (j[["pct_vaccines_1_dose", "pct_vaccines_complets"]] > 100).sum().sum(),
        "plus de personnes en réanimation qu'à l'hôpital": (j["personnes_en_reanimation"] > j["personnes_hospitalisees"]).sum(),
        "valeurs négatives (France)": (j < 0).sum().sum(),
        "valeurs négatives (départements)": (hopital[["personnes_hospitalisees", "deces_hopital_cumules"]] < 0).sum().sum(),
        "départements en double la même semaine": hopital.duplicated(["code_departement", "date"]).sum(),
        "événements en dehors de 2020-2023": (~evenements["date"].between(DEBUT, FIN)).sum(),
    }
    return pd.DataFrame({"verification": list(verifs), "problemes_trouves": [int(n) for n in verifs.values()]})

def transformer(chemins):
    jour, absentes = france_par_jour(chemins["spf_raw.csv"], chemins["covid_raw.csv"])
    deps, hopital = departements(chemins["spf_departements_raw.csv"], chemins["departements.geojson"])
    evenements = pd.read_csv(Path(__file__).parent.parent / "data" / "evenements.csv").rename(columns=EVENEMENTS)
    jours_base = jour.reset_index()
    jours_base["date"] = jours_base["date"].dt.strftime("%Y-%m-%d")
    resultats = {"jours": jours_base, "departements": deps, "hopital_par_departement": hopital, "vagues": vagues(jour),
                 "evenements": evenements, "qualite": qualite(jour, hopital, evenements)}
    print("  ", len(jour), "jours (dont", absentes, "absents d'OWID, laissés vides),", len(resultats["vagues"]),
          "vagues. Contrôle qualité :", resultats["qualite"]["problemes_trouves"].sum(), "problème(s)")
    return resultats
