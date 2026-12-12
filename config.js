/* ============================================================
   RÉGLAGES DU CONCOURS — c'est le seul fichier à modifier.
   ============================================================ */
window.CONCOURS = {

  titre: "Le Grand Concours de Canards",
  accroche: "Des canards, des crayons, trois coups de cœur. À vous de décerner les canards !",

  /* Date et heure limite des votes (heure de Paris).
     En ligne, c'est la date enregistrée dans la base qui fait foi. */
  dateLimite: "2026-12-17T18:00:00+01:00",
  // Heure à laquelle le classement devient visible par tous sur le site (réglée aussi dans la base)
  dateResultats: "2026-12-17T20:00:00+01:00",

  /* Base de votes en ligne (Supabase, projet « concours-canards »).
     Si ces deux champs sont vides, le site passe en mode démonstration. */
  supabase: { url: "https://zjrstblucabnidnsssos.supabase.co", cle: "sb_publishable_jIVPelzgfR3bd-LC3fpQ2Q__qaFHcdF" },

  /* Les dessins. "id" est le numéro officiel du dessin (ne jamais le changer
     une fois les votes ouverts). L'ordre d'affichage est tiré au sort à chaque visite.
     "auteur" s'écrit en blanc sur le bas du cadre ; laisser "" si inconnu. */
  dessins: [
    "Aline", "Anaëlle", "Anita", "Lisa", "Lou", "Marceau", "Hugo", "Arthur", "Benjamin", "Caroline",
    "Frederick", "Guillaume", "Laurène", "Marcellin", "Sarah", "Soline", "Valentin", "Maïwenn", "Manon"
  ].map((auteur, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { id: i + 1, image: `dessins/${n}.jpg`, vignette: `dessins/vignettes/${n}.jpg`, auteur };
  }),

  /* Règles du jeu affichées sur la page « Règles ». Texte libre. */
  // Page d'accueil : la signature sous le titre, puis les informations pratiques
  signature: "Un projet de la classe de hautbois du CRD de Belfort, à l'initiative d'Alix et Alice.",
  infos: [
    { titre: "Résultats", texte: "Annoncés à la fin de l'audition de la classe de hautbois, jeudi 17 décembre (début à 18 h 30, amphithéâtre du CRD), puis affichés sur ce site à partir de 20 h." },
    { titre: "Exposition", texte: "Les dessins sont exposés en salle 202 du CRD de Belfort jusqu'à fin janvier 2027. Les trois premiers seront encadrés et exposés toute la saison 2026-2027." }
  ],

  regles: [
    { titre: "Le projet",
      texte: "Ce concours est porté par la classe de hautbois du CRD de Belfort. Alix et Alice sont à l'initiative du projet." },
    { titre: "Qui peut voter ?",
      texte: "Tout le monde ! Le vote est anonyme : aucun nom, aucune adresse n'est demandé. Un seul vote par personne — une fois validé, il est définitif." },
    { titre: "Comment voter ?",
      texte: "Parcourez la galerie et ouvrez chaque dessin, dans l'ordre que vous voulez. L'ordre d'affichage est tiré au sort à chaque visite, afin de n'avantager personne. Quand vous avez tout vu, composez votre TOP 3. Vous pouvez laisser une ou deux places vides." },
    { titre: "Combien de canards ?",
      texte: "Votre n° 1 reçoit 3 canards, votre n° 2 reçoit 2 canards, votre n° 3 reçoit 1 canard." },
    { titre: "Qui gagne ?",
      texte: "Seuls les votes décident : le dessin qui totalise le plus de canards remporte le concours. En cas d'égalité, c'est le plus grand nombre de n° 1 qui départage, puis le plus grand nombre de n° 2. S'il y a encore égalité, les dessins sont classés ex æquo." },
    { titre: "Jusqu'à quand ?",
      texte: "Les votes sont ouverts jusqu'au jeudi 17 décembre à 18 h. Le résultat est annoncé le soir même, à la fin de l'audition de la classe de hautbois (début à 18 h 30, amphithéâtre du CRD de Belfort). Le classement, avec le nombre de canards reçus par chaque dessin, est affiché sur ce site à partir de 20 h." },
    { titre: "L'exposition",
      texte: "Les dessins sont exposés dans la salle 202 du CRD de Belfort jusqu'à fin janvier 2027. Les dessins du TOP 3 seront encadrés et exposés toute la saison 2026-2027." }
  ]
};
