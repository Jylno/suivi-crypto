// Lecture et écriture du fichier des achats dans le dépôt GitHub privé.
// Passe par l'API de GitHub avec la clé d'accès (limitée à ce seul dépôt) collée dans les Réglages.

const API = 'https://api.github.com';
const CHEMIN_PAR_DEFAUT = 'achats.json';
const DELAI_MAX_MS = 10000;

// Erreur avec un code que l'écran sait traduire en message lisible
export class ErreurSynchro extends Error {
  constructor(code, detail = '') {
    super(detail || code);
    this.code = code; // 'hors-ligne' | 'cle-invalide' | 'depot-introuvable' | 'droits' | 'conflit' | 'fichier-invalide' | 'inconnue'
  }
}

async function appel(jeton, url, options = {}) {
  const abandon = new AbortController();
  const minuteur = setTimeout(() => abandon.abort(), DELAI_MAX_MS);
  try {
    return await fetch(url, {
      ...options,
      cache: 'no-store',
      signal: abandon.signal,
      headers: {
        Authorization: `Bearer ${jeton}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ErreurSynchro('hors-ligne');
  } finally {
    clearTimeout(minuteur);
  }
}

function erreurDepuis(reponse) {
  if (reponse.status === 401) return new ErreurSynchro('cle-invalide');
  if (reponse.status === 403) return new ErreurSynchro('droits');
  if (reponse.status === 404) return new ErreurSynchro('depot-introuvable');
  if (reponse.status === 409 || reponse.status === 422) return new ErreurSynchro('conflit');
  return new ErreurSynchro('inconnue', `GitHub a répondu ${reponse.status}`);
}

// Le contenu des fichiers circule en base64 : ces deux fonctions gèrent aussi les accents
function versBase64(texte) {
  let binaire = '';
  for (const octet of new TextEncoder().encode(texte)) binaire += String.fromCharCode(octet);
  return btoa(binaire);
}
function depuisBase64(b64) {
  const binaire = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)));
}

const adresseFichier = ({ depot, chemin = CHEMIN_PAR_DEFAUT }) => `${API}/repos/${depot}/contents/${chemin}`;

// Vérifie que la clé fonctionne et donne accès au dépôt
export async function verifierAcces({ depot, jeton }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(depot)) throw new ErreurSynchro('depot-introuvable');
  const reponse = await appel(jeton, `${API}/repos/${depot}`);
  if (!reponse.ok) throw erreurDepuis(reponse);
}

// Renvoie { sha, donnees: { achats, supprimes } }, ou null si le fichier n'existe pas encore
export async function lireFichier(config) {
  const reponse = await appel(config.jeton, adresseFichier(config));
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw erreurDepuis(reponse);
  const json = await reponse.json();
  let donnees;
  try {
    donnees = JSON.parse(depuisBase64(json.content));
  } catch {
    throw new ErreurSynchro('fichier-invalide');
  }
  if (donnees?.format !== 'suivi-crypto' || !Array.isArray(donnees.achats)) throw new ErreurSynchro('fichier-invalide');
  return { sha: json.sha, donnees: { achats: donnees.achats, supprimes: donnees.supprimes || [] } };
}

// Écrit le fichier. `sha` identifie la version qu'on remplace (null pour une création) :
// si quelqu'un d'autre a écrit entre-temps, GitHub refuse ('conflit') et on recommence.
// Renvoie le sha de la nouvelle version.
export async function ecrireFichier(config, donnees, sha, message) {
  const contenu = JSON.stringify(
    { format: 'suivi-crypto', version: 2, misAJourLe: new Date().toISOString(), ...donnees },
    null,
    2,
  );
  const reponse = await appel(config.jeton, adresseFichier(config), {
    method: 'PUT',
    body: JSON.stringify({ message, content: versBase64(contenu), ...(sha ? { sha } : {}) }),
  });
  if (!reponse.ok) throw erreurDepuis(reponse);
  const json = await reponse.json();
  return json.content.sha;
}
