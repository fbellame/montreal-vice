# Les quartiers

Chaque quartier est un dossier. Ses rues, ses bâtiments et ses arbres viennent de données ouvertes ; les corrections se font à la main, dans un fichier à part.

```
ville/
  ville.json        repère commun, date des données, départ, métro
  decoupage.json    les 91 secteurs de Montréal, puis ceux de Laval et de Longueuil
  horizon.json      généré : relief de la montagne, tours vues de loin
quartiers/<id>/
  pack.json         nom, secteurs, auteurs
  rues.json         généré : rues, ruelles, parcs, pistes, voies ferrées, feux, BIXI, autobus
  decor.json        généré : bâtiments, enseignes, arbres
  retouches.json    corrections à la main, jamais écrasées
```

Ne modifie jamais `rues.json` ni `decor.json` : la prochaine génération effacerait tes changements.

## Ajouter un quartier

1. Choisis un ou plusieurs secteurs libres, voisins d'un quartier existant. Leurs noms sont dans `ville/decoupage.json`. Un secteur n'appartient qu'à un seul quartier.
2. Génère le dossier. Les données déjà téléchargées restent dans `.cache/`, donc une commande interrompue reprend où elle en était.
   ```
   npm run quartier -- villeray "Nom du secteur" "Autre secteur"
   ```
3. Dans `pack.json`, corrige `nom` (celui qui s'affiche dans le jeu) et `auteurs`, puis offre un ou deux départs à l'écran titre : `"departs": [{ "nom": "Le marché", "lieu": ["Avenue Shamrock", "Avenue Casgrain"] }]`. Choisis des coins qui donnent envie : c'est la première image du quartier.
4. Lance `npm test`, puis `npm run dev` et traverse la limite dans les deux sens.

Le jeu trouve le dossier tout seul : aucun fichier du moteur ni d'un autre quartier ne change.

## Pourquoi les bords se rejoignent

- **Un seul repère.** Toutes les positions partent de l'origine et de la rotation de `ville.json`.
- **Un seul propriétaire.** Un bâtiment ou un tronçon de rue appartient au secteur qui contient son milieu.
- **Des carrefours communs.** Ils gardent leur numéro OpenStreetMap. Deux quartiers qui citent le même numéro partagent le carrefour, et leurs rues se raccordent.
- **Hors de l'île.** Pont-Viau, Laval-des-Rapides et le Vieux-Longueuil (coupé au chemin de Chambly) suivent les limites d'OpenStreetMap. La liste est dans `tools/decoupage.mjs`. Là où OpenStreetMap n'a pas de maison, le générateur ajoute les empreintes aériennes de Microsoft, avec un étage estimé.
- **Les arbres absents.** Westmount, Hampstead, Côte-Saint-Luc, Montréal-Ouest, Mont-Royal, Saint-Laurent, Laval et Longueuil ne sont pas dans l'inventaire public de Montréal : le générateur y place des arbres de rue estimés.
- **La même date.** Tous les quartiers lisent OpenStreetMap à la date de `ville.json`. Pour la changer, il faut régénérer tous les quartiers. Les arbres viennent de l'inventaire municipal, qui n'est pas daté.
- **La lisière.** Chaque quartier garde aussi ce qui se voit jusqu'à 170 m après sa limite, classé par secteur voisin. Le jeu l'ignore dès que ce voisin est installé. Une barrière ferme les rues qui mènent à un quartier absent.

## Retouches

`retouches.json` associe un bâtiment d'OpenStreetMap à ses corrections, sans régénérer la carte :

```json
{
  "way/172578348": {"modele": "school", "etages": 2},
  "way/143422993": {"retirer": true}
}
```

| Champ | Effet |
| --- | --- |
| `retirer` | Le bâtiment disparaît |
| `etages` | Nombre d'étages |
| `type` | Genre : 0 habitation, 1 immeuble avec commerce au rez-de-chaussée, 2 lieu de culte, 3 grand bâtiment, 4 cabanon ou garage |
| `facade` | Numéro du côté qui donne sur la rue |
| `coins` | Les coins à garder, par numéro, pour simplifier un contour |
| `couleur` | Couleur du mur, en nombre décimal |
| `modele` | Façade modélisée dans `src/jeu/heroes.js`. À mettre avant de régénérer : le contour garde alors plus de détail |

## Le métro

Un quartier généré n'apporte pas ses stations. Il y a deux façons d'en ajouter.

La plus simple : inscris son nom dans `WANTED`, dans `tools/metro.mjs`, puis lance `node tools/metro.mjs`. L'outil lit les voies et les entrées dans OpenStreetMap, trouve une façade pour chaque porte et écrit `ville/metro.json`, qui ne se modifie pas à la main. `src/jeu/metro-plan.js` en déduit salles, escaliers et couloirs ; ses couleurs sont dans `COATS`.

Pour un plan particulier : les stations se dessinent à la main dans `src/jeu/metro.js` (tracé des lignes dans `lines`, en points de la ville ; salles et portes dans `plan`, avec `a: EAST` pour des quais est-ouest), et leur repère s'ajoute à `ville/ville.json`. Une station dont aucune porte n'est accessible, faute de quartier installé, est ignorée.

## La montagne et les tours

`node tools/horizon.mjs` écrit `ville/horizon.json` à partir de tous les quartiers. Relance-le après avoir ajouté ou régénéré un quartier près du mont Royal ou du centre-ville. Les rues, les bâtiments et l'eau restent au niveau zéro ; le sol monte entre eux, et un bâtiment loin de toute rue reçoit une terrasse. `relief(x, z)`, dans `src/jeu/relief.js`, donne la hauteur du sol.

## Dans le jeu

Les rues de toute la ville se chargent au départ, pour le GPS et la circulation. Les bâtiments et les arbres arrivent à 1 200 m et repartent à 1 800 m. Un module qui accroche quelque chose à un quartier passe par `onArrival` et `onDeparture` (`src/jeu/city.js`).

Pour jouer les tests sans certains quartiers : `SANS=rosemont,petite-patrie node -e "import('./src/jeu/city.js')"`.
