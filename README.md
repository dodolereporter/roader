# ROADER

Jeu de voyage automobile à plusieurs, en 3D et à la première personne, dans le navigateur. On hérite d'un fourgon fatigué, on le retape, on y accroche des remorques et on prend la route avec des amis.

Pour les commandes et ce qu'on peut faire, voir [docs/JOUER.md](docs/JOUER.md). L'avancement est dans [ROADMAP.md](ROADMAP.md).

## Installer

Il faut [mise](https://mise.jdx.dev), qui fournit les versions exactes de Node et de pnpm notées dans `mise.toml`.

```sh
mise trust
mise install
mise exec -- pnpm install
```

Si mise est activé dans votre terminal, `pnpm` suffit : le préfixe `mise exec --` devient inutile.

## Lancer

```sh
mise exec -- pnpm dev
```

- Le jeu : <http://localhost:5173>
- Le serveur : port 2567. Son état se lit sur <http://localhost:2567/api/etat>.

Pour une partie qui dure, compilez le client. Le serveur sert alors le jeu et le réseau sur un seul port :

```sh
mise exec -- pnpm build
mise exec -- pnpm start
```

Le jeu est alors sur <http://localhost:2567>. `Ctrl+C` enregistre avant d'arrêter.

## Mettre en ligne avec Docker ou Dokploy

Le `docker-compose.yml` construit le jeu et lance le serveur, qui sert la page, l'API et les parties en ligne sur un seul port interne, 2567. Aucun port n'est publié sur la machine.

Dans Dokploy : créez un service Compose sur ce dépôt, puis ajoutez un domaine vers le service `roader`, port `2567`, avec HTTPS. Traefik transmet les WebSockets sans réglage.

- La partie est gardée dans le volume `donnees` : ne le supprimez pas. Gardez un seul exemplaire du service, car un seul serveur peut utiliser une partie.
- Variables facultatives : `JOUEURS_MAX`, `RELAIS` (1 derrière Traefik, 2 s'il y a aussi un autre relais devant), `CIEL_FIXE`, `VOL` et `RECOLTE` (1 allume la récolte et le voile de la carte ; absente, tout cela est coupé).
- Se connecter avec Discord, Google ou Apple pour reprendre sa partie de partout, facultatif : [docs/COMPTES.md](docs/COMPTES.md).
- Prévoyez au moins 2 Go de mémoire libre pour le jeu, et davantage pendant la construction.

## Sauvegarde

**Sans rien installer**, le monde est enregistré dans `data/` par PGlite, un PostgreSQL embarqué. Copier ce dossier, serveur arrêté, suffit à le sauvegarder.

**Avec PostgreSQL**, créez une base vide puis indiquez son adresse dans un fichier `.env` à la racine :

```sh
DATABASE_URL=postgres://utilisateur:motdepasse@localhost:5432/roader
```

Les tables se créent au démarrage depuis `db/migrations`. Un seul serveur peut utiliser une base à la fois. Passer de l'un à l'autre ne transfère pas la partie.

Autres variables, toutes facultatives :

| Variable | Rôle | Par défaut |
|---|---|---|
| `PORT` | Port du serveur | `2567` |
| `HOTE` | Adresse d'écoute | `0.0.0.0` |
| `DOSSIER_DONNEES` | Dossier de la sauvegarde PGlite | `data` |
| `RECOLTE` | `1` : récolte et voile de la carte allumés | coupés |
| `JOUEURS_MAX` | Joueurs connectés en même temps | `24` |
| `JOUEURS_PAR_ADRESSE` | Joueurs présents en même temps par adresse, `0` : sans limite. Sans effet si tout le monde arrive d'une même adresse privée, donc si `RELAIS` manque | `12` |
| `PROFILS_PAR_MINUTE` | Nouveaux profils par adresse et par minute | `30` |
| `RELAIS` | Nombre de relais HTTP placés devant le serveur | aucun |
| `SECRET_CORBEILLE` | Marque les connexions des parties effacées, 32 caractères au moins | tiré une fois, dans `DOSSIER_DONNEES` |
| `ADRESSE_PUBLIQUE` | Adresse du jeu en https, exigée pour les comptes : [docs/COMPTES.md](docs/COMPTES.md) | aucune |
| `ROADER_SERVEUR` | Serveur visé par le client en développement | `http://localhost:2567` |

## Jouer à deux sur le même ordinateur

1. Ouvrez le jeu, puis Menu, Inviter, Copier le lien.
2. Ouvrez ce lien dans un autre navigateur ou une fenêtre privée. Deux onglets du même navigateur partagent le même profil, donc le même joueur.

## Jouer sur un téléphone

1. Reliez le téléphone et l'ordinateur au même réseau.
2. Au démarrage, le terminal affiche les adresses réseau. En développement, prenez celle de Vite (port 5173) ; après `pnpm build`, celle du serveur (port 2567).
3. Ouvrez cette adresse sur l'ordinateur aussi avant d'inviter : le lien et son QR code reprennent l'adresse de la page. Un lien en `localhost` ne marche que sur l'ordinateur.

Si rien ne s'affiche, le pare-feu bloque sans doute le port. En HTTP simple, certains navigateurs refusent la copie automatique et le partage : le lien reste sélectionnable à la main.

Pour jouer hors du réseau local, placez le serveur derrière un relais HTTPS qui laisse passer les WebSockets, et réglez `RELAIS=1`.

## Vérifier

```sh
mise exec -- pnpm typecheck
mise exec -- pnpm test
mise exec -- pnpm e2e
```

`pnpm e2e` compile le jeu, lance un vrai serveur sur une base temporaire (port 2580) et joue la première soirée avec deux navigateurs, puis le début au doigt sur un téléphone émulé. Il demande une carte graphique. `ROADER_VOIR=1` ouvre les fenêtres, `ROADER_SANS_BUILD=1` saute la compilation.

L'interface se vérifie sans serveur, avec un état inventé :

```sh
cd apps/client
mise exec -- pnpm exec vite --port 5187
```

Ouvrez ensuite <http://localhost:5187/essai-interface.html?panel=garage>. Paramètres utiles : `panel=` (`menu`, `carte`, `carnet`, `garage`, `vestiaire`, `troc`, `consigne`, `radio`, `reglages`, `inviter`), `mode=` (`volant`, `passager`, `pied`, `bord`), `touch`, `troc`, `recu`. Vite n'accepte qu'un serveur de développement à la fois par projet : arrêtez `pnpm dev` avant. Cette page n'entre pas dans la version compilée.

## Organisation

| Dossier | Contenu |
|---|---|
| `apps/client` | Rendu Babylon.js, boucle de jeu, interface React (`src/ui`) |
| `apps/server` | Monde persistant, règles, réseau Colyseus |
| `packages/content` | Véhicules, objets, tenues et leurs règles |
| `packages/protocol` | Messages entre client et serveur |
| `packages/world` | Relief, routes, lieux |
| `packages/physics` | Conduite et marche, partagées par le client et le serveur |
| `docs` | Contrats entre modules, références visuelles |

Routes : `mise exec -- pnpm exec tsx scripts/bake-world.ts` les recalcule après un changement de tracé.

## Droits

Les modèles de Sherlock (`apps/client/public/models/sherlock`) sont l'œuvre de l'auteur du projet, tous droits réservés. Les polices Noto Sans et Noto Serif, embarquées dans `apps/client/src/ui/fonts`, sont sous licence SIL OFL 1.1, jointe au dossier.

Le reste du code est sous licence MIT (`LICENSE`). Les ressources extérieures gardent la leur : la plupart sont en CC0, mais une partie des vêtements est en CC-BY et leurs auteurs doivent être cités. Les listes complètes sont dans [assets/LICENCES.md](assets/LICENCES.md), [assets/LICENCES-HUMAINS.md](assets/LICENCES-HUMAINS.md) et `assets/sons/sources.json`.
