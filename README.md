# Portail d’Accès de BIN

## Lancer en local (Node.js 22.13 ou plus récent)
    npm ci
    npm run build
    npm start
Ouvrir http://localhost:3000 . Au premier lancement, créer le compte du Président-Fondateur.

## Fonctionnement
- Seul le Président-Fondateur crée les comptes et donne les accès (Administration). Un pôle sans accès affiche un cadenas.
- Tableau de bord : visible par tous, sans aucune donnée financière. Les « Informations clés » se publient dans Direction Générale > Informations à tous.
- Projets : consultables par tous les comptes ; ajout et suppression selon les droits.
- Mon compte : lecture seule. Le Président-Fondateur change les mots de passe dans Administration (y compris le sien).
- Finance : « Dépenses à payer » (facture obligatoire). Statut « Payé » : la dépense est déduite de la réserve.
  Réserve = recettes encaissées − dépenses payées + ajustements. Ne pas saisir une même dépense aussi dans « Ressources et opérations ».
- Tableaux : colonnes libres (texte, nombre, montant, date, fichier), dans chaque pôle. Le type d’une colonne existante ne change pas.
- Notifications dans le portail (actualisées toutes les 30 secondes). Aucun e-mail n’est envoyé.
- Fichiers : 25 Mo (200 Mo pour les projets).

## Ajouter des fonctionnalités sans casser le site
1. Nouvelle rubrique : une entrée dans `KINDS` (`lib/schema.ts`). Menu, formulaire, liste, export et droits suivent.
2. Nouveau libellé d’interface : sa traduction dans `lib/i18n.ts`.
3. Changement de la base : ajouter une migration à la FIN de `MIGRATIONS` (`lib/db.ts`), ne jamais modifier les anciennes.
4. Ne pas renommer les clés (`KINDS`, champs, valeurs de listes) : les données enregistrées les utilisent.
5. Avant toute mise en ligne : sauvegarder `data/`, puis `npm run build && npm test`. Ne déployer que si tout passe.

## Sauvegarde
Arrêter l’application et copier le dossier `data/`.

## Mise en ligne
Voir `DEPLOIEMENT.md`.
