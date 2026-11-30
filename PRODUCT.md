# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Le site public sert plusieurs publics **à égalité** ; aucun ne prime, chaque page sert le sien :

- **Futurs bénévoles et membres** à Genève, qui veulent savoir comment rejoindre l'association et venir en maraude (adhésion en ligne, trois statuts).
- **Personnes dans le besoin**, et passants qui cherchent à aider quelqu'un dehors : repas, douches, lits, soins et numéros d'urgence (page Besoin d'aide, souvent consultée sur téléphone).
- **Donateurs** : don financier par QR-facture ou virement, dons de vêtements chauds.

L'**espace comité** (`/gestion/`) est utilisé par les trois membres du comité, **le plus souvent sur iPhone**, parfois sur ordinateur pour la comptabilité : membres, adhésions, présences, événements, cotisations et facturation, comptabilité, e-mails, documents.

## Product Purpose

GE-FAIS est une association genevoise à but non lucratif, entièrement bénévole. Son action principale : les **maraudes**, des tournées à pied dans les rues de Genève à la rencontre des personnes sans abri ou en situation de précarité, avec un repas, une boisson chaude et du temps pour écouter. Autour : réunions de membres, sorties, assemblée générale.

Le site fait connaître l'association, permet d'adhérer et de donner, et oriente les personnes dans le besoin vers les lieux d'aide. L'espace comité fait tourner l'association au quotidien.

## Positioning

- **On va vers les gens** : pas de guichet ni de file d'attente, ce sont les bénévoles qui se déplacent.
- **Ouvert à tous** : aucune formation ni expérience requise, il suffit d'avoir envie d'être là.
- **Écoute et lien** : le repas ou la boisson chaude sont un point de départ ; ce qui compte, c'est la conversation, être salué et reconnu.

## Operating Context

- Adhésion : formulaire en ligne avec signature électronique, examen par le comité, double signature (présidence et vice-présidence), puis e-mail de confirmation et facture de cotisation avec QR-facture suisse.
- Cotisation : 50 CHF par an, pour tous les statuts (membre actif, actif suisse, passif) ; période à la date anniversaire d'adhésion.
- Les dates d'activités sont publiées automatiquement depuis l'espace comité (date, heure, type seulement).
- Comptabilité de caisse tenue par la gestion administrative ; comptes vérifiés par deux vérificateurs.
- Un contrôle automatique du site tourne chaque matin.

## Capabilities and Constraints

- Site statique (HTML, CSS, JavaScript) publié sur GitHub Pages ; base Firebase (Firestore, authentification) pour l'espace comité, les demandes d'adhésion et l'agenda public ; e-mails envoyés via Infomaniak.
- Langue : français, en Suisse romande (formats suisses : 1'234.50 CHF, dates 30.11.2026).
- Le site à onglets est encore masqué au public (page « Bientôt en ligne ») ; les pages Adhésion et Besoin d'aide sont publiques.
- Aucune donnée des membres n'est accessible depuis le site public.

## Brand Commitments

- Nom : **GE-FAIS**. Devise : **« Ensemble, faisons qu'un. »**
- Logo : anneau de points avec un point rouge et un point jaune ; mot-symbole GE-FAIS.
- Ton : chaleureux, direct, sobre ; vouvoiement sur le site public ; écriture inclusive au point médian (bénévole·s, un·e pro).
- Équipe nommée avec accord : Louka Pasche (président), Sana Janezic (vice-présidente), Ilyas Benslama (administration, comptabilité et site web), Martine Pasche (responsable des maraudes).
- Pas d'images qui « font IA ».

## Evidence on Hand

- Photos : Jet d'eau de Genève (accueil), illustration des dons de vêtements, carte du parcours de maraude (OpenStreetMap).
- Charte éthique et de valeurs (12 valeurs), statuts de membre, coordonnées : contact@gefais.ch, Instagram @associationgefais, Chemin des Raclerets 14, 1284 Chancy.
- Historique réel : assemblée générale en décembre 2025, plusieurs maraudes début 2026.
- **À ne jamais inventer** : témoignages, photos ou récits de personnes rencontrées en maraude (interdits sans autorisation préalable par la charte), chiffres d'impact, partenaires, dons reçus. Les dons ne sont pas déductibles des impôts : aucune attestation fiscale.

## Product Principles

1. **La dignité d'abord** : rien ne montre ni ne raconte les personnes rencontrées sans leur accord ; les mots restent respectueux, sans misérabilisme.
2. **Chaque public trouve son chemin vite** : bénévole, personne dans le besoin, donateur ; aucune page n'en sacrifie un autre.
3. **Simple à rejoindre** : pas de prérequis, des étapes claires, un coût affiché (50 CHF).
4. **Vrai et à jour** : dates, horaires et informations pratiques exacts, ou « à confirmer » ; jamais de contenu inventé.
5. **Un outil comité qui ne perd rien** : fiable sur iPhone, données toujours enregistrées, simple pour trois bénévoles.

## Accessibility & Inclusion

- Lisible et utilisable sur téléphone en priorité, y compris par des personnes en situation de précarité (page Besoin d'aide : numéros cliquables, texte clair).
- Contraste suffisant, navigation au clavier, réduction des animations respectée.
