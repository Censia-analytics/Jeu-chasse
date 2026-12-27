#!/usr/bin/env python3
"""Prépare le site en ligne à partir des sources du jeu.

    python3 outils/publier.py /mnt/project-files/jeu-sologne/site

Copie index.html et js/ à la racine du dépôt et y ajoute le mode appli de l'iPhone
(contenu de appli/). Il reste ensuite à faire commit et push. Les fichiers générés
(index.html, js/) ne se modifient pas ici : la prochaine publication les remplace.
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

DEPOT = Path(__file__).resolve().parent.parent

ENTETE = """\
<meta name="description" content="Jeu de battue au grand gibier, sur téléphone.">
<meta name="theme-color" content="#0d130e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="La Battue">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="appli/manifest.webmanifest">
<link rel="apple-touch-icon" href="appli/icone-180.png">
<link rel="icon" type="image/png" href="appli/icone-192.png">
"""


def remplacer(motif, nouveau, texte):
    """Remplace exactement une occurrence, ou s'arrête : index.html a changé de forme."""
    texte, n = re.subn(motif, lambda _: nouveau, texte, flags=re.S)
    if n != 1:
        sys.exit(f"index.html : {n} occurrence(s) de {motif!r} au lieu d'une, rien n'est publié.")
    return texte


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    modules = sorted((source / "js").glob("*.js"))
    if not modules:
        sys.exit(f"Aucun module dans {source / 'js'}")

    # Chaque module porte l'empreinte de son contenu : après une mise à jour, le
    # téléphone ne mélange pas d'anciens fichiers en cache avec les nouveaux.
    versions = {
        f"js/{m.name}": f"js/{m.name}?v={hashlib.sha256(m.read_bytes()).hexdigest()[:10]}"
        for m in modules
    }
    imports = {"three": "./appli/lib/three.module.min.js"}
    imports.update({f"./{nom}": f"./{url}" for nom, url in versions.items()})

    html = (source / "index.html").read_text(encoding="utf-8")
    html = remplacer(
        r'<script type="importmap">.*?</script>',
        f'<script type="importmap">{json.dumps({"imports": imports})}</script>',
        html,
    )
    html = remplacer(r'src="js/main\.js"', f'src="{versions["js/main.js"]}"', html)
    html = remplacer(r'(?=<link href="https://fonts\.googleapis)', ENTETE, html)
    # Propres à claude.ai, sans effet ailleurs.
    html = re.sub(r'<meta name="claude:[^>]*>\n?', "", html)
    html = re.sub(r"<claude-share></claude-share>", "", html)

    shutil.rmtree(DEPOT / "js", ignore_errors=True)
    (DEPOT / "js").mkdir()
    for m in modules:
        shutil.copyfile(m, DEPOT / "js" / m.name)
    (DEPOT / "index.html").write_text(html, encoding="utf-8")
    print(f"{len(modules)} modules publiés dans {DEPOT}")


if __name__ == "__main__":
    main()
