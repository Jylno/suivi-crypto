// Calculs et formats.
// Ce fichier ne touche ni à l'écran ni au stockage : il reçoit des données et renvoie des résultats.
// C'est ce qui permet de le tester tout seul (voir tests/calculs.test.js).

export const CRYPTOS = {
  BTC: { nom: 'Bitcoin', symbole: '₿', idPrix: 'bitcoin', decimales: 5 },
  ETH: { nom: 'Ether', symbole: 'Ξ', idPrix: 'ethereum', decimales: 4 },
  SOL: { nom: 'Solana', symbole: '◎', idPrix: 'solana', decimales: 3 },
};
export const ORDRE = Object.keys(CRYPTOS);

/* ---------- Calculs ---------- */

const somme = (liste, champ) => liste.reduce((total, a) => total + a[champ], 0);

// Chiffres d'une crypto. `prix` peut être null si le prix du jour n'est pas encore connu.
export function statsCrypto(achats, code, prix) {
  const liste = achats.filter((a) => a.crypto === code);
  const quantite = somme(liste, 'quantite');
  const investi = somme(liste, 'montant');
  const pru = quantite > 0 ? investi / quantite : null;
  const valeur = prix == null ? null : quantite * prix;
  const plusValue = valeur == null ? null : valeur - investi;
  const pourcentage = plusValue == null || investi === 0 ? null : plusValue / investi;
  return { code, liste, quantite, investi, pru, prix, valeur, plusValue, pourcentage };
}

// Chiffres de tout le portefeuille. `prix` ressemble à { BTC: 54259, ETH: 1503.6, SOL: 64.34 }.
export function statsPortefeuille(achats, prix) {
  const parCrypto = ORDRE.map((code) => statsCrypto(achats, code, prix[code] ?? null));
  const investi = parCrypto.reduce((t, s) => t + s.investi, 0);
  // Si on détient une crypto dont on ne connaît pas le prix, la valeur totale est inconnue.
  const prixManquant = parCrypto.some((s) => s.quantite > 0 && s.valeur == null);
  const valeur = prixManquant ? null : parCrypto.reduce((t, s) => t + (s.valeur ?? 0), 0);
  const plusValue = valeur == null ? null : valeur - investi;
  const pourcentage = plusValue == null || investi === 0 ? null : plusValue / investi;
  return { parCrypto, investi, valeur, plusValue, pourcentage };
}

/* ---------- Formats français ---------- */

const fEuros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const fEurosRond = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fPourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fPourcentRond = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 });

const signe = (v) => (v > 0 ? '+' : v < 0 ? '−' : '');

export const euros = (v) => fEuros.format(v);
// Prix d'une unité : sans centimes au-delà de 1 000 € (65 663 €), avec en dessous (133,33 €).
export const prixUnitaire = (v) => (Math.abs(v) >= 1000 ? fEurosRond : fEuros).format(v);
export const eurosSigne = (v) => signe(v) + fEuros.format(Math.abs(v));
export const pourcentSigne = (v) => signe(v) + fPourcent.format(Math.abs(v));
export const pourcentRond = (v) => fPourcentRond.format(v);

export function quantiteFr(code, v) {
  const d = CRYPTOS[code].decimales;
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) + ' ' + code;
}

// '2026-11-15' devient '15/11/2026'
export const dateFr = (iso) => iso.split('-').reverse().join('/');

const deuxChiffres = (n) => String(n).padStart(2, '0');

export function dateIsoDuJour(d = new Date()) {
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
}

// Date et heure lisibles : '28/11/2026 à 17:19'
export function horodatage(d) {
  return `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}/${d.getFullYear()} à ${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`;
}

// Lit un nombre tapé à la française : '1 234,56' ou '0,00609' (le point marche aussi).
// Renvoie NaN si ce n'est pas un nombre.
export function lireNombre(texte) {
  let s = String(texte ?? '').replace(/[\s  ]/g, '');
  if (s === '') return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Number(s);
}

// Nombre réaffiché dans un champ de saisie : 0.00609 devient '0,00609'
export const nombreSaisie = (v) => String(v).replace('.', ',');
