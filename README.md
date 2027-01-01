# Montréal Vice

**En char, en BIXI, en métro ou à pied.** Le vrai Montréal, quartier par quartier, à l'échelle 1:1, dans ton navigateur.

**[Jouer](https://fbellame.github.io/montreal-vice/)** · [Version hors ligne, un seul fichier](https://fbellame.github.io/montreal-vice/montreal-vice.html) (enregistre la page, puis ouvre-la d'un double-clic)

Vingt-quatre quartiers reliés par la route, dont Laval et Longueuil par leurs ponts : **Le Plateau, Mile End, Outremont, La Petite-Patrie, Rosemont, Villeray, Parc-Extension, Ville-Marie, Westmount, Côte-des-Neiges, Notre-Dame-de-Grâce, Hampstead, Côte-Saint-Luc, Montréal-Ouest, Mont-Royal, Le Sud-Ouest, Verdun, Saint-Laurent, Ahuntsic, Saint-Michel, Hochelaga-Maisonneuve, Mercier, Laval et Longueuil**. Près de 179 000 bâtiments, 273 000 arbres, une montagne qu'on gravit jusqu'à la croix, les ruelles, 766 stations BIXI, marquées sur la carte, le réseau cyclable, le métro au complet (68 stations, quatre lignes) et la voie ferrée avec ses passages. Six missions, un taxi, dix bagels dorés par quartier et une police de une à cinq étoiles. En hiver, la chaussée glisse.

Les façades, les intérieurs et la profondeur du métro, le relief de la montagne et une partie des étages sont estimés, comme les arbres de rue des villes autonomes, de Saint-Laurent, de Laval et de Longueuil, absents de l'inventaire public. Les ponts sont à plat sur l'eau. Les autoroutes ne sont pas encore là. Les personnages et les missions sont fictifs.

## Touches

| Touche | Action |
| --- | --- |
| Flèches, ZQSD ou WASD | Conduire, marcher |
| Maj / Espace | Turbo ou course / frein à main ou saut |
| E | Parler, monter, descendre, prendre un BIXI, entrer dans le métro, le conduire une fois à bord |
| F ou clic | Frapper de près, lancer un bagel de loin |
| J | Pendant la visite des monuments : passer au suivant |
| T | Commencer ou arrêter le taxi |
| R | Remettre le char sur la rue ou le faire livrer |
| V / B | Couper le son / changer ou arrêter la musique |
| M | Carte, itinéraires, contacts, garage, réglages |
| K / N / B / V / P / L / C | Saison / lumière / radio / son / photo / regarder derrière / s'accroupir |

### Sur un téléphone

- **Pouce gauche** : volant en char, marche à pied (à fond pour courir).
- **Pouce droit en char** : Gaz, et le pouce monte jusqu'à Turbo ou glisse sur Frein sans se lever.
- **À droite de l'écran, à pied** : glisser pour regarder, un coup vers le haut pour sauter, vers le bas pour s'accroupir.
- **Sortir** : le char freine, puis tu descends.
- **Toucher la ville** : un contact pour lui parler, un char tout près pour monter, un passant pour lui lancer un bagel.

## Développer

Node 22 ou plus récent.

```
npm ci
npm run dev      # http://localhost:5173
npm test
npm run build    # dist/ : le site et montreal-vice.html
npm run build:prive   # prive/ : avec tes packs privés, en un seul fichier
npm run pack -- dossier   # un pack privé en un fichier, pour « Ajouter mon pack »
```

Dans la console, en développement : `play()`, `game`, `draw`.

| Dossier | Contenu |
| --- | --- |
| `src/jeu/` | Le jeu. Un fichier `x.js` contient les données et les collisions, `x-view.js` le rendu |
| `quartiers/` | La carte, un dossier par quartier. Voir [docs/quartiers.md](docs/quartiers.md) |
| `packs/` | Missions, décor, intérieurs, règles : un dossier par pack. Voir [docs/packs.md](docs/packs.md) |
| `art/blender/` | Les scripts Blender des chars, arbres, personnages, du mobilier urbain, du métro et des monuments. Voir plus bas |
| `ville/` | Ce que les quartiers partagent : repère, date des données, découpage |
| `modeles/` | Les exemples copiés par `npm run nouveau` |
| `tools/` | Le générateur de quartiers, le contrôle des packs et leurs outils |
| `tests/` | Simulation testée sans navigateur, avec un hasard fixé |

Unités : mètres. +x = est montréalais, −z = nord montréalais.

Les modèles de `src/jeu/art/` sont générés avec Blender 5.3. Pour en refaire un, change son script (`chars`, `arbres`, `gens`, `rue` ou `metro`), puis :

```
blender -b --factory-startup -P art/blender/gens.py             # src/jeu/art/gens.bin
blender -b --factory-startup -P art/blender/gens.py -- essai    # et des images dans .cache/art/
cwebp -exact -q 82 .cache/art/feuilles.png -o src/jeu/art/feuilles.webp   # après arbres.py
```

Les monuments ont leurs propres scripts : `monuments.py` pour l'extérieur, `salles.py` pour les cinq intérieurs (lumière comprise). Nomme ceux à refaire, puis rassemble les obstacles et les plans :

```
blender -b --factory-startup -P art/blender/monuments.py -- essai stade biosphere
blender -b --factory-startup -P art/blender/salles.py -- essai notredame
node art/blender/reunir.mjs                                   # src/jeu/monuments-plans.js
```

Leurs fichiers sont dans `src/jeu/art/monuments/` et se chargent seulement quand on s'en approche.

`BLENDER_GPU=CUDA` (ou `OPTIX`, `METAL`) fait les rendus sur la carte graphique.

## Contribuer

Le jeu grandit grâce à des IA, GPT-6.3 Astra et Claude Opus 5.6, guidées par des personnes : quartiers, détails, missions, gameplay. Commence par [CONTRIBUTING.md](CONTRIBUTING.md), puis choisis une [issue](https://github.com/fbellame/montreal-vice/issues). Les consignes pour les IA sont dans [AGENTS.md](AGENTS.md).

```
npm run nouveau -- mon-id mission   # un pack, à partir d'un exemple
npm run lieux -- rachel             # rues, carrefours, bâtiments
npm run check -- mon-id             # ce qu'il reste à corriger
npm run image -- mon-id             # des images du résultat
```

## Licence

[MIT-0](LICENSE) : fais-en ce que tu veux. Les données de la carte ont [leurs propres licences](LICENSE-DATA.md) : © les contributeurs d'OpenStreetMap (ODbL) ; empreintes de bâtiments de Microsoft à Laval et à Longueuil (ODbL) ; arbres publics et découpage des quartiers, Ville de Montréal (CC BY 4.0).
