(function () {
  const STORAGE_KEYS = {
    tasks: "tm_tasks_v1",
    theme: "tm_theme_v1",
  };

  /** @typedef {{id:string,title:string,notes:string,priority:'low'|'medium'|'high',dueDate:string|null,completed:boolean,createdAt:number,completedAt:number|null}} Task */

  /** @type {Task[]} */
  let tasks = [];

  // Elements
  const taskForm = document.getElementById("taskForm");
  const taskIdInput = document.getElementById("taskId");
  const titleInput = document.getElementById("title");
  const notesInput = document.getElementById("notes");
  const dueDateInput = document.getElementById("dueDate");
  const priorityInput = document.getElementById("priority");
  const saveBtn = document.getElementById("saveBtn");
  const resetBtn = document.getElementById("resetBtn");

  const searchInput = document.getElementById("search");
  const statusFilter = document.getElementById("statusFilter");
  const priorityFilter = document.getElementById("priorityFilter");
  const dueFilter = document.getElementById("dueFilter");

  const taskList = document.getElementById("taskList");
  const emptyState = document.getElementById("emptyState");
  const clearCompletedBtn = document.getElementById("clearCompleted");

  const themeToggle = document.getElementById("themeToggle");

  const overallBar = document.getElementById("overallBar");
  const overallPct = document.getElementById("overallPct");
  const todayBar = document.getElementById("todayBar");
  const todayPct = document.getElementById("todayPct");

  // Utils
  function generateId() {
    return "t_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.tasks);
      tasks = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(tasks)) tasks = [];
    } catch {
      tasks = [];
    }
  }

  function setTheme(theme) {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.add("light");
    } else {
      root.classList.remove("light");
    }
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    themeToggle.textContent = theme === "light" ? "🌙" : "☀️";
    themeToggle.setAttribute(
      "aria-label",
      `Switch to ${theme === "light" ? "dark" : "light"} theme`
    );
  }

  function loadTheme() {
    const stored = localStorage.getItem(STORAGE_KEYS.theme);
    if (stored) {
      setTheme(stored);
      return;
    }
    const prefersLight =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches;
    setTheme(prefersLight ? "light" : "dark");
  }

  // CRUD
  function addTask(data) {
    /** @type {Task} */
    const task = {
      id: generateId(),
      title: data.title.trim(),
      notes: (data.notes || "").trim(),
      priority: data.priority || "medium",
      dueDate: data.dueDate || null,
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
    };
    tasks.unshift(task);
    saveTasks();
    render();
  }

  function updateTask(id, updates) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const prevCompleted = tasks[idx].completed;
    tasks[idx] = { ...tasks[idx], ...updates };
    if (!prevCompleted && tasks[idx].completed) {
      tasks[idx].completedAt = Date.now();
    }
    if (prevCompleted && !tasks[idx].completed) {
      tasks[idx].completedAt = null;
    }
    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    render();
  }

  function clearCompleted() {
    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
    render();
  }

  // Filters & Search
  function matchesFilters(task) {
    const term = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;
    const prio = priorityFilter.value;
    const due = dueFilter.value;

    if (term) {
      const blob = `${task.title} ${task.notes}`.toLowerCase();
      if (!blob.includes(term)) return false;
    }
    if (status === "active" && task.completed) return false;
    if (status === "completed" && !task.completed) return false;
    if (prio !== "all" && task.priority !== prio) return false;

    if (due !== "all") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      dueDate.setHours(0, 0, 0, 0);
      if (due === "today" && dueDate.getTime() !== today.getTime())
        return false;
      if (due === "overdue" && dueDate.getTime() >= today.getTime())
        return false;
      if (due === "upcoming" && dueDate.getTime() <= today.getTime())
        return false;
    }

    return true;
  }

  // Rendering
  function render() {
    const filtered = tasks.filter(matchesFilters);
    taskList.innerHTML = "";
    if (filtered.length === 0) {
      emptyState.hidden = false;
    } else {
      emptyState.hidden = true;
      const fragment = document.createDocumentFragment();
      filtered.forEach((task) => fragment.appendChild(renderTaskItem(task)));
      taskList.appendChild(fragment);
    }
    renderProgress();
  }

  function renderTaskItem(task) {
    const li = document.createElement("li");
    if (task.completed) li.classList.add("task-completed");

    // Checkbox
    const box = document.createElement("label");
    box.className = "checkbox";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = task.completed;
    const mark = document.createElement("span");
    mark.className = "mark";
    box.appendChild(input);
    box.appendChild(mark);
    // listen on the checkbox input directly for reliable change events
    input.addEventListener("change", () =>
      updateTask(task.id, { completed: input.checked })
    );

    // Main
    const main = document.createElement("div");
    main.className = "task-main";
    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = task.title;
    const meta = document.createElement("div");
    meta.className = "task-meta";

    const priorityChip = document.createElement("span");
    priorityChip.className = `chip ${task.priority}`;
    priorityChip.textContent = `${capitalize(task.priority)} priority`;
    meta.appendChild(priorityChip);

    if (task.dueDate) {
      const dueDate = new Date(task.dueDate);
      dueDate.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dueChip = document.createElement("span");
      if (dueDate.getTime() < today.getTime()) {
        dueChip.className = "chip overdue";
        dueChip.textContent = `Overdue · ${formatDate(dueDate)}`;
      } else if (dueDate.getTime() === today.getTime()) {
        dueChip.className = "chip today";
        dueChip.textContent = "Due Today";
      } else {
        dueChip.className = "chip";
        dueChip.textContent = `Due · ${formatDate(dueDate)}`;
      }
      meta.appendChild(dueChip);
    }

    main.appendChild(title);
    if (task.notes) {
      const notes = document.createElement("div");
      notes.className = "task-notes";
      notes.textContent = task.notes;
      notes.style.color = "var(--muted)";
      notes.style.fontSize = "12px";
      main.appendChild(notes);
    }
    main.appendChild(meta);

    // Actions
    const actions = document.createElement("div");
    actions.className = "task-actions";
    const editBtn = document.createElement("button");
    editBtn.className = "btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEdit(task));

    const delBtn = document.createElement("button");
    delBtn.className = "btn";
    delBtn.style.borderColor = "var(--danger)";
    delBtn.style.color = "var(--danger)";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      if (confirm("Delete this task?")) deleteTask(task.id);
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(box);
    li.appendChild(main);
    li.appendChild(actions);
    return li;
  }

  function renderProgress() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    overallBar.style.width = pct + "%";
    overallPct.textContent = pct + "%";

    // Today: tasks due today and not completed vs completed today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueToday = tasks.filter(
      (t) => t.dueDate && sameDay(new Date(t.dueDate), today)
    );
    const doneToday = tasks.filter(
      (t) => t.completedAt && sameDay(new Date(t.completedAt), today)
    );
    const todayTotal = dueToday.length || tasks.length; // fallback to total when no due today
    const todayPctVal =
      todayTotal === 0 ? 0 : Math.round((doneToday.length / todayTotal) * 100);
    todayBar.style.width = todayPctVal + "%";
    todayPct.textContent = todayPctVal + "%";
  }

  // Helpers
  function sameDay(a, b) {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }
  function formatDate(d) {
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Edit
  function startEdit(task) {
    taskIdInput.value = task.id;
    titleInput.value = task.title;
    notesInput.value = task.notes || "";
    priorityInput.value = task.priority;
    dueDateInput.value = task.dueDate || "";
    saveBtn.textContent = "Save Changes";
    titleInput.focus();
  }

  function resetForm() {
    taskIdInput.value = "";
    taskForm.reset();
    saveBtn.textContent = "Add Task";
  }

  // Events
  function handleSubmit(e) {
    if (e) e.preventDefault();
    const payload = {
      title: titleInput.value,
      notes: notesInput.value,
      priority: priorityInput.value,
      dueDate: dueDateInput.value || null,
    };
    if (!payload.title.trim()) return;
    const id = taskIdInput.value;
    if (id) {
      updateTask(id, payload);
    } else {
      addTask(payload);
    }
    resetForm();
  }

  taskForm.addEventListener("submit", handleSubmit);
  // Explicitly handle save button clicks in case submit isn't triggered by the browser
  saveBtn.addEventListener("click", (e) => {
    // Prefer native validation when available
    if (typeof taskForm.reportValidity === "function") {
      if (!taskForm.reportValidity()) return;
    }
    handleSubmit(e);
  });

  resetBtn.addEventListener("click", () => resetForm());

  [searchInput, statusFilter, priorityFilter, dueFilter].forEach((el) => {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });

  clearCompletedBtn.addEventListener("click", () => {
    if (confirm("Clear all completed tasks?")) clearCompleted();
  });

  themeToggle.addEventListener("click", () => {
    const isLight = document.documentElement.classList.contains("light");
    setTheme(isLight ? "dark" : "light");
  });

  // Init
  loadTheme();
  loadTasks();
  render();
})();
