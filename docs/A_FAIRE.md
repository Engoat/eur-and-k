# Eur and K : ce qui reste à faire

Mis à jour le 2026-12-10. La version 2 tourne en local : catalogue, panier, administration, 21 tests.
Le paiement est fermé, avec le message « paiement indisponible », modifiable depuis l'administration.

## Décisions qui reviennent à Enzo

- [ ] **Hébergement** : choisir où mettre la boutique. Il faut Node 24, un disque persistant pour
      `data/` et du HTTPS (un petit VPS par exemple, voir « Mise en ligne » dans le README).
- [ ] **Paiement** : ouvrir un compte professionnel chez un prestataire (PayPal ou autre). Rien ne peut
      être encaissé sans ce compte.
- [ ] **Catalogue réel** : remplacer les maillots d'exemple par les vrais, avec leurs photos, prix et
      stocks, depuis l'administration.

## Développement, une fois le prestataire choisi

- [ ] Table des commandes, créée au paiement avec le total recalculé par le serveur.
- [ ] Validation du paiement côté serveur auprès du prestataire avant de confirmer une commande et de
      retirer le stock. Tester d'abord avec les clés de test du prestataire.
- [ ] Page « Commandes » dans l'administration.
- [ ] Mentions légales, conditions générales de vente et politique de retour, obligatoires pour vendre.

## Mise en ligne

- [ ] Déployer (`npm ci`, `npm run build`, `NODE_ENV=production npm start`) avec `boutique.env`.
- [ ] Sauvegarde régulière du dossier `data/` (base SQLite et photos).
- [ ] Ajouter le lien de la boutique en ligne sur le portfolio (engoat.github.io).

`.project-config.json` contient les identifiants de l'ancienne base. Il ne doit jamais être commité ni
affiché.
