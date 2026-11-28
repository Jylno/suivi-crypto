# Suivi Crypto

Appli perso pour suivre mes cryptos (BTC, ETH, SOL) achetées sur le long terme : quantité détenue, total investi, prix moyen d'achat, valeur actuelle et plus-value.
C'est une **appli web installable (PWA)** : elle s'ouvre dans un navigateur et s'installe sur l'écran d'accueil de l'iPhone ou dans le Dock du Mac.

Le cahier des charges est dans [CADRAGE.md](CADRAGE.md), les améliorations à venir dans [IDEES.md](IDEES.md).

## Ce qu'il y a dans le dossier

```
Crypto/
├── app/                         L'appli elle-même : c'est le SEUL dossier à mettre en ligne
│   ├── index.html               La page : la structure de base
│   ├── css/style.css            Le look : couleurs, polices, mise en page
│   ├── js/app.js                Les écrans, la navigation, les clics
│   ├── js/calculs.js            Les calculs (PRU, plus-value...) et les formats français
│   ├── js/stockage.js           L'enregistrement des achats (appareil + synchro, export / import)
│   ├── js/fusion.js             Les règles de fusion entre deux appareils
│   ├── js/github.js             La lecture / écriture des achats dans le dépôt privé
│   ├── js/prix.js               La récupération des prix du jour (CoinGecko)
│   ├── manifest.webmanifest     La fiche d'identité de l'appli : nom, icône, couleurs
│   ├── sw.js                    Le service worker : ouverture même sans réseau
│   └── icons/                   Les icônes
├── tests/                       Vérifications automatiques (calculs, fusion)
├── outils/
│   ├── creer_icones.py          Redessine les icônes
│   └── excel_vers_sauvegarde.py Convertit Crypto_Simple.xlsx en fichier importable
├── historique-excel.json        Mon historique Excel, prêt à importer dans l'appli
├── maquette/                    La maquette cliquable (phase de design)
├── CADRAGE.md                   Le cahier des charges
├── IDEES.md                     Les améliorations à venir (et celles déjà faites)
└── package.json                 Les commandes du projet (npm start, npm test)
```

⚠️ `Crypto_Simple.xlsx` et `historique-excel.json` contiennent mes vrais achats : ils restent sur l'ordinateur et ne doivent jamais être mis en ligne. Seul `app/` est publié.

## Lancer l'appli sur l'ordinateur

Dans un terminal, depuis le dossier Crypto :

```bash
npm start
```

Puis ouvrir http://localhost:8000 dans le navigateur. `Ctrl + C` dans le terminal arrête l'appli.

(Ouvrir `index.html` en double-cliquant ne marche pas : le navigateur bloque les modules JavaScript sur un fichier local. Il faut passer par ce petit serveur.)

## Vérifier les calculs

```bash
npm test
```

## Reprendre l'historique Excel

1. Si l'Excel a changé : `python3 outils/excel_vers_sauvegarde.py` (régénère `historique-excel.json`).
2. Dans l'appli : Réglages > Importer un fichier > choisir `historique-excel.json`.

Les quantités de l'Excel sont recalculées (montant ÷ prix), donc approximatives : à corriger dans l'appli avec les quantités exactes de la plateforme.

## En ligne

- Appli : https://jylno.github.io/suivi-crypto/
- Code : https://github.com/Jylno/suivi-crypto (dépôt public, sans aucun fichier privé)

Ce dossier est réglé pour utiliser **le compte GitHub perso (Jylno) uniquement ici** : identité des commits et connexion pour les envois sont définies dans la config locale du dépôt (`git config --local --list` pour les voir). Le compte par défaut du Mac reste celui de ClaudIn.

## Synchronisation entre appareils

- Les achats sont enregistrés dans le dépôt **privé** https://github.com/Jylno/suivi-crypto-donnees (fichier `achats.json`). Chaque sauvegarde y est un commit : l'historique permet de revenir à n'importe quelle version.
- Chaque appareil garde une copie locale. Il envoie ses changements tout de suite, et récupère ceux des autres à l'ouverture et au retour sur l'appli.
- Règle de fusion : pour un même achat, la modification la plus récente gagne ; une suppression gagne si elle est plus récente que la dernière modification.
- Connexion : une clé d'accès GitHub (fine-grained token) limitée au dépôt `suivi-crypto-donnees`, permission « Contents : Read and write » uniquement, collée une fois par appareil dans Réglages > Synchronisation. Elle se révoque sur https://github.com/settings/personal-access-tokens.

## Façon de travailler

- **Changement de l'appli** (tout ce qui touche `app/`, les tests ou la mise en ligne) : toujours sur **une branche**, puis une **pull request** (PR).
  1. `git checkout -b nom-du-changement` depuis `main` à jour.
  2. Modifier, changer `VERSION` dans `app/sw.js` et `app/js/app.js`, cocher la ligne dans `IDEES.md`.
  3. Enregistrer, envoyer la branche, ouvrir la PR. GitHub lance les tests sur la PR (rien n'est mis en ligne).
  4. Relire la PR sur GitHub, puis cliquer sur **Merge** : c'est ce clic qui met l'appli en ligne (une minute environ, onglet Actions).
- **Petit changement de documentation** (`IDEES.md`, README…) : directement sur `main`, ça ne change rien à l'appli en ligne.
- Après une fusion, remettre l'ordinateur à jour : `git checkout main && git pull`.
