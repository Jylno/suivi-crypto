// Vérifie automatiquement les calculs. Lancer avec : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  statsCrypto, statsPortefeuille, lireNombre, euros, eurosSigne, pourcentSigne, prixUnitaire, quantiteFr, dateFr,
} from '../app/js/calculs.js';

// Les formats français utilisent des espaces insécables : on les remplace par des espaces simples pour comparer
const net = (s) => s.replace(/[  ]/g, ' ');

const achats = [
  { id: '1', crypto: 'BTC', date: '2026-01-12', montant: 1000, quantite: 0.02 },
  { id: '2', crypto: 'BTC', date: '2026-04-14', montant: 500, quantite: 0.01 },
  { id: '3', crypto: 'ETH', date: '2026-04-14', montant: 300, quantite: 0.15 },
];

test('chiffres d\'une crypto', () => {
  const s = statsCrypto(achats, 'BTC', 60000);
  assert.equal(s.investi, 1500);
  assert.ok(Math.abs(s.quantite - 0.03) < 1e-12);
  assert.ok(Math.abs(s.pru - 50000) < 1e-6);
  assert.ok(Math.abs(s.valeur - 1800) < 1e-6);
  assert.ok(Math.abs(s.plusValue - 300) < 1e-6);
  assert.ok(Math.abs(s.pourcentage - 0.2) < 1e-9);
});

test('crypto sans achat', () => {
  const s = statsCrypto(achats, 'SOL', 140);
  assert.equal(s.quantite, 0);
  assert.equal(s.pru, null);
  assert.equal(s.valeur, 0);
  assert.equal(s.pourcentage, null);
});

test('portefeuille complet', () => {
  const p = statsPortefeuille(achats, { BTC: 60000, ETH: 1800, SOL: 140 });
  assert.equal(p.investi, 1800);
  assert.ok(Math.abs(p.valeur - (1800 + 270)) < 1e-6);
  assert.ok(Math.abs(p.plusValue - 270) < 1e-6);
});

test('prix manquant pour une crypto détenue : valeur inconnue', () => {
  const p = statsPortefeuille(achats, { BTC: 60000 });
  assert.equal(p.valeur, null);
  assert.equal(p.plusValue, null);
});

test('prix manquant pour une crypto non détenue : sans effet', () => {
  const p = statsPortefeuille(achats, { BTC: 60000, ETH: 1800 });
  assert.ok(Math.abs(p.valeur - 2070) < 1e-6);
});

test('lecture des nombres tapés à la française', () => {
  assert.equal(lireNombre('1 234,56'), 1234.56);
  assert.equal(lireNombre('0,00609'), 0.00609);
  assert.equal(lireNombre('400'), 400);
  assert.equal(lireNombre('12.5'), 12.5);
  assert.ok(Number.isNaN(lireNombre('')));
  assert.ok(Number.isNaN(lireNombre('abc')));
});

test('formats d\'affichage', () => {
  assert.equal(net(euros(1234.5)), '1 234,50 €');
  assert.equal(net(eurosSigne(-83.37)), '−83,37 €');
  assert.equal(net(eurosSigne(97.6)), '+97,60 €');
  assert.equal(net(pourcentSigne(0.0244)), '+2,44 %');
  assert.equal(net(prixUnitaire(65663.4)), '65 663 €');
  assert.equal(net(prixUnitaire(133.33)), '133,33 €');
  assert.equal(net(quantiteFr('BTC', 0.0573912)), '0,05739 BTC');
  assert.equal(dateFr('2026-11-15'), '15/11/2026');
});
