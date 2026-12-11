import { useEffect, useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  type Timestamp,
  writeBatch,
} from "firebase/firestore";
import { auth, db, firebaseReady } from "./firebase";
import {
  buildMonthlyCalendar,
  entriesInMonth,
  formatMonthHeading,
  shiftMonth,
} from "./monthlyHeatmap";
import { calculateStreakStats, formatLocalDate } from "./streaks";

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
  entryDates: string[];
  totalDaysStudied: number;
  currentStreak: number;
  longestStreak: number;
  completedChapters: number;
  createdAt: Timestamp | null;
};

type JournalEntry = {
  id: string;
  date: string;
  topics: string[];
  timeSpentMinutes: number;
  problemsSolved: number;
  codeReference: string;
  notes: string;
  createdAt: Timestamp | null;
};

type ChapterStatus = "not_started" | "in_progress" | "done";

type Chapter = {
  id: string;
  title: string;
  status: ChapterStatus;
};

type AuthMode = "sign-in" | "create-account";

function emailAuthErrorMessage(error: unknown, mode: AuthMode) {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : "";

  switch (code) {
    case "auth/email-already-in-use":
      return "An account already uses this email. Try signing in instead.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect. Check your details or create an account.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact the site administrator.";
    case "auth/operation-not-allowed":
      return "Email/password sign-in is disabled. Enable it in Firebase Authentication settings.";
    case "auth/unauthorized-domain":
      return "This website isn't authorized for Firebase Authentication. Add its domain in Firebase settings.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Couldn't reach Firebase. Check your connection and try again.";
    default:
      return mode === "create-account"
        ? "We couldn't create your account. Please try again."
        : "We couldn't sign you in. Please check your details and try again.";
  }
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [signInLoading, setSignInLoading] = useState(false);
  const [error, setError] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [darkMode, setDarkMode] = useState(true);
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
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [openingBookId, setOpeningBookId] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      setBooks([]);
      setBookError("");
      setActiveBookId(null);
    });
  }, []);

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", darkMode ? "#242820" : "#f5f0e5");
  }, [darkMode]);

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
            entryDates: (data.entryDates as string[] | undefined) ?? [],
            totalDaysStudied: (data.totalDaysStudied as number | undefined) ?? 0,
            currentStreak: (data.currentStreak as number | undefined) ?? 0,
            longestStreak: (data.longestStreak as number | undefined) ?? 0,
            completedChapters: (data.completedChapters as number | undefined) ?? 0,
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

  async function handleEmailAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    setError("");
    setSignInLoading(true);
    try {
      if (authMode === "create-account") {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (authError) {
      console.error("Email/password authentication failed:", authError);
      setError(emailAuthErrorMessage(authError, authMode));
    } finally {
      setSignInLoading(false);
    }
  }

  function switchAuthMode(mode: AuthMode) {
    setAuthMode(mode);
    setPassword("");
    setError("");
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
        entryDates: [],
        totalDaysStudied: 0,
        currentStreak: 0,
        longestStreak: 0,
        completedChapters: 0,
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

  function openBook(bookId: string) {
    if (openingBookId) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActiveBookId(bookId);
      return;
    }

    setOpeningBookId(bookId);
    window.setTimeout(() => {
      setActiveBookId(bookId);
      setOpeningBookId(null);
    }, 560);
  }

  const shellClass = darkMode ? "app-shell dark" : "app-shell";
  const activeBook = books.find((book) => book.id === activeBookId);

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
        activeBook ? (
          <BookInside book={activeBook} user={user} onBack={() => setActiveBookId(null)} />
        ) : <section className="bookshelf-page" aria-labelledby="bookshelf-heading">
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
                {books.map((book) => {
                  const cardStats = calculateStreakStats(
                    book.startDate,
                    book.studyDays,
                    book.entryDates,
                    localDateString(new Date()),
                  );
                  return (
                  <article className="book-item" key={book.id}>
                    <button
                      className={`book-cover-button${openingBookId === book.id ? " cover-opening" : ""}`}
                      type="button"
                      onClick={() => openBook(book.id)}
                      disabled={Boolean(openingBookId)}
                      aria-label={openingBookId === book.id ? `Opening ${book.title}` : `Open ${book.title}`}
                    >
                      <div className="book-cover" style={{ backgroundColor: book.coverColor }}>
                        <div className="cover-frame">
                          <span className="cover-kicker">A STUDY IN</span>
                          <span className="cover-title">{book.title}</span>
                          <span className="cover-flourish" aria-hidden="true">✳</span>
                          <span className="cover-start">SINCE {formatShortDate(book.startDate)}</span>
                          <span className="cover-streak"><span aria-hidden="true">✦</span> {cardStats.currentStreak} day streak</span>
                        </div>
                        <span className="book-spine" />
                      </div>
                    </button>
                    <div className="book-meta">
                      <div className="book-meta-row">
                        <span>Chapters complete</span>
                        <span>{book.completedChapters} / {book.target}</span>
                      </div>
                      <div className="progress-track" role="progressbar" aria-label={`${book.title} progress`} aria-valuenow={Math.min(book.completedChapters, book.target)} aria-valuemin={0} aria-valuemax={book.target}>
                        <span style={{ width: `${Math.min(100, Math.round((book.completedChapters / book.target) * 100))}%` }} />
                      </div>
                      <p className="book-target">Target · {book.target} topics</p>
                    </div>
                  </article>
                  );
                })}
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
            <div className="auth-divider"><span>OR USE EMAIL</span></div>
            <form className="auth-form" onSubmit={handleEmailAuth}>
              <label className="form-field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={!firebaseReady || signInLoading}
                />
              </label>
              <label className="form-field">
                <span>Password</span>
                <input
                  type="password"
                  name="password"
                  autoComplete={authMode === "create-account" ? "new-password" : "current-password"}
                  minLength={authMode === "create-account" ? 6 : undefined}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={!firebaseReady || signInLoading}
                />
              </label>
              <button
                className="email-auth-button"
                type="submit"
                disabled={!firebaseReady || signInLoading}
              >
                {signInLoading
                  ? "Connecting…"
                  : authMode === "create-account"
                    ? "Create account"
                    : "Sign in with email"}
              </button>
            </form>
            <p className="auth-mode-switch">
              {authMode === "create-account" ? "Already have an account?" : "New to Stillpoint?"}
              <button
                type="button"
                onClick={() => switchAuthMode(authMode === "create-account" ? "sign-in" : "create-account")}
                disabled={signInLoading}
              >
                {authMode === "create-account" ? "Sign in" : "Create account"}
              </button>
            </p>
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

function BookInside({
  book,
  user,
  onBack,
}: {
  book: Book;
  user: User;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<"summary" | "chapters" | "journal">("summary");
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [entryError, setEntryError] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(true);
  const [chapterError, setChapterError] = useState("");
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [savingChapter, setSavingChapter] = useState(false);
  const [entryFormOpen, setEntryFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [entryDate, setEntryDate] = useState(() => localDateString(new Date()));
  const [topicsText, setTopicsText] = useState("");
  const [timeSpent, setTimeSpent] = useState("30");
  const [problemsSolved, setProblemsSolved] = useState("0");
  const [codeReference, setCodeReference] = useState("");
  const [notes, setNotes] = useState("");
  const [heatmapMonth, setHeatmapMonth] = useState(() => localDateString(new Date()).slice(0, 7));
  const today = localDateString(new Date());
  const entriesPath = ["users", user.uid, "books", book.id, "entries"] as const;
  const chaptersPath = ["users", user.uid, "books", book.id, "chapters"] as const;

  useEffect(() => {
    if (!db) {
      setEntryError("Firestore is not configured.");
      setEntriesLoading(false);
      return;
    }

    setEntries([]);
    setEntriesLoading(true);
    setEntryError("");
    return onSnapshot(
      collection(db, ...entriesPath),
      (snapshot) => {
        const nextEntries = snapshot.docs.map((entryDoc) => {
          const data = entryDoc.data();
          return {
            id: entryDoc.id,
            date: (data.date as string | undefined) ?? entryDoc.id,
            topics: (data.topics as string[] | undefined) ?? [],
            timeSpentMinutes: (data.timeSpentMinutes as number | undefined) ?? 0,
            problemsSolved: (data.problemsSolved as number | undefined) ?? 0,
            codeReference: (data.codeReference as string | undefined) ?? "",
            notes: (data.notes as string | undefined) ?? "",
            createdAt: (data.createdAt as Timestamp | undefined) ?? null,
          };
        });
        nextEntries.sort((a, b) => b.date.localeCompare(a.date));
        setEntries(nextEntries);
        setEntriesLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load journal entries:", snapshotError);
        setEntryError("Your journal couldn't be loaded. Check your connection and Firestore rules.");
        setEntriesLoading(false);
      },
    );
  }, [user.uid, book.id]);

  useEffect(() => {
    if (!db) {
      setChapterError("Firestore is not configured.");
      setChaptersLoading(false);
      return;
    }

    setChapters([]);
    setChaptersLoading(true);
    setChapterError("");
    return onSnapshot(
      collection(db, ...chaptersPath),
      (snapshot) => {
        const nextChapters = snapshot.docs.map((chapterDoc) => {
          const data = chapterDoc.data();
          const status = data.status;
          return {
            id: chapterDoc.id,
            title: (data.title as string | undefined) ?? "Untitled topic",
            status: status === "done" || status === "in_progress" ? status : "not_started",
          };
        });
        nextChapters.sort((a, b) => a.title.localeCompare(b.title));
        setChapters(nextChapters);
        setChaptersLoading(false);
      },
      (snapshotError) => {
        console.error("Could not load chapters:", snapshotError);
        setChapterError("Your chapters couldn't be loaded. Check your connection and Firestore rules.");
        setChaptersLoading(false);
      },
    );
  }, [user.uid, book.id]);

  const stats = calculateStreakStats(
    book.startDate,
    book.studyDays,
    entries.map((entry) => entry.date),
    today,
  );
  const todayEntry = entries.find((entry) => entry.date === today);

  function resetEntryForm(date = today) {
    setEntryDate(date);
    setTopicsText("");
    setTimeSpent("30");
    setProblemsSolved("0");
    setCodeReference("");
    setNotes("");
  }

  function openEntryForm(entry?: JournalEntry) {
    setEntryError("");
    setEditingEntry(entry ?? null);
    if (entry) {
      setEntryDate(entry.date);
      setTopicsText(entry.topics.join(", "));
      setTimeSpent(String(entry.timeSpentMinutes));
      setProblemsSolved(String(entry.problemsSolved));
      setCodeReference(entry.codeReference);
      setNotes(entry.notes);
    } else {
      resetEntryForm();
    }
    setEntryFormOpen(true);
  }

  async function handleSaveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) return;

    const conflictingEntry = entries.find(
      (entry) => entry.date === entryDate && entry.id !== editingEntry?.id,
    );
    if (conflictingEntry) {
      setEntryError("There is already an entry for that day. Edit or delete it instead.");
      return;
    }

    const topics = topicsText
      .split(/[,\n]/)
      .map((topic) => topic.trim())
      .filter(Boolean);
    const nextEntryDates = new Set(entries.map((entry) => entry.date));
    nextEntryDates.add(entryDate);
    const nextStats = calculateStreakStats(
      book.startDate,
      book.studyDays,
      [...nextEntryDates],
      localDateString(new Date()),
    );
    const entryRef = doc(db, ...entriesPath, entryDate);
    const bookRef = doc(db, "users", user.uid, "books", book.id);
    const batch = writeBatch(db);

    batch.set(entryRef, {
      date: entryDate,
      topics,
      timeSpentMinutes: Number(timeSpent),
      problemsSolved: Number(problemsSolved),
      codeReference: codeReference.trim(),
      notes: notes.trim(),
      createdAt: editingEntry?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      bookRef,
      {
        entryDates: [...nextEntryDates].sort(),
        totalDaysStudied: nextStats.totalDaysStudied,
        currentStreak: nextStats.currentStreak,
        longestStreak: nextStats.longestStreak,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    setSavingEntry(true);
    setEntryError("");
    try {
      await batch.commit();
      setEntryFormOpen(false);
      setEditingEntry(null);
      resetEntryForm();
    } catch (saveError) {
      console.error("Could not save journal entry:", saveError);
      setEntryError("This entry couldn't be saved. Check your connection and Firestore rules, then try again.");
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleDeleteEntry(entry: JournalEntry) {
    if (!db || !window.confirm(`Delete your entry for ${formatLongDate(entry.date)}?`)) {
      return;
    }

    const nextEntryDates = new Set(
      entries.filter((current) => current.id !== entry.id).map((current) => current.date),
    );
    const nextStats = calculateStreakStats(
      book.startDate,
      book.studyDays,
      [...nextEntryDates],
      localDateString(new Date()),
    );
    const batch = writeBatch(db);
    batch.delete(doc(db, ...entriesPath, entry.id));
    batch.set(
      doc(db, "users", user.uid, "books", book.id),
      {
        entryDates: [...nextEntryDates].sort(),
        totalDaysStudied: nextStats.totalDaysStudied,
        currentStreak: nextStats.currentStreak,
        longestStreak: nextStats.longestStreak,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    setDeletingEntryId(entry.id);
    setEntryError("");
    try {
      await batch.commit();
    } catch (deleteError) {
      console.error("Could not delete journal entry:", deleteError);
      setEntryError("This entry couldn't be deleted. Check your connection and Firestore rules, then try again.");
    } finally {
      setDeletingEntryId(null);
    }
  }

  async function handleAddChapter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) return;

    setSavingChapter(true);
    setChapterError("");
    try {
      await addDoc(collection(db, ...chaptersPath), {
        title: newChapterTitle.trim(),
        status: "not_started" satisfies ChapterStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewChapterTitle("");
    } catch (saveError) {
      console.error("Could not add chapter:", saveError);
      setChapterError("This topic couldn't be added. Check your connection and Firestore rules, then try again.");
    } finally {
      setSavingChapter(false);
    }
  }

  async function handleChapterStatusChange(chapter: Chapter, status: ChapterStatus) {
    if (!db || chapter.status === status) return;

    const updatedChapters = chapters.map((current) =>
      current.id === chapter.id ? { ...current, status } : current,
    );
    const completedChapters = updatedChapters.filter((current) => current.status === "done").length;
    const batch = writeBatch(db);
    batch.set(
      doc(db, ...chaptersPath, chapter.id),
      { status, updatedAt: serverTimestamp() },
      { merge: true },
    );
    batch.set(
      doc(db, "users", user.uid, "books", book.id),
      { completedChapters, updatedAt: serverTimestamp() },
      { merge: true },
    );

    setChapterError("");
    try {
      await batch.commit();
    } catch (updateError) {
      console.error("Could not update chapter status:", updateError);
      setChapterError("The topic status couldn't be changed. Check your connection and Firestore rules, then try again.");
    }
  }

  async function handleDeleteChapter(chapter: Chapter) {
    if (!db || !window.confirm(`Remove “${chapter.title}” from this book?`)) return;

    const completedChapters = chapters.filter(
      (current) => current.id !== chapter.id && current.status === "done",
    ).length;
    const batch = writeBatch(db);
    batch.delete(doc(db, ...chaptersPath, chapter.id));
    batch.set(
      doc(db, "users", user.uid, "books", book.id),
      { completedChapters, updatedAt: serverTimestamp() },
      { merge: true },
    );

    setChapterError("");
    try {
      await batch.commit();
    } catch (deleteError) {
      console.error("Could not delete chapter:", deleteError);
      setChapterError("The topic couldn't be removed. Check your connection and Firestore rules, then try again.");
    }
  }

  const completedChapters = chapters.filter((chapter) => chapter.status === "done").length;
  const chapterProgress = Math.min(100, Math.round((completedChapters / book.target) * 100));

  return (
    <section className="inside-page book-page-enter" aria-labelledby="inside-book-title">
      <button className="back-to-shelf" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Your bookshelf
      </button>
      <div className="inside-heading">
        <div>
          <div className="eyebrow"><span /> INSIDE YOUR BOOK</div>
          <h1 id="inside-book-title" className="inside-title">{book.title}</h1>
          <p className="inside-subtitle">A learning journey started {formatLongDate(book.startDate)}.</p>
        </div>
        <button className="add-book-button log-today-button" type="button" onClick={() => openEntryForm(todayEntry)} disabled={entriesLoading}>
          <span aria-hidden="true">+</span>
          {todayEntry ? "Edit today’s entry" : "Log today’s study"}
        </button>
      </div>

      <div className="book-tabs" role="tablist" aria-label={`${book.title} pages`}>
        <button
          className={`book-tab${tab === "summary" ? " active" : ""}`}
          id="summary-tab"
          type="button"
          role="tab"
          aria-selected={tab === "summary"}
          aria-controls="book-tab-content"
          onClick={() => setTab("summary")}
        >
          Summary
        </button>
        <button
          className={`book-tab${tab === "chapters" ? " active" : ""}`}
          id="chapters-tab"
          type="button"
          role="tab"
          aria-selected={tab === "chapters"}
          aria-controls="book-tab-content"
          onClick={() => setTab("chapters")}
        >
          Chapters <span className="tab-count">{chapters.length}</span>
        </button>
        <button
          className={`book-tab${tab === "journal" ? " active" : ""}`}
          id="journal-tab"
          type="button"
          role="tab"
          aria-selected={tab === "journal"}
          aria-controls="book-tab-content"
          onClick={() => setTab("journal")}
        >
          Journal <span className="tab-count">{entries.length}</span>
        </button>
      </div>

      {tab === "journal" && entryError && !entryFormOpen && <p className="shelf-error" role="alert">{entryError}</p>}
      {tab === "chapters" && chapterError && <p className="shelf-error" role="alert">{chapterError}</p>}

      <div id="book-tab-content" className="book-tab-content" role="tabpanel" aria-labelledby={`${tab}-tab`}>
        {tab === "summary" ? (
          <div className="summary-page">
            <div className="summary-note">
              <span className="summary-note-mark" aria-hidden="true">✳</span>
              <div>
                <span className="summary-label">YOUR JOURNEY BEGAN</span>
                <strong>{formatLongDate(book.startDate)}</strong>
                <span className="summary-detail">{stats.daysSinceStart} {stats.daysSinceStart === 1 ? "day" : "days"} since starting</span>
              </div>
            </div>
            <div className="stat-grid">
              <StatCard label="Days studied" value={stats.totalDaysStudied} detail="days with an entry" />
              <StatCard label="Current streak" value={stats.currentStreak} detail="study days in a row" accent />
              <StatCard label="Longest streak" value={stats.longestStreak} detail="your personal best" />
            </div>
            <div className="streak-explainer">
              <span aria-hidden="true">☼</span>
              <p>Rest days are part of the rhythm. Your streak only pauses when a planned study day passes without an entry.</p>
            </div>
            <Heatmap
              entries={entries}
              today={today}
              startDate={book.startDate}
              selectedMonth={heatmapMonth}
              onMonthChange={setHeatmapMonth}
            />
            {entriesLoading && <p className="subtle-loading" role="status">Gathering your study days…</p>}
            {!entriesLoading && entries.length === 0 && (
              <div className="summary-empty">
                <p>Your story starts with one study day.</p>
                <button className="text-action" type="button" onClick={() => openEntryForm()}>Write your first journal entry <span aria-hidden="true">↗</span></button>
              </div>
            )}
          </div>
        ) : tab === "chapters" ? (
          <div className="chapters-page">
            <div className="chapters-heading">
              <div>
                <h2>Chapters & topics</h2>
                <p>{completedChapters} of {book.target} target topics completed</p>
              </div>
              <div className="chapter-progress" role="progressbar" aria-label="Chapter completion" aria-valuenow={Math.min(completedChapters, book.target)} aria-valuemin={0} aria-valuemax={book.target}>
                <span style={{ width: `${chapterProgress}%` }} />
              </div>
            </div>
            <form className="add-chapter-form" onSubmit={handleAddChapter}>
              <label className="visually-hidden" htmlFor="new-chapter-title">Topic name</label>
              <input
                id="new-chapter-title"
                type="text"
                value={newChapterTitle}
                onChange={(event) => setNewChapterTitle(event.target.value)}
                placeholder="Add a topic, e.g. Arrays"
                maxLength={100}
                required
              />
              <button className="add-book-button" type="submit" disabled={savingChapter}>
                <span aria-hidden="true">+</span> {savingChapter ? "Adding…" : "Add topic"}
              </button>
            </form>
            {chaptersLoading ? (
              <div className="loading-state shelf-loading" role="status">Arranging your chapters…</div>
            ) : chapters.length ? (
              <div className="chapter-list">
                {chapters.map((chapter) => (
                  <article className={`chapter-row chapter-${chapter.status}`} key={chapter.id}>
                    <span className="chapter-mark" aria-hidden="true">{chapter.status === "done" ? "✓" : chapter.status === "in_progress" ? "◌" : "○"}</span>
                    <span className="chapter-title">{chapter.title}</span>
                    <label className="visually-hidden" htmlFor={`chapter-status-${chapter.id}`}>Status for {chapter.title}</label>
                    <select
                      id={`chapter-status-${chapter.id}`}
                      className="chapter-status-select"
                      value={chapter.status}
                      onChange={(event) => {
                        const status = event.target.value;
                        if (isChapterStatus(status)) handleChapterStatusChange(chapter, status);
                      }}
                    >
                      <option value="not_started">Not started</option>
                      <option value="in_progress">In progress</option>
                      <option value="done">Done</option>
                    </select>
                    <button className="chapter-delete" type="button" onClick={() => handleDeleteChapter(chapter)} aria-label={`Delete ${chapter.title}`}>×</button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="chapter-empty">
                <span aria-hidden="true">✳</span>
                <h3>Every book begins with a chapter.</h3>
                <p>Add the topics you want to work through, then update their status as you go.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="journal-page">
            <div className="journal-heading">
              <div>
                <h2>Study journal</h2>
                <p>A page for each day you show up.</p>
              </div>
              <button className="secondary-add-button" type="button" onClick={() => openEntryForm()} disabled={entriesLoading}>
                <span aria-hidden="true">+</span> Add entry
              </button>
            </div>

            {entriesLoading ? (
              <div className="loading-state shelf-loading" role="status">Turning to your journal…</div>
            ) : entries.length ? (
              <div className="journal-list">
                {entries.map((entry) => (
                  <article className="journal-entry" key={entry.id}>
                    <div className="entry-date-column">
                      <span className="entry-weekday">{formatWeekday(entry.date)}</span>
                      <span className="entry-date-number">{formatDayNumber(entry.date)}</span>
                      <span className="entry-month">{formatMonthYear(entry.date)}</span>
                    </div>
                    <div className="entry-content">
                      <div className="entry-heading-row">
                        <div>
                          <h3>{formatLongDate(entry.date)}</h3>
                          <div className="entry-metrics">
                            <span>{formatDuration(entry.timeSpentMinutes)}</span>
                            <span>{entry.problemsSolved} {entry.problemsSolved === 1 ? "problem" : "problems"}</span>
                          </div>
                        </div>
                        <div className="entry-actions">
                          <button type="button" onClick={() => openEntryForm(entry)}>Edit</button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry)}
                            disabled={deletingEntryId === entry.id}
                          >
                            {deletingEntryId === entry.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>
                      {entry.topics.length > 0 && (
                        <div className="entry-topics">
                          {entry.topics.map((topic, index) => <span className="topic-pill" key={`${topic}-${index}`}>{topic}</span>)}
                        </div>
                      )}
                      {entry.codeReference && (
                        <EntryCodeReference value={entry.codeReference} />
                      )}
                      {entry.notes && <p className="entry-notes">{entry.notes}</p>}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="journal-empty">
                <span aria-hidden="true">✳</span>
                <h3>No pages written yet.</h3>
                <p>After a study session, leave yourself a note for the next one.</p>
                <button className="text-action" type="button" onClick={() => openEntryForm()}>Write the first page <span aria-hidden="true">↗</span></button>
              </div>
            )}
          </div>
        )}
      </div>

      {entryFormOpen && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingEntry) setEntryFormOpen(false);
          }}
        >
          <section className="book-dialog entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title">
            <button className="dialog-close" type="button" onClick={() => setEntryFormOpen(false)} disabled={savingEntry} aria-label="Close form">
              ×
            </button>
            <div className="eyebrow"><span /> {editingEntry ? "A PAGE ALREADY WRITTEN" : "A NEW JOURNAL PAGE"}</div>
            <h2 id="entry-dialog-title">{editingEntry ? "Edit your study day." : "Save today’s progress."}</h2>
            <p className="dialog-intro">A little detail now makes it easier to pick up where you left off.</p>
            <form className="book-form" onSubmit={handleSaveEntry}>
              <label className="form-field">
                <span>Date</span>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(event) => setEntryDate(event.target.value)}
                  min={book.startDate}
                  max={today}
                  disabled={Boolean(editingEntry)}
                  required
                />
              </label>
              <label className="form-field">
                <span>Topics covered</span>
                <input
                  type="text"
                  value={topicsText}
                  onChange={(event) => setTopicsText(event.target.value)}
                  placeholder="Arrays, recursion, sorting…"
                  maxLength={240}
                />
              </label>
              <div className="entry-number-fields">
                <label className="form-field">
                  <span>Time spent (minutes)</span>
                  <input
                    type="number"
                    value={timeSpent}
                    onChange={(event) => setTimeSpent(event.target.value)}
                    min="0"
                    max="1440"
                    step="1"
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Problems solved</span>
                  <input
                    type="number"
                    value={problemsSolved}
                    onChange={(event) => setProblemsSolved(event.target.value)}
                    min="0"
                    max="100000"
                    step="1"
                    required
                  />
                </label>
              </div>
              <label className="form-field">
                <span>Code snippet or link <span className="optional-label">optional</span></span>
                <textarea
                  value={codeReference}
                  onChange={(event) => setCodeReference(event.target.value)}
                  placeholder="Paste a URL or a small code snippet…"
                  rows={3}
                  maxLength={5000}
                />
              </label>
              <label className="form-field">
                <span>Notes <span className="optional-label">optional</span></span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="What clicked? What will you try next?"
                  rows={3}
                  maxLength={3000}
                />
              </label>
              {entryError && <p className="error-message form-error" role="alert">{entryError}</p>}
              <button className="submit-book-button" type="submit" disabled={savingEntry}>
                {savingEntry ? "Saving your page…" : editingEntry ? "Save changes" : "Save journal entry"}
                <span aria-hidden="true">↗</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: number;
  detail: string;
  accent?: boolean;
}) {
  return (
    <article className={`stat-card${accent ? " stat-card-accent" : ""}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  );
}

function Heatmap({
  entries,
  today,
  startDate,
  selectedMonth,
  onMonthChange,
}: {
  entries: JournalEntry[];
  today: string;
  startDate: string;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
}) {
  const monthEntries = entriesInMonth(entries, selectedMonth);
  const entryMap = new Map(monthEntries.map((entry) => [entry.date, entry]));
  const weeks = buildMonthlyCalendar(selectedMonth, startDate, today);
  const monthMinutes = monthEntries.reduce((total, entry) => total + entry.timeSpentMinutes, 0);
  const canGoPrevious = selectedMonth > startDate.slice(0, 7);
  const canGoNext = selectedMonth < today.slice(0, 7);

  return (
    <section className="heatmap-section" aria-labelledby="heatmap-title">
      <div className="heatmap-heading">
        <div>
          <h2 id="heatmap-title">A month of showing up</h2>
          <p>Each mark is a journal day. Rest days stay quiet.</p>
        </div>
        <div className="month-switcher" role="group" aria-label="Choose heatmap month">
          <button
            className="month-nav-button"
            type="button"
            onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
            disabled={!canGoPrevious}
            aria-label="Previous month"
          >
            ‹
          </button>
          <strong className="month-title" aria-live="polite">{formatMonthHeading(selectedMonth)}</strong>
          <button
            className="month-nav-button"
            type="button"
            onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
            disabled={!canGoNext}
            aria-label="Next month"
          >
            ›
          </button>
        </div>
      </div>
      <p className="month-summary">
        {monthEntries.length} {monthEntries.length === 1 ? "study day" : "study days"}
        <span aria-hidden="true"> · </span>
        {formatDuration(monthMinutes)} total
      </p>
      <div className="monthly-calendar" role="grid" aria-label={`Study activity for ${formatMonthHeading(selectedMonth)}`}>
        <div className="monthly-weekday-row" role="row">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((weekday) => (
            <span role="columnheader" key={weekday}>{weekday}</span>
          ))}
        </div>
        {weeks.map((week, weekIndex) => (
          <div className="monthly-week-row" role="row" key={weekIndex}>
            {week.map((cell, dayIndex) => {
              if (!cell) {
                return <span className="monthly-day monthly-day-empty" role="gridcell" aria-label="No date" key={dayIndex} />;
              }
              const entry = entryMap.get(cell.date);
              const minutes = entry?.timeSpentMinutes ?? 0;
              const level = !entry ? 0 : minutes >= 120 ? 4 : minutes >= 60 ? 3 : minutes >= 30 ? 2 : 1;
              const label = entry
                ? `${formatLongDate(cell.date)} · ${formatDuration(minutes)} studied`
                : `${formatLongDate(cell.date)} · no entry`;
              return (
                <span
                  className={`monthly-day level-${level}`}
                  role="gridcell"
                  aria-label={label}
                  title={label}
                  key={cell.date}
                >
                  <span>{cell.day}</span>
                  {entry && <i aria-hidden="true" />}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        <span>Less</span>
        <i className="level-0" />
        <i className="level-1" />
        <i className="level-2" />
        <i className="level-3" />
        <i className="level-4" />
        <span>More</span>
      </div>
    </section>
  );
}

function isChapterStatus(value: string): value is ChapterStatus {
  return value === "not_started" || value === "in_progress" || value === "done";
}

function EntryCodeReference({ value }: { value: string }) {
  const link = getHttpUrl(value);
  return link ? (
    <a className="entry-code-link" href={link} target="_blank" rel="noopener noreferrer">
      View code or solution <span aria-hidden="true">↗</span>
    </a>
  ) : (
    <pre className="entry-code-snippet"><code>{value}</code></pre>
  );
}

function getHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function localDateString(date: Date) {
  return formatLocalDate(date);
}

function formatShortDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
}

function formatLongDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatWeekday(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: "short" });
}

function formatDayNumber(dateString: string) {
  const [, , day] = dateString.split("-").map(Number);
  return day;
}

function formatMonthYear(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!hours) return `${remainingMinutes} min`;
  if (!remainingMinutes) return `${hours} hr`;
  return `${hours} hr ${remainingMinutes} min`;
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
