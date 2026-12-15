# Infinidle

Jeu de devinettes en mode **infini**, inspiré de LoLdle et Wordle : on choisit un univers, puis une catégorie, on propose des noms, et chaque attribut passe au vert (exact), orange (partiel) ou rouge (faux), avec une flèche ▲ ▼ pour les nombres. Dès qu'on trouve, une nouvelle partie démarre. Trois difficultés par catégorie : **Facile** (les 20 % les plus connus), **Normal** (les 50 %), **Expert** (tout). L'autocomplétion propose toujours toute la base, et accepte les alias (nom anglais, japonais, surnoms).

Projet de fan **non officiel**, sans lien avec les ayants droit. Aucune image officielle.

## Lancer le jeu

Site 100 % statique (HTML/JS/CSS vanilla, aucune étape de build), dans `public/`.

```powershell
npm install        # une seule fois (seulement pour les tests)
npm run dev        # http://127.0.0.1:4173 ; n'ouvre aucun navigateur
```

Pour déployer : publier le dossier `public/` tel quel (GitHub Pages, Netlify, Vercel…).

## Les données

Aucune donnée n'est dans le code : le jeu charge `public/data/manifest.json`, puis, à la demande, `public/data/<univers>/<catégorie>.json`.

Format d'une catégorie :

```json
{ "label": "Pokémon", "updated": "2026-12-15",
  "cols":    [{ "key": "types", "label": "Types", "type": "multi" }, { "key": "gen", "label": "Génération", "type": "num" }],
  "sources": [{ "name": "PokéAPI", "url": "https://github.com/PokeAPI/pokeapi" }],
  "entries": [{ "n": "Pikachu", "aliases": ["Pikachu", "ピカチュウ"], "pop": 0.97, "v": [["Électrik"], 1] }] }
```

* `type` : `eq` (texte), `multi` (liste, orange si au moins une valeur commune), `num` (nombre, flèches).
* `groups` (optionnel, par colonne) : valeur → groupe ; deux valeurs du même groupe donnent **orange** (même continent, même championnat, même famille de poste ou de fruit…).
* `fmt` (optionnel) : mise en forme à l'affichage (`prime`, `credits`, `m`, `kg`, `meur`, `chap`, `cm`).
* `pop` : popularité 0..1 (1 = le plus connu), utilisée seulement pour tirer la cible selon la difficulté.

### Régénérer les données

```powershell
npm run data                 # tout (long : plusieurs minutes, requêtes espacées et mises en cache)
node scripts/update_all.mjs foot pokemon    # seulement certains univers
npm run validate             # doublons, attributs vides, types, libellés, part d'« Inconnu »
```

Univers : `lol`, `valorant`, `mcu`, `onepiece`, `naruto`, `hp`, `foot`, `pokemon`, `mha`. Un script en échec laisse l'ancien JSON en place. Les réponses des API sont mises en cache dans `.cache/` (ignoré par git) ; supprimer ce dossier force un nouveau téléchargement. Les requêtes sont espacées (≥ 400 ms par hôte, 1,5 s pour Wikidata, ~1 s pour les wikis) et le User-Agent est générique.

```
scripts/
  lib/common.mjs        requêtes avec cache et délais, CSV, SPARQL, AniList, infobox Fandom, écriture des JSON
  lib/proto.mjs         couche manuelle issue du prototype (genre, espèce, origine, année pour LoL et Valorant)
  lib/countries.mjs     pays EN -> FR
  universes/*.mjs       un script par univers (football en deux : Transfermarkt, puis Wikidata)
  manual/               petites tables saisies à la main (Ballons d'Or)
  build_manifest.mjs    harmonise les libellés, désambiguïse les doublons, écrit le manifeste
  validate.mjs          contrôle qualité
  update_all.mjs        tout relancer
tests/
  ui.mjs                tests d'interface (Playwright headless : un navigateur, un onglet, tout fermé à la fin)
  spotcheck.mjs         compare des entrées connues avec leurs attributs
```

## Tests

```powershell
npm test                     # interface, tous les univers/catégories, difficulté, mobile 390 px
node tests/spotcheck.mjs     # contrôle d'entrées connues
```

## Sources et licences

| Univers | Source | Licence / remarque |
|---|---|---|
| Football | [Transfermarkt datasets](https://github.com/dcaribou/transfermarkt-datasets), Wikidata | CC0. **Jeu de données gelé au 6 juillet 2026** (le projet source ne se met plus à jour) |
| One Piece | api-onepiece.com, AniList | API publique ; données © leurs auteurs |
| Naruto | Dattebayo API, AniList | API publique (narutodb.xyz n'existe plus) |
| Harry Potter | HP-API, PotterDB, Wikidata | API publiques |
| Pokémon | PokéAPI (dépôt de données) | BSD-3-Clause |
| League of Legends | Data Dragon, wiki officiel LoL, LoL Universe | Données Riot, usage fan ; wiki CC BY-SA |
| Valorant | valorant-api.com | Données Riot, usage fan |
| MCU | Wikidata, MCU Wiki (Fandom) | CC0 / CC BY-SA |
| My Hero Academia | AniList, MHA Wiki (Fandom) | CC BY-SA |
