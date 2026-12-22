# Soryna Suivi

*par Blayto* — application de la gamme Soryna (charte commune dans [brand/](brand/), accent magenta `#FF4FA3`).

Outil de coaching League of Legends pour Windows : une fiche de suivi par élève, avec rang, rôles, objectif, pool de champions, séances passées et exercices de la semaine. La courbe de progression et la liste des erreurs qui reviennent se calculent toutes seules.

## Télécharger

Site : https://blayto35.github.io/soryna-suivi/ — ou directement dans les [Releases](https://github.com/blayto35/soryna-suivi/releases/latest) :
- `SorynaSuivi-Setup.exe` : l'installeur
- `SorynaSuivi-Portable.exe` : la version portable, sans installation

## Publier une nouvelle version

Les `.exe` sont compilés automatiquement sur Windows par GitHub Actions ([.github/workflows/release.yml](.github/workflows/release.yml)) :

```bash
npm version patch        # 1.0.0 → 1.0.1, crée le tag v1.0.1
git push --follow-tags   # lance la compilation et crée la Release
```

Le site (`site/`) est republié sur GitHub Pages à chaque push qui le modifie. Ses boutons pointent toujours vers la dernière Release.

Pour lancer l'appli en local sans compiler : `npm install` puis `npm start`.

## Utilisation

- **Fiche élève** : pseudo, Riot ID, rôle principal et secondaire, rang de départ, objectif (rang visé, date limite, objectif de jeu).
- **Courbe de progression** : un relevé de rang par semaine suffit. Le rang est converti en points (400 par palier, 100 par division, + LP ; Maître et au-dessus en LP) pour tracer la courbe avec la ligne d'objectif. L'onglet *Note de séance* trace la note sur 10 donnée à chaque séance. Le bouton *Voir le tableau* liste et corrige les relevés.
- **Séances** : date, type (review VOD, live, spectate, théorie, duo, bilan), durée, note, résumé et erreurs constatées (thème, gravité, intitulé, timing).
- **Erreurs qui reviennent** : les erreurs de même thème et de même intitulé sont regroupées (accents, majuscules et ponctuation ignorés). Elles sont classées par gravité (une grave pèse 4 fois une mineure) et par fraîcheur. Une erreur absente des 3 dernières séances passe en *amélioration* ; on peut aussi la marquer *corrigée*.
- **Exercices de la semaine** : à cocher, semaine par semaine. Les exercices non faits de la semaine précédente se reportent en un clic.
- **Copier le bilan** : rang, progression, objectif, exercices de la semaine et 3 erreurs principales, au format Discord.

### Lien avec Soryna Review
*Importer depuis Review* (dans la fiche) lit les fiches de Soryna Review installé sur le même PC. Chaque review de l'élève devient une séance, et ses notes deviennent des erreurs (même thème, même gravité, le commentaire sert d'intitulé). En mode Équipe, seules les notes du rôle de l'élève et de toute l'équipe sont reprises. L'élève doit porter le même nom (ou Riot ID) dans les deux applis. Une review n'est jamais importée deux fois.

### Données
Les fiches sont enregistrées dans `%APPDATA%\Soryna Suivi\soryna-suivi-data.json`. Le menu *Données* permet d'exporter ou de réimporter une sauvegarde, et d'ajouter deux élèves d'exemple.

### Personnaliser
Les thèmes d'erreur, gravités, rôles, paliers, types de séance et statuts du pool se trouvent dans `src/shared/constants.js`.

## Développement
- `npm test` : tests des calculs (rang, progression, erreurs récurrentes, import Review)
