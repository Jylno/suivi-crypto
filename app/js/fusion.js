// Fusion de deux versions des achats : celle de l'appareil et celle enregistrée en ligne.
// Fonctions "pures" (ni écran, ni réseau, ni stockage) : testées dans tests/fusion.test.js.
//
// Règles :
// - chaque achat porte la date de sa dernière modification (modifieLe) ;
// - pour un même achat, la version modifiée le plus récemment gagne ;
// - une suppression est gardée en mémoire ({ id, le }) et gagne si elle est plus récente
//   que la dernière modification de l'achat.

export const DATE_ORIGINE = '2000-01-01T00:00:00.000Z';
export const VIDE = { achats: [], supprimes: [] };

const quand = (a) => a.modifieLe || DATE_ORIGINE;
const parId = (x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

export function memeContenu(a, b) {
  return (
    a.crypto === b.crypto &&
    a.date === b.date &&
    a.montant === b.montant &&
    a.quantite === b.quantite &&
    (a.note || '') === (b.note || '')
  );
}

// local et distant ressemblent à { achats: [...], supprimes: [{ id, le }] }
export function fusionner(local, distant) {
  const supprimes = new Map();
  for (const s of [...(local.supprimes || []), ...(distant.supprimes || [])]) {
    const deja = supprimes.get(s.id);
    if (!deja || s.le > deja.le) supprimes.set(s.id, s);
  }

  const achats = new Map();
  for (const a of [...(local.achats || []), ...(distant.achats || [])]) {
    const deja = achats.get(a.id);
    if (!deja || quand(a) > quand(deja)) achats.set(a.id, a);
  }

  for (const [id, a] of achats) {
    const s = supprimes.get(id);
    if (s && s.le >= quand(a)) achats.delete(id);
  }

  return {
    achats: [...achats.values()].sort(parId),
    supprimes: [...supprimes.values()].sort(parId),
  };
}

// Version texte stable des données, pour savoir si deux versions sont identiques
export function canonique(d) {
  return JSON.stringify({
    achats: [...(d.achats || [])].sort(parId).map((a) => [a.id, a.crypto, a.date, a.montant, a.quantite, a.note || '', quand(a)]),
    supprimes: [...(d.supprimes || [])].sort(parId).map((s) => [s.id, s.le]),
  });
}

export const memesAchats = (x, y) => canonique({ achats: x }) === canonique({ achats: y });
