# AvantMoi — Réponse au guide « Projet d’application mobile »

Projet : **AvantMoi**, file d’attente virtuelle pour salons de coiffure multi-coiffeurs  
Binôme : Amine Boutahar & Yassine Mahmoudi  
Master Marketing Digital et Stratégie E-commerce · Université Moulay Ismaïl, Meknès  
Encadrante : Pr SLIMANI Hajar

> Ce document met chaque exigence du guide en face de ce que l’application AvantMoi fait réellement, avec la preuve (écran / capture) et ce qu’il reste à produire.  
> Légende : ✅ couvert par l’app · 🟡 partiellement couvert · ⬜ à produire (hors code ou à développer).  
> Les chiffres marqués **(hypothèse)** sont des hypothèses de travail à valider par l’enquête ; ils ne doivent pas être présentés comme des données observées.

---

## 0. Réponse à la question finale du guide

| Question | Réponse AvantMoi |
| --- | --- |
| **Pourquoi la télécharger ?** | Pour ne plus perdre 30 à 90 min assis au salon : on prend sa place à distance, on voit l’attente estimée en temps réel et on arrive au bon moment. |
| **Pourquoi y revenir ?** | Chaque coupe rapporte 10 points échangeables contre des extras (soin visage, thé, huile de barbe…), le client garde son coiffeur habituel, ses salons favoris et son historique. |
| **Comment crée-t-elle de la valeur ?** | Pour le client : temps gagné. Pour le salon : moins de clients perdus qui repartent devant une salle pleine, file organisée, walk-ins intégrés, avis clients. Pour AvantMoi : abonnement salon + mise en avant sponsorisée (voir §7). |

---

## 1. Les 15 diapositives — correspondance avec AvantMoi

### Diapo 1 — Présentation du projet ✅
- **Nom** : AvantMoi (« passe avant moi » / « ma place m’attend »).
- **Identité visuelle** : logo officiel `logos/logo-avantmoi-official.png` (+ déclinaisons dans `logos/`), écran de démarrage animé (`SplashScreen`).
- **Slogan proposé** : « Votre place vous attend, pas vous. »
- **Résumé en une phrase** : AvantMoi permet de prendre sa place chez le coiffeur depuis son téléphone et d’arriver juste à temps.

### Diapo 2 — Problématique et opportunité ✅
- **Besoin** : se faire couper les cheveux sans rendez-vous, sans attendre sur place.
- **Frustration actuelle** : les barbershops marocains fonctionnent majoritairement sans rendez-vous ; le client ne sait pas combien de personnes attendent, il se déplace, attend ou repart.
- **Pourquoi le mobile** : l’information (attente, tour qui approche) change en continu et doit suivre le client là où il est → seul le smartphone le permet.
- ⬜ Appuyer avec les résultats de l’enquête (§9) et une source sur le taux d’équipement smartphone au Maroc (ANRT, enquête TIC ménages — **à citer**).

### Diapo 3 — Présentation de l’application ✅
Trois espaces dans une seule application web mobile :

| Espace | Route | Fonctionnalités phares |
| --- | --- | --- |
| Client | `/client` | Salons autour de moi (carte), choix de la coupe, choix coiffeur habituel ou « premier libre », ticket en direct avec compte à rebours, points fidélité, historique, avis. |
| Gérant | `/admin` | File d’attente, ajout de walk-ins, équipe, menu & prix, avis & réclamations, synchronisation Google Sheet. |
| Coiffeur | `/barber1` | Sa file éligible, appeler le suivant, démarrer / terminer, **prévenir le client ~10 min avant**. |

Captures : `presentation-shots/01` à `13`.

### Diapo 4 — Étude de marché 🟡
- **Tendances** : digitalisation des services de proximité, habitude du « sans rendez-vous », usage massif de WhatsApp / mobile au Maroc.
- **Cible de départ** : Meknès (salon pilote « Barbershop Atlas »), puis villes universitaires et grandes villes.
- ⬜ Données d’enquête à produire (§9). ⬜ Estimer le potentiel : nombre de salons par ville (l’app récupère déjà les salons réels via OpenStreetMap → peut servir de base de comptage).

### Diapo 5 — Analyse concurrentielle 🟡

| Acteur | Type | Limite | Différenciation AvantMoi |
| --- | --- | --- | --- |
| Appel / WhatsApp au salon | Indirect | Pas d’attente estimée, coiffeur interrompu | Estimation automatique, aucun appel |
| Venir et attendre | Indirect (statu quo) | Temps perdu | Arriver au bon moment |
| Applis de réservation beauté (type Planity, Fresha, Booksy) | Direct | Basées sur le **rendez-vous** à heure fixe, peu adaptées au walk-in marocain | AvantMoi gère la **file sans rendez-vous** + walk-ins dans la même file |
| Pages Instagram / Facebook des salons | Indirect | Vitrine, pas de file | Vitrine + file + fidélité |

⬜ Compléter le benchmark (prix, présence au Maroc) avec sources vérifiées.

### Diapo 6 — Segmentation et ciblage ⬜ (s’appuie sur l’app)
- **Segment prioritaire** : hommes 18–35 ans, urbains, étudiants et jeunes actifs, clients réguliers de barbershop (coupe toutes les 2–4 semaines).
- **Segment B2B** : barbershops de 2 coiffeurs ou plus (l’app est conçue « multi-coiffeurs »).
- **Persona** : *Yassir, 23 ans, étudiant à Meknès*, se fait couper tous les 15 jours chez le même coiffeur, déteste attendre 1 h le samedi, vit sur son téléphone.

### Diapo 7 — Positionnement et valeur ✅
- **Promesse** : « Votre place vous attend, pas vous. »
- **Raisons de préférer AvantMoi** : sans rendez-vous (comme d’habitude), attente estimée honnête (fourchette min–max), alerte avant son tour, garder son coiffeur, points à chaque coupe.
- ⬜ Carte de positionnement : axe « rendez-vous fixe ↔ sans rendez-vous » × « simple vitrine ↔ service complet ».

### Diapo 8 — Expérience utilisateur ✅
Parcours client essentiel (démontrable en direct) :
1. Connexion par numéro de téléphone (création : nom + ville, localisation possible) — `01-client-login.png`
2. Découvrir les salons autour de moi (carte + liste, favoris) — `02-client-discover.png`
3. Choisir la coupe (durée + prix en MAD) — `03`, `04`
4. Comparer : mon coiffeur habituel ou le premier libre — `05-client-compare-waits.png`
5. Ticket en direct : personnes devant, fourchette d’attente, compte à rebours — `06-client-ticket-live.png`
6. Alerte « votre tour approche » envoyée par le coiffeur — `12-barber-notify.png`
7. Coupe terminée → +10 points, avis — `07-client-history.png`

**Irritants identifiés (à assumer à l’oral)** : estimation qui peut varier si une coupe dure plus longtemps ; client absent au moment de son tour (statut « absent » géré) ; pas encore de paiement in-app.

### Diapo 9 — Les cinq spécificités du mobile ✅

| Spécificité | Application concrète dans AvantMoi | Preuve |
| --- | --- | --- |
| **Personnel** | Compte lié au numéro, coiffeur habituel mémorisé, historique de coupes, solde de points, salons favoris. | Profil client, `07-client-history.png` |
| **Permanent** | Le ticket suit le client partout : compte à rebours et estimation mis à jour en continu, il n’a pas besoin d’être au salon. | `06-client-ticket-live.png` |
| **Localisable** | Géolocalisation du client, salons réels autour de lui (OpenStreetMap), carte, ville détectée à l’inscription. | `02-client-discover.png` |
| **Interactif** | Le coiffeur prévient le client ~10 min avant ; le client donne un avis ou une réclamation qui arrive chez le gérant ; note moyenne par coiffeur. | `12-barber-notify.png`, onglet Avis admin |
| **Transactionnel** | Prise de ticket (réservation d’une place), échange de points contre des extras présentés au salon. 🟡 Pas encore de paiement. | Profil → Récompenses |

### Diapo 10 — Business Model 🟡
Voir §7. Résumé : **gratuit pour le client**, revenus côté salons (abonnement mensuel) + mise en avant sponsorisée dans « Salons autour de moi ».

### Diapo 11 — Stratégie d’acquisition ⬜
- **Côté salons (B2B)** : démarchage terrain à Meknès, salon pilote Barbershop Atlas comme cas témoin, 1er mois offert.
- **Côté clients** : QR code « Prenez votre place » sur la vitrine et le miroir de chaque salon partenaire (le salon devient le canal d’acquisition), Instagram / TikTok (avant/après coupes), micro-influenceurs barbers locaux, partenariats associations étudiantes.
- **ASO** : nom + mots-clés « coiffeur », « barber », « file d’attente », « Meknès ».

### Diapo 12 — Stratégie de fidélisation ✅
- **Récompenses** : 10 points par coupe terminée, catalogue d’extras par salon dès 10 points (`src/data/rewards.ts`).
- **Notifications utiles** : alerte avant son tour, notification ciblée par compte.
- **Personnalisation** : coiffeur habituel, favoris, ville.
- **Réactivation** ⬜ : message « Ça fait 3 semaines, votre coiffeur a 5 min d’attente » (piste de développement).

### Diapo 13 — Lancement et communication ⬜
Voir §8 (plan en 3 temps + budget).

### Diapo 14 — KPI ✅ (données disponibles) / ⬜ (tableau à présenter)
Voir §6. Chaque action de l’app est déjà enregistrée dans Google Sheet (onglets Clients, Barbers, Tickets, ActivityLog) → **source de données réelle** pour chaque KPI.

### Diapo 15 — Conclusion et perspectives
- **Forces** : prototype réellement fonctionnel, 3 rôles, données réelles de salons, fidélité intégrée.
- **Limites** : web app (pas encore sur les stores), pas de paiement, un seul salon « en direct » (les autres sont simulés), estimation basée sur des durées moyennes.
- **Pistes** : application native + vraies notifications push, paiement mobile, réactivation automatique, extension multi-villes.
- **Appel à l’action** : « Testez AvantMoi maintenant » (QR code vers le prototype déployé).

---

## 2. Rapport écrit — 6 chapitres

| Chapitre | Question du guide | Ce qu’on utilise d’AvantMoi | À produire |
| --- | --- | --- | --- |
| 1. Concept et opportunité | Quel problème résoudre ? | Diapos 1–3, schéma des 3 espaces, règle de file (`QUEUE_RULE_FR`) | Schéma fonctionnel (client ↔ coiffeur ↔ gérant ↔ Google Sheet) |
| 2. Étude de marché | Existe-t-il une demande ? | Salons réels OpenStreetMap, benchmark §1 diapo 5 | Enquête + résultats, sources, **SWOT** (§5) |
| 3. Stratégie marketing | Quelle cible, quelle valeur ? | Persona, positionnement, parcours | Carte de positionnement, **objectifs SMART** (§4) |
| 4. Mobile et UX | Pourquoi cette expérience mobile ? | Tableau des 5 spécificités, 13 captures, parcours | Section consentement / données (§3) |
| 5. Plan opérationnel | Comment lancer et fidéliser ? | Points, récompenses, notifications | Plan 3 phases + budget (§8) |
| 6. Business Model et KPI | Comment créer et mesurer la valeur ? | Données Google Sheet | **Business Model Canvas** (§7), tableau KPI (§6), risques |

Annexes : questionnaire + résultats, captures d’écran (`presentation-shots/`), lien du prototype, visuels de campagne, planning, budget.

> ⚠️ Le guide indique à la fois « 30 à 50 pages » (page 2) et « 20 à 30 pages » (page 7) : **à confirmer avec la professeure**.

---

## 3. Consentement et protection des données (chapitre 4) 🟡
- **Données collectées** : numéro de téléphone, nom, ville, position (facultative), historique de tickets, avis.
- **Minimisation** : pas d’e-mail, pas de mot de passe, position seulement à la demande (bouton « Localiser ma ville », saisie manuelle possible si refus).
- **Cadre légal** : loi marocaine **09-08** relative à la protection des données personnelles, autorité de contrôle **CNDP**.
- ⬜ À ajouter dans l’app : case de consentement à l’inscription + page « Vos données » (finalité, durée de conservation, droit de suppression).

## 4. Objectifs SMART (hypothèses)
1. Signer **10 salons partenaires à Meknès** dans les 3 mois suivant le lancement.
2. Atteindre **1 000 clients inscrits** à 3 mois.
3. **40 %** des inscrits ayant pris au moins un ticket dans la semaine (activation).
4. **30 %** des clients actifs revenant dans les 30 jours (rétention M1).
5. Note de satisfaction moyenne **≥ 4 / 5** (avis in-app).

## 5. SWOT

| Forces | Faiblesses |
| --- | --- |
| Prototype fonctionnel 3 rôles · adapté au sans-rendez-vous marocain · fidélité intégrée · coût client nul | Dépend de l’adoption par les salons · web app (pas encore sur les stores) · estimation approximative |
| **Opportunités** | **Menaces** |
| Forte pénétration smartphone · peu d’acteurs locaux sur le walk-in · extension à d’autres services (hammam, garage, administrations) | Arrivée d’un acteur international · salons réticents à la technologie · habitude de « juste passer » |

## 6. Tableau des KPI (formule · source · période)

| KPI | Formule | Source dans AvantMoi | Période |
| --- | --- | --- | --- |
| Téléchargements / inscriptions | Nb de comptes client créés | Google Sheet → onglet **Clients** | Hebdomadaire |
| Activation | Clients ayant pris ≥ 1 ticket ÷ inscrits | **Tickets** (source `app`) / **Clients** | 7 jours après inscription |
| Utilisateurs actifs | Clients distincts avec ≥ 1 ticket sur la période | **Tickets** | MAU (mensuel) |
| Conversion | Tickets `completed` ÷ tickets créés | **Tickets** (statuts) | Hebdomadaire |
| Rétention | Clients revenus pour une 2ᵉ coupe ÷ clients M-1 | **Tickets** / historique | 30 jours |
| Satisfaction | Moyenne des avis (bon = 5, mauvais = 2, réclamation = 1) | Avis in-app (`logic/feedback.ts`) | Mensuel |
| Fidélité | Points échangés ÷ points gagnés | Récompenses / profil | Mensuel |
| CAC | Budget acquisition ÷ nouveaux clients | Budget campagne / **Clients** | Par phase |

## 7. Business Model Canvas (proposition)

| Bloc | Contenu |
| --- | --- |
| Segments | Clients de barbershop 18–35 ans ; barbershops multi-coiffeurs |
| Proposition de valeur | Client : temps gagné, transparence, récompenses. Salon : file organisée, moins de clients perdus, avis, fidélisation clé en main |
| Canaux | QR code en salon, réseaux sociaux, démarchage terrain, bouche-à-oreille |
| Relation client | Self-service, notifications, programme de points |
| Revenus | Abonnement salon (hypothèse : Gratuit 1 coiffeur · Pro **149 MAD/mois** · Premium **299 MAD/mois** avec mise en avant) ; mise en avant sponsorisée ; à terme commission sur paiement |
| Ressources clés | Application, données de file, équipe produit |
| Activités clés | Développement, recrutement de salons, animation communauté |
| Partenaires | Salons, influenceurs barbers, marques de soins (récompenses sponsorisées) |
| Coûts | Hébergement (Vercel), développement, marketing, démarchage |

## 8. Plan de lancement en 3 temps + mini-campagne

| Phase | Actions | KPI | Budget (hypothèse) |
| --- | --- | --- | --- |
| **Avant** (M-1) — Préparer | Enquête, landing page, bêta-test avec Barbershop Atlas, communauté Instagram | Réponses enquête, inscriptions bêta, retours tests | 1 000 MAD |
| **Lancement** (M0) — Acquérir | QR codes en salon, pub Instagram/TikTok ciblée Meknès 18–35, 3 micro-influenceurs, partenariat associations étudiantes | Installations, CAC, taux d’activation | 3 000 MAD |
| **Après** (M+1 à M+3) — Fidéliser | Points doublés le 1er mois, messages de réactivation, nouvelles récompenses, itérations selon avis | Rétention, conversion, satisfaction | 1 000 MAD |
| **Total** | | | **5 000 MAD** |

⬜ Visuels de campagne : 1 affiche QR « Prenez votre place sans attendre », 1 story Instagram, 1 post avant/après.

---

## 9. Les 3 productions obligatoires

| Production | État | Ce qu’on remet |
| --- | --- | --- |
| **1. Enquête utilisateurs** | ⬜ | Questionnaire Google Forms (fréquence de coupe, temps d’attente habituel, frustration, intérêt pour une file virtuelle, prix acceptable côté salon) + entretiens avec 3–5 coiffeurs. Remettre méthode, résultats, enseignements. |
| **2. Maquette interactive** | ✅ | **AvantMoi lui-même** : prototype fonctionnel déployé (Vercel), démontrable en direct sur les 3 rôles + 13 captures haute résolution. Dépasse l’exigence « au moins un parcours ». |
| **3. Mini-campagne** | ⬜ | Visuels (§8), ciblage (18–35 ans, Meknès), budget 5 000 MAD, KPI (installations, CAC, activation). |

---

## 10. Améliorations de l’app recommandées avant la soutenance
1. Écran de **consentement** à l’inscription (loi 09-08) — chapitre 4.
2. **Onboarding** 3 écrans pour les nouveaux clients — chapitre 5 (activation).
3. Onglet **KPI marketing** dans `/admin` calculé à partir des tickets / comptes / avis — diapo 14.
4. Écran **offres salon** (Gratuit / Pro / Premium) — rend le business model visible.
5. (Option) **Parrainage** « invitez un ami, +10 points » — acquisition.
