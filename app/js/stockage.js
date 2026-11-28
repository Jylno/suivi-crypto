// Stockage des achats.
// - Sur l'appareil (localStorage) : toujours, pour que l'appli s'ouvre vite et marche sans réseau.
// - Dans le dépôt GitHub privé : quand la synchronisation est activée dans les Réglages.
// Toute l'appli passe par ce fichier pour lire ou écrire ses achats.

import { CRYPTOS } from './calculs.js';
import { DATE_ORIGINE, VIDE, fusionner, canonique, memeContenu, memesAchats } from './fusion.js';
import { lireFichier, ecrireFichier, verifierAcces } from './github.js';

const CLE_ACHATS = 'suivi-crypto.achats';
const CLE_SUPPRIMES = 'suivi-crypto.supprimes';
const CLE_SYNCHRO = 'suivi-crypto.synchro'; // { depot, jeton, sha, derniere, enAttente }

const lire = (cle, defaut) => {
  try {
    const brut = localStorage.getItem(cle);
    return brut ? JSON.parse(brut) : defaut;
  } catch {
    return defaut;
  }
};
const ecrire = (cle, valeur) => localStorage.setItem(cle, JSON.stringify(valeur));

function donneesLocales() {
  return {
    achats: lire(CLE_ACHATS, []).map((a) => (a.modifieLe ? a : { ...a, modifieLe: DATE_ORIGINE })),
    supprimes: lire(CLE_SUPPRIMES, []),
  };
}

function ecrireLocal(donnees) {
  ecrire(CLE_ACHATS, donnees.achats);
  ecrire(CLE_SUPPRIMES, donnees.supprimes);
}

export async function chargerAchats() {
  return donneesLocales().achats;
}

// Enregistre la nouvelle liste d'achats. Repère tout seul ce qui a été ajouté, modifié
// ou supprimé, et le date, pour que la synchro sache quoi envoyer.
export async function enregistrerAchats(achats) {
  const { achats: avant, supprimes } = donneesLocales();
  const maintenant = new Date().toISOString();
  const anciens = new Map(avant.map((a) => [a.id, a]));

  const apres = achats.map((a) => {
    const ancien = anciens.get(a.id);
    const { modifieLe, ...contenu } = a;
    return { ...contenu, modifieLe: ancien && memeContenu(ancien, a) ? ancien.modifieLe : maintenant };
  });
  const gardes = new Set(apres.map((a) => a.id));
  const nouveauxSupprimes = avant.filter((a) => !gardes.has(a.id)).map((a) => ({ id: a.id, le: maintenant }));

  ecrireLocal({ achats: apres, supprimes: [...supprimes, ...nouveauxSupprimes] });
  const synchro = lire(CLE_SYNCHRO, null);
  if (synchro) ecrire(CLE_SYNCHRO, { ...synchro, enAttente: true });
}

export function nouvelId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/* ---------- Synchronisation ---------- */

export function etatSynchro() {
  const s = lire(CLE_SYNCHRO, null);
  if (!s) return { connecte: false };
  return { connecte: true, depot: s.depot, derniere: s.derniere ? new Date(s.derniere) : null, enAttente: !!s.enAttente };
}

// Active la synchro sur cet appareil, puis fait une première synchronisation
export async function connecterSynchro(depot, jeton) {
  await verifierAcces({ depot, jeton });
  ecrire(CLE_SYNCHRO, { depot, jeton, sha: null, derniere: null, enAttente: true });
  return synchroniser();
}

// Coupe la synchro sur cet appareil (les achats restent sur l'appareil)
export function deconnecterSynchro() {
  localStorage.removeItem(CLE_SYNCHRO);
}

function nomAppareil() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Macintosh/.test(ua)) return 'Mac';
  return 'navigateur';
}

// Synchronise avec le dépôt. Renvoie { achats, change } (change : la liste affichée a bougé),
// ou null si la synchro n'est pas activée. Lève une ErreurSynchro en cas de problème.
let enCours = null;
export function synchroniser() {
  if (!enCours) enCours = executerSynchro().finally(() => { enCours = null; });
  return enCours;
}

async function executerSynchro(essai = 1) {
  const reglages = lire(CLE_SYNCHRO, null);
  if (!reglages) return null;
  const config = { depot: reglages.depot, jeton: reglages.jeton };

  // 1. Lire la version en ligne et la fusionner avec celle de l'appareil
  const distant = await lireFichier(config);
  const local = donneesLocales();
  const fusion = fusionner(local, distant ? distant.donnees : VIDE);

  // 2. Envoyer la fusion si elle diffère de la version en ligne
  let sha = distant ? distant.sha : null;
  if (!distant || canonique(fusion) !== canonique(distant.donnees)) {
    try {
      sha = await ecrireFichier(config, fusion, sha, `Mise à jour depuis ${nomAppareil()}`);
    } catch (e) {
      // L'autre appareil a écrit entre-temps : on relit et on recommence
      if (e.code === 'conflit' && essai < 3) return executerSynchro(essai + 1);
      throw e;
    }
  }

  // 3. Enregistrer sur l'appareil (en gardant ce qui a pu être saisi pendant la synchro)
  const actuel = donneesLocales();
  const final = fusionner(actuel, fusion);
  ecrireLocal(final);
  const toujoursConnecte = lire(CLE_SYNCHRO, null);
  if (toujoursConnecte) {
    ecrire(CLE_SYNCHRO, {
      ...toujoursConnecte,
      sha,
      derniere: new Date().toISOString(),
      enAttente: canonique(final) !== canonique(fusion),
    });
  }
  return { achats: final.achats, change: !memesAchats(final.achats, actuel.achats) };
}

/* ---------- Fichier de sauvegarde (export / import) ---------- */

const FORMAT = 'suivi-crypto';

export function versFichier(achats) {
  return JSON.stringify(
    { format: FORMAT, version: 2, exporteLe: new Date().toISOString(), achats },
    null,
    2,
  );
}

// Lit un fichier de sauvegarde et renvoie la liste d'achats.
// Lève une erreur avec un message lisible si le fichier ne convient pas.
export function depuisFichier(texte) {
  let donnees;
  try {
    donnees = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n\'est pas une sauvegarde de l\'appli.');
  }
  if (!donnees || donnees.format !== FORMAT || !Array.isArray(donnees.achats)) {
    throw new Error('Ce fichier n\'est pas une sauvegarde de l\'appli.');
  }
  return donnees.achats.map((a, i) => {
    const ligne = `Achat n°${i + 1} du fichier`;
    if (!CRYPTOS[a.crypto]) throw new Error(`${ligne} : crypto inconnue.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) throw new Error(`${ligne} : date illisible.`);
    if (!(a.montant > 0)) throw new Error(`${ligne} : montant invalide.`);
    if (!(a.quantite > 0)) throw new Error(`${ligne} : quantité invalide.`);
    const achat = { id: a.id || nouvelId(), crypto: a.crypto, date: a.date, montant: a.montant, quantite: a.quantite };
    if (typeof a.note === 'string' && a.note.trim()) achat.note = a.note.trim().slice(0, 80);
    return achat;
  });
}
