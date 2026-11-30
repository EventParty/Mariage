# Cahier des charges — App de dépannage en visio (Dépanéo)

29 nov. 2026 · Alex

## 1. Contexte et vision
L'app (Dépanéo, anciennement « Fixo » puis « allofix ») met un particulier en visio avec un artisan qualifié en moins de 15 minutes pour diagnostiquer une panne, et la régler à distance quand c'est possible. Sinon, elle transforme l'appel en devis d'intervention.
- Modèle inspiré de : Frontdoor (États-Unis), porte d'entrée vers des interventions payantes.
- Adaptation France : électricité, VMC et bornes de recharge, avec Bornes&Co comme premier expert et premier intervenant.
- Promesse client : « Un pro vous répond en visio, vous savez quoi faire en 10 minutes. »
- Objectifs à 6 mois (à valider) : 300 visios, 30 % converties en devis, 1 assureur ou syndic partenaire en discussion.

## 2. Cibles et personas
| Persona | Qui | Besoin principal | Ce qu'il paie |
|---|---|---|---|
| Client particulier | Propriétaire ou locataire, 30–65 ans | Comprendre une panne vite, sans déplacement inutile | La visio (à l'acte ou abonnement), puis l'intervention |
| Expert | Artisan qualifié (au départ : Alex, IRVE Q1/Q2) | Remplir ses créneaux creux, trouver des chantiers | Rien : rémunéré par visio |
| Artisan partenaire (phase 2) | Plombier, chauffagiste du secteur | Recevoir des chantiers qualifiés | Commission sur le chantier |

## 3. Parcours utilisateur
Du symptôme à une solution en moins de 20 minutes. Deux points de décision : danger immédiat et besoin d'intervention. Un symptôme dangereux arrête le parcours avant le paiement. Après la visio : solution ou devis ; la visio est remboursée si le devis est signé.

## 4. Périmètre fonctionnel du MVP
Inclus :
1. Inscription et connexion du client (e-mail ou Apple / Google).
2. Choix de la catégorie et du symptôme (liste guidée).
3. Description : 1 à 3 photos, texte court, type de logement.
4. « Visio maintenant » ou « créneau plus tard ».
5. Paiement avant l'appel (empreinte bancaire, débit après l'appel).
6. Salle d'attente puis visio (caméra arrière du client par défaut).
7. Compte rendu automatique : diagnostic, gestes conseillés, niveau d'urgence.
8. Demande de devis en un clic si intervention nécessaire.
9. Note de l'expert (1 à 5 étoiles) et historique.
10. Mode expert : file, accepter / refuser, lancer la visio, compte rendu, devis.

Hors MVP : abonnement annuel, plusieurs experts et métiers, artisans partenaires et commission, Indy, annotations vidéo, marque blanche assureurs / syndics.

## 5. Écrans
| # | Écran | Contenu | Prototype |
|---|---|---|---|
| C1 | Accueil | Promesse, « J'ai un problème », dernières demandes | Oui |
| C2 | Catégorie | Électricité, VMC, Borne (autres grisées « bientôt ») | Oui |
| C3 | Symptôme | Liste par catégorie + « Autre » | Oui |
| C4 | Alerte sécurité | Couper le courant, appeler le 18 | Oui |
| C5 | Description | Photos, texte, type de logement | Oui |
| C6 | Créneau | Maintenant ou plus tard | Oui |
| C7 | Paiement | Récapitulatif, prix, carte, Apple / Google Pay | Simulé |
| C8 | Salle d'attente | Expert qui arrive, conseils pour filmer | Oui |
| C9 | Visio | Vidéo, micro, caméra, raccrocher, chronomètre | Simulé |
| C10 | Compte rendu | Diagnostic, gestes, urgence, bouton devis | Oui |
| C11 | Note + historique | Étoiles, commentaire, demandes | Oui |
| E1 | File expert | Demandes en attente | Oui |
| E2 | Fiche demande | Détail, accepter / refuser | Oui |
| E3 | Visio expert | Même écran que C9 | Simulé |
| E4 | Compte rendu + devis | Formulaire diagnostic, devis | Oui |

## 6. Modèle économique
| Source | Prix proposé | Quand |
|---|---|---|
| Visio à l'acte (15 min) | 25 € TTC, remboursés si devis signé | MVP |
| Intervention Bornes&Co | Devis habituel | MVP |
| Abonnement annuel | 59 € / an | Phase 2 |
| Commission partenaire | 10 à 15 % du devis HT | Phase 2 |
| Marque blanche | Forfait par logement | Phase 3 |

Frais Stripe à déduire de chaque transaction.

## 7. Architecture technique
| Brique | Choix | Remarque |
|---|---|---|
| App mobile | Expo SDK 58, TypeScript, Expo Router | iOS et Android |
| Back-end | Supabase : Auth, Postgres, Storage, Realtime | RLS par rôle client / expert |
| Visio | Daily, LiveKit ou Agora | Module natif : development build EAS |
| Paiement | Stripe (PaymentSheet, Apple Pay, Google Pay) | Empreinte avant, débit après |
| Notifications | Expo Notifications | Alerte expert à chaque demande |
| Devis / factures | Export PDF au MVP, Indy en phase 2 | |

Tables : profiles, requests, calls, reports, quotes, payments, ratings.
Statuts : brouillon → payée → en attente → acceptée → en visio → terminée → devis demandé → devis signé (ou annulée / remboursée).

## 8. Sécurité, juridique et règles de conseil
Jamais : ouvrir un tableau électrique ou une boîte de dérivation, toucher un conducteur ; intervenir sans couper le disjoncteur général ; opérer sur une borne au-delà du réarmement et de la lecture de l'affichage.
Autorisé : réarmer un disjoncteur ou différentiel, identifier le circuit en défaut, nettoyer une bouche de VMC, lire un code d'erreur, décider d'un déplacement.

Obligations :
- [ ] RC pro couvrant le conseil à distance.
- [ ] CGV / CGU, acceptation des règles de sécurité avant chaque visio.
- [ ] Renonciation au droit de rétractation (accord exprès).
- [ ] Médiateur de la consommation.
- [ ] RGPD : pas d'enregistrement vidéo, suppression des photos après délai, registre des traitements.
- [ ] Écran C4 dès qu'un symptôme dangereux est choisi (18 / 112).

## 9. Planning MVP (≈ 8 semaines)
1. S1 — Prototype cliquable, validé auprès de 5 clients Bornes&Co.
2. S2–3 — Supabase (tables, RLS, auth), Expo Router, création de demande avec photos.
3. S4–5 — Visio : development build EAS, SDK visio, salle d'attente, mode expert.
4. S6 — Stripe (empreinte puis débit), remboursement si devis signé.
5. S7 — Compte rendu et devis : formulaire expert, PDF, notifications.
6. S8 — Bêta : TestFlight et test interne Android, 20 visios réelles, CGV.

Critère phase 2 : au moins 1 visio sur 4 transformée en devis signé.
