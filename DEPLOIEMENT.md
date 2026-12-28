* [ ] 

# Mise en ligne

La base est intégrée (SQLite, `data/bin.db`). Il faut un hébergement avec serveur continu et **disque persistant** (Vercel et Netlify ne conviennent pas tels quels).

## Première mise en ligne (exemple Railway)

1. [ ] Mettre le dossier dans un dépôt GitHub **privé**.
2. [ ] Railway : nouveau projet à partir de ce dépôt (le `Dockerfile` est détecté).
3. [ ] Ajouter un volume, chemin de montage `/app/data`, **avant toute saisie**.
4. [ ] Variable `SETUP_KEY` : une longue phrase secrète.
5. [ ] Générer le domaine (HTTPS) et créer le compte du Président-Fondateur avec la clé.

## Mise à jour d’un site déjà en ligne

1. [ ] Sauvegarder le volume.
2. [ ] Vérifier en local : `npm ci && npm run build && npm test`.
3. [ ] Envoyer le nouveau code dans le dépôt. Garder le même volume. La base se met à niveau au démarrage.
    Les anciennes variables SMTP peuvent être supprimées.
