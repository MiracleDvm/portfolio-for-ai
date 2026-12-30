/* La note se modifie, la fiche suit. Sans JavaScript, la page montre un exemple déjà rempli. */
(function () {
  "use strict";

  const bande = document.querySelector(".page-reglee");
  const feuille = bande.querySelector(".feuille");
  const ecriture = bande.querySelector(".ecriture");
  const remarque = bande.querySelector(".remarque");
  const bilan = bande.querySelector(".bilan");
  const champs = [...bande.querySelectorAll("[data-champ]")];

  const EXEMPLES = [
    ecriture.textContent,
    "Visite chez Monsieur Dossa à Ouidah, maraîchage sur deux parcelles. Demande de financement de 150 000 FCFA pour une pompe.",
    "Visite chez Madame Agossa à Bohicon, élevage de 120 ovins, mortalité 3 têtes ce mois-ci. Besoin d’un prêt de 90 000 FCFA.",
  ];

  const nombre = (n, options) => n.toLocaleString("fr-FR", options).replace(/\s/g, "\u00a0");
  const pourcent = (taux) => nombre(taux * 100, { maximumFractionDigits: 1 }) + "\u00a0%";

  function marque(champ, texte, rang) {
    const element = document.createElement("mark");
    element.className = champ;
    element.textContent = texte;
    element.style.setProperty("--rang-mot", rang);
    return element;
  }

  function afficher(note) {
    // Les espaces insécables gardent « 300 000 » sur une ligne ; les règles attendent des espaces simples.
    const { texte, fiche, seuil } = window.lireNote(note.replace(/\u00a0/g, " "));
    const places = champs
      .flatMap(({ dataset: { champ } }) => (fiche[champ] ? fiche[champ].places.map(([debut, fin]) => ({ champ, debut, fin })) : []))
      .sort((a, b) => a.debut - b.debut);

    const morceaux = [];
    const rangs = {};
    let position = 0;
    places.forEach(({ champ, debut, fin }, rang) => {
      if (debut < position) return;
      rangs[champ] ??= rang;
      morceaux.push(note.slice(position, debut), marque(champ, note.slice(debut, fin), rang));
      position = fin;
    });
    // Le caractère final, invisible, garde la hauteur d'une dernière ligne vide.
    ecriture.replaceChildren(...morceaux, texte.length === note.length ? note.slice(position) : "", "\u200b");

    for (const case_ of champs) {
      const { champ } = case_.dataset;
      if (!fiche[champ]) {
        const vide = document.createElement("span");
        vide.className = "absent";
        vide.textContent = "non trouvé";
        case_.replaceChildren(vide);
        continue;
      }
      const { valeur } = fiche[champ];
      const lisible = typeof valeur === "number" ? nombre(valeur) + (champ === "besoin" ? "\u00a0FCFA" : "") : valeur;
      case_.replaceChildren(marque(champ, lisible, rangs[champ] ?? 0));
    }

    const { mortalite, alerte } = fiche;
    bilan.classList.toggle("alerte", alerte);
    remarque.hidden = !alerte;
    if (mortalite === null) {
      bilan.textContent = "Mortalité non calculée\u00a0: il manque l’effectif ou les pertes.";
    } else {
      bilan.textContent = `Mortalité de ${pourcent(mortalite)}, ${alerte ? "au-dessus" : "en dessous"} du seuil de ${pourcent(seuil)}.`;
      remarque.textContent = `${pourcent(mortalite)} de pertes !`;
    }
  }

  const saisie = document.createElement("textarea");
  saisie.setAttribute("aria-label", "Note de visite, modifiable");
  saisie.spellcheck = false;
  saisie.autocomplete = "off";
  saisie.maxLength = 600;
  saisie.value = EXEMPLES[0];
  saisie.addEventListener("input", () => {
    bande.classList.remove("premier");
    afficher(saisie.value);
  });

  const autre = document.createElement("button");
  autre.type = "button";
  autre.className = "autre";
  autre.textContent = "Essayer une autre note";
  let exemple = 0;
  autre.addEventListener("click", () => {
    bande.classList.remove("premier");
    exemple = (exemple + 1) % EXEMPLES.length;
    saisie.value = EXEMPLES[exemple];
    afficher(saisie.value);
  });

  try {
    afficher(saisie.value);
  } catch {
    return; // Navigateur trop ancien : l'exemple déjà rempli reste affiché.
  }
  document.documentElement.classList.add("js");
  ecriture.setAttribute("aria-hidden", "true");
  feuille.append(saisie);
  bande.querySelector(".fiche").append(autre);
  bande.classList.add("premier");
})();
