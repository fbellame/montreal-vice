# Montréal Vice

**En char, en BIXI, en métro ou à pied.** Le vrai Plateau-Mont-Royal, rue par rue, à l'échelle 1:1, dans ton navigateur.

**[Jouer](https://fbellame.github.io/montreal-vice/)** · [Version hors ligne, un seul fichier](https://fbellame.github.io/montreal-vice/montreal-vice.html) (enregistre la page, puis ouvre-la d'un double-clic)

17 964 bâtiments, 17 938 arbres municipaux, les ruelles, les stations BIXI, le réseau cyclable, trois stations de métro et la voie ferrée avec ses passages. Six missions, un taxi, trente bagels dorés et une police de une à cinq étoiles. En hiver, la chaussée glisse.

Les façades, les intérieurs du métro et une partie des étages sont estimés. Les personnages et les missions sont fictifs.

## Touches

| Touche | Action |
| --- | --- |
| Flèches, ZQSD ou WASD | Conduire, marcher |
| Maj / Espace | Turbo ou course / frein à main ou saut |
| E | Parler, monter, descendre, prendre un BIXI, entrer dans le métro |
| F ou clic | Frapper de près, lancer un bagel de loin |
| T | Commencer ou arrêter le taxi |
| R | Remettre le char sur la rue ou le faire livrer |
| M | Carte, itinéraires, contacts, garage, réglages |
| K / N / B / V / P / L / C | Saison / lumière / radio / son / photo / regarder derrière / s'accroupir |

## Développer

Node 22 ou plus récent.

```
npm ci
npm run dev      # http://localhost:5173
npm test
npm run build    # dist/ : le site et montreal-vice.html
```

Dans la console, en développement : `play()`, `game`, `draw`.

| Dossier | Contenu |
| --- | --- |
| `src/plateau/` | Le jeu. Un fichier `x.js` contient les données et les collisions, `x-view.js` le rendu |
| `src/plateau/city.json` | La carte, produite par `tools/build-city.mjs` |
| `tests/` | Simulation testée sans navigateur, avec un hasard fixé |

Unités : mètres. +x = est montréalais, −z = nord montréalais.

## Contribuer

Le jeu est fait pour grandir : quartiers, détails, missions, gameplay. Un système de **packs** arrive, où chaque ajout vit dans son propre dossier, avec un guide pour les IA qui contribuent. D'ici là, les idées sont bienvenues dans les [issues](https://github.com/fbellame/montreal-vice/issues).

## Licence

[MIT-0](LICENSE) : fais-en ce que tu veux. Les données de la carte ont [leurs propres licences](LICENSE-DATA.md) : © les contributeurs d'OpenStreetMap (ODbL) ; arbres publics, Ville de Montréal (CC BY 4.0).
