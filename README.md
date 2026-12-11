# Stillpoint — Progress and consistency tracker

A mobile-first study library for keeping track of subjects, study days, and progress.
The app is being delivered in stages; this first stage sets up the React/Vite app and
Firebase Google sign-in.

## Stage 1: run locally and enable sign-in

1. Install Node.js 20.19+ or 22.12+.
2. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
3. In **Authentication → Sign-in method**, enable **Google**.
4. In **Authentication → Settings → Authorized domains**, ensure `localhost` is listed.
5. In **Project settings → General → Your apps**, register a Web app and copy its config.
6. Copy `.env.example` to `.env.local` and fill in the values from the Firebase web app config.
   The `VITE_FIREBASE_` names correspond to the standard Firebase config fields.
7. From this folder, run:

   ```sh
   npm install
   npm run dev
   ```

8. Open the local URL printed by Vite and test **Continue with Google**.

The Firebase web config is intended to be public client configuration. Do not put
service-account keys or other private credentials in `VITE_` variables.

## Delivery stages

1. Setup and Google sign-in — current
2. Bookshelf and book creation
3. Journal entries and streak calculations
4. Chapters, heatmap, and book animations
5. Offline-ready PWA and Firebase Hosting deployment
