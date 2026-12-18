// outils.js : des petites fonctions qui servent à plusieurs graphiques, donc ce fichier est chargé avant eux.
// nomsDesMois donne le nom des mois en français.
// dateFrancaise() transforme une date "2020-04-05" en "05/04/2020".
// nombre() écrit un nombre à la française (3 578 ou 11,9) et écrit "pas de donnée" quand la valeur est vide.
// La ligne echarts.env oblige ECharts à suivre le curseur partout (iPad compris), pour que les bulles s'affichent au survol sans cliquer.
echarts.env.pointerEventsSupported = "onpointerdown" in window;
var nomsDesMois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
  "septembre", "octobre", "novembre", "décembre"];

function dateFrancaise(date) {
  return date.substring(8, 10) + "/" + date.substring(5, 7) + "/" + date.substring(0, 4);
}

function nombre(valeur) {
  if (typeof valeur !== "number") {
    return "pas de donnée";
  }
  return valeur.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}
