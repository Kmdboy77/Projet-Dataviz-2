// vagues.js : graphique 2, les 8 vagues de l'épidémie. Les données viennent de la table vagues de la base (variable vagues dans donnees.js).
// Une barre = une vague, sa hauteur = le nombre de personnes admises à l'hôpital par jour au moment le plus fort de la vague.
// La boucle prépare le nom sous chaque barre (V1, avril 2020) et la valeur de chaque barre.
// Au survol, la bulle donne la date du pic et la part de la population complètement vaccinée à ce moment-là.
var graphiqueVagues = echarts.init(document.getElementById("graphique-vagues"));
var nomsVagues = [];
var pics = [];
for (var i = 0; i < vagues.length; i++) {
  var vague = vagues[i];
  nomsVagues.push("V" + vague.numero + "\n" + nomsDesMois[Number(vague.date_pic.substring(5, 7)) - 1] + " " + vague.date_pic.substring(0, 4));
  pics.push({ value: Math.round(vague.admissions_par_jour_au_pic) });
}

graphiqueVagues.setOption({
  tooltip: {
    trigger: "item",
    formatter: function (barre) {
      var vague = vagues[barre.dataIndex];
      var vaccines = vague.pct_vaccines_complets_au_pic;
      var texte = "<strong>Vague " + vague.numero + "</strong> : pic le " + dateFrancaise(vague.date_pic)
        + "<br>" + nombre(barre.value) + " admissions à l'hôpital par jour<br>";
      if (vaccines === null) {
        return texte + "Vaccination complète : pas encore commencée";
      }
      return texte + "Vaccination complète : " + nombre(vaccines) + " % de la population";
    }
  },
  grid: { left: 70, right: 30, top: 40, bottom: 60 },
  xAxis: { type: "category", data: nomsVagues },
  yAxis: { type: "value", name: "Admissions par jour au pic", nameTextStyle: { align: "left" }, axisLabel: { formatter: nombre } },
  series: [{
    type: "bar",
    data: pics,
    color: "#e76f51",
    label: { show: true, position: "top", formatter: function (barre) { return nombre(barre.value); } },
    emphasis: { focus: "self", itemStyle: { shadowBlur: 10, shadowColor: "rgba(0, 0, 0, 0.4)" } },
    blur: { itemStyle: { opacity: 0.4 } }
  }]
});

window.addEventListener("resize", function () {
  graphiqueVagues.resize();
});
