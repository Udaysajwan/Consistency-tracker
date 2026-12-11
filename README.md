# Stillpoint — Progress and consistency tracker

A mobile-first study library for keeping track of subjects, study days, and progress.
The app is being delivered in stages; Stages 1 and 2 provide Firebase Google sign-in
and a Firestore-backed bookshelf.

## Stages 1–2: run locally, enable sign-in, and set up Firestore

1. Install Node.js 20.19+ or 22.12+.
2. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
3. In **Authentication → Sign-in method**, enable **Google**.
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

10. Open the local URL printed by Vite, sign in with Google, add a book, then reload
    and confirm it remains on your shelf.

Firestore stores books at `users/{uid}/books/{bookId}` and journal entries at
`users/{uid}/books/{bookId}/entries/{YYYY-MM-DD}`. The local calendar date is the
entry document ID, enforcing one entry per day. The client enables persistent
Firestore cache for offline reading and queued writes.

Streaks count days with an entry, ignore unscheduled rest days, and reset when a
scheduled day is missed. The current scheduled day remains open until local midnight.
Date-only values and streak boundaries use the device's local calendar.

Run `npm test` to verify the streak calculations, including rest days and a
daylight-saving boundary.

The Firebase web config is intended to be public client configuration. Do not put
service-account keys or other private credentials in `VITE_` variables.

## Delivery stages

1. Setup and Google sign-in — complete
2. Bookshelf and book creation — current
3. Journal entries and streak calculations — current
4. Chapters, heatmap, and book animations
5. Offline-ready PWA and Firebase Hosting deployment
