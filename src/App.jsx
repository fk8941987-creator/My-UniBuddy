import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const AUTH_VIEWS = new Set(["dashboard", "courses", "documents", "profile", "ai", "admin"]);

const INITIAL_COURSES = [
  { code: "CSE 4104", name: "Software Development III", assessments: 5, pdfs: 12 },
  { code: "CSE 4105", name: "Database Systems", assessments: 3, pdfs: 6 },
  { code: "CSE 4106", name: "Computer Networks", assessments: 2, pdfs: 3 },
  { code: "CSE 3217", name: "Bioinformatics", assessments: 1, pdfs: 1 },
  { code: "CSE 3107", name: "Operating Systems", assessments: 1, pdfs: 1 },
];

const INITIAL_ASSESSMENTS = [
  { id: 1, title: "Week 5 UI/UX Design", course: "CSE 4104", type: "Assignment", due: "Fri 04 Dec" },
  { id: 2, title: "Quiz 3 — Normalisation", course: "CSE 4105", type: "Quiz", due: "Thu 03 Dec" },
  { id: 3, title: "Lab report 04", course: "CSE 4106", type: "Lab Report", due: "Tue 01 Dec" },
];

const INITIAL_DOCUMENTS = [
  { id: 1, name: "SystemDesign.pdf", course: "CSE 4104", size: "2.4 MB", status: "Indexed" },
  { id: 2, name: "SRS.pdf", course: "CSE 4104", size: "1.8 MB", status: "Indexed" },
  { id: 3, name: "CSE4104-Lecture-03.pdf", course: "CSE 4104", size: "3.1 MB", status: "Indexed" },
  { id: 4, name: "Normalisation-Notes.pdf", course: "CSE 4105", size: "1.2 MB", status: "Indexed" },
];

const REQUESTS_BY_DAY = [
  { day: "M", count: 38 },
  { day: "T", count: 52 },
  { day: "W", count: 31 },
  { day: "T", count: 68 },
  { day: "F", count: 59 },
  { day: "S", count: 24 },
  { day: "S", count: 44 },
];

const ADMIN_ACCOUNTS = [
  { email: "abid@student.nubtk.edu.bd", active: "2 min ago" },
  { email: "rahman@student.nubtk.edu.bd", active: "1 hr ago" },
  { email: "karim@student.nubtk.edu.bd", active: "Yesterday" },
];

function getReply(question) {
  const q = question.toLowerCase();
  if (q.includes("pgvector")) {
    return {
      text: "Keyword search misses meaning. pgvector stores one embedding per chunk, so related passages can be retrieved even when the words differ.",
      citations: ["SystemDesign.pdf · p.6", "SRS.pdf · p.9"],
    };
  }
  if (q.includes("due")) {
    return {
      text: "You have Week 5 UI/UX Design due Fri 04 Dec, Quiz 3 — Normalisation due Thu 03 Dec, and Lab report 04 due Tue 01 Dec.",
      citations: ["Dashboard · Assessments"],
    };
  }
  if (q.includes("er")) {
    return {
      text: "Core ER entities include Student, Course, Assessment, Document, and ChatMessage linked by foreign keys.",
      citations: ["SRS.pdf · p.11"],
    };
  }
  return {
    text: "Based on the indexed notes in this course, your question maps to the key concepts covered in Week 4 lecture slides.",
    citations: ["CSE4104-Lecture-03.pdf · p.9"],
  };
}

export default function App() {
  const [view, setView] = useState("home");
  const [authMode, setAuthMode] = useState("signup");
  const [userName, setUserName] = useState("Abid Hasan");
  const [userEmail, setUserEmail] = useState("abid@student.nubtk.edu.bd");

  const [courses] = useState(INITIAL_COURSES);
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS);
  const [documents, setDocuments] = useState(INITIAL_DOCUMENTS);
  const [profileTab, setProfileTab] = useState("account");

  // Auth form state
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirm, setAuthConfirm] = useState("");
  const [authTerms, setAuthTerms] = useState(false);
  const [authErrors, setAuthErrors] = useState({});

  // Document upload state
  const [docCourse, setDocCourse] = useState(INITIAL_COURSES[0].code);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  // Profile state
  const [profName, setProfName] = useState("Abid Hasan");
  const [profUniversity, setProfUniversity] = useState("Northern University of Business and Technology Khulna");
  const [profDept, setProfDept] = useState("Computer Science and Engineering");
  const [currPass, setCurrPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [twoFA, setTwoFA] = useState(false);
  const [notifyDeadlines, setNotifyDeadlines] = useState(true);
  const [notifyIndexing, setNotifyIndexing] = useState(true);

  // AI chat state
  const [aiCourse, setAiCourse] = useState(INITIAL_COURSES[0].code);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Ask about any topic in this course. You will see the document and page for every answer.",
      citations: [],
    },
  ]);
  const chatEndRef = useRef(null);

  // Assessment modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [assTitle, setAssTitle] = useState("");
  const [assCourse, setAssCourse] = useState(INITIAL_COURSES[0].code);
  const [assType, setAssType] = useState("Assignment");
  const [assDue, setAssDue] = useState("");

  // Toast state
  const [toasts, setToasts] = useState([]);

  const isAuthView = AUTH_VIEWS.has(view);
  const firstName = userName.split(" ")[0] || "Student";
  const maxRequests = Math.max(...REQUESTS_BY_DAY.map((d) => d.count));

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function showToast(msg) {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }

  function go(nextView, mode) {
    if (mode) setAuthMode(mode);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAuthSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (authMode === "signup" && authName.trim().length < 2) {
      errs.name = "Please enter your full name.";
    }
    if (!authEmail.includes("@")) {
      errs.email = "Enter a valid institutional email.";
    }
    if (authPassword.length < 8) {
      errs.password = "Password must be at least 8 characters.";
    }
    if (authMode === "signup" && authPassword !== authConfirm) {
      errs.confirm = "Passwords do not match.";
    }
    if (authMode === "signup" && !authTerms) {
      errs.terms = "Please agree to the terms of use.";
    }
    setAuthErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const finalName = authName.trim() || userName;
    setUserName(finalName);
    setProfName(finalName);
    setUserEmail(authEmail.trim());
    setAuthPassword("");
    setAuthConfirm("");
    go("dashboard");
    showToast("Signed in to UniBuddy.");
  }

  function handlePdfUpload() {
    setUploadError("");
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setUploadError("Choose a PDF file first.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("Only .pdf files are allowed.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setUploadError("File exceeds the 20 MB limit.");
      return;
    }
    const sizeMb = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
    setDocuments((prev) => [
      { id: Date.now(), name: file.name, course: docCourse, size: sizeMb, status: "Indexed" },
      ...prev,
    ]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    showToast(`Added ${file.name} (${docCourse}).`);
  }

  function sendChat(questionText) {
    const q = questionText.trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: "user", text: q, citations: [] }]);
    setChatInput("");
    const ans = getReply(q);
    setTimeout(() => {
      setMessages((prev) => [...prev, { role: "bot", text: ans.text, citations: ans.citations }]);
    }, 220);
  }

  function handleAssessmentSubmit(e) {
    e.preventDefault();
    if (!assTitle.trim() || !assDue) {
      showToast("Fill in title and due date.");
      return;
    }
    setAssessments((prev) => [
      { id: Date.now(), title: assTitle.trim(), course: assCourse, type: assType, due: assDue },
      ...prev,
    ]);
    setAssTitle("");
    setAssDue("");
    setModalOpen(false);
    showToast(`Added "${assTitle.trim()}".`);
  }

  function handlePasswordSubmit(e) {
    e.preventDefault();
    setPasswordError("");
    if (!currPass || newPass.length < 8) {
      setPasswordError("Enter your current password and a new password (8+ characters).");
      return;
    }
    setCurrPass("");
    setNewPass("");
    showToast("Password updated (mock).");
  }

  const sidebarItems = [
    { id: "dashboard", label: "Dashboard" },
    { id: "courses", label: "My courses" },
    { id: "documents", label: "Documents" },
    { id: "ai", label: "Ask UniBuddy" },
    { id: "profile", label: "My profile" },
    { id: "admin", label: "Admin" },
  ];

  return (
    <div className="min-h-screen bg-[#f1f5f6] text-[#0f1f24]">
      {/* Public Header */}
      {!isAuthView && (
        <header className="sticky top-0 z-50 h-16 border-b border-[#d7e1e4] bg-white">
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-5">
            <button onClick={() => go("home")} className="flex items-center gap-2.5 cursor-pointer" type="button">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0f6b6e] text-sm font-extrabold text-white">
                U
              </span>
              <span className="text-lg font-bold tracking-tight">UniBuddy</span>
            </button>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52676e]">
              <a href="#features" onClick={() => go("home")} className="hover:text-[#0f6b6e]">Features</a>
              <a href="#how-it-works" onClick={() => go("home")} className="hover:text-[#0f6b6e]">How it works</a>
              <a href="#about" onClick={() => go("home")} className="hover:text-[#0f6b6e]">About</a>
            </nav>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => go("register", "signin")}
                className="rounded-lg border border-[#d7e1e4] bg-white px-3.5 py-2 text-sm font-semibold text-[#0a5053] hover:border-[#0f6b6e] cursor-pointer"
                type="button"
              >
                Sign in
              </button>
              <button
                onClick={() => go("register", "signup")}
                className="rounded-lg bg-[#0f6b6e] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                type="button"
              >
                Get started
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Authenticated Topbar */}
      {isAuthView && (
        <header className="sticky top-0 z-50 h-16 border-b border-[#d7e1e4] bg-white">
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-5">
            <div className="flex items-center gap-6">
              <button onClick={() => go("dashboard")} className="flex items-center gap-2.5 cursor-pointer" type="button">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0f6b6e] text-sm font-extrabold text-white">
                  U
                </span>
                <span className="text-lg font-bold tracking-tight">UniBuddy</span>
              </button>
              <nav className="hidden lg:flex items-center gap-1">
                {["dashboard", "courses", "documents", "ai"].map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => go(id)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
                      view === id ? "bg-[#e6f0f0] text-[#0f6b6e]" : "text-[#52676e] hover:bg-[#e6f0f0]"
                    }`}
                  >
                    {id === "dashboard" ? "Overview" : id === "courses" ? "My courses" : id === "documents" ? "Documents" : "Ask UniBuddy"}
                  </button>
                ))}
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="search"
                placeholder="Search courses or PDFs..."
                className="hidden md:block w-52 rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-1.5 text-sm focus:border-[#0f6b6e] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => showToast("No unread notifications.")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#d7e1e4] bg-white text-sm cursor-pointer"
                aria-label="Notifications"
              >
                &#128276;
              </button>
              <button
                type="button"
                onClick={() => go("profile")}
                className="grid h-9 w-9 place-items-center rounded-full bg-[#d7ecec] text-xs font-bold text-[#0a5053] cursor-pointer"
                aria-label="Profile"
              >
                {userName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* App Shell */}
      <div className="flex min-h-[calc(100vh-4rem)]">
        {isAuthView && (
          <aside className="hidden lg:flex w-56 shrink-0 flex-col justify-between border-r border-[#d7e1e4] bg-white px-3 py-4">
            <nav className="flex flex-col gap-1">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.id)}
                  className={`flex items-center rounded-lg px-3.5 py-2.5 text-left text-sm cursor-pointer ${
                    view === item.id
                      ? "bg-[#d7ecec] font-semibold text-[#0a5053]"
                      : "font-medium text-[#52676e] hover:bg-[#e6f0f0] hover:text-[#0a5053]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => {
                go("home");
                showToast("Signed out.");
              }}
              className="w-full rounded-lg px-3.5 py-2 text-sm font-medium text-[#52676e] hover:bg-[#e6f0f0] cursor-pointer"
            >
              Sign out
            </button>
          </aside>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 pb-24 lg:pb-10">
          {/* VIEW 1: HOME */}
          {view === "home" && (
            <div className="space-y-8">
              <div className="grid gap-8 rounded-2xl border border-[#d7e1e4] bg-gradient-to-br from-[#e6f0f0] to-[#f5f8f9] p-6 md:grid-cols-2 md:p-10 items-center">
                <div>
                  <p className="mb-2 text-xs font-bold tracking-widest text-[#0f6b6e]">
                    AI STUDY COMPANION &middot; CSE4104-7C-T09
                  </p>
                  <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
                    Ask your notes.<br />Get the page.
                  </h1>
                  <p className="mt-3 max-w-md text-[#52676e]">
                    Upload the lecture PDFs your teachers gave you. Ask in plain language.
                    Get an answer with the exact document and page it came from.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => go("register", "signup")}
                      className="rounded-lg bg-[#0f6b6e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                    >
                      Start studying
                    </button>
                    <a
                      href="#how-it-works"
                      className="rounded-lg border border-[#d7ecec] bg-[#e6f0f0] px-5 py-2.5 text-sm font-semibold text-[#0a5053] hover:bg-[#d7ecec]"
                    >
                      See how it works
                    </a>
                  </div>
                  <p className="mt-4 text-xs text-[#52676e]">
                    Grounded in your PDFs &middot; Page-level citations &middot; One place for 5 courses
                  </p>
                </div>

                <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between text-sm">
                    <strong>Ask UniBuddy</strong>
                    <span className="text-[#52676e]">CSE 4104</span>
                  </div>
                  <div className="mb-2.5 rounded-lg bg-[#d7ecec] p-3 text-sm font-medium text-[#0a5053]">
                    Why does TCP need a three-way handshake?
                  </div>
                  <div className="rounded-lg border border-[#d7e1e4] bg-[#f8fafb] p-3 text-sm">
                    Both sides agree on initial sequence numbers before data is sent, preventing delayed duplicate packets from corrupting the session.
                  </div>
                  <p className="mt-2.5 text-xs text-[#52676e]">Source: CSE4104-Lecture-03.pdf, page 9</p>
                </div>
              </div>

              <section id="features">
                <h2 className="mb-4 text-xl font-bold">Everything in one place</h2>
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    ["Never miss a deadline", "Assessments sorted by due date. Overdue work flagged automatically."],
                    ["Your PDFs, your scope", "Only documents inside the selected course are searched."],
                    ["Answers you can check", "Every reply names the exact document and page number behind it."],
                  ].map(([title, desc]) => (
                    <article key={title} className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                      <h3 className="font-bold">{title}</h3>
                      <p className="mt-1.5 text-sm text-[#52676e]">{desc}</p>
                    </article>
                  ))}
                </div>
              </section>

              <section id="how-it-works">
                <h2 className="mb-4 text-xl font-bold">How it works</h2>
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    ["1", "Add your courses", "Organize assignments, quizzes, and lab reports by course code and due date."],
                    ["2", "Upload lecture PDFs", "Strict file validation accepts PDFs up to 20 MB per file."],
                    ["3", "Ask with citations", "Query your selected course and verify each answer against the cited page."],
                  ].map(([step, title, desc]) => (
                    <article key={step} className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                      <span className="mb-3 grid h-7 w-7 place-items-center rounded-full bg-[#d7ecec] text-xs font-bold text-[#0a5053]">
                        {step}
                      </span>
                      <h3 className="font-bold">{title}</h3>
                      <p className="mt-1.5 text-sm text-[#52676e]">{desc}</p>
                    </article>
                  ))}
                </div>
              </section>

              <section id="about" className="rounded-xl border border-[#d7e1e4] bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold">Built for undergraduate coursework</h2>
                <p className="mt-1.5 text-sm text-[#52676e]">
                  UniBuddy keeps your deadlines, lecture notes, and study Q&amp;A organized in one Slate and Teal workspace.
                </p>
              </section>
            </div>
          )}

          {/* VIEW 2: REGISTER / SIGN IN */}
          {view === "register" && (
            <div className="mx-auto my-6 grid max-w-4xl items-center gap-10 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-bold tracking-widest text-[#0f6b6e]">GET STARTED</p>
                <h1 className="text-3xl font-extrabold tracking-tight">
                  {authMode === "signup" ? "Your semester, in one place." : "Welcome back."}
                </h1>
                <p className="mt-3 text-[#52676e]">
                  UniBuddy joins your deadline list and your own lecture PDFs, so every answer arrives with its context.
                </p>
                <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-[#52676e]">
                  <li>Record courses and every due date</li>
                  <li>Upload lecture PDFs up to 20 MB</li>
                  <li>Ask questions and see page citations</li>
                </ul>
              </div>

              <div className="rounded-xl border border-[#d7e1e4] bg-white p-6 shadow-sm">
                <div className="mb-5 grid grid-cols-2 rounded-lg bg-[#e6f0f0] p-1">
                  {["signup", "signin"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setAuthMode(mode);
                        setAuthErrors({});
                      }}
                      className={`rounded-md py-2 text-sm font-semibold cursor-pointer ${
                        authMode === mode ? "bg-white text-[#0a5053] shadow-sm" : "text-[#52676e]"
                      }`}
                    >
                      {mode === "signup" ? "Create account" : "Sign in"}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3.5" noValidate>
                  {authMode === "signup" && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Full name</label>
                      <input
                        type="text"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Abid Hasan"
                        className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm focus:border-[#0f6b6e] focus:outline-none"
                      />
                      {authErrors.name && <p className="mt-1 text-xs text-red-700">{authErrors.name}</p>}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold">Institutional email</label>
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="student@student.nubtk.edu.bd"
                      className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm focus:border-[#0f6b6e] focus:outline-none"
                    />
                    {authErrors.email && <p className="mt-1 text-xs text-red-700">{authErrors.email}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">Password</label>
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm focus:border-[#0f6b6e] focus:outline-none"
                    />
                    {authErrors.password && <p className="mt-1 text-xs text-red-700">{authErrors.password}</p>}
                  </div>

                  {authMode === "signup" && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Confirm password</label>
                        <input
                          type="password"
                          value={authConfirm}
                          onChange={(e) => setAuthConfirm(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm focus:border-[#0f6b6e] focus:outline-none"
                        />
                        {authErrors.confirm && <p className="mt-1 text-xs text-red-700">{authErrors.confirm}</p>}
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={authTerms}
                          onChange={(e) => setAuthTerms(e.target.checked)}
                        />
                        <span>I agree to the terms of use</span>
                      </label>
                      {authErrors.terms && <p className="text-xs text-red-700">{authErrors.terms}</p>}
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#0f6b6e] py-2.5 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                  >
                    {authMode === "signup" ? "Create account" : "Sign in"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* VIEW 3: DASHBOARD */}
          {view === "dashboard" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">Good morning, {firstName}</h1>
                  <p className="text-sm text-[#52676e]">Monday, 28 December 2026</p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="rounded-lg bg-[#0f6b6e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                >
                  + Add assessment
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  ["COURSES", courses.length, false],
                  ["DUE THIS WEEK", assessments.length + 1, false],
                  ["OVERDUE", 1, true],
                  ["INDEXED PDFS", documents.length + 19, false],
                ].map(([label, val, accent]) => (
                  <div key={label} className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                    <span className="text-xs font-bold tracking-wider text-[#52676e]">{label}</span>
                    <div className={`mt-1 text-3xl font-extrabold ${accent ? "text-[#0f6b6e]" : ""}`}>{val}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-bold">What's due next</h2>
                    <button onClick={() => go("courses")} className="text-sm font-semibold text-[#0f6b6e] cursor-pointer" type="button">
                      See all
                    </button>
                  </div>
                  <ul className="divide-y divide-[#d7e1e4]">
                    {assessments.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                        <div>
                          <div className="font-semibold">{a.title}</div>
                          <div className="text-xs text-[#52676e]">{a.course} &middot; {a.type}</div>
                        </div>
                        <span className="text-xs font-medium text-[#52676e]">{a.due}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                    <h2 className="mb-3 font-bold">Recently opened</h2>
                    <ul className="divide-y divide-[#d7e1e4]">
                      {courses.slice(0, 2).map((c) => (
                        <li key={c.code} className="py-3">
                          <div className="font-semibold">{c.code} &middot; {c.name}</div>
                          <div className="text-xs text-[#52676e]">{c.assessments} assessments &middot; {c.pdfs} PDFs</div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-[#d7ecec] bg-[#e6f0f0] p-5">
                    <h2 className="font-bold">Stuck on a topic?</h2>
                    <p className="mt-1 text-sm text-[#52676e]">Ask your own lecture PDFs. Every answer shows its exact source page.</p>
                    <button
                      type="button"
                      onClick={() => go("ai")}
                      className="mt-3 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#0a5053] hover:bg-[#d7ecec] cursor-pointer"
                    >
                      Ask UniBuddy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 4: MY COURSES */}
          {view === "courses" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">My courses</h1>
                  <p className="text-sm text-[#52676e]">{courses.length} active undergraduate courses</p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="rounded-lg bg-[#0f6b6e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                >
                  + Add assessment
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {courses.map((c) => (
                  <article key={c.code} className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                    <span className="inline-block rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">
                      {c.code}
                    </span>
                    <h3 className="mt-2 font-bold">{c.name}</h3>
                    <p className="mt-1 text-sm text-[#52676e]">{c.assessments} assessments &middot; {c.pdfs} PDFs</p>
                    <button
                      type="button"
                      onClick={() => {
                        setAiCourse(c.code);
                        go("ai");
                      }}
                      className="mt-4 rounded-lg bg-[#e6f0f0] px-3.5 py-1.5 text-sm font-semibold text-[#0a5053] hover:bg-[#d7ecec] cursor-pointer"
                    >
                      Ask AI about course
                    </button>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 5: DOCUMENTS */}
          {view === "documents" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">Documents</h1>
                <p className="text-sm text-[#52676e]">Upload lecture PDFs (max 20 MB per file). Strictly validated client-side.</p>
              </div>

              <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="min-w-[200px] flex-1">
                    <label className="mb-1 block text-xs font-semibold">Course scope</label>
                    <select
                      value={docCourse}
                      onChange={(e) => setDocCourse(e.target.value)}
                      className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm"
                    >
                      {courses.map((c) => (
                        <option key={c.code} value={c.code}>{c.code} &middot; {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-[200px] flex-1">
                    <label className="mb-1 block text-xs font-semibold">Select PDF file</label>
                    <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" className="w-full text-sm" />
                  </div>
                  <button
                    type="button"
                    onClick={handlePdfUpload}
                    className="rounded-lg bg-[#0f6b6e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                  >
                    Validate &amp; Add PDF
                  </button>
                </div>
                {uploadError && <p className="mt-2 text-xs text-red-700">{uploadError}</p>}
              </div>

              <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-bold">Indexed PDFs</h2>
                  <span className="rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">
                    {documents.length} files
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#d7e1e4] text-xs uppercase text-[#52676e]">
                        <th className="py-2 pr-4">File name</th>
                        <th className="py-2 pr-4">Course</th>
                        <th className="py-2 pr-4">Size</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d7e1e4]">
                      {documents.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2.5 pr-4 font-medium">{d.name}</td>
                          <td className="py-2.5 pr-4">{d.course}</td>
                          <td className="py-2.5 pr-4 text-[#52676e]">{d.size}</td>
                          <td className="py-2.5">
                            <span className="rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">
                              {d.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 6: USER PROFILE */}
          {view === "profile" && (
            <div className="space-y-5">
              <div className="flex flex-col items-start gap-4 rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm sm:flex-row sm:items-center">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#d7ecec] text-xl font-extrabold text-[#0a5053]">
                  {userName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold">{userName}</h1>
                  <p className="text-sm text-[#52676e]">Student ID 11230321553 &middot; CSE, NUBTK Khulna</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {["Fall 2026", "Semester 7", "English"].map((b) => (
                      <span key={b} className="rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-6 border-b border-[#d7e1e4]">
                {[
                  ["account", "Account details"],
                  ["security", "Security"],
                  ["notifications", "Notifications"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfileTab(id)}
                    className={`border-b-2 pb-2.5 text-sm font-semibold cursor-pointer ${
                      profileTab === id ? "border-[#0f6b6e] text-[#0f6b6e]" : "border-transparent text-[#52676e]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {profileTab === "account" && (
                <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!profName.trim()) return;
                      setUserName(profName.trim());
                      showToast("Profile updated.");
                    }}
                    className="space-y-3 rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm"
                  >
                    <h2 className="font-bold">Account details</h2>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Full name</label>
                      <input value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Email (read only)</label>
                      <input value={userEmail} readOnly className="w-full rounded-lg border border-[#d7e1e4] bg-[#f1f5f6] px-3 py-2 text-sm text-[#52676e]" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">University</label>
                      <input value={profUniversity} onChange={(e) => setProfUniversity(e.target.value)} className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Department</label>
                      <input value={profDept} onChange={(e) => setProfDept(e.target.value)} className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm" />
                    </div>
                    <button type="submit" className="rounded-lg bg-[#0f6b6e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer">
                      Save changes
                    </button>
                  </form>

                  <form onSubmit={handlePasswordSubmit} className="space-y-3 rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                    <h2 className="font-bold">Change password</h2>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Current password</label>
                      <input type="password" value={currPass} onChange={(e) => setCurrPass(e.target.value)} placeholder="Enter current password" className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">New password</label>
                      <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="At least 8 characters" className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm" />
                    </div>
                    {passwordError && <p className="text-xs text-red-700">{passwordError}</p>}
                    <button type="submit" className="rounded-lg border border-[#d7e1e4] bg-white px-4 py-2 text-sm font-semibold text-[#0a5053] hover:border-[#0f6b6e] cursor-pointer">
                      Update password
                    </button>
                  </form>
                </div>
              )}

              {profileTab === "security" && (
                <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <h2 className="font-bold">Session &amp; privacy</h2>
                  <p className="mt-1 text-sm text-[#52676e]">
                    Passwords are never stored in localStorage or exposed in the DOM in this prototype.
                  </p>
                  <label className="mt-4 flex items-center justify-between border-t border-[#d7e1e4] pt-4">
                    <div>
                      <div className="font-semibold">Two-step verification</div>
                      <div className="text-xs text-[#52676e]">Require a verification code on new devices</div>
                    </div>
                    <input type="checkbox" checked={twoFA} onChange={(e) => setTwoFA(e.target.checked)} />
                  </label>
                </div>
              )}

              {profileTab === "notifications" && (
                <div className="space-y-4 rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <h2 className="font-bold">Notification preferences</h2>
                  <label className="flex items-center justify-between border-b border-[#d7e1e4] pb-3">
                    <div>
                      <div className="font-semibold">Deadline reminders</div>
                      <div className="text-xs text-[#52676e]">Notify 24 hours before an assessment is due</div>
                    </div>
                    <input type="checkbox" checked={notifyDeadlines} onChange={(e) => setNotifyDeadlines(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold">PDF indexing updates</div>
                      <div className="text-xs text-[#52676e]">Alert when uploaded PDFs finish validation</div>
                    </div>
                    <input type="checkbox" checked={notifyIndexing} onChange={(e) => setNotifyIndexing(e.target.checked)} />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* VIEW 7: AI INTERACTION */}
          {view === "ai" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">Ask UniBuddy</h1>
                <p className="text-sm text-[#52676e]">Answers come only from your uploaded PDFs.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={aiCourse}
                  onChange={(e) => setAiCourse(e.target.value)}
                  className="rounded-lg border border-[#d7e1e4] bg-white px-3 py-1.5 text-sm font-medium"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} &middot; {c.name}</option>
                  ))}
                </select>
                <span className="rounded-full bg-[#d7ecec] px-3 py-1 text-xs font-semibold text-[#0a5053]">
                  All {documents.length} documents
                </span>
              </div>

              <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                <div className="mb-4 flex max-h-96 min-h-[240px] flex-col gap-3 overflow-y-auto">
                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                        m.role === "user"
                          ? "self-end bg-[#0f6b6e] text-white"
                          : "self-start border border-[#d7e1e4] bg-[#f8fafb]"
                      }`}
                    >
                      <p>{m.text}</p>
                      {m.citations.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {m.citations.map((cite) => (
                            <span key={cite} className="rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">
                              {cite}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <div className="mb-3 flex flex-wrap gap-2">
                  {[
                    "Why use pgvector instead of keyword search?",
                    "Summarise Week 4",
                    "What is due this week?",
                    "List ER entities",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendChat(prompt)}
                      className="rounded-full border border-[#d7ecec] bg-[#e6f0f0] px-3 py-1 text-xs font-semibold text-[#0a5053] hover:bg-[#d7ecec] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendChat(chatInput);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask a question about this course..."
                    className="flex-1 rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3.5 py-2.5 text-sm focus:border-[#0f6b6e] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0f6b6e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                  >
                    Ask
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* VIEW 8: ADMIN PANEL */}
          {view === "admin" && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">Admin overview</h1>
                  <p className="text-sm text-[#52676e]">Read-only &middot; aggregate data only</p>
                </div>
                <span className="rounded-full bg-[#d7ecec] px-3 py-1 text-xs font-bold text-[#0a5053]">ADMIN</span>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  ["ACCOUNTS", "128", false],
                  ["REQUESTS TODAY", "342", false],
                  ["TOKENS TODAY", "184k", false],
                  ["FAILURES", "3", true],
                ].map(([label, val, accent]) => (
                  <div key={label} className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                    <span className="text-xs font-bold tracking-wider text-[#52676e]">{label}</span>
                    <div className={`mt-1 text-3xl font-extrabold ${accent ? "text-[#0f6b6e]" : ""}`}>{val}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-bold">Requests per day</h2>
                    <span className="text-xs text-[#52676e]">Last 7 days</span>
                  </div>
                  <div className="grid h-44 grid-cols-7 items-end gap-2.5 pt-2">
                    {REQUESTS_BY_DAY.map((d, i) => (
                      <div key={i} className="flex h-full flex-col items-center justify-end gap-1.5">
                        <div
                          title={`${d.count} requests`}
                          style={{ height: `${Math.round((d.count / maxRequests) * 100)}%` }}
                          className="w-full max-w-[36px] rounded-t-md bg-[#0f6b6e]"
                        />
                        <span className="text-xs font-semibold text-[#52676e]">{d.day}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#d7e1e4] bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-bold">Registered accounts</h2>
                    <span className="rounded-full bg-[#d7ecec] px-2.5 py-0.5 text-xs font-semibold text-[#0a5053]">128 total</span>
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#d7e1e4] text-xs uppercase text-[#52676e]">
                        <th className="py-2">Email</th>
                        <th className="py-2">Last active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d7e1e4]">
                      {ADMIN_ACCOUNTS.map((a) => (
                        <tr key={a.email}>
                          <td className="py-2.5">{a.email}</td>
                          <td className="py-2.5 text-[#52676e]">{a.active}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-[#d7ecec] bg-[#e6f0f0] p-4 text-sm">
                <strong>Student content is never visible here.</strong> No document or chat text is exposed to an administrator.
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {isAuthView && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 flex justify-around border-t border-[#d7e1e4] bg-white py-2 lg:hidden">
          {[
            ["dashboard", "Home"],
            ["courses", "Courses"],
            ["ai", "Ask AI"],
            ["profile", "Profile"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              className={`text-xs font-semibold cursor-pointer ${
                view === id ? "text-[#0f6b6e]" : "text-[#52676e]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {/* Add Assessment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f1f24]/45 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add assessment</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xl text-[#52676e] cursor-pointer"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleAssessmentSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Title</label>
                <input
                  value={assTitle}
                  onChange={(e) => setAssTitle(e.target.value)}
                  placeholder="e.g., Lab report 05"
                  className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Course</label>
                <select
                  value={assCourse}
                  onChange={(e) => setAssCourse(e.target.value)}
                  className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} &middot; {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Type</label>
                <select
                  value={assType}
                  onChange={(e) => setAssType(e.target.value)}
                  className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm"
                >
                  <option value="Assignment">Assignment</option>
                  <option value="Quiz">Quiz</option>
                  <option value="Lab Report">Lab Report</option>
                  <option value="Presentation">Presentation</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Due date</label>
                <input
                  type="date"
                  value={assDue}
                  onChange={(e) => setAssDue(e.target.value)}
                  className="w-full rounded-lg border border-[#d7e1e4] bg-[#f8fafb] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#d7e1e4] px-4 py-2 text-sm font-semibold text-[#0a5053] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0f6b6e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a5053] cursor-pointer"
                >
                  Save assessment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="rounded-lg bg-[#0f1f24] px-4 py-2.5 text-sm text-white shadow-lg">
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<App />);
}