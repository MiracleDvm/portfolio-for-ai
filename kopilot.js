/*
  Les règles d'extraction de Kopilot, reprises de son fichier extractor.py.
  Le résultat donne, pour chaque champ, la valeur trouvée et sa place dans la note.
*/
(function (portee) {
  "use strict";

  // En JavaScript, \b ignore les lettres accentuées. Cette version les reconnaît, comme Python.
  const MOT = "[\\p{L}\\p{N}_]";
  const BORD = `(?:(?<=${MOT})(?!${MOT})|(?<!${MOT})(?=${MOT}))`;
  const regle = (source, options) =>
    new RegExp(source.replaceAll("\\b", BORD).replaceAll("\\w", "\\p{L}\\p{N}_"), options);

  const NOMBRE = "(?<valeur>\\d[\\d .]*)";
  const EFFECTIF = regle(
    `\\b(?:élevage|effectif|cheptel|parc)\\s+(?:de\\s+)?${NOMBRE}\\s*` +
      "(?:poulets?|volailles?|sujets|têtes|bovins?|caprins?|ovins?)?\\b",
    "diu"
  );
  const PERTES = regle(
    `\\b(?:pertes?|mortalité|décès|perdu(?:e)?s?)\\s+(?:de\\s+)?${NOMBRE}\\s*` +
      "(?:sujets?|poulets?|volailles?|têtes)?\\b",
    "diu"
  );
  const BESOIN = regle(
    "\\b(?:besoin\\s+(?:d['’]un?\\s+|de\\s+|en\\s+)?|demande\\s+(?:de\\s+)?)" +
      `(?:crédit|financement|fonds|prêt)\\s+(?:de\\s+)?${NOMBRE}\\s*` +
      "(?:fcfa|f\\s*cfa|francs?)?\\b",
    "diu"
  );
  const CLIENT = regle(
    "\\bchez\\s+(?:(?:mme?|madame|monsieur|mademoiselle)\\s+)?" +
      "(?<valeur>[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'\\-]+)",
    "diu"
  );
  const COMMUNE = regle(
    "\\b(?:à|dans la commune de|commune de)\\s+" +
      "(?<valeur>[A-ZÀ-ÖØ-Þ][\\wÀ-ÿ'\\-]*(?:[\\s\\-]+[A-ZÀ-ÖØ-Þ][\\wÀ-ÿ'\\-]*)*)",
    "du"
  );
  const ACTIVITES = [
    "élevage de poulets de chair",
    "élevage de poulets",
    "aviculture",
    "maraîchage",
    "élevage",
    "agriculture",
    "commerce",
  ];

  const sansAccents = (texte) => texte.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

  function chercher(motif, texte) {
    const trouve = motif.exec(texte);
    if (!trouve) return null;
    const [debut, fin] = trouve.indices.groups.valeur;
    return { valeur: trouve.groups.valeur, places: [[debut, fin]] };
  }

  function chercherNombre(motif, texte) {
    const champ = chercher(motif, texte);
    if (!champ) return null;
    const [debut] = champ.places[0];
    const ecrit = champ.valeur.replace(/[ .]+$/, "");
    return { valeur: Number(champ.valeur.replace(/[ .]/g, "")), places: [[debut, debut + ecrit.length]] };
  }

  function chercherActivite(texte) {
    // On garde la position d'origine de chaque lettre pour pouvoir la surligner ensuite.
    let simple = "";
    let origine = [];
    for (let i = 0; i < texte.length; i++) {
      for (const lettre of sansAccents(texte[i])) {
        simple += lettre;
        origine.push(i);
      }
    }
    // « élevage de 500 poulets de chair » se lit « élevage de poulets de chair ».
    const nombre = regle("\\belevage de (?<valeur>\\d[\\d .]* )(?=poulets? de chair\\b)", "du").exec(simple);
    if (nombre) {
      const [debut, fin] = nombre.indices.groups.valeur;
      simple = simple.slice(0, debut) + simple.slice(fin);
      origine = [...origine.slice(0, debut), ...origine.slice(fin)];
    }
    for (const activite of ACTIVITES) {
      const debut = simple.indexOf(sansAccents(activite));
      if (debut < 0) continue;
      const places = [];
      for (const i of origine.slice(debut, debut + activite.length)) {
        const derniere = places.at(-1);
        if (derniere && i <= derniere[1]) derniere[1] = i + 1;
        else places.push([i, i + 1]);
      }
      return { valeur: activite, places };
    }
    return null;
  }

  function lireNote(note, seuil = 0.05) {
    const texte = note.normalize("NFC");
    const fiche = {
      client: chercher(CLIENT, texte),
      commune: chercher(COMMUNE, texte),
      activite: chercherActivite(texte),
      effectif: chercherNombre(EFFECTIF, texte),
      pertes: chercherNombre(PERTES, texte),
      besoin: chercherNombre(BESOIN, texte),
    };
    const { effectif, pertes } = fiche;
    fiche.mortalite = effectif && effectif.valeur && pertes ? pertes.valeur / effectif.valeur : null;
    fiche.alerte = fiche.mortalite !== null && fiche.mortalite >= seuil;
    return { texte, fiche, seuil };
  }

  portee.lireNote = lireNote;
  if (typeof module !== "undefined") module.exports = { lireNote };
})(typeof window === "undefined" ? globalThis : window);
