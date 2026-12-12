(() => {
"use strict";
const C = window.CONCOURS;
const DESSINS = C.dessins;
const parId = new Map(DESSINS.map(d => [d.id, d]));
const DEMO = !(C.supabase && C.supabase.url && C.supabase.cle);
const CLE = "concours-canards-v1";
const CLE_DEMO = "concours-canards-demo-votes";
const POINTS = [3, 2, 1];
const RANGS = ["1er", "2e", "3e"];
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = id => "n° " + String(id).padStart(2, "0");
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const canards = n => `<span class="canards" aria-label="${pluriel(n, "canard")}">${'<img src="img/canard-mini.webp" alt="" width="22" height="22">'.repeat(n)}</span>`;

/* ---------- Mémoire de l'appareil ---------- */
const stock = {
  lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function melanger(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
let S = stock.lire(CLE) || {};
S.id ||= uuid();
S.vus = (S.vus || []).filter(i => parId.has(i));
S.coeurs = (S.coeurs || []).filter(i => parId.has(i));
S.podium = (S.podium || [null, null, null]).map(i => parId.has(i) ? i : null);
delete S.ordre;
// Ordre tiré au sort à chaque visite (chaque chargement de la page)
const ORDRE = melanger(DESSINS.map(d => d.id));
const LOUPE = '<span class="voir" role="button" aria-label="Revoir ce dessin en grand"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg></span>';
const auteur = id => (parId.get(id).auteur || "").trim();
const titreDe = id => `Dessin ${num(id)}${auteur(id) ? " · " + esc(auteur(id)) : ""}`;

const sauver = () => stock.ecrire(CLE, S);
sauver();
const toutVu = () => S.vus.length >= DESSINS.length;

/* ---------- Base de votes ---------- */
const demo = {
  votes: () => stock.lire(CLE_DEMO) || [],
  async etat() { return { date_limite: C.dateLimite, nb_votants: this.votes().length }; },
  async voter(id, top) {
    if (Date.now() > new Date(C.dateLimite)) throw new Error("CLOS");
    const v = this.votes();
    if (v.some(x => x.id === id)) throw new Error("DEJA_VOTE");
    v.push({ id, top }); stock.ecrire(CLE_DEMO, v);
  },
  async resultats(code) {
    if (!(Date.now() > new Date(C.dateResultats || C.dateLimite) || code === "canard")) throw new Error("FERME");
    const m = new Map();
    for (const v of this.votes()) v.top.forEach((d, i) => {
      if (d == null) return;
      const r = m.get(d) || { dessin: d, canards: 0, top1: 0, top2: 0, top3: 0 };
      r.canards += POINTS[i]; r["top" + (i + 1)]++; m.set(d, r);
    });
    return [...m.values()];
  }
};
async function rpc(nom, args = {}) {
  const r = await fetch(`${C.supabase.url}/rest/v1/rpc/${nom}`, {
    method: "POST",
    headers: { apikey: C.supabase.cle, Authorization: `Bearer ${C.supabase.cle}`, "Content-Type": "application/json" },
    body: JSON.stringify(args)
  });
  if (!r.ok) { let m = "ERREUR"; try { m = (await r.json()).message || m; } catch {} throw new Error(m); }
  return r.status === 204 ? null : r.json();
}
const enLigne = {
  etat: () => rpc("etat"),
  voter: (id, top) => rpc("voter", { p_votant: id, p_top1: top[0], p_top2: top[1], p_top3: top[2] }),
  resultats: code => rpc("resultats", { p_code: code || null })
};
const api = DEMO ? demo : enLigne;
const MESSAGES = {
  CLOS: "Les votes sont clos : votre vote n'a pas pu être enregistré.",
  DEJA_VOTE: "Un vote a déjà été enregistré depuis cet appareil.",
  FERME: "Ce code n'est pas le bon.",
  ERREUR: "Impossible de joindre le serveur. Vérifiez votre connexion et réessayez."
};
const message = e => MESSAGES[e.message] || MESSAGES[Object.keys(MESSAGES).find(k => e.message.includes(k))] || MESSAGES.ERREUR;

let limite = new Date(C.dateLimite);
let nbVotants = null;
let revelation = new Date(C.dateResultats || C.dateLimite);
const clos = () => Date.now() > limite;
const revele = () => Date.now() > revelation;
const dateFr = d => d.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");
function restant() {
  let s = Math.max(0, Math.floor((limite - Date.now()) / 1000));
  const j = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (j > 1) return `encore ${j} jours`;
  if (j === 1) return `encore 1 jour et ${h} h`;
  if (h > 0) return `encore ${h} h ${String(m).padStart(2, "0")}`;
  return m > 0 ? `plus que ${pluriel(m, "minute")} !` : "plus que quelques secondes !";
}

async function rafraichir() {
  try {
    const e = await api.etat();
    if (e && e.date_limite) limite = new Date(e.date_limite);
    if (e && e.date_resultats) revelation = new Date(e.date_resultats);
    if (e) nbVotants = e.nb_votants ?? null;
  } catch {}
}

/* ---------- Vues ---------- */
const entete = (titre, retour = "#accueil") => `
  <header class="barre">
    <a class="barre-retour" href="${retour}" aria-label="Retour">←</a>
    <h1>${titre}</h1>
  </header>`;

function vueAccueil() {
  let action;
  if (S.vote) action = `<p class="statut ok">Votre vote est enregistré, merci !</p>
      <a class="btn btn-bec" href="#merci">Revoir mon vote</a>
      <a class="btn btn-plat" href="#galerie">Revoir la galerie</a>`;
  else if (clos()) action = `<p class="statut">Les votes sont clos.${revele() ? "" : " Résultats sur ce site le " + dateFr(revelation) + "."}</p><a class="btn btn-bec" href="#resultats">${revele() ? "Voir les résultats" : "Page des résultats"}</a>`;
  else action = `<a class="btn btn-bec btn-grand" href="#galerie">${S.vus.length ? "Reprendre ma visite" : "Entrer dans la galerie"}</a>`;
  app.innerHTML = `
  <section class="accueil">
    <div class="affiche">
      <img class="mascotte" src="img/canard-lunettes.webp" alt="Un canard à lunettes noires tenant un hautbois" width="320" height="320">
      <h1>${esc(C.titre)}</h1>
      <p class="accroche">${esc(C.accroche)}</p>
      ${C.signature ? `<p class="signature">${esc(C.signature)}</p>` : ""}
    </div>
    <ol class="etapes">
      <li><b>Flânez.</b> Ouvrez chaque dessin, dans l'ordre qui vous intrigue.</li>
      <li><b>Craquez.</b> Posez un canard sur vos coups de cœur.</li>
      <li><b>Votez.</b> Composez votre TOP 3 : ${canards(3)} ${canards(2)} ${canards(1)}</li>
    </ol>
    <p class="echeance">${clos() ? "Votes clos depuis le " + dateFr(limite) : `Votes ouverts jusqu'au <b>${dateFr(limite)}</b><br><small>${restant()}</small>`}
      ${nbVotants != null ? `<br><small>${pluriel(nbVotants, "vote")} déjà ${nbVotants > 1 ? "enregistrés" : "enregistré"}</small>` : ""}</p>
    <div class="actions">${action}</div>
    ${(C.infos || []).length ? `<dl class="infos">${C.infos.map(i => `<div><dt>${esc(i.titre)}</dt><dd>${esc(i.texte)}</dd></div>`).join("")}</dl>` : ""}
    <nav class="liens"><a href="#regles">Règles du jeu</a><a href="#resultats">Résultats</a></nav>
  </section>`;
}

/* Portrait ou paysage : lu sur l'image elle-même, mémorisé pour les affichages suivants */
const formats = stock.lire("canards-formats") || {};
document.addEventListener("load", e => {
  const im = e.target, c = im.closest && im.closest(".cadre");
  if (!c || !im.closest(".marge") || !im.naturalWidth) return;
  const f = im.naturalWidth > im.naturalHeight * 1.08 ? "paysage" : "portrait";
  c.classList.remove("portrait", "paysage"); c.classList.add(f);
  if (formats[c.dataset.id] !== f) { formats[c.dataset.id] = f; stock.ecrire("canards-formats", formats); }
}, true);
function tuile(id, { numero = false, etat = true, bouton = true, voir = false } = {}) {
  const d = parId.get(id), vu = S.vus.includes(id), coeur = S.coeurs.includes(id);
  const r = ((id * 37) % 7 - 3) * 0.3, B = bouton ? "button" : "div";
  return `<${B} class="cadre ${formats[id] || "portrait"}${bouton ? "" : " fixe"}${etat && vu ? " vu" : ""}${etat && coeur ? " coeur" : ""}" ${bouton ? 'type="button"' : ""} data-id="${id}" style="--r:${r}deg"
      aria-label="${titreDe(id)}${etat && vu ? ", déjà vu" : ""}${etat && coeur ? ", coup de cœur" : ""}">
    <span class="passe">
      <span class="marge"><img src="${esc(d.vignette || d.image)}" alt="" loading="lazy"></span>
      <span class="cartel">${esc(auteur(id))}</span>
      ${voir ? LOUPE : ""}
      ${etat ? `<span class="encoche" aria-hidden="true">✓</span><span class="pastille" aria-hidden="true"><img src="img/canard-mini.webp" alt="" width="34" height="34"></span>` : ""}
    </span>
    ${numero ? `<span class="etiquette">${num(id)}</span>` : ""}
  </${B}>`;
}

function vueGalerie() {
  const lecture = !!S.vote || clos();
  app.innerHTML = `
  <section class="galerie">
    <div class="haut">
      <header class="barre">
        <a class="barre-retour" href="#accueil" aria-label="Retour">←</a>
        <h1>La galerie</h1>
        <p class="compte" ${lecture ? "hidden" : ""}><span class="p-coeurs"></span><span class="p-vus"></span></p>
      </header>
      <div class="jauge" ${lecture ? "hidden" : ""}><i></i></div>
    </div>
    <div class="mur">${ORDRE.map(id => tuile(id, { etat: !lecture })).join("")}</div>
    <div class="socle" ${lecture ? "hidden" : ""}><a class="btn btn-bec btn-grand" href="#podium"></a><p class="attente"></p></div>
  </section>`;
  majGalerie();
  $(".mur").addEventListener("click", e => {
    const t = e.target.closest(".cadre");
    if (t) ouvrirZoom(+t.dataset.id, t);
  });
}
function majGalerie() {
  if (!$(".galerie")) return;
  const n = S.vus.length, total = DESSINS.length, reste = total - n;
  $(".jauge i").style.width = (n / total * 100) + "%";
  $(".p-vus").innerHTML = `<b>${n}</b> / ${total} vus`;
  $(".p-vus").setAttribute("aria-label", `${n} dessins vus sur ${total}`);
  $(".p-coeurs").innerHTML = S.coeurs.length ? `<img src="img/canard-mini.webp" alt="" width="20" height="20"><b>${S.coeurs.length}</b>` : "";
  $(".p-coeurs").setAttribute("aria-label", pluriel(S.coeurs.length, "coup") + " de cœur");
  const cta = $(".socle .btn"), att = $(".socle .attente");
  cta.hidden = reste > 0; att.hidden = reste === 0;
  cta.textContent = "Composer mon TOP 3 →";
  att.textContent = n === 0 ? "Touchez un dessin pour l'ouvrir" : `Encore ${pluriel(reste, "dessin")} à découvrir avant de voter`;
  for (const t of app.querySelectorAll(".mur .cadre")) {
    const id = +t.dataset.id;
    t.classList.toggle("vu", S.vus.includes(id));
    t.classList.toggle("coeur", S.coeurs.includes(id));
  }
}

/* ---------- Zoom ---------- */
const zoom = $("#zoom"), zImg = $(".zoom-img"), zCoeur = $(".btn-coeur");
let zId = null, zTuile = null;
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
function envol(ouvrir) {
  const src = zTuile && zTuile.querySelector("img");
  if (calme || !src || !zImg.animate) return Promise.resolve();
  const a = src.getBoundingClientRect(), b = zImg.getBoundingClientRect();
  if (!b.width || !a.width) return Promise.resolve();
  const depart = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` };
  const images = ouvrir ? [depart, { transform: "none" }] : [{ transform: "none" }, depart];
  return zImg.animate(images, { duration: ouvrir ? 420 : 300, easing: "cubic-bezier(.2,.8,.2,1)" }).finished.catch(() => {});
}
function majCoeur() {
  const on = S.coeurs.includes(zId);
  zCoeur.setAttribute("aria-pressed", on);
  $("span", zCoeur).textContent = on ? "Coup de cœur !" : "Coup de cœur ?";
}
function ouvrirZoom(id, t) {
  zId = id; zTuile = t;
  const d = parId.get(id), lecture = !!S.vote || clos();
  $(".zoom-num").innerHTML = (auteur(id) ? `<b>${esc(auteur(id))}</b> ` : "") + `<small>Dessin ${num(id)}</small>`;
  zImg.alt = "Dessin " + num(id);
  agrandir(false);
  zImg.src = d.vignette || d.image;            // affichage immédiat, puis grande image
  if (d.image !== d.vignette) { const g = new Image(); g.onload = () => { if (zId === id) zImg.src = d.image; }; g.src = d.image; }
  zCoeur.hidden = lecture;
  $(".btn-retour").textContent = $(".podium-vue") ? "Retour à mon TOP 3" : "Retour à la galerie";
  majCoeur();
  zoom.hidden = false; document.body.classList.add("fige");
  zoom.animate && !calme && zoom.animate([{ backgroundColor: "transparent" }, {}], { duration: 300 });
  const go = () => envol(true);
  zImg.complete ? go() : zImg.addEventListener("load", go, { once: true });
  $(".btn-retour").focus({ preventScroll: true });
  if (!lecture && !S.vus.includes(id)) { S.vus.push(id); sauver(); }
}
const scene = $(".zoom-scene");
function agrandir(oui, e) {
  if (!oui) { zImg.classList.remove("grand"); scene.classList.remove("grand"); zImg.style.width = ""; return; }
  const r = zImg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, w = r.width * 2.6;
  zImg.style.width = w + "px"; zImg.classList.add("grand"); scene.classList.add("grand");
  scene.scrollLeft = fx * w - scene.clientWidth / 2;
  scene.scrollTop = fy * w * r.height / r.width - scene.clientHeight / 2;
}
zImg.addEventListener("click", e => agrandir(!zImg.classList.contains("grand"), e));
addEventListener("resize", () => agrandir(false));   // écran tourné : on revient au dessin entier
async function fermerZoom() {
  if (zoom.hidden) return;
  agrandir(false);
  zoom.classList.add("part");
  await envol(false);
  zoom.hidden = true; zoom.classList.remove("part"); document.body.classList.remove("fige");
  majGalerie();
  if ($(".podium-vue")) { const i = zTuile && zTuile.dataset.id; dessinerPodium(); zTuile = i ? $(`.choix .cadre[data-id="${i}"]`) : null; }
  if (zTuile) { zTuile.focus({ preventScroll: true }); zTuile.classList.add("retour"); setTimeout(() => zTuile && zTuile.classList.remove("retour"), 600); }
  zId = null;
}
zCoeur.addEventListener("click", () => {
  const i = S.coeurs.indexOf(zId);
  i < 0 ? S.coeurs.push(zId) : S.coeurs.splice(i, 1);
  sauver(); majCoeur();
  if (i < 0 && !calme) zCoeur.animate([{ transform: "scale(1)" }, { transform: "scale(1.12) rotate(-3deg)" }, { transform: "scale(1)" }], { duration: 320 });
});
$(".btn-retour").addEventListener("click", fermerZoom);
$(".zoom-fermer").addEventListener("click", fermerZoom);
document.addEventListener("keydown", e => { if (e.key === "Escape") fermerZoom(); });

/* ---------- Podium ---------- */
let actif = 0;
function vuePodium() {
  if (S.vote) return aller("merci");
  if (clos() || !toutVu()) return aller("galerie");
  actif = S.podium.findIndex(x => x == null); if (actif < 0) actif = 0;
  app.innerHTML = `
  <section class="podium-vue">
    ${entete("Mon TOP 3", "#galerie")}
    <p class="consigne">Choisissez une marche, puis touchez un dessin pour l'y poser. Une marche peut rester vide.<br><small>La loupe permet de revoir un dessin en grand pour comparer.</small></p>
    <div class="podium"></div>
    <div class="choix"></div>
    <div class="socle"><button class="btn btn-bec btn-grand" type="button" data-valider>Valider mon vote</button><p class="attente"></p></div>
  </section>`;
  dessinerPodium();
  $(".podium").addEventListener("click", e => {
    const v = e.target.closest(".voir");
    if (v) { const m = v.closest(".marche"); return ouvrirZoom(S.podium[+m.dataset.i], m); }
    const ret = e.target.closest("[data-retirer]"), m = e.target.closest(".marche");
    if (ret) { S.podium[+ret.dataset.retirer] = null; actif = +ret.dataset.retirer; }
    else if (m) actif = +m.dataset.i;
    else return;
    sauver(); dessinerPodium();
  });
  $(".choix").addEventListener("click", e => {
    const t = e.target.closest(".cadre"); if (!t) return;
    if (e.target.closest(".voir")) return ouvrirZoom(+t.dataset.id, t);
    const id = +t.dataset.id, deja = S.podium.indexOf(id);
    if (deja === actif) return;
    if (deja >= 0) S.podium[deja] = S.podium[actif];   // échange les deux marches
    S.podium[actif] = id;
    const libre = S.podium.findIndex(x => x == null);
    if (libre >= 0) actif = libre;
    sauver(); dessinerPodium();
    $(".podium").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "nearest" });
  });
  $("[data-valider]").addEventListener("click", ouvrirConfirmation);
}
function dessinerPodium() {
  $(".podium").innerHTML = [1, 0, 2].map(i => {
    const id = S.podium[i], d = id && parId.get(id);
    return `<div class="marche m${i + 1}${i === actif ? " active" : ""}${d ? " pleine" : ""}" data-i="${i}">
      <button class="place" type="button" aria-label="Marche ${RANGS[i]}${d ? ", dessin " + num(id) : ", vide"}" aria-pressed="${i === actif}">
        ${d ? `<img src="${esc(d.vignette || d.image)}" alt=""><span class="etiquette">${esc(auteur(id)) || num(id)}</span>${LOUPE}` : `<span class="vide">+</span>`}
      </button>
      ${d ? `<button class="retirer" type="button" data-retirer="${i}">Retirer</button>` : ""}
      <div class="bloc"><b>${RANGS[i]}</b>${canards(POINTS[i])}</div>
    </div>`;
  }).join("");
  const pris = new Set(S.podium.filter(Boolean));
  const coeurs = ORDRE.filter(id => S.coeurs.includes(id)), autres = ORDRE.filter(id => !S.coeurs.includes(id));
  const grille = ids => `<div class="mur petit">${ids.map(id => tuile(id, { numero: true, etat: false, voir: true })).join("")}</div>`;
  const ouvert = $(".choix details") ? $(".choix details").open : coeurs.length === 0;
  $(".choix").innerHTML =
    (coeurs.length ? `<h2><img src="img/canard-mini.webp" alt="" width="26" height="26"> Vos coups de cœur</h2>${grille(coeurs)}` : "") +
    (autres.length ? `<details ${ouvert ? "open" : ""}><summary>${coeurs.length ? "Les autres dessins" : "Tous les dessins"}</summary>${grille(autres)}</details>` : "");
  for (const t of app.querySelectorAll(".choix .cadre")) {
    const p = S.podium.indexOf(+t.dataset.id);
    t.classList.toggle("pris", p >= 0);
    if (p >= 0) t.insertAdjacentHTML("beforeend", `<span class="rang">${RANGS[p]}</span>`);
  }
  const n = pris.size;
  $("[data-valider]").disabled = n === 0;
  $(".podium-vue .attente").textContent = n === 0 ? "Posez au moins un dessin sur le podium" : n < 3 ? `${pluriel(3 - n, "marche")} ${n === 2 ? "reste vide" : "restent vides"} — c'est permis.` : "";
}
const dlg = $("#confirmer");
function recapHtml(top) {
  return top.map((id, i) => `<div class="ligne${id ? "" : " vide"}">
      <b>${RANGS[i]}</b>
      ${id ? `<img class="mini" src="${esc(parId.get(id).vignette || parId.get(id).image)}" alt=""><span>${titreDe(id)}</span>${canards(POINTS[i])}` : `<span>Personne</span>`}
    </div>`).join("");
}
function ouvrirConfirmation() {
  $(".recap", dlg).innerHTML = recapHtml(S.podium);
  $(".erreur", dlg).hidden = true;
  dlg.showModal();
}
$("[data-fermer]", dlg).addEventListener("click", () => dlg.close());
$("[data-envoyer]", dlg).addEventListener("click", async e => {
  const b = e.currentTarget, top = [...S.podium];
  b.disabled = true; b.textContent = "Envoi…";
  try {
    await api.voter(S.id, top);
    S.vote = { top, date: new Date().toISOString() }; sauver();
    if (nbVotants != null) nbVotants++;
    dlg.close(); aller("merci");
  } catch (err) {
    if (/DEJA_VOTE/.test(err.message)) { S.vote = { top: null, date: null }; sauver(); }
    const p = $(".erreur", dlg); p.textContent = message(err); p.hidden = false;
  } finally { b.disabled = false; b.textContent = "Je vote !"; }
});

function vueMerci() {
  if (!S.vote) return aller("accueil");
  app.innerHTML = `
  <section class="merci">
    <img class="mascotte" src="img/canard-coucou.webp" alt="Un canard qui fait le signe de la victoire" width="300" height="300">
    <h1>Coin coin, merci !</h1>
    <p>Votre vote est bien enregistré.</p>
    ${S.vote.top ? `<div class="recap">${recapHtml(S.vote.top)}</div>` : ""}
    <p class="echeance">${revele() ? "Les résultats sont en ligne." : `Résultats sur ce site à partir du <b>${dateFr(revelation)}</b>.`}</p>
    <div class="actions">
      <a class="btn btn-bec" href="#resultats">${revele() ? "Voir les résultats" : "Page des résultats"}</a>
      <a class="btn btn-plat" href="#galerie">Revoir la galerie</a>
    </div>
  </section>`;
}

/* ---------- Résultats ---------- */
let codeJury = "";
function classer(lignes) {
  const m = new Map(lignes.map(l => [l.dessin, l]));
  const tout = DESSINS.map(d => ({ canards: 0, top1: 0, top2: 0, top3: 0, ...m.get(d.id), dessin: d.id }));
  tout.sort((a, b) => b.canards - a.canards || b.top1 - a.top1 || b.top2 - a.top2 || a.dessin - b.dessin);
  tout.forEach((l, i) => {
    const p = tout[i - 1];
    l.rang = p && p.canards === l.canards && p.top1 === l.top1 && p.top2 === l.top2 ? p.rang : i + 1;
  });
  return tout;
}
async function vueResultats() {
  app.innerHTML = `<section class="resultats">${entete("Vote du public")}<div class="contenu"><p class="attente">Chargement…</p></div></section>`;
  const zone = $(".resultats .contenu");
  let lignes;
  await rafraichir();
  try { lignes = await api.resultats(codeJury); }
  catch (e) {
    if (!$(".resultats")) return;
    if (!/FERME/.test(e.message)) { zone.innerHTML = `<p class="erreur">${MESSAGES.ERREUR}</p>`; return; }
    zone.innerHTML = `
      <div class="rideau">
        <img src="img/canard-lunettes.webp" alt="" width="180" height="180">
        <h2>Chut… c'est encore secret</h2>
        <p>Pour n'influencer personne, les résultats seront dévoilés ici après l'annonce :<br><b>${dateFr(revelation)}</b>.</p>
        ${nbVotants != null ? `<p class="statut">${pluriel(nbVotants, "vote")} ${nbVotants > 1 ? "enregistrés" : "enregistré"}${clos() ? "" : " pour l'instant"}</p>` : ""}
      </div>
      <details class="jury"><summary>Accès organisateurs</summary>
        <form><label>Code d'accès <input type="password" name="code" autocomplete="off" required></label>
        <button class="btn btn-plat">Ouvrir</button></form>
        ${codeJury ? `<p class="erreur">${MESSAGES.FERME}</p>` : ""}
      </details>`;
    if (codeJury) $(".jury").open = true;
    $(".jury form").addEventListener("submit", ev => { ev.preventDefault(); codeJury = ev.target.code.value.trim(); vueResultats(); });
    return;
  }
  if (!$(".resultats")) return;
  const tout = classer(lignes), max = Math.max(1, tout[0].canards);
  const total = tout.reduce((s, l) => s + l.canards, 0);
  const tete = tout.filter(l => l.rang <= 3 && l.canards > 0);
  zone.innerHTML = `
    ${!revele() ? `<p class="statut jury-note">Vue réservée aux organisateurs — ${clos() ? "classement définitif, pas encore public." : "classement provisoire, votes encore ouverts."}</p>` : ""}
    <p class="bilan">${nbVotants != null ? `<b>${pluriel(nbVotants, "votant")}</b> · ` : ""}<b>${pluriel(total, "canard")}</b> ${total > 1 ? "distribués" : "distribué"}</p>
    ${total === 0 ? `<p class="attente">Aucun vote pour l'instant.</p>` : `
    <div class="laureats">${tete.map(l => `
      <article class="laureat r${l.rang}">
        <span class="medaille">${l.rang === 1 ? "1er" : l.rang + "e"}</span>
        ${tuile(l.dessin, { etat: false, bouton: false })}
        <h3>Dessin ${num(l.dessin)}</h3>
        <p class="score"><img src="img/canard-mini.webp" alt="" width="30" height="30"> <b>${l.canards}</b> ${l.canards > 1 ? "canards" : "canard"}</p>
      </article>`).join("")}</div>
    <h2>Tous les dessins</h2>
    <ol class="classement">${tout.map(l => `
      <li>
        <span class="rg">${l.canards ? l.rang : "–"}</span>
        <img class="mini" src="${esc(parId.get(l.dessin).vignette || parId.get(l.dessin).image)}" alt="" loading="lazy">
        <div class="det">
          <span class="qui">${titreDe(l.dessin)}</span>
          <span class="barre-score"><i style="width:${l.canards / max * 100}%"></i></span>
          <small>${l.top1}× 1er · ${l.top2}× 2e · ${l.top3}× 3e</small>
        </div>
        <span class="tot"><b>${l.canards}</b><img src="img/canard-mini.webp" alt="canards" width="24" height="24"></span>
      </li>`).join("")}</ol>`}
    <p class="note">Égalités départagées par le nombre de n° 1, puis de n° 2. <a href="#regles">Règles du jeu</a></p>`;
}

function vueRegles() {
  app.innerHTML = `
  <section class="regles">
    ${entete("Règles du jeu")}
    <div class="contenu">
      <p class="bareme">${canards(3)} n° 1 &nbsp; ${canards(2)} n° 2 &nbsp; ${canards(1)} n° 3</p>
      ${C.regles.map(r => `<h2>${esc(r.titre)}</h2><p>${esc(r.texte)}</p>`).join("")}
      <p class="echeance">Clôture des votes : <b>${dateFr(limite)}</b></p>
    </div>
  </section>`;
}

/* ---------- Navigation ---------- */
const VUES = { accueil: vueAccueil, galerie: vueGalerie, podium: vuePodium, merci: vueMerci, resultats: vueResultats, regles: vueRegles };
function aller(v) { if (location.hash === "#" + v) rendre(); else location.hash = v; }
function rendre() {
  const v = location.hash.slice(1);
  if (v === "reset" && DEMO) { localStorage.removeItem(CLE); localStorage.removeItem(CLE_DEMO); location.hash = ""; location.reload(); return; }
  zoom.hidden = true; document.body.classList.remove("fige");
  if (dlg.open) dlg.close();
  document.body.dataset.vue = VUES[v] ? v : "accueil";
  (VUES[v] || vueAccueil)();
  scrollTo(0, 0);
}
addEventListener("hashchange", rendre);
$("#bandeau-demo").hidden = !DEMO;
try { localStorage.removeItem("canards-essai-fond"); } catch {}
document.title = C.titre + " — Votez !";
rendre();
rafraichir().then(() => { if (document.body.dataset.vue === "accueil") rendre(); });
})();
