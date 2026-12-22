# Riding Friends

Prototype Next.js en français pour une communauté de conducteurs de trottinettes.

## Ce qui est inclus

- Site responsive avec identité noire / vert électrique.
- Pages accueil, carte, balades, conseiller, communauté, inscription et connexion.
- Formulaires d'inscription / connexion prêts à relier à Supabase.
- Questionnaire d'orientation pour choisir une trottinette.
- Manifest PWA pour rendre le site installable.
- Schéma SQL initial avec politiques de sécurité Row Level Security.

## Important : état réel du projet

Cette archive est une **base de lancement**, pas encore une plateforme communautaire entièrement opérationnelle.
La carte affiche volontairement un état vide : elle ne montre aucun faux utilisateur et ne publie aucune position GPS. Les balades et publications ne sont pas encore enregistrées en base. Le formulaire de sortie est une maquette locale. La messagerie, les notifications, les photos, la modération et les fonctionnalités natives iOS/Android restent à développer.

Ne mets pas le service en production publique avant d'avoir configuré Supabase, testé les règles de sécurité, complété les mentions légales et la politique de confidentialité, et fait vérifier la conformité RGPD.

## Pré-requis

- Node.js 20.9 ou plus récent
- Un compte Supabase (gratuit pour commencer)
- Un compte Vercel pour héberger le site

## Lancer le projet sur ton ordinateur

1. Décompresse l'archive.
2. Installe Node.js depuis https://nodejs.org/
3. Ouvre un terminal dans le dossier du projet.
4. Exécute :

```bash
npm install
npm run dev
```

5. Ouvre http://localhost:3000

## Configurer les comptes utilisateurs

1. Crée un projet sur https://supabase.com/
2. Dans Supabase, ouvre SQL Editor et exécute le contenu de `supabase/schema.sql`.
3. Dans Project Settings > API, copie Project URL et anon/public key.
4. Copie `.env.example` vers `.env.local` et renseigne les valeurs :

```env
NEXT_PUBLIC_SUPABASE_URL=https://TON-PROJET.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TA_CLE_ANON
```

5. Dans Authentication > URL Configuration, ajoute l'URL de ton site et `http://localhost:3000`.
6. Redémarre le serveur.

La clé anon/public peut être utilisée côté navigateur avec RLS correctement configuré. Ne mets jamais une clé `service_role` dans le code ou dans une variable `NEXT_PUBLIC_`.

## Déployer avec Vercel

1. Crée un dépôt GitHub et envoie-y le contenu du projet.
2. Connecte-toi à https://vercel.com/ et importe le dépôt.
3. Ajoute les deux variables Supabase dans Project Settings > Environment Variables.
4. Lance le déploiement.
5. Ajoute le domaine Vercel dans les URL autorisées de Supabase Authentication.

## Prochaines étapes de développement

1. Finaliser le parcours d'inscription, création automatique de profil et déconnexion.
2. Construire la carte MapLibre avec des lieux de rendez-vous et une visibilité de présence opt-in, sans afficher de position domiciliaire.
3. Connecter création, consultation et inscription aux balades à Supabase.
4. Ajouter les publications, commentaires, signalements et modération.
5. Ajouter des fiches de trottinettes sourcées et datées, comparateur et filtres.
6. Ajouter les notifications et tests de sécurité.
7. Étudier une application mobile native si nécessaire.

## Sécurité et réglementation

- Géolocalisation désactivée par défaut.
- Ne pas afficher la position exacte d'un utilisateur.
- Prévoir blocage, signalement, modération et suppression de compte.
- Définir les règles de protection des mineurs.
- Compléter les mentions légales et documents RGPD avant lancement.
- Les conseils d'achat doivent prendre en compte la réglementation française des EDPM et ne pas encourager des usages illégaux.
