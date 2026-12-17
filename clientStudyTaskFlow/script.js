/* ##= STUDY TASK FLOW - JAVASCRIPT =## */

/* ##= LOGIN SETTINGS =## */
const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");
const loginForm = document.getElementById("loginForm");

const $ = id => document.getElementById(id);

// Backend connection
const API_URL = "http://localhost:5000/api";

let token = sessionStorage.getItem("studyflowToken") || "";

async function apiRequest(endpoint, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
    };

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

async function loadBackendData() {
    try {
        const [taskData, markData] = await Promise.all([
            apiRequest("/tasks"),
            apiRequest("/marks")
        ]);

        tasks = taskData.map(task => ({
            id: task._id,
            title: task.title,
            subject: task.subject || "General",
            date: task.dueDate
                ? new Date(task.dueDate).toISOString().slice(0, 10)
                : "",
            priority: task.priority || "Medium",
            completed: task.status === "Completed"
        }));

        marks = markData.map(mark => ({
            id: mark._id,
            subject: mark.subject,
            assessment: mark.assessment || "Assessment",
            score: mark.score,
            outOf: mark.totalMarks
        }));

        renderAll();

    } catch (error) {
        alert("Unable to load your data: " + error.message);
    }
}


function makeId() {
    return Date.now().toString() + Math.random().toString(16).slice(2);
}

function getToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}


/* ##= SAFE LOADING AND CLEANING OF SAVED DATA =## */
function loadList(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch (error) {
        return [];
    }
}

function cleanTasks(list) {
    return list.map(item => {
        if (!item || typeof item !== "object") return null;

        const title = String(item.title ?? item.name ?? item.task ?? "").trim();
        if (!title) return null; /* removes broken "undefined" tasks */

        return {
            id: item.id ? String(item.id) : makeId(),
            title,
            subject: String(item.subject ?? "General"),
            date: item.date || item.dueDate || "",
            priority: ["Low", "Medium", "High"].includes(item.priority)
                ? item.priority
                : "Medium",
            completed: Boolean(item.completed ?? item.done)
        };
    }).filter(Boolean);
}

function cleanSubjects(list) {
    return list.map(item => {
        if (!item || typeof item !== "object") return null;

        const name = String(item.name ?? item.title ?? "").trim();
        if (!name) return null;

        return {
            id: item.id ? String(item.id) : makeId(),
            name,
            teacher: String(item.teacher ?? "")
        };
    }).filter(Boolean);
}

function cleanMarks(list) {
    return list.map(item => {
        if (!item || typeof item !== "object") return null;

        const subject = String(item.subject ?? "").trim();
        const assessment = String(item.assessment ?? "").trim();
        const score = Number(item.score);
        const outOf = Number(item.outOf);

        if (!subject || !assessment || !outOf || isNaN(score)) return null;

        return {
            id: item.id ? String(item.id) : makeId(),
            subject,
            assessment,
            score,
            outOf
        };
    }).filter(Boolean);
}

let tasks = [];
let subjects = cleanSubjects(loadList("studyflowSubjects"));
let marks = [];
let notes = localStorage.getItem("studyflowNotes") || "";

function saveData() {
    localStorage.setItem("studyflowSubjects", JSON.stringify(subjects));
    localStorage.setItem("studyflowNotes", notes);
}

/* save the cleaned data straight away */
saveData();

/* ##= LOGIN AND LOGOUT =## */
$("useDemo").addEventListener("click", () => {
    $("email").value = DEMO_EMAIL;
    $("password").value = DEMO_PASSWORD;
    $("loginError").textContent = "";
});

$("togglePassword").addEventListener("click", () => {
    const password = $("password");
    const isHidden = password.type === "password";
    password.type = isHidden ? "text" : "password";
    $("togglePassword").textContent = isHidden ? "Hide" : "Show";
});

loginForm.addEventListener("submit", event => {
    event.preventDefault();

    const email = $("email").value.trim();
    const password = $("password").value;

    if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
        sessionStorage.setItem("studyflowLoggedIn", "true");
        $("studentName").textContent = "Student";
        $("loginError").textContent = "";
        showApp();
    } else {
        $("loginError").textContent =
            "Incorrect email or password. Please try again.";
    }
});

function showApp() {
    loginScreen.classList.add("hidden");
    app.classList.remove("hidden");
    renderAll();
}

function logout() {
    sessionStorage.removeItem("studyflowLoggedIn");
    app.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    loginForm.reset();
    $("loginError").textContent = "";
}

$("logoutBtn").addEventListener("click", logout);

if (sessionStorage.getItem("studyflowLoggedIn") === "true") {
    showApp();
}


/* ##= PAGE NAVIGATION =## */
const pageNames = {
    dashboard: "Dashboard",
    tasks: "My Tasks",
    deadlines: "Deadlines",
    subjects: "Subjects",
    marks: "Study Marks",
    notes: "My Notes"
};

function openPage(page) {
    document.querySelectorAll(".page").forEach(section => {
        section.classList.add("hidden");
    });

    $(page).classList.remove("hidden");
    $("pageTitle").textContent = pageNames[page];

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle("active", button.dataset.page === page);
    });

    if (page === "marks") renderMarks();
    if (page === "subjects") renderSubjects();
    if (page === "deadlines") renderDeadlines();
    if (page === "dashboard") renderDashboard();
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.go);
    });
});

$("dashboardAddTask").addEventListener("click", () => {
    openPage("tasks");
    $("taskTitle").focus();
});


/* ##= TASK FUNCTIONS =## */
$("taskForm").addEventListener("submit", async event => {
    event.preventDefault();

    const title = $("taskTitle").value.trim();
    const subject = $("taskSubject").value.trim();
    const date = $("taskDate").value;
    const priority = $("taskPriority").value;

    if (!title || !subject || !date) return;

    try {
        await apiRequest("/tasks", {
            method: "POST",
            body: JSON.stringify({
                title,
                subject,
                dueDate: date,
                priority,
                status: "Pending"
            })
        });

        await loadBackendData();

        $("taskForm").reset();
        $("taskPriority").value = "Medium";
        $("taskMessage").textContent = "Task added successfully!";

    } catch (error) {
        $("taskMessage").textContent = error.message;
    }
});

async function toggleTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;

    try {
        await apiRequest(`/tasks/${id}`, {
            method: "PUT",
            body: JSON.stringify({
                status: task.completed ? "Pending" : "Completed"
            })
        });

        await loadBackendData();

    } catch (error) {
        alert(error.message);
    }
}

async function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
        await apiRequest(`/tasks/${id}`, {
            method: "DELETE"
        });

        await loadBackendData();

    } catch (error) {
        alert(error.message);
    }
}

async function editTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;

    const newTitle = prompt("Edit task name:", task.title);
    if (newTitle === null) return;

    if (!newTitle.trim()) {
        alert("Task name cannot be empty.");
        return;
    }

    try {
        await apiRequest(`/tasks/${id}`, {
            method: "PUT",
            body: JSON.stringify({
                title: newTitle.trim()
            })
        });

        await loadBackendData();

    } catch (error) {
        alert(error.message);
    }
}

function isOverdue(task) {
    return !task.completed && task.date && task.date < getToday();
}

function formatDate(date) {
    if (!date) return "No date";
    return new Date(date + "T00:00:00").toLocaleDateString(
        undefined,
        { day: "numeric", month: "short", year: "numeric" }
    );
}

function taskHTML(task) {
    return `
        <div class="task-item ${task.completed ? "done" : ""}">
            <input
                class="task-check"
                type="checkbox"
                ${task.completed ? "checked" : ""}
                onchange="toggleTask('${task.id}')"
                aria-label="Mark task complete"
            >

            <div class="task-info">
                <h4>${escapeHTML(task.title)}</h4>
                <p>${escapeHTML(task.subject)} | Due: ${formatDate(task.date)}</p>
                ${isOverdue(task) ? '<p style="color:#d6336c;font-weight:700">Overdue</p>' : ""}
            </div>

            <span class="priority ${task.priority}">
                ${task.priority}
            </span>

            <div class="task-actions">
                <button onclick="editTask('${task.id}')" aria-label="Edit task">✏️</button>
                <button class="delete-btn" onclick="deleteTask('${task.id}')" aria-label="Delete task">🗑️</button>
            </div>
        </div>
    `;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function renderTasks() {
    const search = $("taskSearch").value.toLowerCase();
    const filter = $("taskFilter").value;
    const priority = $("priorityFilter").value;

    let filtered = tasks.filter(task => {
        const matchesSearch =
            task.title.toLowerCase().includes(search) ||
            task.subject.toLowerCase().includes(search);

        const matchesPriority =
            priority === "all" || task.priority === priority;

        let matchesStatus = true;

        if (filter === "pending") {
            matchesStatus = !task.completed && !isOverdue(task);
        } else if (filter === "completed") {
            matchesStatus = task.completed;
        } else if (filter === "overdue") {
            matchesStatus = isOverdue(task);
        }

        return matchesSearch && matchesPriority && matchesStatus;
    });

    $("taskList").innerHTML = filtered.length
        ? filtered.map(taskHTML).join("")
        : '<div class="empty-state">No tasks found. Add a task to get started! ✨</div>';
}

$("taskSearch").addEventListener("input", renderTasks);
$("taskFilter").addEventListener("change", renderTasks);
$("priorityFilter").addEventListener("change", renderTasks);


/* ##= DASHBOARD STATISTICS =## */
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

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    $("progressPercent").textContent = percentage + "%";
    $("progressCircle").style.background =
        `conic-gradient(#7950f2 ${percentage}%, #e9eafa ${percentage}%)`;

    $("progressText").textContent =
        `${completed} out of ${total} tasks completed.`;

    const todayTasks = tasks.filter(task => task.date === getToday());

    $("todayTasks").innerHTML = todayTasks.length
        ? todayTasks.map(taskHTML).join("")
        : '<div class="empty-state">No tasks scheduled for today. 🌟</div>';

    const upcoming = tasks
        .filter(task => !task.completed)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5);

    $("upcomingTasks").innerHTML = upcoming.length
        ? upcoming.map(taskHTML).join("")
        : '<div class="empty-state">No upcoming deadlines. Enjoy your free time! 🎉</div>';

    drawChart(completed, pending, overdue, total);
}


/* ##= COLOURFUL TASK CHART =## */
function drawChart(completed, pending, overdue, total) {
    const canvas = $("taskChart");
    const context = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;

    canvas.width = width * ratio;
    canvas.height = height * ratio;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const values = [completed, pending, overdue];
    const colors = ["#2f9e67", "#f08c00", "#e64980"];
    const labels = ["Completed", "Pending", "Overdue"];

    const maxValue = Math.max(1, ...values);
    const chartLeft = 48;
    const chartRight = width - 15;
    const chartTop = 18;
    const chartBottom = height - 35;
    const chartHeight = chartBottom - chartTop;
    const chartWidth = chartRight - chartLeft;

    context.font = "11px DM Sans";
    context.textAlign = "right";
    context.fillStyle = "#8490a8";

    for (let i = 0; i <= 4; i++) {
        const y = chartBottom - (chartHeight * i / 4);

        context.strokeStyle = "#e8edf7";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(chartLeft, y);
        context.lineTo(chartRight, y);
        context.stroke();

        context.fillText(
            Math.round(maxValue * i / 4),
            chartLeft - 10,
            y + 4
        );
    }

    const slot = chartWidth / 3;
    const barWidth = Math.min(55, slot * .48);

    values.forEach((value, index) => {
        const barHeight = value / maxValue * chartHeight;
        const x = chartLeft + slot * index + (slot - barWidth) / 2;
        const y = chartBottom - barHeight;

        context.fillStyle = colors[index];
        context.beginPath();
        context.roundRect(x, y, barWidth, Math.max(0, barHeight), 7);
        context.fill();

        context.fillStyle = "#53617d";
        context.textAlign = "center";
        context.font = "bold 12px DM Sans";
        context.fillText(value, x + barWidth / 2, y - 7);

        context.font = "10px DM Sans";
        context.fillText(labels[index], x + barWidth / 2, height - 10);
    });

    if (total === 0) {
        context.fillStyle = "#8993a8";
        context.textAlign = "center";
        context.font = "13px DM Sans";
        context.fillText(
            "Add tasks to see your progress chart",
            width / 2,
            height / 2
        );
    }
}


/* ##= DEADLINES =## */
function renderDeadlines() {
    const upcoming = tasks
        .filter(task => !task.completed)
        .sort((a, b) => a.date.localeCompare(b.date));

    $("deadlineList").innerHTML = upcoming.length
        ? upcoming.map(taskHTML).join("")
        : '<div class="empty-state">No pending deadlines at the moment. 🎉</div>';
}


/* ##= SUBJECT FUNCTIONS =## */
$("subjectForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("subjectName").value.trim();
    const teacher = $("subjectTeacher").value.trim();

    if (!name) return;

    subjects.push({
        id: makeId(),
        name,
        teacher
    });

    saveData();
    $("subjectForm").reset();
    renderSubjects();
});

function renderSubjects() {
    $("subjectGrid").innerHTML = subjects.length
        ? subjects.map(subject => `
            <div class="subject-card">
                <h3>📚 ${escapeHTML(subject.name)}</h3>
                <p>👨‍🏫 ${escapeHTML(subject.teacher || "No lecturer added")}</p>
                <br>
                <button class="text-btn" onclick="deleteSubject('${subject.id}')">
                    Remove subject
                </button>
            </div>
        `).join("")
        : '<div class="empty-state">Add your first subject to get started! 📚</div>';
}

function deleteSubject(id) {
    if (!confirm("Remove this subject?")) return;

    subjects = subjects.filter(subject => subject.id !== id);
    saveData();
    renderSubjects();
}


/* ##= STUDY MARKS =## */
$("markForm").addEventListener("submit", async event => {
    event.preventDefault();

    const subject = $("markSubject").value.trim();
    const assessment = $("markAssessment").value.trim();
    const score = Number($("markScore").value);
    const outOf = Number($("markOutOf").value);

    if (!subject || !assessment || !outOf ||
        score < 0 || score > outOf || outOf <= 0) {
        $("markMessage").textContent =
            "Please enter valid marks.";
        return;
    }

    try {
        await apiRequest("/marks", {
            method: "POST",
            body: JSON.stringify({
                subject,
                assessment,
                score,
                totalMarks: outOf
            })
        });

        await loadBackendData();

        $("markForm").reset();
        $("markOutOf").value = 100;
        $("markMessage").textContent =
            "Study marks saved successfully!";

    } catch (error) {
        $("markMessage").textContent = error.message;
    }
});

function getGrade(percentage) {
    if (percentage >= 90) return "A+";
    if (percentage >= 80) return "A";
    if (percentage >= 70) return "B";
    if (percentage >= 60) return "C";
    if (percentage >= 50) return "D";
    return "F";
}

function renderMarks() {
    const percentages = marks.map(mark =>
        (mark.score / mark.outOf) * 100
    );

    const average = percentages.length
        ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length
        : 0;

    const highest = percentages.length
        ? Math.max(...percentages)
        : 0;

    $("averageMarks").textContent = average.toFixed(1) + "%";
    $("highestMark").textContent = highest.toFixed(1) + "%";
    $("marksCount").textContent =
        new Set(marks.map(mark => mark.subject.toLowerCase())).size;

    $("marksList").innerHTML = marks.length
        ? marks.map(mark => {
            const percentage = (mark.score / mark.outOf) * 100;

            return `
                <div class="mark-row">
                    <div class="mark-main">
                        <strong>${escapeHTML(mark.subject)}</strong>
                        <small>${escapeHTML(mark.assessment)}</small>
                    </div>
                    <div class="mark-score">
                        ${mark.score} / ${mark.outOf}
                    </div>
                    <div>${percentage.toFixed(1)}%</div>
                    <div>
                        <span class="grade-pill">${getGrade(percentage)}</span>
                    </div>
                    <button class="mark-delete"
                        onclick="deleteMark('${mark.id}')"
                        aria-label="Delete mark">🗑️</button>
                </div>
            `;
        }).join("")
        : '<div class="empty-state">No study marks recorded yet. Add your first result! 🎓</div>';
}

function deleteMark(id) {
    if (!confirm("Delete this study mark?")) return;

    marks = marks.filter(mark => mark.id !== id);
    saveData();
    renderMarks();
}

/* ##= NOTES =## */
$("notesText").value = notes;

$("saveNotes").addEventListener("click", () => {
    notes = $("notesText").value;
    saveData();

    $("notesMessage").textContent = "Your notes have been saved! ✓";

    setTimeout(() => {
        $("notesMessage").textContent = "";
    }, 2500);
});


/* ##= DARK MODE =## */
$("themeBtn").addEventListener("click", () => {
    document.body.classList.toggle("dark");

    const isDark = document.body.classList.contains("dark");
    $("themeBtn").textContent = isDark
        ? "☀️ Light Theme"
        : "🌙 Change Theme";

    localStorage.setItem("studyflowDark", isDark ? "true" : "false");

    renderDashboard();
});

if (localStorage.getItem("studyflowDark") === "true") {
    document.body.classList.add("dark");
    $("themeBtn").textContent = "☀️ Light Theme";
}


/* ##= RENDER ALL DATA =## */
function renderAll() {
    renderTasks();
    renderDashboard();
    renderDeadlines();
    renderSubjects();
    renderMarks();
    $("notesText").value = notes;
}


/* ##= RESPONSIVE CHART REFRESH =## */
window.addEventListener("resize", () => {
    if (!$("app").classList.contains("hidden")) {
        const page = $("dashboard");
        if (!page.classList.contains("hidden")) {
            renderDashboard();
        }
    }
});