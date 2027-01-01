# Licences des données

Le code, les missions et les décors originaux sont sous [MIT-0](LICENSE). Les données ci-dessous gardent leur propre licence, qui l'emporte sur MIT-0.

| Données | Source | Licence | Ce qu'elle demande |
|---|---|---|---|
| Rues, bâtiments, enseignes, réseau cyclable, voie ferrée : `rues.json` et `decor.json` de chaque dossier de `quartiers/` | © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Citer la source ; partager une base modifiée sous la même licence |
| Positions tirées d'OpenStreetMap dans `src/jeu/gas.js`, `src/jeu/metro.js`, `ville/ville.json`, `ville/metro.json` et `ville/horizon.json` | Idem | ODbL 1.0 | Idem |
| Arbres publics, dans les `decor.json` | [Ville de Montréal](https://donnees.montreal.ca/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) | Citer la source |
| Découpage en quartiers de référence : `ville/decoupage.json`, et `limites` dans les `rues.json` | [Ville de Montréal](https://donnees.montreal.ca/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) | Citer la source |
| Bâtiments absents d'OpenStreetMap à Laval et à Longueuil, dans leurs `decor.json` | [Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), Microsoft | ODbL 1.0 | Idem |
| Secteurs de Laval et de Longueuil, dans les mêmes fichiers | © les contributeurs d'OpenStreetMap | ODbL 1.0 | Idem |

`tools/quartier.mjs` et `tools/decoupage.mjs` ont simplifié, tourné et compacté ces données.

Les polices (Barlow, Barlow Condensed, Racing Sans One, Yellowtail) et Three.js sont installés par npm sous leurs licences respectives.

La chanson de la station Vice 514 et les musiques des monuments, dans `music/`, ont été générées par IA avec [ACE Music v1 Flash](https://github.com/ACE-Music/ACE-Music-V1-Flash), à partir de paroles originales. La licence du modèle ne revendique aucun droit sur les chansons.

Les noms de commerces et de marques servent de repères géographiques. Ils appartiennent à leurs propriétaires, et les licences ci-dessus n'accordent aucun droit sur eux.
