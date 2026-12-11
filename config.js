/* ============================================================
   RÉGLAGES DU CONCOURS — c'est le seul fichier à modifier.
   ============================================================ */
window.CONCOURS = {

  titre: "Le Grand Concours de Canards",
  accroche: "Des canards, des crayons, trois coups de cœur. À vous de décerner les canards !",

  /* Date et heure limite des votes (heure de Paris).
     En ligne, c'est la date enregistrée dans la base qui fait foi. */
  dateLimite: "2026-12-17T18:00:00+01:00",

  /* Base de votes en ligne (Supabase, projet « concours-canards »).
     Si ces deux champs sont vides, le site passe en mode démonstration. */
  supabase: { url: "https://zjrstblucabnidnsssos.supabase.co", cle: "sb_publishable_jIVPelzgfR3bd-LC3fpQ2Q__qaFHcdF" },

  /* Les dessins. "id" est le numéro officiel du dessin (ne jamais le changer
     une fois les votes ouverts). L'ordre d'affichage est tiré au sort à chaque visite.
     "auteur" s'écrit en blanc sur le bas du cadre ; laisser "" si inconnu. */
  dessins: [
    "Aline", "Anaëlle", "Anita", "", "", "", "", "Arthur", "Benjamin", "Caroline",
    "Frederick", "Guillaume", "Laurène", "Marcellin", "Sarah", "Soline", "Valentin", "Maïwenn"
  ].map((auteur, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { id: i + 1, image: `dessins/${n}.jpg`, vignette: `dessins/vignettes/${n}.jpg`, auteur };
  }),

  /* Règles du jeu affichées sur la page « Règles ». Texte libre. */
  regles: [
    { titre: "Qui peut voter ?",
      texte: "Tout le monde ! Le vote est anonyme : aucun nom, aucune adresse n'est demandé. Un seul vote par personne — une fois validé, il est définitif." },
    { titre: "Comment voter ?",
      texte: "Parcourez la galerie et ouvrez chaque dessin, dans l'ordre que vous voulez. L'ordre d'affichage est tiré au sort à chaque visite, afin de n'avantager personne. Quand vous avez tout vu, composez votre TOP 3. Vous pouvez laisser une ou deux places vides." },
    { titre: "Combien de canards ?",
      texte: "Votre n° 1 reçoit 3 canards, votre n° 2 reçoit 2 canards, votre n° 3 reçoit 1 canard." },
    { titre: "Le classement du public",
      texte: "Le dessin qui totalise le plus de canards remporte le vote du public. En cas d'égalité, c'est le plus grand nombre de n° 1 qui départage, puis le plus grand nombre de n° 2. S'il y a encore égalité, les dessins sont classés ex æquo." },
    { titre: "Le jury et le choix final",
      texte: "À COMPLÉTER — Un jury se réunit après la clôture et procède à son propre vote. Le vote du public est pris en compte dans sa décision (préciser ici comment : voix supplémentaire, pourcentage, prix du public distinct…)." },
    { titre: "Résultats",
      texte: "Les résultats sont affichés sur ce site dès la clôture des votes, avec le nombre de canards reçus par chaque dessin." }
  ]
};
