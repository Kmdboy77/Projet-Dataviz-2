// carte.js : graphique 3, la carte de France. Les données viennent des tables departements et hopital_par_departement de la base.
// Un rond = un département, sa taille = le nombre de morts du Covid à l'hôpital depuis mars 2020 jusqu'à la semaine affichée.
// dessinerCarte() dessine la semaine choisie, écrit le nom des 3 départements les plus touchés, et colore en gris le département sous la souris avec son chiffre.
// lecture() fait avancer les semaines toutes les 0,2 seconde avec setInterval (un 2e clic arrête avec clearInterval).
// changerSemaine() suit le curseur, et allerAuPic() va à la semaine la plus proche du pic d'une vague (boutons V1 à V8).
echarts.registerMap("france", contourFrance);
var graphiqueCarte = echarts.init(document.getElementById("graphique-carte"));
var derniere = departements.dates.length - 1;
var semaine = derniere;
var minuteur = null;
var curseur = document.getElementById("curseur-carte");
curseur.max = derniere;
var maxDeces = 0;
for (var i = 0; i < departements.liste.length; i++) {
  for (var j = 0; j < departements.liste[i].deces_hopital_cumules.length; j++) {
    maxDeces = Math.max(maxDeces, departements.liste[i].deces_hopital_cumules[j]);
  }
}

function dessinerCarte() {
  var bulles = [];
  var zones = [];
  var total = 0;
  for (var i = 0; i < departements.liste.length; i++) {
    var dep = departements.liste[i];
    var deces = dep.deces_hopital_cumules[semaine];
    zones.push({ name: dep.nom, value: deces });
    if (deces !== null) {
      bulles.push({ name: dep.nom, value: [dep.longitude, dep.latitude, deces] });
      total = total + deces;
    }
  }
  var classement = bulles.slice();
  classement.sort(function (a, b) {
    return b.value[2] - a.value[2];
  });
  for (var i = 0; i < 3 && i < classement.length; i++) {
    classement[i].label = { show: true, formatter: "{b}", position: "right", fontWeight: "bold" };
  }
  var date = dateFrancaise(departements.dates[semaine]);
  graphiqueCarte.setOption({
    title: {
      text: "Morts du Covid à l'hôpital depuis mars 2020, au " + date + " : " + nombre(total) + " en métropole",
      left: "center",
      top: 10,
      textStyle: { fontSize: 15 }
    },
    tooltip: {
      trigger: "item",
      formatter: function (bulle) {
        var deces = Array.isArray(bulle.value) ? bulle.value[2] : bulle.value;
        if (deces === null || deces === undefined || isNaN(deces)) {
          return "<strong>" + bulle.name + "</strong><br>pas de donnée cette semaine";
        }
        return "<strong>" + bulle.name + "</strong><br>" + nombre(deces) + " morts à l'hôpital depuis mars 2020";
      }
    },
    geo: {
      map: "france",
      nameProperty: "nom",
      top: 50,
      bottom: 10,
      itemStyle: { areaColor: "#f2f2f2", borderColor: "#aaaaaa" },
      emphasis: { label: { show: false }, itemStyle: { areaColor: "#dddddd" } }
    },
    series: [{
      type: "map",
      geoIndex: 0,
      data: zones
    }, {
      type: "scatter",
      coordinateSystem: "geo",
      data: bulles,
      symbolSize: function (valeur) {
        return Math.sqrt(valeur[2] / maxDeces) * 45 + 3;
      },
      itemStyle: { color: "rgba(123, 44, 191, 0.45)", borderColor: "#7b2cbf" },
      emphasis: { itemStyle: { color: "rgba(123, 44, 191, 0.85)" } }
    }]
  });
  curseur.value = semaine;
  document.getElementById("texte-semaine").textContent = "Semaine du " + date;
}

function changerSemaine() {
  semaine = Number(curseur.value);
  dessinerCarte();
}

function lecture() {
  var bouton = document.getElementById("bouton-lecture");
  if (minuteur !== null) {
    clearInterval(minuteur);
    minuteur = null;
    bouton.textContent = "Lecture";
    return;
  }
  if (semaine === derniere) {
    semaine = 0;
  }
  bouton.textContent = "Pause";
  minuteur = setInterval(function () {
    if (semaine < derniere) {
      semaine = semaine + 1;
      dessinerCarte();
    } else {
      lecture();
    }
  }, 200);
}

function allerAuPic(numero) {
  var pic = new Date(vagues[numero].date_pic).getTime();
  var meilleure = 0;
  for (var i = 0; i < departements.dates.length; i++) {
    var ecart = Math.abs(new Date(departements.dates[i]).getTime() - pic);
    var meilleurEcart = Math.abs(new Date(departements.dates[meilleure]).getTime() - pic);
    if (ecart < meilleurEcart) {
      meilleure = i;
    }
  }
  semaine = meilleure;
  dessinerCarte();
}

window.addEventListener("resize", function () {
  graphiqueCarte.resize();
});

dessinerCarte();
