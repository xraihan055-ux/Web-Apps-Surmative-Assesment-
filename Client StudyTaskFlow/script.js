/* ==========================================================
   STUDY TASK FLOW - FRONTEND / EXPRESS API CONNECTION
   Backend: http://localhost:5000/api
   MongoDB features: authentication, tasks, marks, alerts.
   Local browser features: subjects, notes, theme preference.
   ========================================================== */

const API_URL = "http://localhost:5000/api";
const $ = (id) => document.getElementById(id);

let token = sessionStorage.getItem("studyflowToken") || "";
let currentUser = JSON.parse(sessionStorage.getItem("studyflowUser") || "null");
let authMode = "login";
let tasks = [];
let marks = [];
let alerts = [];
let subjects = loadLocalList("studyflowSubjects");
let notes = localStorage.getItem("studyflowNotes") || "";

const loginScreen = $("loginScreen");
const app = $("app");
const loginForm = $("loginForm");

function loadLocalList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}

function saveLocalData() {
    localStorage.setItem("studyflowSubjects", JSON.stringify(subjects));
    localStorage.setItem("studyflowNotes", notes);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
}

function getToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function dateOnly(value) {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value) {
    if (!value) return "No due date";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? "No due date" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function setMessage(id, message, isError = false) {
    const element = $(id);
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("error", isError);
}

async function apiRequest(endpoint, options = {}) {
    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
    };

    let response;
    try {
        response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
    } catch (error) {
        throw new Error("Cannot connect to the backend. Make sure your Node server is running at http://localhost:5000.");
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 401 && token) {
            logout(false);
            throw new Error("Your session expired. Please log in again.");
        }
        throw new Error(data.message || `Request failed (${response.status})`);
    }
    return data;
}

/* ---------------- AUTHENTICATION ---------------- */
function setAuthMode(mode) {
    authMode = mode;
    $("registerNameGroup").classList.toggle("hidden", mode !== "register");
    $("registerName").required = mode === "register";
    $("switchAuth").textContent = mode === "login" ? "Don't have an account? Register" : "Already have an account? Login";
    document.querySelector(".login-submit").innerHTML = mode === "login" ? 'Sign in to Dashboard <span>→</span>' : 'Create Account <span>→</span>';
    setMessage("loginError", "");
}

$("switchAuth").addEventListener("click", () => setAuthMode(authMode === "login" ? "register" : "login"));
// DEMO ACCOUNT LOGIN
$("demoLoginBtn").addEventListener("click", () => {
    setAuthMode("login");

    $("email").value = "demo@studyflow.com";
    $("password").value = "StudyFlowDemo26!";

    loginForm.requestSubmit();
});

$("togglePassword").addEventListener("click", () => {
    const field = $("password");
    field.type = field.type === "password" ? "text" : "password";
    $("togglePassword").textContent = field.type === "password" ? "Show" : "Hide";
});

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;
    const submit = loginForm.querySelector(".login-submit");
    submit.disabled = true;
    setMessage("loginError", authMode === "register" ? "Creating your account..." : "Signing you in...");

    try {
        if (authMode === "register") {
            const name = $("registerName").value.trim();
            if (!name) throw new Error("Please enter your full name.");
            if (password.length < 6) throw new Error("Please use a password with at least 6 characters.");
            await apiRequest("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
            setAuthMode("login");
            $("password").value = "";
            setMessage("loginError", "Account created successfully. Please log in with your new account.");
        } else {
            const data = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
            if (!data.token) throw new Error("The server did not return a login token.");
            token = data.token;
            currentUser = data.user || { name: "Student", email };
            sessionStorage.setItem("studyflowToken", token);
            sessionStorage.setItem("studyflowUser", JSON.stringify(currentUser));
            await enterApp();
        }
    } catch (error) {
        setMessage("loginError", error.message, true);
    } finally {
        submit.disabled = false;
    }
});

async function enterApp() {
    loginScreen.classList.add("hidden");
    app.classList.remove("hidden");
    $("studentName").textContent = currentUser?.name || "Student";
    await loadBackendData();
}

function logout(showLogin = true) {
    token = "";
    currentUser = null;
    tasks = [];
    marks = [];
    alerts = [];
    sessionStorage.removeItem("studyflowToken");
    sessionStorage.removeItem("studyflowUser");
    app.classList.add("hidden");
    if (showLogin) loginScreen.classList.remove("hidden");
    loginForm.reset();
    setAuthMode("login");
}

$("logoutBtn").addEventListener("click", () => logout(true));

/* ---------------- LOAD MONGODB DATA ---------------- */
async function loadBackendData() {
    try {
        const results = await Promise.all([
            apiRequest("/tasks"),
            apiRequest("/marks"),
            apiRequest("/alerts")
        ]);

        tasks = (Array.isArray(results[0]) ? results[0] : []).map(task => ({
            id: task._id,
            title: task.title || "Untitled task",
            description: task.description || "",
            subject: task.subject || "General",
            date: dateOnly(task.dueDate),
            priority: ["Low", "Medium", "High"].includes(task.priority) ? task.priority : "Medium",
            completed: task.status === "Completed"
        }));

        marks = (Array.isArray(results[1]) ? results[1] : []).map(mark => ({
            id: mark._id,
            subject: mark.subject,
            assessment: mark.assessment || "Assessment",
            score: Number(mark.score),
            outOf: Number(mark.totalMarks)
        }));

        alerts = Array.isArray(results[2]) ? results[2] : [];
        renderAll();
    } catch (error) {
        console.error(error);
        alert(`Unable to load your Study Task Flow data: ${error.message}`);
        if (!token) logout(true);
    }
}

/* ---------------- PAGE NAVIGATION ---------------- */
const pageNames = {
    dashboard: "Dashboard", tasks: "My Tasks", deadlines: "Deadlines",
    subjects: "Subjects", marks: "Study Marks", notes: "My Notes"
};

function openPage(page) {
    if (!pageNames[page]) return;
    document.querySelectorAll(".page").forEach(section => section.classList.add("hidden"));
    $(page).classList.remove("hidden");
    $("pageTitle").textContent = pageNames[page];
    document.querySelectorAll(".nav-btn").forEach(button => button.classList.toggle("active", button.dataset.page === page));
    if (page === "dashboard") renderDashboard();
    if (page === "tasks") renderTasks();
    if (page === "deadlines") renderDeadlines();
    if (page === "subjects") renderSubjects();
    if (page === "marks") renderMarks();
}

document.querySelectorAll(".nav-btn").forEach(button => button.addEventListener("click", () => openPage(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => openPage(button.dataset.go)));
$("dashboardAddTask").addEventListener("click", () => { openPage("tasks"); $("taskTitle").focus(); });

/* ---------------- TASKS: CREATE / UPDATE / DELETE ---------------- */
$("taskForm").addEventListener("submit", async event => {
    event.preventDefault();
    const title = $("taskTitle").value.trim();
    const subject = $("taskSubject").value.trim();
    const dueDate = $("taskDate").value;
    const priority = $("taskPriority").value;
    if (!title || !subject || !dueDate) return setMessage("taskMessage", "Please complete all task fields.", true);

    const submit = $("taskForm").querySelector("button[type='submit']");
    submit.disabled = true;
    try {
        await apiRequest("/tasks", { method: "POST", body: JSON.stringify({ title, subject, dueDate, priority, status: "Pending" }) });
        $("taskForm").reset();
        $("taskPriority").value = "Medium";
        setMessage("taskMessage", "Task saved to your MongoDB account.");
        await loadBackendData();
    } catch (error) {
        setMessage("taskMessage", error.message, true);
    } finally { submit.disabled = false; }
});

async function toggleTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    try {
        await apiRequest(`/tasks/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: task.completed ? "Pending" : "Completed" }) });
        await loadBackendData();
    } catch (error) { alert(error.message); }
}

async function editTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    const title = prompt("Edit task name:", task.title);
    if (title === null) return;
    const subject = prompt("Edit subject:", task.subject);
    if (subject === null) return;
    const dueDate = prompt("Edit due date (YYYY-MM-DD):", task.date);
    if (dueDate === null) return;
    const priority = prompt("Priority: Low, Medium or High", task.priority);
    if (priority === null) return;
    if (!title.trim() || !subject.trim() || (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) || !["Low", "Medium", "High"].includes(priority)) {
        alert("Please enter a title, subject, valid date (YYYY-MM-DD) and priority (Low, Medium or High).");
        return;
    }
    try {
        await apiRequest(`/tasks/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ title: title.trim(), subject: subject.trim(), dueDate: dueDate || null, priority }) });
        await loadBackendData();
    } catch (error) { alert(error.message); }
}

async function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
        await apiRequest(`/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
        await loadBackendData();
    } catch (error) { alert(error.message); }
}

function isOverdue(task) { return !task.completed && Boolean(task.date) && task.date < getToday(); }

function taskHTML(task) {
    return `<div class="task-item ${task.completed ? "done" : ""}">
        <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""} onchange="toggleTask('${escapeHTML(task.id)}')" aria-label="Mark task complete">
        <div class="task-info"><h4>${escapeHTML(task.title)}</h4><p>${escapeHTML(task.subject)} · Due: ${formatDate(task.date)}</p>${isOverdue(task) ? '<p style="color:#d6336c;font-weight:700">Overdue</p>' : ""}</div>
        <span class="priority ${task.priority}">${task.priority}</span>
        <div class="task-actions"><button type="button" onclick="editTask('${escapeHTML(task.id)}')" aria-label="Edit task">✏️</button><button type="button" class="delete-btn" onclick="deleteTask('${escapeHTML(task.id)}')" aria-label="Delete task">🗑️</button></div>
    </div>`;
}

function renderTasks() {
    if (!$('taskList')) return;
    const search = $("taskSearch").value.trim().toLowerCase();
    const filter = $("taskFilter").value;
    const priority = $("priorityFilter").value;
    const filtered = tasks.filter(task => {
        const matchesText = task.title.toLowerCase().includes(search) || task.subject.toLowerCase().includes(search);
        const matchesPriority = priority === "all" || task.priority === priority;
        const matchesStatus = filter === "all" || (filter === "pending" && !task.completed && !isOverdue(task)) || (filter === "completed" && task.completed) || (filter === "overdue" && isOverdue(task));
        return matchesText && matchesPriority && matchesStatus;
    });
    $("taskList").innerHTML = filtered.length ? filtered.map(taskHTML).join("") : '<div class="empty-state">No tasks match your filters. Add a task to get started! ✨</div>';
}
$("taskSearch").addEventListener("input", renderTasks);
$("taskFilter").addEventListener("change", renderTasks);
$("priorityFilter").addEventListener("change", renderTasks);

/* ---------------- DASHBOARD / CHART ---------------- */
function renderDashboard() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const overdue = tasks.filter(isOverdue).length;
    const pending = total - completed - overdue;
    $("totalTasks").textContent = total;
    $("completedTasks").textContent = completed;
    $("pendingTasks").textContent = pending;
    $("overdueTasks").textContent = overdue;
    $("chartTotal").textContent = total;
    $("chartCompleted").textContent = completed;
    $("chartPending").textContent = pending;
    $("chartOverdue").textContent = overdue;
    const percentage = total ? Math.round(completed / total * 100) : 0;
    $("progressPercent").textContent = `${percentage}%`;
    $("progressCircle").style.background = `conic-gradient(#7950f2 ${percentage}%, #e9eafa ${percentage}%)`;
    $("progressText").textContent = `${completed} out of ${total} tasks completed.`;
    const today = tasks.filter(task => task.date === getToday());
    $("todayTasks").innerHTML = today.length ? today.map(taskHTML).join("") : '<div class="empty-state">No tasks scheduled for today. 🌟</div>';
    const upcoming = tasks.filter(task => !task.completed && task.date).sort((a,b) => a.date.localeCompare(b.date)).slice(0,5);
    $("upcomingTasks").innerHTML = upcoming.length ? upcoming.map(taskHTML).join("") : '<div class="empty-state">No upcoming deadlines. 🎉</div>';
    drawChart(completed, pending, overdue, total);
    renderAlerts();
}

function drawChart(completed, pending, overdue, total) {
    const canvas = $("taskChart");
    if (!canvas) return;
    const width = canvas.clientWidth || 420;
    const height = canvas.clientHeight || 230;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const values = [completed, pending, overdue];
    const colors = ["#2f9e67", "#f08c00", "#e64980"];
    const labels = ["Completed", "Pending", "Overdue"];
    const max = Math.max(1, ...values);
    const left = 42, right = width - 12, top = 16, bottom = height - 34;
    const chartHeight = bottom - top, chartWidth = right - left;
    ctx.font = "11px DM Sans"; ctx.textAlign = "right"; ctx.fillStyle = "#8490a8";
    for (let i = 0; i <= 4; i++) {
        const y = bottom - chartHeight * i / 4;
        ctx.strokeStyle = "#e8edf7"; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
        ctx.fillText(String(Math.round(max * i / 4)), left - 8, y + 4);
    }
    const slot = chartWidth / 3, barWidth = Math.min(55, slot * .48);
    values.forEach((value, index) => {
        const barHeight = value / max * chartHeight;
        const x = left + slot * index + (slot - barWidth) / 2;
        const y = bottom - barHeight;
        ctx.fillStyle = colors[index]; ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, barWidth, Math.max(1, barHeight), 7); else ctx.rect(x, y, barWidth, Math.max(1, barHeight));
        ctx.fill(); ctx.fillStyle = "#53617d"; ctx.textAlign = "center"; ctx.font = "bold 12px DM Sans";
        ctx.fillText(String(value), x + barWidth / 2, Math.max(12, y - 7));
        ctx.font = "10px DM Sans"; ctx.fillText(labels[index], x + barWidth / 2, height - 9);
    });
    if (total === 0) { ctx.fillStyle = "#8993a8"; ctx.textAlign = "center"; ctx.font = "12px DM Sans"; ctx.fillText("Add tasks to see your progress chart", width / 2, height / 2); }
}

function renderDeadlines() {
    const upcoming = tasks.filter(task => !task.completed).sort((a,b) => (a.date || "9999").localeCompare(b.date || "9999"));
    $("deadlineList").innerHTML = upcoming.length ? upcoming.map(taskHTML).join("") : '<div class="empty-state">No pending deadlines at the moment. 🎉</div>';
}

/* ---------------- SUBJECTS: LOCAL STORAGE ---------------- */
$("subjectForm").addEventListener("submit", event => {
    event.preventDefault();
    const name = $("subjectName").value.trim();
    const teacher = $("subjectTeacher").value.trim();
    if (!name) return;
    subjects.push({ id: `${Date.now()}${Math.random().toString(16).slice(2)}`, name, teacher });
    saveLocalData();
    $("subjectForm").reset();
    renderSubjects();
});

function renderSubjects() {
    $("subjectGrid").innerHTML = subjects.length ? subjects.map(subject => `<div class="subject-card"><h3>📚 ${escapeHTML(subject.name)}</h3><p>👨‍🏫 ${escapeHTML(subject.teacher || "No lecturer added")}</p><br><button type="button" class="text-btn" onclick="deleteSubject('${escapeHTML(subject.id)}')">Remove subject</button></div>`).join("") : '<div class="empty-state">Add your first subject to get started! 📚</div>';
}
function deleteSubject(id) {
    if (!confirm("Remove this subject from this browser?")) return;
    subjects = subjects.filter(subject => subject.id !== id);
    saveLocalData(); renderSubjects();
}

/* ---------------- MARKS: MONGODB ---------------- */
$("markForm").addEventListener("submit", async event => {
    event.preventDefault();
    const subject = $("markSubject").value.trim();
    const assessment = $("markAssessment").value.trim();
    const score = Number($("markScore").value);
    const totalMarks = Number($("markOutOf").value);
    if (!subject || !assessment || !Number.isFinite(score) || !Number.isFinite(totalMarks) || totalMarks <= 0 || score < 0 || score > totalMarks) {
        setMessage("markMessage", "Enter a valid score between 0 and the maximum marks.", true); return;
    }
    const submit = $("markForm").querySelector("button[type='submit']");
    submit.disabled = true;
    try {
        await apiRequest("/marks", { method: "POST", body: JSON.stringify({ subject, assessment, score, totalMarks }) });
        $("markForm").reset(); $("markOutOf").value = "100";
        setMessage("markMessage", "Study marks saved to your MongoDB account.");
        await loadBackendData();
    } catch (error) { setMessage("markMessage", error.message, true); }
    finally { submit.disabled = false; }
});

function getGrade(percent) {
    if (percent >= 90) return "A+"; if (percent >= 80) return "A"; if (percent >= 70) return "B";
    if (percent >= 60) return "C"; if (percent >= 50) return "D"; return "F";
}
function renderMarks() {
    const percentages = marks.map(mark => mark.outOf ? mark.score / mark.outOf * 100 : 0);
    const average = percentages.length ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length : 0;
    const highest = percentages.length ? Math.max(...percentages) : 0;
    $("averageMarks").textContent = `${average.toFixed(1)}%`;
    $("highestMark").textContent = `${highest.toFixed(1)}%`;
    $("marksCount").textContent = new Set(marks.map(mark => mark.subject.toLowerCase())).size;
    $("marksList").innerHTML = marks.length ? marks.map(mark => {
        const percent = mark.outOf ? mark.score / mark.outOf * 100 : 0;
        return `<div class="mark-row"><div class="mark-main"><strong>${escapeHTML(mark.subject)}</strong><small>${escapeHTML(mark.assessment)}</small></div><div class="mark-score">${mark.score} / ${mark.outOf}</div><div>${percent.toFixed(1)}%</div><div><span class="grade-pill">${getGrade(percent)}</span></div><span class="muted-copy">Saved</span></div>`;
    }).join("") : '<div class="empty-state">No study marks recorded yet. Add your first result! 🎓</div>';
}

/* ---------------- ALERTS: MONGODB ---------------- */
function ensureAlertsPanel() {
    if ($("alertsPanel")) return;
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.id = "alertsPanel";
    panel.innerHTML = `<div class="panel-heading"><div><p class="section-kicker">YOUR REMINDERS</p><h3>Study Alerts 🔔</h3></div><button type="button" class="text-btn" id="addAlertBtn">+ New Alert</button></div><div id="alertsList"></div>`;
    const dashboard = $("dashboard");
    const upcomingPanel = $("upcomingTasks").closest(".panel");
    dashboard.insertBefore(panel, upcomingPanel);
    $("addAlertBtn").addEventListener("click", createAlert);
}

async function createAlert() {
    const message = prompt("Write your reminder:");
    if (message === null || !message.trim()) return;
    try {
        await apiRequest("/alerts", { method: "POST", body: JSON.stringify({ message: message.trim(), type: "Reminder" }) });
        alerts = await apiRequest("/alerts");
        renderAlerts();
    } catch (error) { alert(error.message); }
}

async function markAlertRead(id) {
    try {
        await apiRequest(`/alerts/${encodeURIComponent(id)}/read`, { method: "PATCH" });
        alerts = await apiRequest("/alerts"); renderAlerts();
    } catch (error) { alert(error.message); }
}
async function deleteAlert(id) {
    if (!confirm("Delete this alert?")) return;
    try {
        await apiRequest(`/alerts/${encodeURIComponent(id)}`, { method: "DELETE" });
        alerts = await apiRequest("/alerts"); renderAlerts();
    } catch (error) { alert(error.message); }
}
function renderAlerts() {
    ensureAlertsPanel();
    const list = $("alertsList");
    if (!list) return;
    list.innerHTML = alerts.length ? alerts.map(alert => `<div class="alert-item ${alert.isRead ? "" : "alert-unread"}"><div><strong>${escapeHTML(alert.message)}</strong><p>${escapeHTML(alert.type || "Reminder")} · ${alert.date ? new Date(alert.date).toLocaleString() : "Saved reminder"} · ${alert.isRead ? "Read" : "Unread"}</p></div><div class="alert-actions">${alert.isRead ? "" : `<button type="button" onclick="markAlertRead('${escapeHTML(alert._id)}')">Mark read</button>`}<button type="button" class="delete-btn" onclick="deleteAlert('${escapeHTML(alert._id)}')">Delete</button></div></div>`).join("") : '<div class="empty-state">No alerts yet. Create a reminder to keep track of important things.</div>';
}

/* ---------------- NOTES: LOCAL STORAGE ---------------- */
$("notesText").value = notes;
$("saveNotes").addEventListener("click", () => {
    notes = $("notesText").value;
    saveLocalData();
    setMessage("notesMessage", "Your notes have been saved in this browser. ✓");
});

/* ---------------- DARK MODE ---------------- */
function applyTheme(isDark) {
    document.body.classList.toggle("dark", isDark);
    $("themeBtn").textContent = isDark ? "☀️ Light Theme" : "🌙 Change Theme";
    localStorage.setItem("studyflowDark", isDark ? "true" : "false");
}
$("themeBtn").addEventListener("click", () => { applyTheme(!document.body.classList.contains("dark")); renderDashboard(); });
applyTheme(localStorage.getItem("studyflowDark") === "true");

/* ---------------- RENDER / STARTUP ---------------- */
function renderAll() {
    renderTasks(); renderDashboard(); renderDeadlines(); renderSubjects(); renderMarks();
    $("notesText").value = notes;
}

window.toggleTask = toggleTask;
window.editTask = editTask;
window.deleteTask = deleteTask;
window.deleteSubject = deleteSubject;
window.markAlertRead = markAlertRead;
window.deleteAlert = deleteAlert;

window.addEventListener("resize", () => {
    if (!app.classList.contains("hidden") && !$("dashboard").classList.contains("hidden")) drawChart(tasks.filter(t => t.completed).length, tasks.filter(t => !t.completed && !isOverdue(t)).length, tasks.filter(isOverdue).length, tasks.length);
});

(async function initialise() {
    if (token) {
        try { await enterApp(); }
        catch { logout(true); }
    }
})();