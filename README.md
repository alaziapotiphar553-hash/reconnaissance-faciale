# Reconnaissance faciale

Application web statique de reconnaissance faciale, sans Python, Node.js ni backend. Elle utilise `face-api.js`, la webcam du navigateur et Firebase Firestore.

## 1. Créer et préparer le projet Firebase

1. Connectez-vous à [Firebase Console](https://console.firebase.google.com/).
2. Cliquez sur **Créer un projet**.
3. Créez **Firestore Database** et choisissez son emplacement.
4. Dans **Authentication > Sign-in method**, activez **E-mail/Mot de passe**.
5. Dans **Authentication > Users**, ajoutez l’utilisateur administrateur `admin@gmail.com` avec le mot de passe que vous souhaitez utiliser.
6. Dans les paramètres du projet, ouvrez **Vos applications**, ajoutez une application Web (`</>`) et copiez `firebaseConfig`.

## 2. Ajouter Firebase au projet

Dans [app.js](app.js), vérifiez que les paramètres `firebaseConfig` correspondent à votre projet Firebase.

L’application utilise Firebase Authentication pour la connexion admin et Firestore pour les profils, les descripteurs et les portraits numériques. Les règles ci-dessous autorisent la lecture des profils pour que l’identification fonctionne, mais limitent les écritures au compte admin.

Dans **Firestore Database > Règles**, publiez :

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /personnes/{personneId} {
      allow read: if true;
      allow create, update, delete: if request.auth != null
        && request.auth.token.email == 'admin@gmail.com';
    }
  }
}
```

Important : pour permettre l’identification sans connexion, la lecture des profils, des descripteurs biométriques et des portraits numériques Firestore est publique. Ces données sont sensibles. Ne publiez pas de vraies données personnelles avec cette configuration sans avoir évalué les obligations de consentement et de protection des données. Pour fermer aussi la lecture, il faut exiger une connexion pour tous les utilisateurs ou déplacer la comparaison dans un backend sécurisé.

## 3. Autoriser l’application web

Dans Firebase, ouvrez **Paramètres du projet > Paramètres généraux** puis la section **Vos applications**.

Ajoutez votre domaine GitHub Pages dans **Authentification > Paramètres > Domaines autorisés** seulement si vous activez plus tard l’authentification. Firestore seul fonctionne normalement sur un domaine HTTPS autorisé par vos règles.

## 4. Publier sur GitHub Pages

1. Créez un dépôt GitHub.
2. Placez ces quatre fichiers à la racine : `index.html`, `style.css`, `app.js` et `README.md`.
3. Envoyez les fichiers sur la branche `main`.
4. Dans GitHub, ouvrez **Settings > Pages**.
5. Dans **Build and deployment > Source**, choisissez **Deploy from a branch**.
6. Sélectionnez la branche `main` et le dossier `/ (root)`.
7. Cliquez sur **Save**.
8. Attendez puis ouvrez l’adresse générée, généralement :

```text
https://VOTRE-NOM.github.io/NOM-DU-DEPOT/
```

La caméra nécessite HTTPS. GitHub Pages fournit automatiquement HTTPS.

## Connexion administrateur

Le formulaire admin se connecte à Firebase Authentication. Créez le compte dans la console (étape 5 ci-dessus) :

- E-mail : `admin@gmail.com`
- Mot de passe : celui défini lors de la création du compte Firebase.

Le mot de passe n’est pas inscrit dans le code. Les règles Firebase vérifient l’utilisateur authentifié côté serveur.

## Utilisation

1. Autorisez la caméra dans le navigateur.
2. Choisissez **Enregistrer**, puis connectez-vous comme administrateur.
3. Tapez les informations demandées et placez une seule personne devant la caméra. Après les captures, le portrait en niveaux de gris et les descripteurs sont enregistrés sous forme de nombres dans Firestore.
4. Passez en **Identifier** pour lancer le scan continu.

Les données restent dans la collection Firestore `personnes`, même après actualisation de la page.

## Structure Firestore

Chaque document de la collection `personnes` contient :

- `nom` : nom de la personne
- `descripteur` et `descripteurs` : valeurs numériques du visage utilisées pour la comparaison
- `portraitNumerique` : 19 200 valeurs de pixels en niveaux de gris (160 × 120)
- `portraitLargeur` et `portraitHauteur` : dimensions du portrait numérique
- `dateEnregistrement` : date Firebase enregistrée automatiquement

Le portrait est affiché en reconstruisant une petite image à partir des nombres enregistrés dans Firestore. Les descripteurs sont stockés dans un tableau numérique aplati pour respecter le format Firestore.

## Test rapide en local

Ouvrez le projet avec l’extension Live Server de VS Code. Le chemin local `http://localhost:...` est généralement accepté par la webcam.
