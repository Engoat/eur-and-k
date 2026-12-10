# Eur and K

Boutique en ligne de maillots de football rétro et actuels : catalogue, fiches, panier, page commande et
administration. Version 2, réécrite de zéro le 10 décembre 2026.

Le paiement en ligne n'est pas branché. La page Commande affiche un message à la place, modifiable dans les
réglages de l'administration.

## Lancer la boutique sur ton PC

Il faut Node.js 24 ou plus récent.

1. Double-clique sur `start.bat`. Il installe les dépendances, compile le site la première fois, puis ouvre
   http://localhost:3000.
2. Pour choisir le mot de passe de l'administration, ouvre un terminal dans ce dossier et lance
   `npm run mot-de-passe` (12 caractères minimum, la saisie reste masquée).
3. L'administration est sur http://localhost:3000/admin.

`start.bat` ne recompile pas le site s'il existe déjà. Après une modification du code, lance `npm run build`.

Pour essayer la boutique avec un catalogue rempli, `npm run demo` ajoute dix maillots dessinés. La commande
ne fait rien si le catalogue contient déjà des maillots, et refuse de tourner en production. Supprime ensuite
ces exemples depuis l'administration.

## Développement

```
npm install
npm run dev        # serveur sur :3000 et site sur http://localhost:5173, rechargés à chaque modification
npm test           # tests du serveur, du panier et des prix
npm run typecheck
```

## Ce qu'il y a dedans

| Dossier | Rôle |
|---|---|
| `server/` | API (Hono) et base SQLite intégrée à Node, sans autre service à installer |
| `shared/` | types, règles de validation et calculs de prix partagés par le site et le serveur |
| `src/` | le site en React : boutique dans `pages/`, administration dans `admin/` |
| `scripts/` | mot de passe admin et maillots d'exemple |
| `tests/` | tests (Vitest) |
| `data/` | base `boutique.db` et dossier `photos/` ; non versionné, **à sauvegarder** |

Les prix sont stockés en centimes entiers. Le serveur recalcule chaque panier à partir de la base : le
navigateur n'envoie que des identifiants de taille et des quantités, jamais de prix.

## Administration

- **Maillots** : ajout, modification, tailles et stock, photos devant, dos et détail, mise en ligne, suppression.
- **Réglages** : bandeau du haut, prix de la livraison et seuil de gratuité, textes de livraison et de retours,
  e-mail et Instagram, message affiché à la place du paiement.

Sécurité : mot de passe haché (scrypt), sessions de 14 jours dans un cookie `HttpOnly` et `SameSite=Strict`,
cinq essais ratés puis quinze minutes d'attente, photos vérifiées par leur contenu (JPEG, PNG ou WebP,
8 Mo maximum), politique de sécurité du contenu stricte. Changer le mot de passe ferme toutes les sessions.

## Mise en ligne

Rien n'est encore hébergé. Le serveur tourne sur tout hébergement qui fait tourner Node 24 avec un disque
persistant pour `data/` (un petit VPS par exemple). Sur la machine :

```
npm ci
npm run build
NODE_ENV=production npm start
```

Copie `boutique.env.example` en `boutique.env` pour régler le port et le dossier des données. Mets un HTTPS
devant (le cookie de session exige HTTPS en production, sauf sur localhost).

## Paiement

Pas encore de paiement. Pour l'ajouter plus tard, il faudra :

1. un compte professionnel chez le prestataire choisi, avec ses clés de test puis de production ;
2. une table des commandes, créée au moment du paiement avec le total recalculé par le serveur ;
3. la validation du paiement côté serveur auprès du prestataire avant de confirmer une commande et de
   retirer le stock ;
4. une page « Commandes » dans l'administration.
