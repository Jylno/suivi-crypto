// Service worker : un petit programme que le navigateur garde en arrière-plan.
// Il met les fichiers de l'appli de côté pour qu'elle s'ouvre même sans réseau.
//
// Stratégie "réseau d'abord" : on prend toujours la dernière version en ligne
// (donc tes mises à jour arrivent tout de suite), et on retombe sur la copie
// gardée de côté si le réseau ne répond pas en 3 secondes.

const VERSION = '1.1.0';
const CACHE = `suivi-crypto-${VERSION}`;
const FICHIERS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/calculs.js',
  './js/stockage.js',
  './js/prix.js',
  './js/fusion.js',
  './js/github.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const POLICES = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FICHIERS)));
  self.skipWaiting();
});

// Supprime les copies des anciennes versions
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  if (url.origin === self.location.origin) {
    e.respondWith(reseauDabord(e.request));
  } else if (POLICES.includes(url.hostname)) {
    e.respondWith(copieDabord(e.request));
  }
  // Tout le reste (prix CoinGecko, synchro GitHub) passe sans intervention :
  // l'appli garde elle-même les derniers prix connus et ses achats.
});

async function reseauDabord(requete) {
  const cache = await caches.open(CACHE);
  try {
    const reponse = await Promise.race([
      fetch(requete),
      new Promise((_, echec) => setTimeout(() => echec(new Error('réseau trop lent')), 3000)),
    ]);
    if (reponse.ok) cache.put(requete, reponse.clone());
    return reponse;
  } catch {
    const copie = await cache.match(requete, { ignoreSearch: true });
    return copie || Response.error();
  }
}

// Les polices ne changent jamais : on sert la copie si on l'a déjà
async function copieDabord(requete) {
  const cache = await caches.open(CACHE);
  const copie = await cache.match(requete);
  if (copie) return copie;
  const reponse = await fetch(requete);
  if (reponse.ok || reponse.type === 'opaque') cache.put(requete, reponse.clone());
  return reponse;
}
