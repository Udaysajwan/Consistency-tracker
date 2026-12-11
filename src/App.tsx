import { useEffect, useState, type FormEvent } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  onSnapshot,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore";
import { auth, db, firebaseReady } from "./firebase";

const coverColors = [
  { name: "Fern", value: "#526b52" },
  { name: "Terracotta", value: "#ad624a" },
  { name: "Indigo", value: "#4b5c7d" },
  { name: "Ochre", value: "#b18a43" },
  { name: "Berry", value: "#86566a" },
  { name: "Walnut", value: "#795b43" },
];

const weekdays = [
  { label: "S", name: "Sunday", value: 0 },
  { label: "M", name: "Monday", value: 1 },
  { label: "T", name: "Tuesday", value: 2 },
  { label: "W", name: "Wednesday", value: 3 },
  { label: "T", name: "Thursday", value: 4 },
  { label: "F", name: "Friday", value: 5 },
  { label: "S", name: "Saturday", value: 6 },
];

type Book = {
  id: string;
  title: string;
  coverColor: string;
  startDate: string;
  studyDays: number[];
  target: number;
  createdAt: Timestamp | null;
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [signInLoading, setSignInLoading] = useState(false);
  const [error, setError] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [bookError, setBookError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [savingBook, setSavingBook] = useState(false);
  const [title, setTitle] = useState("");
  const [coverColor, setCoverColor] = useState(coverColors[0].value);
  const [startDate, setStartDate] = useState(() => localDateString(new Date()));
  const [studyDays, setStudyDays] = useState([1, 2, 3, 4, 5]);
  const [target, setTarget] = useState("100");

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      setBooks([]);
      setBookError("");
    });
  }, []);

  useEffect(() => {
    if (!user || !db) {
      setBooks([]);
      setBooksLoading(false);
      return;
    }

    setBooksLoading(true);
    setBookError("");
    return onSnapshot(
      collection(db, "users", user.uid, "books"),
      (snapshot) => {
        const nextBooks = snapshot.docs.map((bookDoc) => {
          const data = bookDoc.data();
          return {
            id: bookDoc.id,
            title: data.title as string,
            coverColor: data.coverColor as string,
            startDate: data.startDate as string,
            studyDays: data.studyDays as number[],
            target: data.target as number,
            createdAt: (data.createdAt as Timestamp | undefined) ?? null,
          };
        });
        nextBooks.sort(
          (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
        );
        setBooks(nextBooks);
        setBooksLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load books:", snapshotError);
        setBookError("Your bookshelf couldn't be loaded. Check your connection and Firestore rules.");
        setBooksLoading(false);
      },
    );
  }, [user]);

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

  function resetBookForm() {
    setTitle("");
    setCoverColor(coverColors[0].value);
    setStartDate(localDateString(new Date()));
    setStudyDays([1, 2, 3, 4, 5]);
    setTarget("100");
  }

  async function handleCreateBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !db) return;
    if (studyDays.length === 0) {
      setBookError("Choose at least one study day.");
      return;
    }

    setSavingBook(true);
    setBookError("");
    try {
      await addDoc(collection(db, "users", user.uid, "books"), {
        title: title.trim(),
        coverColor,
        startDate,
        studyDays: [...studyDays].sort((a, b) => a - b),
        target: Number(target),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFormOpen(false);
      resetBookForm();
    } catch (saveError) {
      console.error("Could not create book:", saveError);
      setBookError("This book couldn't be saved. Check your connection and Firestore rules, then try again.");
    } finally {
      setSavingBook(false);
    }
  }

  function toggleStudyDay(day: number) {
    setStudyDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day],
    );
  }

  const shellClass = darkMode ? "app-shell dark" : "app-shell";

  return (
    <main className={shellClass}>
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Stillpoint home">
          <span className="wordmark-mark" aria-hidden="true">s.</span>
          <span>stillpoint</span>
        </a>
        <div className="topbar-actions">
          <button
            className="theme-toggle"
            type="button"
            onClick={() => setDarkMode((current) => !current)}
            aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
          >
            <span aria-hidden="true">{darkMode ? "☼" : "☾"}</span>
            <span className="theme-label">{darkMode ? "Light" : "Dark"} mode</span>
          </button>
          {user && (
            <button className="user-chip" type="button" onClick={handleSignOut}>
              {user.photoURL ? (
                <img className="user-chip-avatar" src={user.photoURL} alt="" />
              ) : (
                <span className="user-chip-avatar user-chip-fallback">
                  {user.displayName?.[0] ?? "S"}
                </span>
              )}
              <span className="user-chip-label">Sign out</span>
            </button>
          )}
        </div>
      </header>

      {authLoading ? (
        <div className="loading-state full-loading" role="status">Opening your library…</div>
      ) : user ? (
        <section className="bookshelf-page" aria-labelledby="bookshelf-heading">
          <div className="bookshelf-heading-row">
            <div>
              <div className="eyebrow"><span /> YOUR PERSONAL STUDY LIBRARY</div>
              <h1 id="bookshelf-heading" className="bookshelf-title">
                A shelf of <em>possibilities.</em>
              </h1>
              <p className="bookshelf-subtitle">
                {user.displayName ? `Welcome back, ${user.displayName.split(" ")[0]}. ` : ""}
                Every subject has a place to grow.
              </p>
            </div>
            <button className="add-book-button" type="button" onClick={() => {
              setBookError("");
              setFormOpen(true);
            }}>
              <span aria-hidden="true">+</span> Add a book
            </button>
          </div>

          {bookError && !formOpen && <p className="shelf-error" role="alert">{bookError}</p>}

          {booksLoading ? (
            <div className="loading-state shelf-loading" role="status">Dusting off your books…</div>
          ) : books.length ? (
            <div className="shelf-area" aria-label="Your books">
              <div className="book-grid">
                {books.map((book) => (
                  <article className="book-item" key={book.id}>
                    <button className="book-cover-button" type="button" disabled aria-label={`${book.title}, book details coming soon`}>
                      <div className="book-cover" style={{ backgroundColor: book.coverColor }}>
                        <div className="cover-frame">
                          <span className="cover-kicker">A STUDY IN</span>
                          <span className="cover-title">{book.title}</span>
                          <span className="cover-flourish" aria-hidden="true">✳</span>
                          <span className="cover-start">SINCE {formatShortDate(book.startDate)}</span>
                          <span className="cover-streak"><span aria-hidden="true">✦</span> 0 day streak</span>
                        </div>
                        <span className="book-spine" />
                      </div>
                    </button>
                    <div className="book-meta">
                      <div className="book-meta-row">
                        <span>Progress</span>
                        <span>0 / {book.target}</span>
                      </div>
                      <div className="progress-track" role="progressbar" aria-label={`${book.title} progress`} aria-valuenow={0} aria-valuemin={0} aria-valuemax={book.target}>
                        <span />
                      </div>
                      <p className="book-target">Target · {book.target} topics</p>
                    </div>
                  </article>
                ))}
                <AddBookTile onClick={() => {
                  setBookError("");
                  setFormOpen(true);
                }} />
              </div>
              <div className="shelf-plank" aria-hidden="true" />
            </div>
          ) : (
            <div className="empty-shelf">
              <span className="empty-shelf-icon" aria-hidden="true">✳</span>
              <h2>Your first book is waiting.</h2>
              <p>Give a subject its own little corner of your library.</p>
              <button className="add-book-button empty-add-button" type="button" onClick={() => setFormOpen(true)}>
                <span aria-hidden="true">+</span> Add your first book
              </button>
            </div>
          )}
        </section>
      ) : (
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
          </div>
        </section>
      )}

      <footer className="page-footer">
        <span>ONE PAGE AT A TIME</span>
        <span className="footer-separator">·</span>
        <span>MADE FOR THE LONG WAY</span>
      </footer>

      {formOpen && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingBook) setFormOpen(false);
          }}
        >
          <section className="book-dialog" role="dialog" aria-modal="true" aria-labelledby="book-dialog-title">
            <button className="dialog-close" type="button" onClick={() => setFormOpen(false)} disabled={savingBook} aria-label="Close form">
              ×
            </button>
            <div className="eyebrow"><span /> A NEW VOLUME</div>
            <h2 id="book-dialog-title">Make room on the shelf.</h2>
            <p className="dialog-intro">Set up a book for the subject you’re growing.</p>
            <form className="book-form" onSubmit={handleCreateBook}>
              <label className="form-field">
                <span>Book title</span>
                <input
                  autoFocus
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. DSA, GATE, NIMCET"
                  maxLength={48}
                  required
                />
              </label>

              <fieldset className="color-field">
                <legend>Cover colour</legend>
                <div className="color-options">
                  {coverColors.map((color) => (
                    <button
                      className={`color-swatch${coverColor === color.value ? " selected" : ""}`}
                      key={color.value}
                      type="button"
                      style={{ backgroundColor: color.value }}
                      onClick={() => setCoverColor(color.value)}
                      aria-label={color.name}
                      aria-pressed={coverColor === color.value}
                    />
                  ))}
                </div>
              </fieldset>

              <label className="form-field">
                <span>Start date</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  max={localDateString(new Date())}
                  required
                />
              </label>

              <fieldset className="study-days-field">
                <legend>Study days</legend>
                <div className="weekday-options">
                  {weekdays.map((day) => (
                    <button
                      className={`weekday-button${studyDays.includes(day.value) ? " selected" : ""}`}
                      key={day.name}
                      type="button"
                      onClick={() => toggleStudyDay(day.value)}
                      aria-label={day.name}
                      aria-pressed={studyDays.includes(day.value)}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
                <span className="field-hint">Unselected days are rest days.</span>
              </fieldset>

              <label className="form-field">
                <span>Target topics</span>
                <input
                  type="number"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  min="1"
                  max="100000"
                  step="1"
                  required
                />
              </label>

              {bookError && <p className="error-message form-error" role="alert">{bookError}</p>}
              <button className="submit-book-button" type="submit" disabled={savingBook || studyDays.length === 0}>
                {savingBook ? "Saving your book…" : "Add to my shelf"}
                <span aria-hidden="true">↗</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function AddBookTile({ onClick }: { onClick: () => void }) {
  return (
    <button className="add-book-tile" type="button" onClick={onClick}>
      <span className="add-tile-plus" aria-hidden="true">+</span>
      <span>Add another book</span>
    </button>
  );
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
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
