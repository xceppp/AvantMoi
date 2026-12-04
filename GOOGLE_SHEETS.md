# Connecter AvantMoi à Google Sheet

Tout ce qui se passe dans l’app (clients, coiffeurs, tickets, ajouts/suppressions, journal) est synchronisé vers une Google Sheet.

**URL déjà intégrée dans l’app :**  
https://script.google.com/macros/s/AKfycbyskU-hZGXwEm_ZujFbZEPQo23rpOpZk5P-O8zkx4HwQHHem7Uvca3frGbp1L4CLYTN/exec

À l’ouverture de `/admin`, l’app se connecte et synchronise automatiquement.

## Onglets créés automatiquement

| Onglet | Contenu |
| --- | --- |
| **Clients** | Comptes (clients, admin, coiffeurs) |
| **Barbers** | Équipe et statut |
| **Tickets** | File / historique tickets |
| **ActivityLog** | Journal de chaque action |

## Étapes

1. Créez une **Google Sheet** vide sur votre compte Google.
2. Menu **Extensions → Apps Script**.
3. Effacez le code par défaut et collez le contenu de  
   [`google-apps-script/Code.gs`](./google-apps-script/Code.gs).
4. Enregistrez le projet (ex. `AvantMoi Sheet API`).
5. **Déployer → Nouvelle deployment**  
   - Type : **Application Web**  
   - Exécuter en tant que : **Moi**  
   - Qui peut y accéder : **Tout le monde**  
6. Copiez l’URL qui se termine par `/exec`.
7. Dans AvantMoi, ouvrez **`/admin`** → section **Google Sheet** → collez l’URL → **Enregistrer & tester**.
8. Cliquez **Sync maintenant** pour pousser l’état actuel.

## Option déploiement (Vercel / Netlify)

Vous pouvez aussi fixer l’URL au build :

```bash
VITE_GOOGLE_SHEETS_URL=https://script.google.com/macros/s/XXXX/exec
```

L’URL saisie dans l’admin (localStorage) reste prioritaire sur l’appareil.

## Notes

- L’app reste fluide en local ; la Sheet est le **registre cloud**.
- Chaque action métier déclenche une sync (upsert + ligne ActivityLog).
- Si l’URL n’est pas configurée, l’app fonctionne quand même (sans sync).
