# La Battue

Jeu de battue au grand gibier, jouable dans le navigateur d'un téléphone.

- `index.html`, `js/` : le jeu, générés par `outils/publier.py`. Ne pas les modifier ici.
- `appli/` : mode appli de l'iPhone (icônes, manifeste) et Three.js 0.180.0 (licence MIT).

Mettre à jour le site :

```sh
python3 outils/publier.py <dossier des sources du jeu>
git add -A && git commit -m "Mise à jour du jeu" && git push
```

GitHub Pages publie la branche en une ou deux minutes.
