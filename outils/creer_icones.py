"""Dessine les icônes de l'appli (trois barres montantes aux couleurs de BTC, ETH et SOL).

Usage, depuis le dossier Crypto :
    python3 outils/creer_icones.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

DOSSIER = Path(__file__).resolve().parent.parent / "app" / "icons"
FOND = (14, 19, 26)
COULEURS = [(247, 147, 26), (142, 162, 255), (52, 214, 185)]  # BTC, ETH, SOL
TAILLE = 1024  # on dessine en grand puis on réduit, pour des bords nets


def dessiner() -> Image.Image:
    img = Image.new("RGB", (TAILLE, TAILLE), FOND)
    d = ImageDraw.Draw(img)
    # Le dessin reste dans le cercle central (60 % de la largeur) pour survivre
    # aux découpes rondes ou arrondies d'Android et d'iOS.
    largeur, ecart = 120, 50
    bas = 712
    hauteurs = [220, 330, 440]  # SOL petit, ETH moyen, BTC grand
    total = 3 * largeur + 2 * ecart
    x = (TAILLE - total) // 2
    for couleur, h in zip([COULEURS[2], COULEURS[1], COULEURS[0]], hauteurs):
        d.rounded_rectangle([x, bas - h, x + largeur, bas], radius=largeur // 2, fill=couleur)
        x += largeur + ecart
    return img


def main() -> None:
    DOSSIER.mkdir(parents=True, exist_ok=True)
    grande = dessiner()
    for nom, taille in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)]:
        grande.resize((taille, taille), Image.LANCZOS).save(DOSSIER / nom, optimize=True)
        print("créé :", DOSSIER / nom)


if __name__ == "__main__":
    main()
