---
name: gefais-faits-charte
description: "Use before publishing or sending anything about GE-FAIS (site, social media, e-mails, grant applications, reports, visuals) to check every fact against the verified list, respect the ethics charter (dignity, consent, no invented content) and the privacy and security rules of the association."
user-invocable: true
---

# Faits vérifiés et charte de GE-FAIS

Règle d'or : **on n'affirme que ce qui est vérifiable dans le dépôt** (pages du site, `PRODUCT.md`, données de la gestion). Si un fait manque, on écrit « à confirmer » ou on demande au comité. On n'invente jamais pour « faire mieux ».

## Faits vérifiés (sources : PRODUCT.md, activites.html, engager.html, adhesion.html, dons.html)

- **Identité :** Association GE-FAIS, à but non lucratif, entièrement bénévole, Genève. Siège : Chemin des Raclerets 14, 1284 Chancy. contact@gefais.ch · Instagram @associationgefais · gefais.ch.
- **Devise :** « Ensemble, faisons qu'un. » Logo : anneau de 12 points avec un point rouge et un point jaune.
- **Maraude :** tournée à pied dans les rues de Genève à la rencontre des personnes sans abri ou en situation de précarité, avec un repas, une boisson chaude et du temps pour écouter. « Pas de guichet, pas de file d'attente : c'est nous qui nous déplaçons. »
- **Parcours type** (activites.html, le parcours peut varier) : 1. Plainpalais (rendez-vous des bénévoles, on remplit les thermos, on se répartit les sacs) → 2. Parc des Bastions (premières rencontres) → 3. Place de Bel-Air (au bord du Rhône) → 4. Les Grottes, rue des Quatre-Saisons (dernier arrêt, on fait le point ensemble). Passages : Place Neuve, Pont de l'Île. 1,86 km (0,583 + 0,482 + 0,794 km).
- **Rejoindre :** aucune formation ni expérience requise. Trois statuts : actif, actif suisse, passif. Seule la présence attendue les distingue (actif 80 %, actif suisse 40 %, passif aucune) ; **le statut « actif suisse » n'exige PAS la nationalité suisse**, ne jamais l'écrire. Cotisation **50 CHF par an** pour tous, période à la date anniversaire d'adhésion. Formulaire en ligne : gefais.ch/adhesion (signature électronique, validation par la présidence et la vice-présidence).
- **Équipe nommée avec accord :** Louka Pasche (président), Sana Janezic (vice-présidente), Ilyas Benslama (administration, comptabilité et site web), Martine Pasche (responsable des maraudes). Aucun autre nom ni photo sans accord écrit.
- **Dons :** par QR-facture ou virement sur l'IBAN de l'association (voir dons.html) ; dons de vêtements chauds. **Les dons ne sont pas déductibles des impôts : aucune attestation fiscale.**
- **Historique réel :** assemblée générale en décembre 2025, plusieurs maraudes début 2026. Les dates à venir viennent uniquement de l'agenda publié par la gestion (`public/agenda`).
- **Données :** base Firebase à Zurich (Suisse) ; e-mails via Infomaniak ; site hébergé par GitHub Pages.

## À ne jamais inventer

Témoignages, citations ou récits de personnes rencontrées · photos, silhouettes ou visages de personnes rencontrées · chiffres d'impact (repas servis, personnes aidées, nombre de bénévoles, kilomètres cumulés) · partenaires, sponsors, subventions reçues · dates, horaires, météo · attestations fiscales · affiliations ou labels.

## Charte éthique (charte.html, 12 valeurs)

- **Dignité et consentement :** aucune image, vidéo ou témoignage d'une personne rencontrée sans son autorisation préalable écrite. Pas de clichés misérabilistes (carton, main tendue, sac de couchage, banc).
- **Écoute et respect :** les mots restent respectueux (voir la skill `gefais-voix` pour le vocabulaire).
- Pas d'images qui « font IA » ni de photos de stock qui simulent la réalité de l'association.

## Données personnelles et sécurité

- Ne jamais publier, committer ni envoyer à un service externe : les e-mails du comité (fichier de règles Firestore complet), les données des membres, `.claude/settings.local.json`, les mots de passe ou clés. Les mots de passe ne se donnent jamais dans une conversation : ils se saisissent directement dans Firebase ou Infomaniak.
- Paiements : **IBAN uniquement**, jamais de numéro de carte ni de code CVV.
- Tests : uniquement sur données fictives (faux Firebase ou émulateur), jamais sur la base de production.
- Ne pas toucher aux enregistrements DNS MX/SPF.
- Mise en ligne : rien de public ni de visible par les membres sans validation explicite du comité (« Fusionne ») ; les visuels sont validés en image avant toute publication.

## Liste de contrôle avant publication

1. Chaque chiffre, nom, lieu ou date figure-t-il dans la liste ci-dessus ou dans une page du site ?
2. Aucune personne rencontrée n'est représentée ni citée ?
3. Le parcours affiché porte-t-il « le parcours peut varier » ?
4. Aucune donnée personnelle ni secret n'est exposé ?
5. Le texte respecte-t-il la skill `gefais-voix` ?
