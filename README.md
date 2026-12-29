# Il est 20 h

> Il est 20 h. Le chantier est fini. Pas vous.

Une expérience de deux minutes pour montrer à un dirigeant du bâtiment ce que l'IA change dans sa journée. Cinq papiers cachent la fenêtre de son bureau. Il en touche un, Claude le prépare et signale un doute, il vérifie, il signe : le papier part en avion et l'horloge recule d'une demi-heure. À 17 h 30, il rentre chez lui.

Puis vient le sixième papier : **le sien**. Il écrit sa propre note, et l'IA branchée la met au propre en direct.

Création de Konan Kouakou pour l'épreuve « Carte blanche » d'AXEM IA, écrite avec Claude. Ce n'est pas une page officielle d'AXEM.

## Lancer le projet

Il faut Node 22.18 ou plus récent.

```bash
npm install
cp .env.example .env.local   # puis coller une clé dedans, Groq ou Claude
npm run dev                  # http://localhost:3000
```

### Quelle IA ?

| Clé dans `.env.local` | Ce qui se passe |
|---|---|
| `GROQ_API_KEY` | Qwen 3.8, puis GPT-OSS quand sa limite est atteinte. Deux modèles ouverts que Groq fait tourner. Gratuit, avec une limite par minute et par jour |
| `ANTHROPIC_API_KEY` | Claude Haiku 5.5. Payant, avec des crédits achetés d'avance |
| Les deux | Claude d'abord, Groq en secours s'il est en panne ou sans crédit |
| Aucune | Le sixième papier n'est pas proposé, les cinq autres marchent |

La page donne toujours le vrai nom de l'IA qui a rédigé.

## Comment marche le sixième papier

```
note du visiteur
   │  app/api/papier/route.ts     origine, longueur et nombre d'essais contrôlés
   ▼
Claude ou Groq
   │  lib/ia/                     un fichier par IA, la suivante prend le relais en cas de panne
   │  lib/hesitation.ts           repère dans la note « lundi ou mardi », « à voir », « ?? »
   │  lib/consigne.ts             la consigne : ne rien inventer, formuler le doute
   │  lib/schema.ts               la forme imposée à la réponse
   ▼
lib/verifie.ts                    prix et chiffres comparés à la note, doute choisi, sans IA
lib/reponse.ts                    les totaux et la TVA sont calculés par le code
   ▼
le visiteur vérifie, corrige et signe
```

Quatre décisions tiennent l'ensemble :

1. **L'IA ne calcule jamais.** Elle lit des quantités et des prix, le code fait les additions.
2. **Un prix absent reste absent.** La ligne affiche « à chiffrer » et le total attend le dirigeant.
3. **Un prix qui n'est pas dans la note est effacé par le code**, même si l'IA l'a écrit. Les autres chiffres absents de la note sont signalés au visiteur avant qu'il signe.
4. **Le doute vient de la note, pas de l'humeur de l'IA.** Le code cherche les hésitations et les prix manquants. L'IA aide à poser la question. S'il n'y a pas de doute, le visiteur relit quand même.

## Tester

| Commande | Ce qu'elle vérifie |
|---|---|
| `npm test` | 31 tests : calculs des documents, garde-fous, relais entre les deux IA |
| `npm run evaluer` | 17 notes pièges envoyées à la vraie IA et notées sans IA. Il faut une clé. Ajouter `groq` ou `claude` pour choisir, `comparer` pour départager deux modèles gratuits. Résultat dans `tests/resultats.md` |
| `node tests/fausse-ia.mjs` | Imite les deux API en local pour tester les pannes sans clé. Lancer ensuite le site avec `GROQ_BASE_URL=http://localhost:4010` et `GROQ_API_KEY=gsk_test` |

### Résultats avec la vraie IA, le 28 décembre 2026

| Essai | Modèle | Score | Ce qu'on a appris |
|---|---|---|---|
| 1 | GPT-OSS 120B | 9 sur 14 | Un chiffre inventé, une phrase piégée recopiée |
| 2 | GPT-OSS 120B, consigne plus longue | 8 sur 18 | Plus d'invention, mais des questions vides ou inutiles |
| 3 | GPT-OSS 120B, doute trouvé par le code | 17 sur 17 | |
| 3 | Qwen 3.8 27B, doute trouvé par le code | 16 sur 17 | Une demande refusée par la limite de Groq. Le français est meilleur : il passe en premier |

Entre l'essai 2 et l'essai 3, une note a été retirée et les critères ont changé : le test juge maintenant le document tel que le visiteur le voit. Les scores ne sont donc pas strictement comparables. Les détails sont dans `tests/resultats-1.md`, `resultats-2.md` et `resultats-3.md`.

## Les fichiers

| Dossier | Contenu |
|---|---|
| `app/` | La page, les styles et la route du serveur |
| `components/` | L'interface, en React et TypeScript |
| `lib/` | Les papiers, la consigne de l'IA, les calculs et les garde-fous |
| `scene/` | La 3D, en JavaScript avec three.js : `bureau.js` pour le bureau et les avions, `film.js` pour la vue de la fenêtre, `monde.js` pour la vue de secours en 3D |
| `public/film/` | Le film de la maquette, en deux cadrages (ordinateur et téléphone), et ses images de début et de fin |
| `public/son/` | Le bruit du chantier, tiré du film |
| `tests/` | Les tests et le banc d'essai |

## La vue de la fenêtre

Le film montre une maquette de maison, de la nuit au jour. Il a été créé avec Gemini et Google Flow, puis découpé en cinq étapes : chaque signature le fait avancer d'une étape. À 17 h 30, la fin tourne en boucle.

| Situation | Ce que voit le visiteur |
|---|---|
| Réseau lent | La photo de nuit, puis le film dès qu'il arrive |
| Lecture refusée (économie d'énergie) | Le film saute d'une étape à l'autre, puis se débloque au toucher |
| Mouvement réduit | Une image fixe par étape |
| Dossier `public/film` absent | Un village en 3D prend sa place |

## Le son

Aucun bruit de fond : on n'entend que ce que le visiteur fait. Chaque signature ajoute une note, et la mélodie est complète à 17 h 30. Sous la scène, chacun des cinq boutons de papier joue une de ces notes. Le papier, le stylo, le tampon, le pliage, l'avion, l'horloge et les notes sont fabriqués par le code dans `lib/son.ts` : aucun fichier, aucun droit à demander. Seul le bruit du chantier est un fichier, calé sur l'image du film.

Le son commence au premier contact, comme les navigateurs l'imposent. Le bouton en haut à droite le coupe, et ce choix est retenu.

## La fluidité

- La première image du film est dans la page elle-même : le visiteur la voit avant que la 3D soit prête. Pendant ce temps, la carte graphique prépare les matières en arrière-plan.
- Les matières du bureau sont simples (Phong, sans reflets). Sur un PC Windows, les matières réalistes figeaient la page plus de 6 secondes à la première visite.
- Les avions sont fabriqués d'avance : à la signature, il ne reste qu'à poser l'écriture.
- Toutes les durées sont dans `lib/rythme.ts` : la scène, les feuilles et le son s'y réfèrent.
- Les ombres ne sont recalculées que si quelque chose bouge. Au repos, la scène se dessine une fois sur deux, et une fois sur six derrière une feuille ouverte.
- Le bureau et le film sont dessinés en un seul passage, dans une image en 8 bits : deux fois moins de données à chaque image.
- Si l'appareil peine, le lissage des bords baisse d'abord, puis la définition, sans rien reconstruire.

## Mettre en ligne sur Netlify

1. Envoyer ce dossier sur GitHub, sans `.env.local` (déjà exclu par `.gitignore`).
2. Dans Netlify, importer le dépôt. Les réglages sont dans `netlify.toml`.
3. Dans les réglages du site, ajouter la variable d'environnement `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, ou les deux. Une clé ne va jamais dans le code.
4. Relancer le déploiement, puis tester le lien en navigation privée.

## Limites connues

- Le compteur d'essais par visiteur est gardé en mémoire : il ralentit les abus, il ne les bloque pas tous. Avec Groq, le vrai plafond est la limite gratuite. Avec Claude, c'est le crédit prépayé, **sans rechargement automatique**.
- Avec Groq, la limite gratuite est d'environ 100 demandes par jour et par modèle : assez pour une démonstration, pas pour un site très partagé. La réponse arrive d'un seul coup, la page pose ensuite les lignes une par une.
- La note du visiteur est envoyée à l'IA branchée. Ce site ne l'enregistre pas et ne l'écrit pas dans ses journaux.
- Le garde-fou compare des chiffres, pas du sens : un nom ou un jour mal lu passe. C'est pour ça que l'humain relit et signe.
