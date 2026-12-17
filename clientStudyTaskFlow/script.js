const STORAGE_KEYS = {
  users: "stf_users_v1",
  session: "stf_session_v1",
  tasks: "stf_tasks_v1",
  subjects: "stf_subjects_v1",
  marks: "stf_marks_v1",
  notes: "stf_notes_v1",
  theme: "stf_theme_v1"
};

const DEMO_USER = {
  name: "Student",
  email: "student@studyflow.com",
  password: "STUDY1234"
};

let isRegisterMode = false;

// Elements
const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");
const loginForm = document.getElementById("loginForm");
const registerNameGroup = document.getElementById("registerNameGroup");
const registerNameInput = document.getElementById("registerName");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePasswordBtn = document.getElementById("togglePassword");
const switchAuthBtn = document.getElementById("switchAuth");
const loginError = document.getElementById("loginError");
const submitBtn = loginForm.querySelector('button[type="submit"]');
const loginHeading = loginScreen.querySelector("h1");

const studentNameEl = document.getElementById("studentName");
const welcomeTitleEl = document.querySelector(".welcome-title");
const logoutBtn = document.getElementById("logoutBtn");
const pageTitleEl = document.getElementById("pageTitle");
const navButtons = document.querySelectorAll(".nav-btn");
const pages = document.querySelectorAll(".page");
const themeBtn = document.getElementById("themeBtn");

// Add a quick demo button inside the login form without requiring extra HTML edits
const demoBtn = document.createElement("button");
demoBtn.type = "button";
demoBtn.id = "useDemo";
demoBtn.className = "text-btn";
demoBtn.textContent = "Fill demo login (student@studyflow.com / STUDY1234)";
switchAuthBtn.insertAdjacentElement("beforebegin", demoBtn);

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getUsers() {
  const users = readJSON(STORAGE_KEYS.users, []);
  const hasDemo = users.some(
    (u) => u.email.toLowerCase() === DEMO_USER.email.toLowerCase()
  );
  if (!hasDemo) {
    users.unshift({ ...DEMO_USER });
    writeJSON(STORAGE_KEYS.users, users);
  }
  return users;
}

function setAuthMode(register) {
  isRegisterMode = register;
  loginError.textContent = "";

  if (isRegisterMode) {
    registerNameGroup.classList.remove("hidden");
    registerNameInput.required = true;
    loginHeading.textContent = "Create your account";
    submitBtn.innerHTML = 'Create Account <span>→</span>';
    switchAuthBtn.textContent = "Already have an account? Sign in";
  } else {
    registerNameGroup.classList.add("hidden");
    registerNameInput.required = false;
    registerNameInput.value = "";
    loginHeading.textContent = "Welcome back!";
    submitBtn.innerHTML = 'Sign in to Dashboard <span>→</span>';
    switchAuthBtn.textContent = "Don't have an account? Register";
  }
}

togglePasswordBtn.addEventListener("click", () => {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  togglePasswordBtn.textContent = isHidden ? "Hide" : "Show";
});

switchAuthBtn.addEventListener("click", () => {
  setAuthMode(!isRegisterMode);
});

demoBtn.addEventListener("click", () => {
  setAuthMode(false);
  emailInput.value = DEMO_USER.email;
  passwordInput.value = DEMO_USER.password;
  loginError.textContent = "";
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  loginError.textContent = "";

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  const users = getUsers();

  if (!email || !password) {
    loginError.textContent = "Please enter both email and password.";
    return;
  }

  if (isRegisterMode) {
    const name = registerNameInput.value.trim();
    if (!name) {
      loginError.textContent = "Please enter your full name.";
      return;
    }

    const exists = users.some((u) => u.email.toLowerCase() === email);
    if (exists) {
      loginError.textContent = "An account with that email already exists. Try signing in.";
      return;
    }

    const newUser = { name, email, password };
    users.push(newUser);
    writeJSON(STORAGE_KEYS.users, users);
    writeJSON(STORAGE_KEYS.session, { name: newUser.name, email: newUser.email });
    enterApp(newUser);
    return;
  }

  const matched = users.find(
    (u) => u.email.toLowerCase() === email && u.password === password
  );

  if (!matched) {
    loginError.textContent =
      "Invalid email or password. Use the demo button or register a new account.";
    return;
  }

  writeJSON(STORAGE_KEYS.session, { name: matched.name, email: matched.email });
  enterApp(matched);
});

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.session);
  app.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  passwordInput.value = "";
  setAuthMode(false);
});

function enterApp(user) {
  studentNameEl.textContent = user.name || "Student";
  if (welcomeTitleEl) {
    welcomeTitleEl.textContent = `Welcome back, ${user.name || "Student"}! 👋`;
  }
  loginScreen.classList.add("hidden");
  app.classList.remove("hidden");
  refreshAll();
}

// Navigation
function showPage(pageId) {
  pages.forEach((sec) => {
    sec.classList.toggle("hidden", sec.id !== pageId);
  });
  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === pageId);
  });
  const activeBtn = Array.from(navButtons).find((b) => b.dataset.page === pageId);
  if (activeBtn && pageTitleEl) {
    pageTitleEl.textContent = activeBtn.textContent.replace(/^[^\w]+/, "").trim();
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => showPage(btn.dataset.page));
});

document.querySelectorAll("[data-go]").forEach((btn) => {
  btn.addEventListener("click", () => showPage(btn.dataset.go));
});

document.getElementById("dashboardAddTask")?.addEventListener("click", () => {
  showPage("tasks");
  document.getElementById("taskTitle")?.focus();
});

// Theme
function applyTheme() {
  const dark = localStorage.getItem(STORAGE_KEYS.theme) === "dark";
  document.body.classList.toggle("dark-theme", dark);
  if (themeBtn) {
    themeBtn.textContent = dark ? "☀️ Light Theme" : "🌙 Change Theme";
  }
}

themeBtn?.addEventListener("click", () => {
  const nextDark = !document.body.classList.contains("dark-theme");
  localStorage.setItem(STORAGE_KEYS.theme, nextDark ? "dark" : "light");
  applyTheme();
});

// Tasks
const taskForm = document.getElementById("taskForm");
const taskListEl = document.getElementById("taskList");
const taskSearch = document.getElementById("taskSearch");
const taskFilter = document.getElementById("taskFilter");
const priorityFilter = document.getElementById("priorityFilter");

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function isOverdue(task) {
  return !task.completed && task.dueDate && task.dueDate < todayISO();
}

function renderTasks() {
  const tasks = readJSON(STORAGE_KEYS.tasks, []);
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const overdue = tasks.filter(isOverdue).length;
  const pending = tasks.filter((t) => !t.completed && !isOverdue(t)).length;

  document.getElementById("totalTasks").textContent = total;
  document.getElementById("completedTasks").textContent = completed;
  document.getElementById("pendingTasks").textContent = pending;
  document.getElementById("overdueTasks").textContent = overdue;

  document.getElementById("chartTotal").textContent = total;
  document.getElementById("chartCompleted").textContent = completed;
  document.getElementById("chartPending").textContent = pending;
  document.getElementById("chartOverdue").textContent = overdue;

  const pct = total ? Math.round((completed / total) * 100) : 0;
  document.getElementById("progressPercent").textContent = `${pct}%`;
  document.getElementById("progressText").textContent =
    `${completed} out of ${total} tasks completed.`;

  const q = (taskSearch?.value || "").trim().toLowerCase();
  const statusVal = taskFilter?.value || "all";
  const prioVal = priorityFilter?.value || "all";

  const filtered = tasks.filter((t) => {
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q);
    const matchesStatus =
      statusVal === "all" ||
      (statusVal === "completed" && t.completed) ||
      (statusVal === "overdue" && isOverdue(t)) ||
      (statusVal === "pending" && !t.completed && !isOverdue(t));
    const matchesPrio = prioVal === "all" || t.priority === prioVal;
    return matchesSearch && matchesStatus && matchesPrio;
  });

  taskListEl.innerHTML = filtered.length
    ? filtered
        .map(
          (t) => `
        <div class="task-item">
          <label>
            <input type="checkbox" ${t.completed ? "checked" : ""} data-toggle-task="${t.id}">
            <span>${escapeHTML(t.title)}</span>
          </label>
          <small>${escapeHTML(t.subject)} · Due: ${escapeHTML(t.dueDate)} · ${escapeHTML(t.priority)}</small>
          <button type="button" data-delete-task="${t.id}">Delete</button>
        </div>
      `
        )
        .join("")
    : "<p>No tasks match your current filter.</p>";

  const todayList = tasks.filter((t) => t.dueDate === todayISO());
  document.getElementById("todayTasks").innerHTML = todayList.length
    ? todayList.map((t) => `<p>• ${escapeHTML(t.title)} (${escapeHTML(t.subject)})</p>`).join("")
    : "<p>No tasks due today.</p>";

  const upcomingList = tasks
    .filter((t) => !t.completed && t.dueDate >= todayISO())
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const upcomingHTML = upcomingList.length
    ? upcomingList
        .map((t) => `<p>• <strong>${escapeHTML(t.dueDate)}</strong> — ${escapeHTML(t.title)} (${escapeHTML(t.subject)})</p>`)
        .join("")
    : "<p>No upcoming deadlines.</p>";

  document.getElementById("upcomingTasks").innerHTML = upcomingHTML;
  document.getElementById("deadlineList").innerHTML = upcomingHTML;
}

taskForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const subject = document.getElementById("taskSubject").value.trim();
  const dueDate = document.getElementById("taskDate").value;
  const priority = document.getElementById("taskPriority").value;
  if (!title || !subject || !dueDate) return;

  const tasks = readJSON(STORAGE_KEYS.tasks, []);
  tasks.push({
    id: String(Date.now()),
    title,
    subject,
    dueDate,
    priority,
    completed: false
  });
  writeJSON(STORAGE_KEYS.tasks, tasks);
  taskForm.reset();
  document.getElementById("taskMessage").textContent = "Task added!";
  renderTasks();
});

taskListEl?.addEventListener("click", (e) => {
  const toggleId = e.target.dataset.toggleTask;
  const delId = e.target.dataset.deleteTask;
  let tasks = readJSON(STORAGE_KEYS.tasks, []);

  if (toggleId) {
    tasks = tasks.map((t) => (t.id === toggleId ? { ...t, completed: !t.completed } : t));
    writeJSON(STORAGE_KEYS.tasks, tasks);
    renderTasks();
  } else if (delId) {
    tasks = tasks.filter((t) => t.id !== delId);
    writeJSON(STORAGE_KEYS.tasks, tasks);
    renderTasks();
  }
});

[taskSearch, taskFilter, priorityFilter].forEach((el) => {
  el?.addEventListener("input", renderTasks);
  el?.addEventListener("change", renderTasks);
});

// Subjects
const subjectForm = document.getElementById("subjectForm");
const subjectGrid = document.getElementById("subjectGrid");

function renderSubjects() {
  const subjects = readJSON(STORAGE_KEYS.subjects, []);
  subjectGrid.innerHTML = subjects.length
    ? subjects
        .map(
          (s) => `
        <div class="panel subject-card">
          <h4>${escapeHTML(s.name)}</h4>
          <p>${escapeHTML(s.teacher || "No lecturer listed")}</p>
          <button type="button" data-delete-subject="${s.id}">Remove</button>
        </div>
      `
        )
        .join("")
    : "<p>No subjects added yet.</p>";
}

subjectForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("subjectName").value.trim();
  const teacher = document.getElementById("subjectTeacher").value.trim();
  if (!name) return;

  const subjects = readJSON(STORAGE_KEYS.subjects, []);
  subjects.push({ id: String(Date.now()), name, teacher });
  writeJSON(STORAGE_KEYS.subjects, subjects);
  subjectForm.reset();
  renderSubjects();
});

subjectGrid?.addEventListener("click", (e) => {
  const id = e.target.dataset.deleteSubject;
  if (!id) return;
  const subjects = readJSON(STORAGE_KEYS.subjects, []).filter((s) => s.id !== id);
  writeJSON(STORAGE_KEYS.subjects, subjects);
  renderSubjects();
});

// Marks
const markForm = document.getElementById("markForm");
const marksListEl = document.getElementById("marksList");

function renderMarks() {
  const marks = readJSON(STORAGE_KEYS.marks, []);
  const pcts = marks.map((m) => (m.score / m.outOf) * 100);
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const highest = pcts.length ? Math.round(Math.max(...pcts)) : 0;
  const uniqueSubjects = new Set(marks.map((m) => m.subject.trim().toLowerCase())).size;

  document.getElementById("averageMarks").textContent = `${avg}%`;
  document.getElementById("highestMark").textContent = `${highest}%`;
  document.getElementById("marksCount").textContent = uniqueSubjects;

  marksListEl.innerHTML = marks.length
    ? marks
        .map((m) => {
          const pct = Math.round((m.score / m.outOf) * 100);
          return `
            <div class="mark-item">
              <strong>${escapeHTML(m.subject)}</strong> — ${escapeHTML(m.assessment)}:
              <span>${m.score}/${m.outOf} (${pct}%)</span>
              <button type="button" data-delete-mark="${m.id}">Delete</button>
            </div>
          `;
        })
        .join("")
    : "<p>No marks recorded yet.</p>";
}

markForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const subject = document.getElementById("markSubject").value.trim();
  const assessment = document.getElementById("markAssessment").value.trim();
  const score = Number(document.getElementById("markScore").value);
  const outOf = Number(document.getElementById("markOutOf").value);
  if (!subject || !assessment || Number.isNaN(score) || !outOf || outOf <= 0) return;

  const marks = readJSON(STORAGE_KEYS.marks, []);
  marks.push({ id: String(Date.now()), subject, assessment, score, outOf });
  writeJSON(STORAGE_KEYS.marks, marks);
  markForm.reset();
  document.getElementById("markOutOf").value = "100";
  document.getElementById("markMessage").textContent = "Mark saved!";
  renderMarks();
});

marksListEl?.addEventListener("click", (e) => {
  const id = e.target.dataset.deleteMark;
  if (!id) return;
  const marks = readJSON(STORAGE_KEYS.marks, []).filter((m) => m.id !== id);
  writeJSON(STORAGE_KEYS.marks, marks);
  renderMarks();
});

// Notes
const notesText = document.getElementById("notesText");
const saveNotesBtn = document.getElementById("saveNotes");
const notesMessage = document.getElementById("notesMessage");

function renderNotes() {
  if (notesText) {
    notesText.value = localStorage.getItem(STORAGE_KEYS.notes) || "";
  }
}

saveNotesBtn?.addEventListener("click", () => {
  localStorage.setItem(STORAGE_KEYS.notes, notesText.value);
  if (notesMessage) notesMessage.textContent = "Notes saved!";
});

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function refreshAll() {
  renderTasks();
  renderSubjects();
  renderMarks();
  renderNotes();
}

// Init
applyTheme();
setAuthMode(false);
const existingSession = readJSON(STORAGE_KEYS.session, null);
if (existingSession) {
  enterApp(existingSession);
}