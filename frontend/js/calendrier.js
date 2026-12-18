// calendrier.js : graphique 4, un calendrier par année (2020 à 2023) avec un carré par jour.
// La couleur du carré dépend du nombre de personnes testées positives ce jour-là (colonne cas_positifs de la table jours).
// La boucle fait un calendrier par année et garde seulement les jours qui ont une valeur : un jour sans donnée reste vide.
// visualMap donne les 6 paliers de couleur, du bleu clair au bleu foncé. Au survol, on lit le jour, la date et le nombre de cas.
var graphiqueCalendrier = echarts.init(document.getElementById("graphique-calendrier"));
var annees = ["2020", "2021", "2022", "2023"];
var nomsDesJours = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
var calendriers = [];
var series = [];
for (var k = 0; k < annees.length; k++) {
  calendriers.push({
    range: annees[k],
    top: 70 + k * 135,
    left: 60,
    right: 20,
    cellSize: ["auto", 13],
    dayLabel: { firstDay: 1, nameMap: ["D", "L", "M", "M", "J", "V", "S"] },
    monthLabel: { nameMap: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."] },
    itemStyle: { borderColor: "#e5e5e5" },
    splitLine: { lineStyle: { color: "#999999" } }
  });
  var jours = [];
  for (var i = 0; i < donneesJour.length; i++) {
    if (donneesJour[i].date.substring(0, 4) === annees[k] && donneesJour[i].cas_positifs !== null) {
      jours.push([donneesJour[i].date, donneesJour[i].cas_positifs]);
    }
  }
  series.push({
    type: "heatmap",
    coordinateSystem: "calendar",
    calendarIndex: k,
    data: jours,
    emphasis: { itemStyle: { borderColor: "black", borderWidth: 1 } }
  });
}

graphiqueCalendrier.setOption({
  tooltip: {
    formatter: function (carre) {
      var date = carre.value[0];
      var jourSemaine = nomsDesJours[new Date(date).getUTCDay()];
      return jourSemaine + " " + dateFrancaise(date) + " : <strong>" + nombre(carre.value[1]) + "</strong> cas positifs";
    }
  },
  visualMap: {
    type: "piecewise",
    orient: "horizontal",
    left: "center",
    top: 10,
    selectedMode: false,
    pieces: [
      { gte: 0, lt: 5000, label: "moins de 5 000" },
      { gte: 5000, lt: 20000, label: "5 000 à 20 000" },
      { gte: 20000, lt: 50000, label: "20 000 à 50 000" },
      { gte: 50000, lt: 100000, label: "50 000 à 100 000" },
      { gte: 100000, lt: 200000, label: "100 000 à 200 000" },
      { gte: 200000, label: "plus de 200 000" }
    ],
    inRange: { color: ["#deebf7", "#9ecae1", "#6baed6", "#3182bd", "#08519c", "#08306b"] }
  },
  calendar: calendriers,
  series: series
});

window.addEventListener("resize", function () {
  graphiqueCalendrier.resize();
});
