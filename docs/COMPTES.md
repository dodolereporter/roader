# Comptes : retrouver sa partie de partout

> **N'activez pas encore la connexion.** La corbeille et le retour d'une partie effacée, décrits plus bas, arrivent dans la prochaine version.

On joue toujours sans compte. Se connecter avec Discord, Google ou Apple rattache la partie en cours, pour la reprendre sur un autre appareil. Tant que rien n'est réglé, aucun bouton n'apparaît et le jeu marche comme avant.

Dans toute cette page, remplacez `https://jeu.exemple.fr` par l'adresse de votre jeu.

## 1. L'adresse du jeu, d'abord

Dans Dokploy, ouvrez le service du jeu, puis **Environment**, et ajoutez :

```
ADRESSE_PUBLIQUE=https://jeu.exemple.fr
```

Sans barre à la fin. Gardez `RELAIS=1` : le jeu est derrière un relais (Traefik), et c'est ce qui permet de limiter les essais par personne.

Chaque fournisseur est indépendant : réglez-en un seul, deux ou trois. Après chaque changement, relancez le déploiement. Le journal du serveur indique alors `Comptes : Discord, Google`, ou explique ce qui manque, sans jamais écrire un secret.

**Un secret se colle seulement dans Dokploy.** Jamais dans le dépôt, un message, une capture d'écran ou une conversation avec une IA.

## 2. Discord (environ 5 minutes, gratuit)

1. Ouvrez <https://discord.com/developers/applications> et connectez-vous.
2. **New Application**, donnez le nom du jeu, validez. Ce nom et son image sont ce que verront les joueurs.
3. À gauche, **OAuth2**.
4. Copiez **Client ID** : c'est `DISCORD_ID`.
5. **Reset Secret**, puis copiez le secret : c'est `DISCORD_SECRET`. Il ne s'affiche qu'une fois.
6. Sous **Redirects**, **Add Redirect**, collez exactement, puis enregistrez :

```
https://jeu.exemple.fr/api/compte/retour/discord
```

Il n'y a ni bot à créer, ni portée à cocher : le jeu demande seulement `identify`.

```
DISCORD_ID=…
DISCORD_SECRET=…
```

## 3. Google (environ 10 minutes, gratuit)

1. Ouvrez <https://console.cloud.google.com/> et créez un projet au nom du jeu.
2. Cherchez **Google Auth Platform** et suivez la mise en route : nom du jeu, votre adresse de contact, public **External**.
3. **Clients**, **Create client**, type **Web application**.
4. Sous **Authorized redirect URIs**, collez exactement :

```
https://jeu.exemple.fr/api/compte/retour/google
```

5. **Create**, puis copiez l'identifiant (`GOOGLE_ID`) et le secret (`GOOGLE_SECRET`). Le secret ne s'affiche en entier qu'une fois.
6. Dans **Audience**, publiez l'application (**Publish app**). Tant qu'elle est en test, seules les personnes que vous avez inscrites peuvent se connecter.

Le jeu demande seulement `openid`, qui ne donne ni nom ni courriel. Un changement d'adresse peut mettre de cinq minutes à quelques heures à agir.

```
GOOGLE_ID=…
GOOGLE_SECRET=…
```

## 4. Apple (environ 20 minutes, compte payant)

**À vérifier avant tout : un simple identifiant Apple ne suffit pas.** Il faut être inscrit à l'*Apple Developer Program*, payant (99 dollars par an, prix local à l'inscription). Pour le savoir, ouvrez <https://developer.apple.com/account> : si la partie **Certificates, Identifiers & Profiles** est là, c'est bon. Sinon, laissez Apple éteint, Discord et Google suffisent.

Apple exige aussi une adresse en `https` avec un vrai nom de domaine : impossible à essayer sur `localhost`.

Dans **Certificates, Identifiers & Profiles** :

1. **Identifiers**, **+**, **App IDs**, type **App**. Description : le nom du jeu. Bundle ID : `fr.exemple.jeu`. Cochez **Sign in with Apple**, enregistrez. Apple demande cette application principale même pour un site.
2. **Identifiers**, **+**, **Services IDs**. Identifiant : `fr.exemple.jeu.web`. C'est `APPLE_SERVICE_ID`.
3. Ouvrez ce Services ID, cochez **Sign in with Apple**, **Configure**, choisissez l'application du point 1, puis remplissez :
   - domaine : `jeu.exemple.fr`
   - adresse de retour (*Return URL*) :

```
https://jeu.exemple.fr/api/compte/retour/apple
```

4. **Keys**, **+**, cochez **Sign in with Apple**, **Configure**, choisissez la même application, enregistrez. Notez le **Key ID** (`APPLE_CLE_ID`) et téléchargez le fichier `.p8`. **Il ne se télécharge qu'une fois** : gardez-le en lieu sûr.
5. Le **Team ID**, en haut à droite de la page, est `APPLE_EQUIPE`.
6. Transformez la clé en une seule ligne, sur votre ordinateur, et collez le résultat dans Dokploy :

```
base64 -w0 AuthKey_XXXXXXXXXX.p8
```

```
APPLE_SERVICE_ID=fr.exemple.jeu.web
APPLE_EQUIPE=…
APPLE_CLE_ID=…
APPLE_CLE_PRIVEE=…
```

7. Conseillé : dans l'application du point 1, **Sign in with Apple**, **Configure**, champ *Server-to-Server Notification Endpoint* :

```
https://jeu.exemple.fr/api/compte/avis/apple
```

Apple y prévient le jeu quand quelqu'un lui retire l'accès ou supprime son compte Apple. C'est obligatoire depuis le 1er janvier 2026 pour les développeurs établis en Corée du Sud, facultatif ailleurs.

Le secret à durée limitée qu'Apple demande est fabriqué par le serveur à chaque connexion, valable cinq minutes : rien à renouveler. Si vous changez de clé, mettez la nouvelle avant de retirer l'ancienne ; les anciens comptes marchent toujours, mais Apple ne pourra plus être prévenu de leur suppression tant que la personne ne s'est pas reconnectée.

## Tous les réglages

| Variable | Rôle |
|---|---|
| `ADRESSE_PUBLIQUE` | Adresse du jeu, en `https`. Sans elle, les comptes sont éteints. `http://localhost:…` est accepté pour essayer, sauf par Apple |
| `DISCORD_ID`, `DISCORD_SECRET` | Discord |
| `GOOGLE_ID`, `GOOGLE_SECRET` | Google |
| `APPLE_SERVICE_ID`, `APPLE_EQUIPE`, `APPLE_CLE_ID`, `APPLE_CLE_PRIVEE` | Apple |

## Ce que voit le joueur

- **Première connexion** : la partie du navigateur entre dans le compte, entière.
- **Autre appareil, rien de commencé** : la partie du compte continue.
- **Autre appareil, partie à peine commencée** : au moindre doute, elle est gardée de côté dans le compte et on le lui dit.
- **Autre appareil, partie déjà avancée** : on lui demande laquelle continuer. L'autre reste dans le compte, sous « Parties de côté » (dix au plus en tout). Si le compte est plein, il peut effacer une partie de côté, ou continuer celle du compte et laisser l'autre à ce navigateur.
- **Deux appareils à la fois** : le dernier ouvert prend la main, l'autre affiche pourquoi il s'arrête.
- **Déconnexion** : le navigateur commence une partie neuve ; celle du compte attend.
- **Suppression** : pour garder la partie, le navigateur range d'abord sa nouvelle clé, puis demande. Une coupure au milieu ne la perd pas, et la demande peut être répétée. Si deux appareils s'y mettent ensemble, ou si la page se recharge, le doute garde la partie : seule une demande d'effacer l'efface. La page envoie la liste exacte des parties qu'elle a montrées : si l'une a changé entre-temps sur un autre appareil, rien n'est supprimé. La partie en cours peut redevenir une partie de ce navigateur, ou être effacée. Les parties de côté sont effacées dans les deux cas, et leur nom est écrit avant de confirmer.
- **Corbeille** : une partie effacée quitte le monde aussitôt, et personne n'en voit plus rien. Ses données attendent 30 jours. Se reconnecter par la même connexion, ou garder la clé du navigateur qui l'ouvrait, permet de la récupérer dans Compte, avec son nom, ses véhicules, son carnet et ses messages. Le joueur peut aussi l'effacer pour toujours sans attendre, avec une seconde confirmation. Un seul autre cas mène ici : Apple annonce qu'un compte Apple est supprimé, et plus rien d'autre n'ouvre la partie. Une conversation à deux ne revient pas si l'autre personne a effacé sa partie aussi.
- **Longue absence** : ne pas jouer n'efface jamais une partie commencée, même un an plus tard, même sans connexion liée. Le ménage ne touche que les sessions finies et les parties jamais commencées.
- **Plus aucune connexion** (compte Apple supprimé, par exemple) : l'appareil encore connecté ne peut pas se déconnecter avant d'avoir ajouté une connexion, ou gardé les parties sur ce navigateur.
- **Encore sur ce navigateur** : les autres parties dont ce navigateur tient la clé sont proposées dans Compte, connecté ou non. Une clé refusée par le serveur est mise de côté et réessayée, jamais jetée.

## Sécurité, en bref

- Parcours « authorization code » : le code est échangé par le serveur, jamais par la page. PKCE pour Discord et Google. Apple ne documente pas PKCE : le `nonce` signé dans son jeton joue ce rôle.
- `state` à usage unique, dix minutes, lié au navigateur qui a fait la demande : elle voyage chiffrée dans son cookie, le serveur n'en garde rien que l'on puisse chasser. L'adresse de retour est fixe, et la page finale est toujours l'accueil du jeu.
- Jetons d'identité de Google et Apple : signature RS256, émetteur, destinataire, fin et `nonce` contrôlés avec le module `crypto` de Node, sans dépendance ajoutée.
- Session : 256 bits de hasard dans un cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`. La base n'en garde que l'empreinte. 90 jours, repoussés quand elle sert, un an au plus ; ensuite il faut se reconnecter. Exception : un compte qui n'a plus aucune connexion. Sa session est sa dernière clé, elle reste valable tant que le navigateur garde le cookie, 400 jours après la dernière connexion ou prolongation.
- **Le jeton du navigateur meurt au rattachement**, et la liaison qu'il tenait ouverte se ferme. Il n'ouvre plus rien, même volé avant. Avant le rattachement, en revanche, il est la seule clé de la partie : qui le vole peut la prendre.
- Entrée en jeu : la page échange son cookie contre un billet valable deux minutes et une seule fois. Le cookie ne passe jamais par la liaison de jeu.
- Actions : POST seulement, venues de l'adresse publique exacte. Un autre site du même domaine est refusé.
- Une place dans le monde n'est retenue que pour un voyageur connu, huit secondes, et huit au plus à la fois par adresse. Douze joueurs présents au plus par adresse (`JOUEURS_PAR_ADRESSE`, 0 pour ne pas limiter). Quand le monde est plein, deux places de plus servent à ceux qu'il tient encore : une coupure ne fait pas perdre sa place.
- Le jeu refuse de s'ouvrir dans la page d'un autre site.
- Essais limités par adresse, et par réseau /64 en IPv6. Aucun code, jeton, cookie ni numéro d'utilisateur dans les journaux.

## Ce qui est gardé

| Donnée | Durée |
|---|---|
| Empreinte du numéro chez le fournisseur, date | jusqu'au retrait ou à la suppression |
| Jeton de rappel d'Apple, chiffré avec votre clé Apple | pareil ; il sert seulement à prévenir Apple de la suppression |
| Empreinte des cookies, dates | 90 jours sans usage, un an au plus ; tant que le compte existe s'il n'a plus aucune connexion |
| Partie effacée, à la corbeille | 30 jours, ou effacée tout de suite à la demande |
| Empreinte des connexions qui ouvraient cette partie, faite avec un secret du serveur (HMAC) | disparaît avec elle |
| Nom, courriel, photo, amis chez le fournisseur | jamais demandés |

Une partie effacée perd aussitôt, aux yeux de tous, nom, apparence, carnet, amis, position, numéro, messages et photos. Le nom est aussi retiré des objets signés, même cédés ou signés sous un ancien nom, des mots laissés sous un essuie-glace, du bac et du carnet des autres. Ses véhicules quittent la carte, sauf ceux où quelqu'un d'autre a des affaires. Restent, sans nom : ces véhicules, les objets posés dans le monde, et le journal des échanges, qui n'a que des numéros. Restent aussi le nom donné à un véhicule cédé depuis, et ce que d'autres ont écrit eux-mêmes. Une signature d'avant la version du 28 décembre 2026, faite sous un ancien nom sur un objet cédé, ne peut pas être reconnue. Un signalement garde sa durée de 180 jours. Les copies de sauvegarde que vous faites gardent l'ancien état jusqu'à leur suppression.

## Le secret de la corbeille

Il sert à reconnaître une connexion sans garder de quoi la deviner. Rien à faire : le serveur en tire un au premier démarrage et le range dans `secret-corbeille`, à côté des données. Pour le tenir hors du volume, réglez `SECRET_CORBEILLE` dans Dokploy, avec le résultat de `openssl rand -base64 32`.

S'il change ou se perd, les parties à la corbeille ne se récupèrent plus par connexion. La clé du navigateur les rend toujours, et rien d'autre n'est touché.

## Panne ou doute

- **`redirect_uri` refusé** : l'adresse déclarée chez le fournisseur doit être identique, au caractère près.
- **Pas de bouton** : le journal du serveur dit quelle variable manque.
- **Tout le monde est limité ensemble** : `RELAIS=1` manque. Si un CDN (Cloudflare, par exemple) est placé devant Traefik, le jeu voit l'adresse du CDN à la place de celle des joueurs : réglez `RELAIS=2`, ou `JOUEURS_PAR_ADRESSE=0` pour ne plus limiter.
- **Un secret a fui** : fabriquez-en un nouveau chez le fournisseur et remplacez-le dans Dokploy. Les joueurs restent connectés.
- **Retirer un fournisseur** : videz ses variables. Ceux qui n'avaient que lui ne pourront plus entrer une fois leur session finie, prévenez-les avant.
