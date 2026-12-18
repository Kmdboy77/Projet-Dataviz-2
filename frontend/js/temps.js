// temps.js : graphique 1, l'épidémie dans le temps. Les données viennent de la table jours de la base, regroupées par load.py
// (donneesJour, donneesSemaine, donneesMois, donneesAnnee) et de la table evenements pour les 3 confinements (zones roses).
// Courbe orange : les admissions à l'hôpital par jour (axe de gauche). Courbes vertes : 1 dose, vaccination complète, rappel.
// Les 3 courbes vertes utilisent l'axe de droite (sur 100).
// dessinerTemps() redessine tout quand on clique sur Par jour, Par semaine, Par mois ou Par année, et bulleTemps() écrit le texte du survol.
var graphiqueTemps = echarts.init(document.getElementById("graphique-temps"));
var periodes = {
  jour: { donnees: donneesJour, texte: "par jour", bulle: "personnes admises ce jour-là" },
  semaine: { donnees: donneesSemaine, texte: "par semaine (moyenne des jours de la semaine)", bulle: "personnes par jour, en moyenne sur la semaine" },
  mois: { donnees: donneesMois, texte: "par mois (moyenne des jours du mois)", bulle: "personnes par jour, en moyenne sur le mois" },
  annee: { donnees: donneesAnnee, texte: "par année (moyenne des jours de l'année)", bulle: "personnes par jour, en moyenne sur l'année" }
};
var confinements = [];
for (var i = 0; i < evenements.length; i++) {
  var e = evenements[i];
  if (e.categorie === "restriction" && e.date_fin !== null) {
    confinements.push([{ xAxis: e.date, name: e.nom }, { xAxis: e.date_fin }]);
  }
}

function nomPeriode(date, periode) {
  if (periode === "semaine") {
    return "Semaine du " + dateFrancaise(date);
  }
  if (periode === "mois") {
    return nomsDesMois[Number(date.substring(5, 7)) - 1] + " " + date.substring(0, 4);
  }
  if (periode === "annee") {
    return date.substring(0, 4);
  }
  return dateFrancaise(date);
}

function bulleTemps(points, periode) {
  var date = points[0].value[0];
  var texte = "<strong>" + nomPeriode(date, periode) + "</strong><br>";
  for (var i = 0; i < points.length; i++) {
    var nom = points[i].seriesName;
    var valeur = points[i].value[1];
    texte += points[i].marker + nom + " : ";
    if (valeur === null && nom !== "Admissions à l'hôpital" && date < "2021-02") {
      texte += "pas encore commencée<br>";
    } else if (valeur === null) {
      texte += "pas de donnée<br>";
    } else if (nom === "Admissions à l'hôpital") {
      texte += nombre(Math.round(valeur)) + " " + periodes[periode].bulle + "<br>";
    } else if (nom === "Dose de rappel") {
      texte += nombre(valeur) + " doses pour 100 habitants<br>";
    } else {
      texte += nombre(valeur) + " % de la population<br>";
    }
  }
  return texte;
}

function courbe(nom, valeurs, couleur, axe) {
  return {
    name: nom,
    type: "line",
    yAxisIndex: axe,
    data: valeurs,
    color: couleur,
    showSymbol: valeurs.length < 60,
    triggerLineEvent: true,
    emphasis: { focus: "series", lineStyle: { width: 4 } }
  };
}

function dessinerTemps(periode) {
  var lignes = periodes[periode].donnees;
  var admissions = [], uneDose = [], complete = [], rappel = [];
  for (var i = 0; i < lignes.length; i++) {
    var date = lignes[i].date;
    if (periode === "mois") {
      date = date.substring(0, 8) + "15";
    }
    if (periode === "annee") {
      date = date.substring(0, 5) + "07-01";
    }
    admissions.push([date, lignes[i].admissions_hopital]);
    uneDose.push([date, lignes[i].pct_vaccines_1_dose]);
    complete.push([date, lignes[i].pct_vaccines_complets]);
    rappel.push([date, lignes[i].doses_rappel_pour_100]);
  }
  var courbeAdmissions = courbe("Admissions à l'hôpital", admissions, "#e76f51", 0);
  courbeAdmissions.markArea = {
    itemStyle: { color: "rgba(230, 57, 70, 0.12)" },
    label: { position: "insideTop", color: "#c0392b", fontSize: 11 },
    data: confinements
  };
  graphiqueTemps.setOption({
    legend: { top: 10, selectedMode: false, icon: "rect", itemWidth: 20, itemHeight: 3 },
    tooltip: {
      trigger: "axis",
      formatter: function (points) {
        return bulleTemps(points, periode);
      }
    },
    grid: { left: 70, right: 70, top: 70, bottom: 40 },
    xAxis: { type: "time", axisPointer: { triggerEmphasis: false } },
    yAxis: [
      { type: "value", name: "Admissions par jour", nameTextStyle: { align: "left" }, axisLabel: { formatter: nombre } },
      { type: "value", name: "Sur 100", nameTextStyle: { align: "right" }, min: 0, max: 100 }
    ],
    series: [
      courbeAdmissions,
      courbe("Au moins 1 dose", uneDose, "#95d5b2", 1),
      courbe("Vaccination complète", complete, "#2a9d8f", 1),
      courbe("Dose de rappel", rappel, "#1b4332", 1)
    ]
  }, true);
  document.getElementById("texte-pas").textContent = periodes[periode].texte;
}

window.addEventListener("resize", function () {
  graphiqueTemps.resize();
});

dessinerTemps("semaine");
