// Stockage des achats.
// Aujourd'hui, tout reste dans le navigateur de l'appareil (localStorage).
// Toute l'appli passe par ce fichier pour lire ou écrire ses achats : le jour où on ajoute
// la synchro entre appareils, c'est le seul fichier à remplacer. C'est aussi pour ça que
// les fonctions sont "async" : une base de données en ligne répond avec un délai.

import { CRYPTOS } from './calculs.js';

const CLE_ACHATS = 'suivi-crypto.achats';

export async function chargerAchats() {
  try {
    const brut = localStorage.getItem(CLE_ACHATS);
    return brut ? JSON.parse(brut) : [];
  } catch {
    return [];
  }
}

export async function enregistrerAchats(achats) {
  localStorage.setItem(CLE_ACHATS, JSON.stringify(achats));
}

export function nouvelId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/* ---------- Fichier de sauvegarde (export / import) ---------- */

const FORMAT = 'suivi-crypto';

export function versFichier(achats) {
  return JSON.stringify(
    { format: FORMAT, version: 1, exporteLe: new Date().toISOString(), achats },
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
