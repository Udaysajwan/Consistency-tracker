import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, firebaseReady } from "./firebase";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [signInLoading, setSignInLoading] = useState(false);
  const [error, setError] = useState("");
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
  }, []);

  async function handleGoogleSignIn() {
    if (!auth) return;
    setError("");
    setSignInLoading(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (signInError) {
      console.error("Google sign-in failed:", signInError);
      setError("Sign-in didn't work. Please try again.");
    } finally {
      setSignInLoading(false);
    }
  }

  async function handleSignOut() {
    if (!auth) return;
    setError("");
    try {
      await signOut(auth);
    } catch (signOutError) {
      console.error("Sign-out failed:", signOutError);
      setError("We couldn't sign you out. Please try again.");
    }
  }

  return (
    <main className={darkMode ? "app-shell dark" : "app-shell"}>
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Stillpoint home">
          <span className="wordmark-mark" aria-hidden="true">s.</span>
          <span>stillpoint</span>
        </a>
        <button
          className="theme-toggle"
          type="button"
          onClick={() => setDarkMode((current) => !current)}
          aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
        >
          <span aria-hidden="true">{darkMode ? "☼" : "☾"}</span>
          <span className="theme-label">{darkMode ? "Light" : "Dark"} mode</span>
        </button>
      </header>

      <section className="welcome-layout" aria-labelledby="welcome-heading">
        <div className="welcome-copy">
          <div className="eyebrow"><span /> YOUR PERSONAL STUDY LIBRARY</div>
          <h1 id="welcome-heading">
            Small steps,
            <br />
            <em>lasting</em> progress.
          </h1>
          <p className="intro">
            A quieter way to keep showing up. Gather your subjects, notice your
            progress, and make a little room for learning every day.
          </p>
          <div className="welcome-rule" />
          <p className="quote">
            “Great things are done by a series of small things brought together.”
            <span>— Vincent van Gogh</span>
          </p>
        </div>

        <div className="login-card">
          <div className="card-ornament" aria-hidden="true">✳</div>
          {authLoading ? (
            <div className="loading-state" role="status">Opening your library…</div>
          ) : user ? (
            <div className="signed-in">
              <div className="avatar-wrap">
                {user.photoURL ? (
                  <img className="avatar" src={user.photoURL} alt="" />
                ) : (
                  <span className="avatar avatar-fallback">{user.displayName?.[0] ?? "S"}</span>
                )}
              </div>
              <p className="card-kicker">WELCOME BACK</p>
              <h2>Your library is ready.</h2>
              <p className="card-description">
                Signed in as <strong>{user.displayName || user.email}</strong>.
                Your books and study days will live here.
              </p>
              <button className="secondary-button" type="button" onClick={handleSignOut}>
                Sign out
              </button>
            </div>
          ) : (
            <>
              <p className="card-kicker">A PLACE TO BEGIN AGAIN</p>
              <h2>Make it a habit.</h2>
              <p className="card-description">
                Sign in to open your personal library and keep your progress
                safely with you.
              </p>
              <button
                className="google-button"
                type="button"
                onClick={handleGoogleSignIn}
                disabled={!firebaseReady || signInLoading}
              >
                <GoogleIcon />
                <span>{signInLoading ? "Connecting…" : "Continue with Google"}</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              {!firebaseReady && (
                <p className="config-notice">
                  Add your Firebase settings to <code>.env.local</code> to enable
                  sign-in. See the setup steps in the README.
                </p>
              )}
              {error && <p className="error-message" role="alert">{error}</p>}
              <p className="privacy-note">
                <span aria-hidden="true">♧</span> Just your learning, kept private.
              </p>
            </>
          )}
        </div>
      </section>

      <footer className="page-footer">
        <span>ONE PAGE AT A TIME</span>
        <span className="footer-separator">·</span>
        <span>MADE FOR THE LONG WAY</span>
      </footer>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="google-icon" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M21.35 12.22c0-.72-.06-1.42-.18-2.09H12v3.96h5.24a4.49 4.49 0 0 1-1.94 2.95v2.46h3.14c1.84-1.7 2.91-4.2 2.91-7.28Z" />
      <path fill="#34A853" d="M12 21.75c2.63 0 4.84-.87 6.45-2.35l-3.15-2.46c-.87.58-1.98.93-3.3.93-2.54 0-4.69-1.72-5.46-4.03H3.29v2.53A9.75 9.75 0 0 0 12 21.75Z" />
      <path fill="#FBBC05" d="M6.54 13.84a5.87 5.87 0 0 1 0-3.68V7.63H3.29a9.75 9.75 0 0 0 0 8.74l3.25-2.53Z" />
      <path fill="#EA4335" d="M12 6.13c1.43 0 2.72.49 3.73 1.47l2.8-2.8C16.83 3.2 14.63 2.25 12 2.25a9.75 9.75 0 0 0-8.71 5.38l3.25 2.53c.77-2.31 2.92-4.03 5.46-4.03Z" />
    </svg>
  );
}

export default App;
