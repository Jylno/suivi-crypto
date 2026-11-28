// Point d'entrée de l'appli : les écrans, la navigation et les réactions aux clics.
// Les calculs sont dans calculs.js, le stockage dans stockage.js, les prix dans prix.js.

import {
  CRYPTOS, ORDRE, statsCrypto, statsPortefeuille,
  euros, prixUnitaire, eurosSigne, pourcentSigne, pourcentRond, quantiteFr,
  dateFr, dateIsoDuJour, horodatage, lireNombre, nombreSaisie,
} from './calculs.js';
import {
  chargerAchats, enregistrerAchats, nouvelId, versFichier, depuisFichier,
  etatSynchro, connecterSynchro, deconnecterSynchro, synchroniser,
} from './stockage.js';
import { prixEnCache, actualiserPrix } from './prix.js';

const VERSION = '1.2.0';
const DEPOT_PAR_DEFAUT = 'Jylno/suivi-crypto-donnees';
const COULEURS = { BTC: 'var(--btc)', ETH: 'var(--eth)', SOL: 'var(--sol)' };
const UNE_MINUTE = 60 * 1000;

// Tout ce que l'appli sait à un instant donné
const etat = {
  achats: [],
  prix: {},              // { BTC: 54259, ETH: 1503.6, SOL: 64.34 }
  datePrix: null,        // moment où ces prix ont été reçus
  statutPrix: 'chargement', // 'chargement' | 'ok' | 'erreur'
  synchro: { statut: 'repos', erreur: null }, // statut : 'repos' | 'en-cours' | 'erreur'
};

const MESSAGES_SYNCHRO = {
  'hors-ligne': 'Pas de connexion : tes changements partiront plus tard',
  'cle-invalide': 'Clé refusée par GitHub (expirée ou révoquée)',
  'depot-introuvable': 'Dépôt introuvable, ou la clé n\'y a pas accès',
  droits: 'La clé n\'a pas le droit d\'écrire (permission « Contents »)',
  conflit: 'Conflit avec l\'autre appareil, réessaie dans un instant',
  'fichier-invalide': 'Le fichier en ligne est illisible',
  inconnue: 'Erreur de synchronisation, réessaie plus tard',
};
const messageSynchro = (e) => MESSAGES_SYNCHRO[e?.code] || MESSAGES_SYNCHRO.inconnue;

/* ---------- Petits outils ---------- */

const ton = (v) => (v < 0 ? 'perte' : 'gain');

// Empêche un texte (une note venue d'un fichier importé, par exemple) d'être lu comme du code HTML
const echapper = (texte) =>
  String(texte).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const icones = {
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  actualiser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>',
  retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
};

function textePrix() {
  const { statutPrix, datePrix } = etat;
  if (!datePrix) {
    return statutPrix === 'erreur'
      ? { texte: 'Prix indisponibles : vérifie ta connexion', alerte: true }
      : { texte: 'Récupération des prix…', alerte: false };
  }
  let texte = `Prix du ${horodatage(datePrix)}`;
  if (statutPrix === 'erreur') texte += ' · hors ligne';
  const s = etatSynchro();
  if (s.connecte && etat.synchro.statut === 'erreur') texte += ' · synchro en erreur';
  else if (s.connecte && s.enAttente && etat.synchro.statut !== 'en-cours') texte += ' · synchro en attente';
  return { texte, alerte: statutPrix === 'erreur' || (s.connecte && etat.synchro.statut === 'erreur') };
}

function barreHaut(titre, gauche = '', droite = '') {
  return `
    <header class="top">
      <div class="cote">${gauche}</div>
      <h2>${titre}</h2>
      <div class="cote droite">${droite}</div>
    </header>`;
}
const boutonRetour = `<button class="icon-btn" data-action="retour" aria-label="Retour" type="button">${icones.retour}</button>`;

/* ---------- Écran : accueil ---------- */

function ecranAccueil() {
  const p = statsPortefeuille(etat.achats, etat.prix);
  const vide = etat.achats.length === 0;
  const horloge = textePrix();
  const repartition = p.valeur > 0 ? p.parCrypto.filter((s) => s.valeur > 0) : [];

  return `
    <header class="top">
      <h1>Mon portefeuille</h1>
      <div class="cote droite">
        <button class="icon-btn" data-action="actualiser" aria-label="Actualiser les prix et les achats" type="button">${icones.actualiser}</button>
        <button class="icon-btn" data-action="reglages" aria-label="Réglages" type="button">${icones.reglages}</button>
      </div>
    </header>

    <section class="hero">
      <p class="label">Valeur actuelle</p>
      ${p.valeur == null ? '<p class="big indispo">Prix indisponible</p>' : `<p class="big">${euros(p.valeur)}</p>`}
      ${!vide && p.plusValue != null ? `
        <div class="delta-row">
          <span class="pill ${ton(p.plusValue)}">${eurosSigne(p.plusValue)} · ${pourcentSigne(p.pourcentage)}</span>
        </div>` : ''}
      <p class="sub">Total investi <b>${euros(p.investi)}</b></p>
      <p class="stamp ${horloge.alerte ? 'alerte' : ''}">${horloge.texte}</p>
    </section>

    ${repartition.length ? `
      <div class="repart" aria-hidden="true">
        ${repartition.map((s) => `<span style="width:${((s.valeur / p.valeur) * 100).toFixed(2)}%;background:${COULEURS[s.code]}"></span>`).join('')}
      </div>
      <div class="repart-legende">
        ${repartition.map((s) => `<span><i style="background:${COULEURS[s.code]}"></i>${s.code} ${pourcentRond(s.valeur / p.valeur)}</span>`).join('')}
      </div>` : ''}

    ${vide ? `
      <div class="bienvenue">
        <p>Ajoute ton premier achat avec le bouton « Achat ».</p>
        <p>Tu as déjà une sauvegarde ? Importe-la depuis les réglages (engrenage en haut à droite).</p>
      </div>` : ''}

    <h3 class="section-title">Mes cryptos</h3>
    <div class="liste">${p.parCrypto.map(carteCrypto).join('')}</div>`;
}

function carteCrypto(s) {
  const c = CRYPTOS[s.code];
  let droite;
  if (s.quantite === 0) {
    droite = '<span class="carte-delta discret">Aucun achat</span>';
  } else if (s.valeur == null) {
    droite = '<span class="carte-delta discret">Prix indisponible</span>';
  } else {
    droite = `
      <span class="carte-valeur">${euros(s.valeur)}</span>
      <span class="carte-delta ${ton(s.plusValue)}-t">${eurosSigne(s.plusValue)} (${pourcentSigne(s.pourcentage)})</span>`;
  }
  return `
    <button class="carte" data-action="ouvrir" data-crypto="${s.code}" type="button">
      <span class="glyphe" style="--c:${COULEURS[s.code]}">${c.symbole}</span>
      <span class="carte-gauche">
        <span class="carte-nom">${c.nom}</span>
        <span class="carte-qte">${quantiteFr(s.code, s.quantite)}</span>
      </span>
      <span class="carte-droite">${droite}</span>
    </button>`;
}

/* ---------- Écran : détail d'une crypto ---------- */

function ecranDetail({ crypto }) {
  const c = CRYPTOS[crypto];
  const s = statsCrypto(etat.achats, crypto, etat.prix[crypto] ?? null);
  const achats = s.liste.slice().sort((a, b) => b.date.localeCompare(a.date));
  const horloge = textePrix();

  return `
    ${barreHaut(c.nom, boutonRetour)}
    <section class="hero">
      <p class="label">Valeur actuelle</p>
      ${s.valeur == null ? '<p class="big indispo">Prix indisponible</p>' : `<p class="big">${euros(s.valeur)}</p>`}
      ${s.investi > 0 && s.plusValue != null ? `
        <div class="delta-row">
          <span class="pill ${ton(s.plusValue)}">${eurosSigne(s.plusValue)} · ${pourcentSigne(s.pourcentage)}</span>
        </div>` : ''}
      <p class="stamp ${horloge.alerte ? 'alerte' : ''}">${horloge.texte}</p>
    </section>

    <div class="stats">
      <div class="stat"><span class="k">Quantité détenue</span><span class="v mono">${quantiteFr(crypto, s.quantite)}</span></div>
      <div class="stat"><span class="k">Total investi</span><span class="v">${euros(s.investi)}</span></div>
      <div class="stat"><span class="k">Prix moyen d'achat</span><span class="v">${s.pru == null ? 'Pas d\'achat' : prixUnitaire(s.pru)}</span></div>
      <div class="stat"><span class="k">Prix du jour</span><span class="v">${s.prix == null ? 'Indisponible' : prixUnitaire(s.prix)}</span></div>
    </div>

    <h3 class="section-title"><span>Mes achats</span><span>${achats.length}</span></h3>
    <div>
      ${achats.length ? achats.map((a) => `
        <button class="ligne" data-action="modifier" data-id="${echapper(a.id)}" type="button">
          <span class="ligne-gauche">
            <b>${dateFr(a.date)}</b>
            <small>${a.note ? `${echapper(a.note)} · ` : ''}payé ${prixUnitaire(a.montant / a.quantite)} / ${crypto}</small>
          </span>
          <span class="ligne-droite">
            <b>${euros(a.montant)}</b>
            <small class="mono">+${quantiteFr(crypto, a.quantite)}</small>
          </span>
        </button>`).join('') : '<p class="vide">Aucun achat pour l\'instant. Touche « Achat » pour en ajouter un.</p>'}
    </div>`;
}

/* ---------- Écran : ajouter ou modifier un achat ---------- */

function ecranFormulaire({ id, crypto }) {
  const a = id ? etat.achats.find((x) => x.id === id) : null;
  const code = a ? a.crypto : crypto || 'BTC';
  const aujourdhui = dateIsoDuJour();

  return `
    ${barreHaut(a ? 'Modifier l\'achat' : 'Nouvel achat', '<button class="text-btn" data-action="retour" type="button">Annuler</button>')}
    <form id="form-achat" novalidate>
      <div class="seg" role="radiogroup" aria-label="Crypto">
        ${ORDRE.map((c) => `
          <input type="radio" name="crypto" id="crypto-${c}" value="${c}" ${c === code ? 'checked' : ''}>
          <label for="crypto-${c}" style="--c:${COULEURS[c]}"><span>${CRYPTOS[c].symbole}</span>${c}</label>`).join('')}
      </div>

      <div class="champ">
        <label for="champ-date">Date</label>
        <input type="date" id="champ-date" max="${aujourdhui}" value="${a ? a.date : aujourdhui}">
      </div>

      <div class="champ">
        <label for="champ-montant">Montant payé <em>frais compris</em></label>
        <div class="saisie">
          <input id="champ-montant" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${a ? nombreSaisie(a.montant) : ''}">
          <span class="unite">€</span>
        </div>
      </div>

      <div class="champ">
        <label for="champ-quantite">Quantité reçue <em>affichée par ta plateforme</em></label>
        <div class="saisie">
          <input id="champ-quantite" inputmode="decimal" autocomplete="off" placeholder="0,000" value="${a ? nombreSaisie(a.quantite) : ''}">
          <span class="unite" id="unite-quantite">${code}</span>
        </div>
      </div>

      <div class="calcule">
        <span class="k">Prix d'achat effectif</span>
        <span class="v" id="prix-effectif"></span>
      </div>

      <p class="erreur" id="erreur-form" role="alert"></p>
      <div id="zone-enregistrer"><button class="principal" type="submit">Enregistrer</button></div>
      ${a ? '<div id="zone-supprimer"><button class="danger" type="button" data-action="demander-suppression">Supprimer cet achat</button></div>' : ''}
    </form>`;
}

const cryptoChoisie = () => vue.querySelector('input[name="crypto"]:checked')?.value || 'BTC';

function majPrixEffectif() {
  const sortie = document.getElementById('prix-effectif');
  if (!sortie) return;
  const montant = lireNombre(document.getElementById('champ-montant').value);
  const quantite = lireNombre(document.getElementById('champ-quantite').value);
  document.getElementById('unite-quantite').textContent = cryptoChoisie();
  if (montant > 0 && quantite > 0) {
    sortie.className = 'v';
    sortie.textContent = `${prixUnitaire(montant / quantite)} / ${cryptoChoisie()}`;
  } else {
    sortie.className = 'v attente';
    sortie.textContent = 'Calculé automatiquement';
  }
}

async function enregistrerFormulaire(confirme = false) {
  const ecran = ecranCourant();
  const erreur = document.getElementById('erreur-form');
  const crypto = cryptoChoisie();
  const date = document.getElementById('champ-date').value;
  const montant = lireNombre(document.getElementById('champ-montant').value);
  const quantite = lireNombre(document.getElementById('champ-quantite').value);

  if (!date) return void (erreur.textContent = 'Choisis la date de l\'achat.');
  if (date > dateIsoDuJour()) return void (erreur.textContent = 'La date ne peut pas être dans le futur.');
  if (!(montant > 0)) return void (erreur.textContent = 'Indique le montant payé (un nombre supérieur à 0).');
  if (!(quantite > 0)) return void (erreur.textContent = 'Indique la quantité reçue (un nombre supérieur à 0).');

  // Une modification demande une confirmation, pas un nouvel achat
  if (ecran.id && !confirme) {
    document.getElementById('zone-enregistrer').innerHTML = `
      <div class="confirm neutre">
        <p>Enregistrer les modifications de cet achat ?</p>
        <div class="btns">
          <button class="non" type="button" data-action="annuler-modification">Annuler</button>
          <button class="oui" type="button" data-action="confirmer-modification">Confirmer</button>
        </div>
      </div>`;
    return;
  }

  const avant = etat.achats;
  if (ecran.id) {
    etat.achats = etat.achats.map((a) => (a.id === ecran.id ? { ...a, crypto, date, montant, quantite } : a));
  } else {
    etat.achats = [...etat.achats, { id: nouvelId(), crypto, date, montant, quantite }];
  }
  if (!(await sauvegarder(avant))) return;

  pile = [{ nom: 'accueil' }, { nom: 'detail', crypto }];
  afficher('arriere');
  toast(ecran.id ? 'Achat modifié' : 'Achat enregistré');
}

async function supprimerAchat() {
  const ecran = ecranCourant();
  const achat = etat.achats.find((a) => a.id === ecran.id);
  if (!achat) return;
  const avant = etat.achats;
  etat.achats = etat.achats.filter((a) => a.id !== ecran.id);
  if (!(await sauvegarder(avant))) return;
  pile = [{ nom: 'accueil' }, { nom: 'detail', crypto: achat.crypto }];
  afficher('arriere');
  toast('Achat supprimé');
}

// Écrit les achats sur l'appareil. En cas d'échec, revient à la liste d'avant.
async function sauvegarder(avant) {
  try {
    await enregistrerAchats(etat.achats);
    planifierSynchro();
    return true;
  } catch {
    etat.achats = avant;
    toast('Impossible d\'enregistrer sur cet appareil');
    return false;
  }
}

/* ---------- Écran : réglages ---------- */

let importEnAttente = null;

function ecranReglages() {
  const n = etat.achats.length;
  return `
    ${barreHaut('Réglages', boutonRetour)}
    <h3 class="section-title">Sauvegarde</h3>
    <div class="groupe">
      <button class="reglage" data-action="exporter" type="button">
        <span>Exporter mes données</span><span>${n} achat${n > 1 ? 's' : ''} ${icones.chevron}</span>
      </button>
      <label class="reglage" for="fichier-import">
        <span>Importer un fichier</span><span>${icones.chevron}</span>
      </label>
    </div>
    <input class="fichier-cache" type="file" id="fichier-import" accept=".json,application/json">
    <div id="zone-import"></div>
    <p class="note-bas">Un export garde une copie de tes achats dans un fichier (dans Fichiers, iCloud Drive…).</p>

    <h3 class="section-title">Synchronisation</h3>
    ${blocSynchro()}

    <h3 class="section-title">Infos</h3>
    <div class="groupe">
      <div class="reglage"><span>Source des prix</span><span>CoinGecko</span></div>
      <div class="reglage"><span>Devise</span><span>Euro (€)</span></div>
      <div class="reglage"><span>Version</span><span>${VERSION}</span></div>
    </div>`;
}

function blocSynchro() {
  const s = etatSynchro();
  if (!s.connecte) {
    return `
      <div class="groupe espace">
        <p class="texte">Retrouve les mêmes achats sur ton iPhone et ton Mac. Ils sont enregistrés dans ton dépôt GitHub privé.</p>
        <form id="form-synchro" novalidate>
          <div class="champ">
            <label for="champ-depot">Dépôt</label>
            <input id="champ-depot" class="compact" autocomplete="off" autocapitalize="off" spellcheck="false" value="${DEPOT_PAR_DEFAUT}">
          </div>
          <div class="champ">
            <label for="champ-cle">Clé d'accès <em>commence par github_pat_</em></label>
            <input id="champ-cle" class="compact" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…">
          </div>
          <p class="erreur" id="erreur-synchro" role="alert"></p>
          <button class="principal" id="bouton-connecter" type="submit">Activer la synchronisation</button>
        </form>
      </div>`;
  }
  return `
    <div class="groupe">
      <div class="reglage"><span>Dépôt</span><span>${echapper(s.depot)}</span></div>
      <div class="reglage"><span>État</span><span id="statut-synchro">${htmlStatutSynchro()}</span></div>
      <button class="reglage" data-action="synchroniser" type="button"><span>Synchroniser maintenant</span><span>${icones.chevron}</span></button>
    </div>
    <div id="zone-deconnexion"><button class="danger" type="button" data-action="demander-deconnexion">Désactiver sur cet appareil</button></div>
    <p class="note-bas">Chaque changement est envoyé tout seul. Désactiver garde tes achats sur cet appareil, ils ne se synchronisent simplement plus.</p>`;
}

function htmlStatutSynchro() {
  const s = etatSynchro();
  if (etat.synchro.statut === 'en-cours') return 'Synchronisation…';
  if (etat.synchro.statut === 'erreur') return `<span class="perte-t">${echapper(messageSynchro(etat.synchro.erreur))}</span>`;
  if (s.enAttente) return 'Changements en attente';
  if (s.derniere) return `À jour (${horodatage(s.derniere)})`;
  return 'Jamais synchronisé';
}

async function connecter() {
  const depot = document.getElementById('champ-depot').value.trim();
  const jeton = document.getElementById('champ-cle').value.trim();
  const erreur = document.getElementById('erreur-synchro');
  const bouton = document.getElementById('bouton-connecter');
  if (!depot || !jeton) return void (erreur.textContent = 'Indique le dépôt et colle ta clé d\'accès.');
  erreur.textContent = '';
  bouton.disabled = true;
  bouton.textContent = 'Connexion…';
  try {
    const r = await connecterSynchro(depot, jeton);
    etat.synchro = { statut: 'repos', erreur: null };
    if (r) etat.achats = r.achats;
    afficher();
    toast('Synchronisation activée');
  } catch (e) {
    // Si la clé était bonne mais que la première synchro a échoué, la synchro reste activée
    if (etatSynchro().connecte) {
      etat.synchro = { statut: 'erreur', erreur: e };
      afficher();
    } else {
      erreur.textContent = messageSynchro(e);
      bouton.disabled = false;
      bouton.textContent = 'Activer la synchronisation';
    }
  }
}

// Lance une synchro. Renvoie true si elle a réussi, false sinon, null si la synchro n'est pas activée.
async function lancerSynchro(manuel = false) {
  if (!etatSynchro().connecte) return null;
  etat.synchro = { statut: 'en-cours', erreur: null };
  majStatutSynchro();
  let reussi = false;
  try {
    const r = await synchroniser();
    etat.synchro = { statut: 'repos', erreur: null };
    if (r?.change) {
      etat.achats = r.achats;
      rafraichirSiUtile();
    }
    reussi = true;
    if (manuel) toast('Synchronisation terminée');
  } catch (e) {
    etat.synchro = { statut: 'erreur', erreur: e };
    if (manuel) toast(messageSynchro(e));
  }
  majStatutSynchro();
  return reussi;
}

let minuteurSynchro;
function planifierSynchro() {
  clearTimeout(minuteurSynchro);
  minuteurSynchro = setTimeout(() => lancerSynchro(), 1200);
}

// Met à jour l'état affiché sans redessiner les écrans de saisie
function majStatutSynchro() {
  const el = document.getElementById('statut-synchro');
  if (el) el.innerHTML = htmlStatutSynchro();
  rafraichirSiUtile();
}

async function exporter() {
  const nom = `suivi-crypto-${dateIsoDuJour()}.json`;
  const fichier = new File([versFichier(etat.achats)], nom, { type: 'application/json' });
  const surMobile = matchMedia('(pointer: coarse)').matches;

  // Sur téléphone : feuille de partage (Enregistrer dans Fichiers, AirDrop, mail…)
  if (surMobile && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: 'Sauvegarde Suivi Crypto' });
    } catch (e) {
      if (e.name !== 'AbortError') toast('Export impossible');
    }
    return;
  }
  // Sur ordinateur : téléchargement classique
  const url = URL.createObjectURL(fichier);
  const lien = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Sauvegarde téléchargée');
}

async function lireImport(fichier) {
  const zone = document.getElementById('zone-import');
  try {
    importEnAttente = depuisFichier(await fichier.text());
  } catch (e) {
    importEnAttente = null;
    zone.innerHTML = `<p class="erreur">${echapper(e.message)}</p>`;
    return;
  }
  if (etat.achats.length === 0) return appliquerImport();
  const n = etat.achats.length;
  const m = importEnAttente.length;
  zone.innerHTML = `
    <div class="confirm">
      <p>Remplacer tes ${n} achat${n > 1 ? 's' : ''} actuel${n > 1 ? 's' : ''} par les ${m} achat${m > 1 ? 's' : ''} du fichier ?${etatSynchro().connecte ? ' Le remplacement s\'appliquera aussi à tes autres appareils.' : ''}</p>
      <div class="btns">
        <button class="non" type="button" data-action="annuler-import">Annuler</button>
        <button class="oui" type="button" data-action="confirmer-import">Remplacer</button>
      </div>
    </div>`;
}

async function appliquerImport() {
  if (!importEnAttente) return;
  const avant = etat.achats;
  etat.achats = importEnAttente;
  importEnAttente = null;
  if (!(await sauvegarder(avant))) return;
  pile = [{ nom: 'accueil' }];
  afficher('arriere');
  toast(`${etat.achats.length} achat${etat.achats.length > 1 ? 's' : ''} importé${etat.achats.length > 1 ? 's' : ''}`);
}

/* ---------- Navigation ---------- */

const ECRANS = { accueil: ecranAccueil, detail: ecranDetail, formulaire: ecranFormulaire, reglages: ecranReglages };
const vue = document.getElementById('vue');
const fab = document.getElementById('fab');
const toastEl = document.getElementById('toast');
let pile = [{ nom: 'accueil' }];
const ecranCourant = () => pile[pile.length - 1];

function afficher(sens) {
  const ecran = ecranCourant();
  vue.innerHTML = ECRANS[ecran.nom](ecran);
  fab.hidden = !(ecran.nom === 'accueil' || ecran.nom === 'detail');
  if (sens) {
    window.scrollTo(0, 0);
    vue.classList.remove('avant', 'arriere');
    void vue.offsetWidth; // relance l'animation
    vue.classList.add(sens);
  }
  if (ecran.nom === 'formulaire') majPrixEffectif();
}
const aller = (ecran) => { pile.push(ecran); afficher('avant'); };
const revenir = () => { if (pile.length > 1) { pile.pop(); afficher('arriere'); } };

// Redessine l'écran quand les prix changent, sauf pendant une saisie (on effacerait les champs)
function rafraichirSiUtile() {
  document.body.classList.toggle('prix-en-cours', etat.statutPrix === 'chargement');
  if (['accueil', 'detail'].includes(ecranCourant().nom)) afficher();
}

let minuteurToast;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('visible');
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => toastEl.classList.remove('visible'), 2600);
}

/* ---------- Prix ---------- */

// Met les prix à jour. Renvoie true si c'est réussi, false sinon (null si déjà en cours).
let actualisationEnCours = false;
async function actualiser() {
  if (actualisationEnCours) return null;
  actualisationEnCours = true;
  etat.statutPrix = 'chargement';
  rafraichirSiUtile();
  try {
    const r = await actualiserPrix();
    etat.prix = r.prix;
    etat.datePrix = new Date(r.date);
    etat.statutPrix = 'ok';
    return true;
  } catch {
    etat.statutPrix = 'erreur';
    return false;
  } finally {
    actualisationEnCours = false;
    rafraichirSiUtile();
  }
}

// Bouton d'actualisation de l'accueil : prix ET achats de l'autre appareil, en même temps
async function toutActualiser() {
  const [prixOk, synchroOk] = await Promise.all([actualiser(), lancerSynchro()]);
  if (prixOk === null) return; // une actualisation était déjà en cours
  const synchroActive = synchroOk !== null;
  const horsLigne = etat.datePrix ? 'Pas de connexion : derniers prix connus affichés' : 'Prix indisponibles : vérifie ta connexion';
  if (prixOk && synchroOk !== false) toast(synchroActive ? 'Prix et achats à jour' : 'Prix à jour');
  else if (prixOk) toast(`Prix à jour, mais synchro impossible : ${messageSynchro(etat.synchro.erreur).toLowerCase()}`);
  else if (synchroOk) toast('Achats à jour, mais prix indisponibles');
  else toast(horsLigne);
}

/* ---------- Clics et saisies ---------- */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const ecran = ecranCourant();
  switch (el.dataset.action) {
    case 'ouvrir': aller({ nom: 'detail', crypto: el.dataset.crypto }); break;
    case 'retour': revenir(); break;
    case 'reglages': aller({ nom: 'reglages' }); break;
    case 'actualiser': toutActualiser(); break;
    case 'ajouter': aller({ nom: 'formulaire', crypto: ecran.nom === 'detail' ? ecran.crypto : 'BTC' }); break;
    case 'modifier': aller({ nom: 'formulaire', id: el.dataset.id }); break;
    case 'confirmer-modification': enregistrerFormulaire(true); break;
    case 'annuler-modification':
      document.getElementById('zone-enregistrer').innerHTML = '<button class="principal" type="submit">Enregistrer</button>';
      break;
    case 'demander-suppression':
      document.getElementById('zone-supprimer').innerHTML = `
        <div class="confirm">
          <p>Supprimer définitivement cet achat ?</p>
          <div class="btns">
            <button class="non" type="button" data-action="annuler-suppression">Annuler</button>
            <button class="oui" type="button" data-action="confirmer-suppression">Supprimer</button>
          </div>
        </div>`;
      break;
    case 'annuler-suppression':
      document.getElementById('zone-supprimer').innerHTML = '<button class="danger" type="button" data-action="demander-suppression">Supprimer cet achat</button>';
      break;
    case 'confirmer-suppression': supprimerAchat(); break;
    case 'exporter': exporter(); break;
    case 'confirmer-import': appliquerImport(); break;
    case 'annuler-import':
      importEnAttente = null;
      document.getElementById('zone-import').innerHTML = '';
      break;
    case 'synchroniser': lancerSynchro(true); break;
    case 'demander-deconnexion':
      document.getElementById('zone-deconnexion').innerHTML = `
        <div class="confirm">
          <p>Désactiver la synchronisation sur cet appareil ? Tes achats restent sur l'appareil.</p>
          <div class="btns">
            <button class="non" type="button" data-action="annuler-deconnexion">Annuler</button>
            <button class="oui" type="button" data-action="confirmer-deconnexion">Désactiver</button>
          </div>
        </div>`;
      break;
    case 'annuler-deconnexion':
      document.getElementById('zone-deconnexion').innerHTML = '<button class="danger" type="button" data-action="demander-deconnexion">Désactiver sur cet appareil</button>';
      break;
    case 'confirmer-deconnexion':
      deconnecterSynchro();
      etat.synchro = { statut: 'repos', erreur: null };
      afficher();
      toast('Synchronisation désactivée sur cet appareil');
      break;
  }
});

vue.addEventListener('input', (e) => {
  if (ecranCourant().nom !== 'formulaire') return;
  document.getElementById('erreur-form').textContent = '';
  majPrixEffectif();
});
vue.addEventListener('change', (e) => {
  if (e.target.name === 'crypto') majPrixEffectif();
  if (e.target.id === 'fichier-import' && e.target.files[0]) {
    lireImport(e.target.files[0]);
    e.target.value = ''; // permet de rechoisir le même fichier
  }
});
vue.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'form-synchro') connecter();
  else enregistrerFormulaire();
});

// Quand on revient sur l'appli après l'avoir quittée : on récupère les changements
// de l'autre appareil, et on actualise les prix s'ils ont plus d'une minute
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  lancerSynchro();
  if (!etat.datePrix || Date.now() - etat.datePrix.getTime() > UNE_MINUTE) actualiser();
});

// Retour du réseau : on envoie ce qui attendait
window.addEventListener('online', () => lancerSynchro());

/* ---------- Démarrage ---------- */

async function demarrer() {
  etat.achats = await chargerAchats();
  const cache = prixEnCache();
  if (cache) {
    etat.prix = cache.prix;
    etat.datePrix = new Date(cache.date);
  }
  afficher();
  actualiser();
  lancerSynchro();

  // Fonctionnement hors ligne et installation comme une appli
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  // Demande au navigateur de ne jamais effacer les données de l'appli pour faire de la place
  navigator.storage?.persist?.().catch(() => {});
}

demarrer();
