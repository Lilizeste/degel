# Dégel, le russe au fil de la Volga

Application pour apprendre le russe en français, une séance par jour pendant 48 semaines. Elle fonctionne hors ligne une fois installée. La progression reste sur l'appareil.

## Mettre en ligne
1. Déposer tous les fichiers à la racine d'un dépôt GitHub public.
2. Settings, puis Pages : « Deploy from a branch », branche `main`, dossier `/ (root)`, puis Save.
3. Ouvrir l'adresse affichée dans Chrome, puis menu, « Ajouter à l'écran d'accueil » ou « Installer l'application ».

## Mettre à jour
Pour passer d'une version à la suivante : déposer tous les nouveaux fichiers par-dessus les anciens, valider, attendre une à deux minutes, puis ouvrir l'application deux fois. La progression reste sur l'appareil.

Pour modifier l'application soi-même : changer le numéro `CACHE` dans `sw.js`. Ne pas renommer la clé `degel-v1` ni changer l'ordre des mots de `data.js` : la progression en dépend.

## Licences
- `data.js` et `dico.txt` : adaptés d'OpenRussian.org (CC BY-SA 4.0), de FreeDict et de WikDict (CC BY-SA 3.0). Distribués sous CC BY-SA 4.0. Modifications : sélection, traductions françaises, corrections d'accents, exemples, histoire et leçons ajoutées.
- `lib.js` : ts-fsrs (MIT, Open Spaced Repetition) et d3-delaunay (ISC, Observable et Mapbox).
- Polices Geologica, Literata et Marck Script : SIL Open Font License 1.1.
