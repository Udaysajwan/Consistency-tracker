# Stillpoint — Progress and consistency tracker

A mobile-first study library for keeping track of subjects, study days, and progress.
The tracker includes Firebase Google and email/password authentication, a Firestore-backed
bookshelf, journal, streaks, chapters, a month-by-month activity heatmap, and offline-ready PWA support.
The app opens in dark mode; light mode is available from the header.

## Run locally and set up Firebase

1. Install Node.js 20.19+ or 22.12+.
2. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
3. In **Authentication → Sign-in method**, enable **Google** and **Email/Password**.
4. In **Authentication → Settings → Authorized domains**, ensure `localhost` is listed.
5. In **Firestore Database**, create a database.
6. In **Firestore Database → Rules**, publish the rules in [`firestore.rules`](./firestore.rules).
   They allow only the signed-in user to access documents under their own `users/{uid}` path.
7. In **Project settings → General → Your apps**, register a Web app and copy its config.
8. Copy `.env.example` to `.env.local` and fill in the values from the Firebase web app config.
   The `VITE_FIREBASE_` names correspond to the standard Firebase config fields.
9. From this folder, run:

   ```sh
   npm install
   npm run dev
   ```

10. Open the local URL printed by Vite, create an account with email/password or
    sign in with Google, add a book, then reload and confirm it remains on your shelf.

Firestore stores books at `users/{uid}/books/{bookId}` and journal entries at
`users/{uid}/books/{bookId}/entries/{YYYY-MM-DD}`. The local calendar date is the
entry document ID, enforcing one entry per day. Chapters live at
`users/{uid}/books/{bookId}/chapters/{chapterId}`. The client enables persistent
Firestore cache for offline reading and queued writes.

Streaks count days with an entry, ignore unscheduled rest days, and reset when a
scheduled day is missed. The current scheduled day remains open until local midnight.
Date-only values, the heatmap, and streak boundaries use the device's local calendar.
Chapter progress counts topics marked done against each book's target.

Run `npm test` to verify the streak calculations, including rest days and a
daylight-saving boundary.

The Firebase web config is intended to be public client configuration. Do not put
service-account keys or other private credentials in `VITE_` variables.

## Install as a PWA

After deploying to Firebase Hosting or another HTTPS host, open the site in
Android Chrome and choose **Install app** (or **Add to Home screen**) from the
browser menu. The production build precaches the app shell and static assets;
Firestore's persistent local cache handles offline data and queued writes. Sign in
at least once while online before relying on offline access.

## Deploy to Firebase Hosting

The checked-in `.firebaserc` selects the Firebase project used for this app.
Deployment requires an account with access to that project.

1. Install the Firebase CLI: `npm install -g firebase-tools`.
2. Authenticate: `firebase login`.
3. Ensure Google and Email/Password sign-in are enabled and add the Hosting domain
   to the Firebase Authentication authorized domains.
4. Build and deploy the app plus owner-only Firestore rules:

   ```sh
   npm run build
   firebase deploy --only hosting,firestore:rules
   ```

`firebase.json` publishes the `dist` build, configures SPA fallback and cache
headers, and points Firestore deployment to [`firestore.rules`](./firestore.rules).
The Firebase web app settings in `.env.local` are read at build time; keep that
file local and rebuild after changing them.

## Delivery stages

1. Setup and Google/email sign-in — complete
2. Bookshelf and book creation — complete
3. Journal entries and streak calculations — complete
4. Chapters, heatmap, and book animations — complete
5. Offline-ready PWA and Firebase Hosting deployment — ready to deploy
