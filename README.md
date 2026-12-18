# 🗺️ Shanghai 3D — Carte Interactive du Voyage

Carte interactive 3D (MapLibre GL JS + OpenFreeMap, 100 % gratuite et sans clé API) prête pour **GitHub Pages**, conçue pour préparer le voyage **Paris → Shanghai → Séoul → Paris**.

## Fonctionnalités
- **Vue 3D interactive** de Shanghai et ses alentours (bâtiments 3D, inclinaison, rotation, zoom fluide).
- **Filtres par catégorie** (Hôtel, Aéroport, Parcs, Restos & Cafés, Visites, Quartiers, Alentours) et recherche instantanée.
- **Fiches lieux** avec nom chinois (pratique pour Didi / Amap), notes, tags, lien Google Maps, lien Amap et lien TikTok source.
- **Calculateur de distance & temps de transport** estimé (Métro, Didi/Taxi, à pied) directement entre deux marqueurs.

## Tester en local
```bash
python3 -m http.server 8000
```
Puis ouvrir `http://localhost:8000` dans le navigateur.

## Déployer sur GitHub Pages
1. Créer un dépôt GitHub public et pousser ce dossier sur la branche `main`.
2. Aller dans **Settings → Pages**.
3. Sous **Build and deployment**, choisir **Deploy from a branch**, branche `main`, dossier `/ (root)` puis **Save**.
4. Ton lien `https://<ton-pseudo>.github.io/<nom-du-repo>/` sera en ligne en ~1 minute.

## Ajouter / modifier des lieux
Tous les points se trouvent dans [`data/places.json`](./data/places.json).
