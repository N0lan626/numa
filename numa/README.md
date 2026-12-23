# Calcul Mental

App iPhone de calcul mental, 100 % gratuite (aucune pub, aucun achat, aucun abonnement), données 100 % locales.
Expo SDK 58 · React Native · Expo Router · TypeScript · SQLite (`expo-sqlite`).

## Lancer

```bash
npm install
npx expo start
```

Sous Windows PowerShell, lance les commandes **une par une** (le `&&` n'existe pas dans l'ancien PowerShell).

Scanne le QR code avec l'appli **Expo Go** (App Store) sur ton iPhone, même Wi-Fi que le Mac/PC.
Expo Go doit supporter le SDK 58 : mets-la à jour depuis l'App Store si elle râle.

Pour l'installer comme une vraie app (hors Expo Go) : `npx expo run:ios` (Mac + Xcode requis).

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run typecheck` | Vérification TypeScript (`tsc --noEmit`) |
| `npm test` | Tests : 11 générateurs, correction, XP, séries, maîtrise des tables, points faibles, succès, astuces, SQLite |
| `npm run doctor` | `expo-doctor` (nécessite Internet) |

## Architecture

```
app/                  écrans (Expo Router)
  (tabs)/index.tsx      Aujourd'hui
  (tabs)/train.tsx      Entraînement
  (tabs)/progress.tsx   Progrès
  session.tsx           écran de session (clavier intégré, chrono)
  summary.tsx           fin de session
  settings.tsx          paramètres
  tips/[category].tsx   liste d'astuces ; tip/[id].tsx  page d'une astuce
src/
  engine/               génération + correction des 11 exercices (TS pur, testé)
  domain/               XP/niveaux, séries, maîtrise des tables, points faibles, compétences, succès
  data/tips.ts          les 30 astuces (étapes, exemple, cas particuliers, exercices)
  db/                   schéma SQLite versionné, dépôt, requêtes de stats
  session/              logique de session (useSession)
  components/           UI (clavier, onglets flottants, graphiques…)
tests/                  tests Node (node:test + tsx), SQLite testé via node:sqlite
```

## Principes de données

- Source de vérité : tables `sessions` et `answers`. XP total, niveau, séries, taux de réussite, compétences,
  maîtrise des tables, points faibles et succès sont **toujours recalculés** depuis ces réponses.
- Chaque session/réponse a un `uid` et un `updated_at` : base prête pour une future synchronisation.
- Migrations via `PRAGMA user_version` (voir `src/db/schema.ts`) : pour modifier le schéma, ajoute une entrée à `MIGRATIONS`.

## Barème

- Réponse juste : `4 + 2 × niveau` XP, +3 si plus rapide que le temps cible. Bonus de fin de session (≥ 5 réponses) : +10, +10 de plus à ≥ 90 %.
- Passer du niveau n au suivant coûte `100 × n` XP. Titres : Initié, Novice (2), Apprenti (3), Calculateur (5), Adepte (8), Expert (12), Maître (16), Prodige (22), Légende (30).
- Difficulté par exercice (1 à 5) : ≥ 85 % de réussite → +1, < 55 % → −1 (6 réponses minimum).
- Case de table maîtrisée : ≥ 4 essais récents, ≥ 90 % justes, ≤ 4,5 s en moyenne, 3 dernières justes. Point faible : < 60 % ou deux erreurs de suite ou > 9 s.
- Astuce maîtrisée : ≥ 6/8 sur une série de 8 calculs.

## Ajouter des durées ou nombres de questions

`src/session/config.ts` : ajoute une valeur à `TIME_PRESETS` ou `COUNT_PRESETS`.
