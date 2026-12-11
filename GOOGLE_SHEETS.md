# Connecter AvantMoi à Google Sheet

La file d’attente vit sur le serveur AvantMoi. Après chaque action enregistrée (place prise en ligne, inscription ou arrivée à la borne, appel, début, fin, absence, réglages du gérant…), le serveur envoie une copie des lignes modifiées vers une Google Sheet. La Sheet est un registre de consultation : si elle est indisponible, la file continue de fonctionner.

**URL déjà intégrée :**
https://script.google.com/macros/s/AKfycbyskU-hZGXwEm_ZujFbZEPQo23rpOpZk5P-O8zkx4HwQHHem7Uvca3frGbp1L4CLYTN/exec

## Onglets

| Onglet | Écrit par | Contenu |
| --- | --- | --- |
| **Salons** | serveur | Catégorie, adresse, horaires, capacité, expiration, espace client (`/clientm` hommes, `/clientf` femmes), lien de la borne |
| **Prestations** | serveur | Services de chaque salon : prix, durée, sans RDV / sur RDV |
| **Equipe** | serveur | Gérants et personnel, services qualifiés, statut |
| **Passages** | serveur | Un ticket par ligne : réf. (A12), client, service, source (En ligne / Borne / Équipe), présent, heures d’arrivée / appel / début / fin, attente réelle, espace client, nom affiché à la borne |
| **File en direct** | serveur | Le classement de l’écran de la borne, salon par salon : Au fauteuil, puis 1, 2, 3…, puis En chemin ; prénom + initiale, service, coiffeur, attente estimée. Réécrit à chaque mouvement |
| **Avis** | serveur | Retours clients après la coupe |
| **Clients** | téléphone du client | Comptes clients et points de fidélité |
| **Redemptions** | téléphone du client | Récompenses utilisées |
| **Journal** | les deux | Une ligne par action, avec qui l’a faite |

Les codes privés d’arrivée et les clés de borne ne sont jamais envoyés.
Les anciens onglets (Barbers, Tickets, Services, Feedbacks, ActivityLog) ne sont plus alimentés.
Les nouvelles colonnes sont ajoutées en fin de tableau : les lignes existantes restent alignées.

## Mettre à jour le script (obligatoire après cette version)

1. Ouvrez la Google Sheet → **Extensions → Apps Script**.
2. Remplacez tout le code par [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) et enregistrez.
3. **Déployer → Gérer les déploiements →** crayon → **Version : Nouvelle version → Déployer**.
   Gardez « Exécuter en tant que : Moi » et « Qui peut accéder : Tout le monde ».
   L’URL `/exec` ne change pas.

## Nouvelle Sheet (première installation)

Mêmes étapes sur une Sheet vide, avec **Déployer → Nouveau déploiement → Application Web**, puis indiquez l’URL `/exec` au serveur :

```bash
AVANTMOI_SHEETS_URL=https://script.google.com/macros/s/XXXX/exec   # copie de la file (serveur)
VITE_GOOGLE_SHEETS_URL=https://script.google.com/macros/s/XXXX/exec # comptes clients (téléphones)
```

`AVANTMOI_SHEETS_URL=off` coupe la copie côté serveur. La démonstration `/demo` n’écrit jamais dans la Sheet.
