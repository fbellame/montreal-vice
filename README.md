# Montréal Vice

**En char, en BIXI, en métro ou à pied.** Le vrai Montréal, quartier par quartier, à l'échelle 1:1, dans ton navigateur.

**[Jouer](https://fbellame.github.io/montreal-vice/)** · [Version hors ligne, un seul fichier](https://fbellame.github.io/montreal-vice/montreal-vice.html) (enregistre la page, puis ouvre-la d'un double-clic)

Quatre quartiers d'un seul tenant : **Le Plateau, Mile End, La Petite-Patrie et Rosemont**. Près de 40 000 bâtiments, 54 000 arbres municipaux, les ruelles, les stations BIXI, le réseau cyclable, trois stations de métro et la voie ferrée avec ses passages. Six missions, un taxi, dix bagels dorés par quartier et une police de une à cinq étoiles. En hiver, la chaussée glisse.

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
npm run build:prive   # prive/ : avec tes packs privés, en un seul fichier
```

Dans la console, en développement : `play()`, `game`, `draw`.

| Dossier | Contenu |
| --- | --- |
| `src/jeu/` | Le jeu. Un fichier `x.js` contient les données et les collisions, `x-view.js` le rendu |
| `quartiers/` | La carte, un dossier par quartier. Voir [docs/quartiers.md](docs/quartiers.md) |
| `packs/` | Missions, décor, intérieurs, règles : un dossier par pack. Voir [docs/packs.md](docs/packs.md) |
| `ville/` | Ce que les quartiers partagent : repère, date des données, découpage |
| `tools/` | Le générateur de quartiers |
| `tests/` | Simulation testée sans navigateur, avec un hasard fixé |

Unités : mètres. +x = est montréalais, −z = nord montréalais.

## Contribuer

Le jeu est fait pour grandir : quartiers, détails, missions, gameplay. Tu peux déjà [ajouter un quartier](docs/quartiers.md#ajouter-un-quartier) avec une commande, et [écrire un pack](docs/packs.md) : mission, décor, intérieur ou gameplay, sans toucher au moteur. Un guide pour les IA qui contribuent arrive. D'ici là, les idées sont bienvenues dans les [issues](https://github.com/fbellame/montreal-vice/issues).

## Licence

[MIT-0](LICENSE) : fais-en ce que tu veux. Les données de la carte ont [leurs propres licences](LICENSE-DATA.md) : © les contributeurs d'OpenStreetMap (ODbL) ; arbres publics et découpage des quartiers, Ville de Montréal (CC BY 4.0).
