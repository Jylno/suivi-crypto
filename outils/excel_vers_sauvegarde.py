"""Transforme Crypto_Simple.xlsx en fichier de sauvegarde importable dans l'appli.

Usage, depuis le dossier Crypto :
    python3 outils/excel_vers_sauvegarde.py

Crée historique-excel.json, à importer dans l'appli (Réglages > Importer un fichier).
L'Excel ne contient pas la quantité réellement reçue : elle est recalculée (montant / prix),
donc approximative (frais non pris en compte). Elle se corrige ensuite dans l'appli.
"""

import datetime as dt
import json
import re
import uuid
from pathlib import Path

import openpyxl

RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "Crypto_Simple.xlsx"
SORTIE = RACINE / "historique-excel.json"
PREMIERE_LIGNE = 6  # les lignes 1 à 5 sont les titres


def lire_date(valeur):
    """Renvoie (date ISO, note éventuelle)."""
    if isinstance(valeur, dt.datetime):
        return valeur.date().isoformat(), None
    if isinstance(valeur, dt.date):
        return valeur.isoformat(), None
    texte = str(valeur or "")
    trouve = re.search(r"(\d{2})/(\d{2})/(\d{4})", texte)
    if not trouve:
        raise ValueError(f"Date illisible : {texte!r}")
    jour, mois, annee = trouve.groups()
    note = "Achats antérieurs" if texte.lower().startswith("avant") else None
    return f"{annee}-{mois}-{jour}", note


def main() -> None:
    classeur = openpyxl.load_workbook(SOURCE, data_only=False)
    achats = []
    for feuille in classeur.worksheets:
        code = next((c for c in ("BTC", "ETH", "SOL") if c in feuille.title), None)
        if not code:
            continue
        for ligne in feuille.iter_rows(min_row=PREMIERE_LIGNE, max_col=3, values_only=True):
            date, montant, prix = ligne
            if montant in (None, "") or prix in (None, ""):
                continue
            iso, note = lire_date(date)
            achat = {
                "id": str(uuid.uuid4()),
                "crypto": code,
                "date": iso,
                "montant": round(float(montant), 2),
                "quantite": round(float(montant) / float(prix), 8),
            }
            if note:
                achat["note"] = note
            achats.append(achat)

    sauvegarde = {
        "format": "suivi-crypto",
        "version": 1,
        "exporteLe": dt.datetime.now(dt.timezone.utc).isoformat(),
        "achats": achats,
    }
    SORTIE.write_text(json.dumps(sauvegarde, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(achats)} achats écrits dans {SORTIE.name}")
    for a in achats:
        print(f"  {a['crypto']}  {a['date']}  {a['montant']:>10.2f} €  {a['quantite']:.8f}  {a.get('note', '')}")


if __name__ == "__main__":
    main()
