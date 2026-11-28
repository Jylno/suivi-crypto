# Cadrage : appli de suivi crypto (v1)

Mis à jour le 28/11/2026.

## Objectif

Une appli perso, très épurée, pour suivre des cryptos achetées sur le long terme (Bitcoin surtout, Ether, un peu de Solana).
On l'ouvre et on comprend sa situation en 2 secondes : combien je possède, combien j'ai investi, mon prix moyen, ce que je gagnerais si je vendais maintenant.

Objectif secondaire : apprendre comment on construit une appli, étape par étape.

## Format technique

- **Appli web installable (PWA)** : on l'ajoute à l'écran d'accueil de l'iPhone et au Dock du Mac, et elle s'ouvre en plein écran comme une appli.
- **HTML / CSS / JavaScript pur**, sans framework ni outil de build.
- **Hébergement gratuit** (Cloudflare Pages, Netlify ou GitHub Pages, à choisir en phase de mise en ligne).
- **Pas d'App Store** : pas d'abonnement Apple Developer.
- **Données stockées en local** dans le navigateur de chaque appareil, avec un export/import en fichier pour la sauvegarde.
- **Synchro entre appareils** prévue dans une phase ultérieure : le code isole le stockage dans un seul module pour pouvoir le remplacer sans tout réécrire.

## Données

Un **achat** contient :

| Champ | Exemple | Saisi ou calculé |
|---|---|---|
| Crypto | BTC, ETH ou SOL | saisi |
| Date | 10/11/2026 | saisi (aujourd'hui par défaut) |
| Montant payé (€) | 400 | saisi, frais compris |
| Quantité reçue | 0,00609 | saisi, recopiée depuis la plateforme |
| Prix d'achat effectif (€) | 65 663 | calculé : montant ÷ quantité |

Les 3 cryptos sont fixes en v1, mais la liste est écrite pour qu'on puisse en ajouter facilement.

## Calculs (par crypto, puis pour le total)

- **Quantité détenue** = somme des quantités reçues
- **Total investi** = somme des montants payés
- **PRU (prix de revient unitaire)** = total investi ÷ quantité détenue
- **Valeur actuelle** = quantité détenue × prix du jour
- **Plus-value latente** = valeur actuelle − total investi, en € et en %

La plus-value affichée est **brute** : ce n'est pas l'impôt dû (la fiscalité crypto française suit une formule propre, calculée sur l'ensemble du portefeuille).

## Écrans

1. **Accueil**
   - En haut : valeur totale du portefeuille, plus-value latente (€ et %), total investi
   - Une carte par crypto : nom, quantité, valeur actuelle, +/- en € et en %
   - Un bouton "+" pour ajouter un achat
2. **Détail d'une crypto**
   - Quantité, total investi, PRU, prix du jour, valeur actuelle, plus-value latente
   - Liste des achats (du plus récent au plus ancien), avec possibilité de modifier ou supprimer une ligne
   - Une confirmation est demandée avant d'enregistrer une modification et avant une suppression (pas pour un nouvel achat)
3. **Ajouter / modifier un achat**
   - Crypto, date, montant payé, quantité reçue, puis le bouton "Enregistrer"
4. **Réglages** (accessible discrètement)
   - Exporter mes données / importer un fichier

## Prix du jour

- Récupéré en euros sur une API gratuite (CoinGecko par défaut) à l'ouverture de l'appli, puis rafraîchissable d'un geste.
- Sans réseau : l'appli affiche le dernier prix connu, avec son heure.

## Style

- **Toujours sombre** : fond très foncé, gros chiffres lisibles, beaucoup d'espace.
- Vert pour les gains, rouge pour les pertes, rien d'autre de coloré.
- Format français : `1 234,56 €`, dates en `jj/mm/aaaa`.
- Pensé d'abord pour l'iPhone, et confortable aussi sur grand écran.

## Hors v1 (volontairement)

- Ventes
- Graphique d'évolution
- Synchro entre appareils
- Alertes de prix, actualités, connexion aux plateformes, fiscalité

## Reprise de l'historique

Les achats de `Crypto_Simple.xlsx` seront importés dans l'appli.
L'Excel contient le montant et le prix, mais pas la quantité réellement reçue : pour ces lignes, la quantité sera calculée (montant ÷ prix), donc approximative. Tu pourras la corriger dans l'appli si tu retrouves les quantités exactes sur ta plateforme.

## Phases

1. ~~Choix du format~~ : PWA, stockage local
2. ~~Cadrage~~ (ce document)
3. ~~Maquette visuelle~~ cliquable : voir `maquette/`
4. ~~Code de la v1~~ dans `app/`, testée sur l'ordinateur (28/11/2026)
5. ~~Mise en ligne~~ gratuite sur GitHub Pages : https://jylno.github.io/suivi-crypto/ (28/11/2026). Reste : installation sur l'iPhone et le Mac, plus import de l'historique Excel (`historique-excel.json`)
6. ~~Synchro~~ entre appareils via un dépôt GitHub privé (`Jylno/suivi-crypto-donnees`), version 1.1.0 du 28/11/2026
7. Ensuite, au choix : graphique, ventes, etc.

## Points encore ouverts

- Nom de l'appli
- Date à donner à la ligne agrégée "Avant 19/08/2026" (par défaut : 19/08/2026, avec la mention "achats antérieurs")
