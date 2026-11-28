// Vérifie les règles de fusion de la synchronisation. Lancer avec : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fusionner, canonique, VIDE } from '../app/js/fusion.js';

const achat = (id, montant, modifieLe) => ({ id, crypto: 'BTC', date: '2026-11-10', montant, quantite: 0.01, modifieLe });
const ids = (d) => d.achats.map((a) => a.id);

test('les achats des deux appareils sont réunis', () => {
  const iphone = { achats: [achat('a', 100, '2026-11-01T10:00:00Z')], supprimes: [] };
  const mac = { achats: [achat('b', 200, '2026-11-02T10:00:00Z')], supprimes: [] };
  assert.deepEqual(ids(fusionner(iphone, mac)), ['a', 'b']);
});

test('la modification la plus récente gagne, dans les deux sens', () => {
  const ancien = { achats: [achat('a', 100, '2026-11-01T10:00:00Z')], supprimes: [] };
  const recent = { achats: [achat('a', 150, '2026-11-05T10:00:00Z')], supprimes: [] };
  assert.equal(fusionner(ancien, recent).achats[0].montant, 150);
  assert.equal(fusionner(recent, ancien).achats[0].montant, 150);
});

test('une suppression plus récente efface l\'achat partout', () => {
  const local = { achats: [], supprimes: [{ id: 'a', le: '2026-11-06T10:00:00Z' }] };
  const distant = { achats: [achat('a', 100, '2026-11-01T10:00:00Z')], supprimes: [] };
  const f = fusionner(local, distant);
  assert.deepEqual(ids(f), []);
  assert.equal(f.supprimes.length, 1);
});

test('une modification faite après la suppression garde l\'achat', () => {
  const local = { achats: [], supprimes: [{ id: 'a', le: '2026-11-03T10:00:00Z' }] };
  const distant = { achats: [achat('a', 120, '2026-11-04T10:00:00Z')], supprimes: [] };
  assert.deepEqual(ids(fusionner(local, distant)), ['a']);
});

test('achats sans date de modification (avant la synchro) : pas de doublon', () => {
  const sansDate = { id: 'x', crypto: 'ETH', date: '2026-08-19', montant: 50, quantite: 0.02 };
  const f = fusionner({ achats: [sansDate], supprimes: [] }, { achats: [{ ...sansDate }], supprimes: [] });
  assert.equal(f.achats.length, 1);
});

test('fusionner avec une version vide ne change rien', () => {
  const d = { achats: [achat('b', 1, '2026-11-01T00:00:00Z'), achat('a', 2, '2026-11-01T00:00:00Z')], supprimes: [] };
  assert.equal(canonique(fusionner(d, VIDE)), canonique(d));
});

test('canonique ne dépend pas de l\'ordre', () => {
  const x = { achats: [achat('a', 1, 't'), achat('b', 2, 't')], supprimes: [] };
  const y = { achats: [achat('b', 2, 't'), achat('a', 1, 't')], supprimes: [] };
  assert.equal(canonique(x), canonique(y));
});
