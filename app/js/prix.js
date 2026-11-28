// Prix du jour, demandés à CoinGecko (API publique et gratuite, sans compte).
// Seule la question "prix de BTC, ETH, SOL en euros ?" part sur internet : jamais tes achats.
// Le dernier prix reçu est gardé sur l'appareil pour s'afficher même sans réseau.

import { CRYPTOS, ORDRE } from './calculs.js';

const ADRESSE =
  'https://api.coingecko.com/api/v3/simple/price?vs_currencies=eur&ids=' +
  ORDRE.map((code) => CRYPTOS[code].idPrix).join(',');
const CLE_CACHE = 'suivi-crypto.prix';
const DELAI_MAX_MS = 8000;

// Derniers prix connus : { prix: { BTC: 54259, ... }, date: '2026-11-28T16:19:00.000Z' } ou null
export function prixEnCache() {
  try {
    const brut = localStorage.getItem(CLE_CACHE);
    return brut ? JSON.parse(brut) : null;
  } catch {
    return null;
  }
}

// Va chercher les prix du moment. Lève une erreur si c'est impossible (pas de réseau, service en panne...).
export async function actualiserPrix() {
  const abandon = new AbortController();
  const minuteur = setTimeout(() => abandon.abort(), DELAI_MAX_MS);
  try {
    const reponse = await fetch(ADRESSE, { signal: abandon.signal, cache: 'no-store' });
    if (!reponse.ok) throw new Error(`CoinGecko a répondu ${reponse.status}`);
    const donnees = await reponse.json();

    const prix = {};
    for (const code of ORDRE) {
      const valeur = donnees?.[CRYPTOS[code].idPrix]?.eur;
      if (typeof valeur !== 'number') throw new Error(`Prix manquant pour ${code}`);
      prix[code] = valeur;
    }

    const resultat = { prix, date: new Date().toISOString() };
    try {
      localStorage.setItem(CLE_CACHE, JSON.stringify(resultat));
    } catch {
      /* stockage plein ou bloqué : on affiche quand même les prix */
    }
    return resultat;
  } finally {
    clearTimeout(minuteur);
  }
}
