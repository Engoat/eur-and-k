# Décisions de la version 2

**D-001. Repartir de zéro.** L'ancienne version (Express, tRPC, MySQL hébergé, plus de 40 composants
d'interface génériques) a été retirée du dossier. Elle reste dans l'historique git (commit `102c587`), et
ses notes de travail (`ideas.md`, `todo.md`, guides) sont dans `../_ancien_hors_git/`.

**D-002. SQLite intégré à Node plutôt qu'une base hébergée.** Pour un catalogue de quelques centaines de
maillots, un fichier suffit, ne coûte rien et se sauvegarde en le copiant. La base MySQL distante de
l'ancienne version n'est plus utilisée ; ses identifiants restent dans `.project-config.json`, ignoré par git.

**D-003. Paiement fermé.** Pas de compte PayPal. La page Commande montre le récapitulatif vérifié par le
serveur et un message réglable. Aucune commande n'est enregistrée tant que le paiement n'existe pas.

**D-004. Un seul administrateur, un mot de passe.** Pas de comptes clients ni de comptes multiples : le
mot de passe se choisit en ligne de commande sur la machine du serveur, jamais depuis le site.

**D-005. Fichier d'environnement `boutique.env`.** Le serveur ne lit pas `.env`, qui contient les réglages
de l'ancienne version.

**D-006. Identité visuelle.** Bleu marine `#0A326F` et bleu action `#1262C4` du logo, bleu ciel et blanc.
Archivo, en italique large et très gras pour les titres comme dans le logo, en romain pour le reste.
Élément signature : les tailles dessinées comme des étiquettes de col tissées. Le brique `#B8321A` ne
sert qu'aux réductions, aux stocks faibles et aux erreurs.

**D-007. Logo redessiné en SVG.** Le `signature.png` fourni avait un damier de transparence incrusté dans
l'image. Le logo du site reprend sa composition (maillot à col, nom en italique, cadre marine) en SVG net à
toutes les tailles.

**D-008. Filtres dans l'adresse.** Collection, type d'équipe, pays, taille, tri et recherche sont dans
l'URL : le bouton retour marche et une recherche se partage.

**D-009. Stock faible.** La fiche signale « Dernière pièce » ou « Plus que 2 pièces » dans la taille
choisie. Le panier plafonne chaque ligne au stock réel et le dit.
