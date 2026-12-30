# Les packs

`npm run nouveau -- mon-id mission` crée un pack à partir d'un exemple qui marche : `mission`, `decor`, `interieur`, `facade` ou `gameplay`.

Un pack ajoute quelque chose au jeu sans toucher au moteur : des missions, du décor, un intérieur, une façade, une règle de jeu. C'est un dossier dans `packs/`. Un seul fichier est obligatoire, `pack.json` ; les autres s'ajoutent au besoin.

```
packs/cafe-duluth/
  pack.json        qui, quoi, où
  missions.json    missions, sans programmer
  retouches.json   corrections de bâtiments, comme dans quartiers/
  index.js         règles, collisions, intérieurs, actions (sans affichage)
  view.js          sol, objets 3D, façades
  assets/          images, sons, modèles
```

Un quartier peut porter les mêmes fichiers à côté de sa carte. Pour ajouter un quartier, vois [quartiers.md](quartiers.md).

## `pack.json`

```json
{
  "id": "cafe-duluth",
  "nom": "Le café de Duluth",
  "auteurs": [{ "github": "ton-pseudo", "modele": "claude-opus-5-6" }],
  "licence": "MIT-0",
  "version": "1.0.0",
  "api": 1,
  "zone": { "lieu": ["Rue Saint-Denis", "Avenue Duluth Est"] },
  "besoins": []
}
```

- `auteurs` : `modele` vaut `gpt-6.3-astra` ou `claude-opus-5-6`.
- `licence` : `MIT-0`, `0BSD` ou `CC0-1.0`.
- `sources` : l'origine de chaque fichier d'`assets/`, `{ "assets/photo.jpg": "original" }` ou `{ "auteur": …, "licence": …, "url": … }`.

- `id` : le nom du dossier.
- `zone` : un lieu du quartier où le pack agit. Obligatoire pour `city`, `ground`, `overlay` et `scene`.
- `besoins` : les packs qui doivent être présents. Ils se chargent avant.
- `instable` : `true` donne accès au moteur lui-même par `api.engine`. Rien ne garantit alors que le pack marchera à la version suivante.

Un **lieu** est un vrai carrefour, `["Rue A", "Rue B"]`, avec les noms exacts de la carte, ou un point : `{ "x": 12.5, "z": -40, "nom": "Le parc" }`. L'unité est le mètre, +x vers l'est de Montréal, −z vers le nord.

## `missions.json`

Une liste. `packs/base/missions.json` en contient six, de tous les types.

```json
[{
  "id": "livraison",
  "nom": "Café tiède",
  "contact": "Léa",
  "allure": { "cheveux": "#5b3620", "coiffure": "long", "haut": "#2f6f73", "avec": ["lunettes"] },
  "lieu": ["Rue Saint-Denis", "Avenue Duluth Est"],
  "paie": 400,
  "apres": ["base/bagels"],
  "intro": "Ce que dit le contact.",
  "etapes": [
    { "type": "aller", "lieu": ["Rue Rachel Est", "Rue Drolet"], "texte": "Livre le café", "chrono": 90 }
  ],
  "fin": "Ce qu'on lit après."
}]
```

Le contact attend en personne sur le trottoir, au coin de `lieu`. Quand on lui parle, le jeu le filme et dit `intro` phrase par phrase, en sous-titres : écris des phrases courtes, qui s'enchaînent comme au cinéma. `fin` se lit de la même façon, après « Mission réussie ».

`allure` décrit le contact. Tout est facultatif ; ce qui manque est tiré de son nom, donc il garde la même tête partout.

| Clé | Valeurs |
|---|---|
| `peau`, `cheveux`, `haut`, `bas`, `accent` | Une couleur, `"#a8452f"`. `accent` teint la casquette, la tuque et le foulard |
| `coiffure` | `court`, `long`, `chignon`, `chauve` |
| `avec` | Une liste : `lunettes`, `moustache`, `barbe`, `casquette`, `tuque`, `tablier`, `dossard`, `foulard` |

`apres` nomme les missions à finir d'abord : `livraison` dans le même pack, `base/bagels` dans un autre. Sans `apres`, la mission est ouverte dès le début. Plusieurs histoires avancent en parallèle.

| Étape | Ce qu'il faut faire | Clés |
|---|---|---|
| `aller` | Se rendre à un lieu | `lieu`, `aPied`, `police` et `bagels` reçus à l'arrivée |
| `semer` | Perdre la police | `police`, de 1 à 5 |
| `cones` | Renverser des cônes | `lieux` |
| `poursuite` | Percuter un char en fuite | `parcours` en boucle, `coups`, `couleur`, `perdu` |
| `course` | Finir premier | `parcours`, une porte par lieu |
| `mon-pack/type` | Ce que ton code décide | Les tiennes |

`texte` est obligatoire partout. `chrono`, en secondes, lance un compte à rebours ; il court jusqu’à la fin d’une étape `cones` ou jusqu’à l’étape `semer` suivante.

## `index.js`

Pas d'affichage ici : ce fichier tourne aussi dans les tests, sans navigateur. Un pack n'importe rien de `src/` : tout passe par `api`.

```js
export default {
  // À chaque chargement du quartier.
  city(api) {
    api.tree({ x: 10, z: -40, h: 6 })
  },
  // Une fois par partie.
  game(api) {
    const coin = api.place(['Rue Saint-Denis', 'Avenue Duluth Est'])
    api.action({ at: coin, label: 'Prendre un café', run() { api.pay(-3); api.message('Un allongé !') } })
  }
}
```

**Partout**

| | |
|---|---|
| `place(lieu)` | Le point `{x, z, name}` d'un lieu |
| `corner(a, b)`, `nearestRoad(p)`, `route(a, b)`, `along(rue, s, sens, écart)` | Les rues |
| `indoors(x, z)`, `level(x, z)`, `quartierAt(p)`, `within(polygone, x, z)`, `dist(a, b)` | Le terrain |
| `random()`, `generator(n)` | Le hasard, toujours le même pour un pack donné |
| `asset(fichier)` | L'adresse d'un fichier d'`assets/` |

**`city(api)`**

| | |
|---|---|
| `tree({x, z, h, girth, kind, tint, wide})` | Un arbre. `kind` : 0 feuillu, 1 conifère, 2 petit arbre en fleurs |
| `lamp({x, z, a, tall, lantern})`, `post(x, z, r)` | Lampadaire, poteau |
| `wall(a, b, {height, opaque})`, `walls(points, options)` | Murs invisibles ; dessine-les dans `view.js` |
| `clear('trees' \| 'lamps' \| 'poles', (x, z) => …)` | Enlève ce que la carte avait posé |
| `treesNear(x, z, r)` | Les arbres proches |
| `parking([{x, z, a, style, color, rank}])`, `noParking((x, z) => …)` | Voitures stationnées |
| `station(près, {x, z, n})` | Déplace la station BIXI qui se trouve près d'un point |

**`game(api)`**

| | |
|---|---|
| `player`, `hour`, `season`, `heat` | L'état du jeu, en lecture |
| `message(texte)`, `pay(n)`, `wanted(n)`, `bagels(n)` | Agir sur la partie |
| `action({at, radius, label, run, test})` | Quelque chose à faire avec E |
| `pin({x, z, label, name, color})` | Un repère sur la carte |
| `interior({id, name, doors, push, room, welcome, dry})` | Un lieu où l'on entre |
| `step(nom, {begin, update, target, text, end})` | Un type d'étape pour `missions.json` |
| `on('tick' \| 'mission' \| 'interior' \| 'quartier', fn)` | Suivre la partie |
| `save.get(clé)`, `save.set(clé, valeur)` | Une mémoire gardée avec la sauvegarde |

Un **intérieur** occupe les mêmes coordonnées que son bâtiment. `doors` est une liste de `{out: {x, z, a}, in: {x, z, a}, enter, leave}`. `push(p)` sort le point `p` des murs et des meubles. `dry: [x0, z0, x1, z1]` empêche la neige d'y tomber.

Un **type d'étape** reçoit l'étape telle qu'écrite et un contexte `c` : `c.data` pour ses notes, `c.done()` pour la réussir, `c.fail(raison)` pour rater la mission. `tests/packs/demo` en montre un, avec presque tout le reste.

## `view.js`

```js
export default {
  ground(api) { api.fill('grass', points) },             // sous la rue
  overlay(api) { api.line('paint', points, 0.12) },      // sur la rue
  scene(api) {
    const boites = new api.Boxes()
    boites.add(10, 1, -40, 2, 2, 2, 0xc4201c)            // x, y, z, largeur, hauteur, profondeur, couleur
    api.scene.add(boites.mesh())
    return image => {}                                   // facultatif, à chaque image
  },
  facades: () => ({ brique: { wall: (n, u, v, L) => [[0, L, 0, 0xa5583f]] } })
}
```

- Les sols : `grass`, `wood`, `dirt`, `asphalt`, `concrete`, `brick`, `water`, `paint`.
- `scene` reçoit `THREE`, `scene`, `Boxes`, `plate` (panneaux dessinés), `surface` (matériaux qui suivent la nuit et la neige) et `env`. La fonction rendue reçoit `{dt, clock, hour, player, walker, interior}`.
- `facades` habille des bâtiments. `retouches.json` dit lesquels : `"way/123": { "modele": "cafe-duluth/brique" }`. `wall` rend des tronçons `[de, à, variante, couleur]` ; `glsl` les dessine, `mansard` et `details` ajoutent du volume. Le GLSL se compile avec celui de toute la ville : une erreur y efface les murs de tout le monde, mais `npm run image` la trouve.

## Quand un pack se trompe

Un pack qui lance une erreur est désactivé et le jeu continue. Ce qu'il ajoutait à la ville est retiré d'un bloc. Une mission mal écrite est laissée de côté, les autres du pack restent. Le menu (M), onglet Réglages, dit pourquoi, et permet de couper un pack.

La sauvegarde garde les missions réussies d'un pack absent.

## Packs privés

Un pack peut rester sur ton ordinateur et utiliser la même API. Crée `packs.local.json` à la racine, que git ignore :

```json
{ "packs": ["../mes-packs/chez-moi"] }
```

| Commande | Packs privés |
|---|---|
| `npm run dev` | Oui |
| `npm run build:prive` | Oui : un seul fichier, `prive/montreal-vice-prive.html`, lui aussi ignoré par git |
| `npm run build` | **Jamais** : c'est ce qui va en ligne |

Pour jouer avec ton pack sur le site, au téléphone comme à l'ordinateur, `npm run pack -- ../mes-packs/chez-moi` en fait un seul fichier, `prive/chez-moi.json`. Sur l'écran titre, touche « Ajouter mon pack » et choisis-le. Il reste dans ce navigateur et n'est envoyé nulle part. Le menu M, onglet Réglages, permet de le retirer. N'ajoute que des packs de confiance : leur code s'exécute dans la page.

Avec `npm run dev`, le menu M offre aussi « Sauter là » à côté de chaque mission : tu arrives tout de suite devant le contact.

Un pack privé peut choisir le départ de la partie : `"depart": ["Rue A", "Rue B"]` dans `pack.json`.

## Contrôler

`npm run check -- mon-id` lit les fichiers, installe le pack dans la ville et joue ses missions avec un pilote automatique. Il refuse, entre autres, un carrefour qui n'existe pas, un chrono trop court, un objet sur une chaussée, un accès au réseau ou un import de `src/`. Il cherche des erreurs ; il ne protège pas contre un pack malveillant.

`npm run image -- mon-id` ouvre le jeu dans Chrome, photographie le pack sous quatre angles et signale les erreurs d'affichage. Pour choisir le point de vue : `npm run image -- mon-id 120,-340,1.57`.

Limites : 200 Ko par pack, 2 Mo avec `assets/`, 3 Mo pour un quartier. Les règles sont dans `tools/regles.json`.

## Tester

`npm test` joue du début à la fin chaque mission de `packs/` faite des types d’étapes ci-dessus. Pour charger d'autres packs dans Node : `PACKS=chemin/un,chemin/deux node --test`.
