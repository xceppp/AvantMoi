# AvantMoi

Application mobile web pour salons multi-coiffeurs — Amine Boutahar & Yassine Mahmoudi  
Master Marketing Digital et Stratégie E-commerce · Université Moulay Ismaïl, Meknès.

## Routes

| URL | Espace |
| --- | --- |
| `/client` | Client |
| `/admin` | Gérant / admin salon |
| `/barber1` | Coiffeur |

`/` redirige vers `/client`.

## Comptes salon initiaux

| Rôle | Numéro | Route |
| --- | --- | --- |
| Admin (Amine Boutahar) | `06 11 22 33 44` | `/admin` |
| Coiffeur Yassine | `06 22 33 44 55` | `/barber1` |
| Coiffeur Karim | `06 33 44 55 66` | `/barber1` |
| Client | tout nouveau numéro | `/client` |

Départ : file vide, coiffeurs disponibles.

## Lancer / déployer

```bash
npm install
npm run dev
npm run build
npm run preview
```

SPA ready : `public/_redirects` (Netlify) + `vercel.json`.

## Google Sheet (registre)

Voir [GOOGLE_SHEETS.md](./GOOGLE_SHEETS.md).  
Dans `/admin` → collez l’URL Web App → chaque action est listée (Clients, Barbers, Tickets, ActivityLog).
