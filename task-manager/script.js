// ═══════════════════════════════════════════════════════════════════════════════
// TASK MANAGER — Tier 1 + Tier 2
// ═══════════════════════════════════════════════════════════════════════════════

// ─── State ─────────────────────────────────────────────────────────────────────
// Feature 4: Single source of truth — all UI is derived from this array.

let tasks       = [];
let nextId      = 1;
let activeFilter = 'all';   // Feature 11: current category filter
let activePriorityFilter = 'all';  // Feature 24: current priority filter
let searchQuery  = '';      // Feature 12/13: current search term
let categories  = [];       // Feature 19: Categories loaded from API
let timerIntervals = {};    // Feature 18: Track setInterval IDs for cleanup

// ─── DOM Selection (Feature 8) ─────────────────────────────────────────────────

const form              = document.getElementById('add-form');
const taskInput         = document.getElementById('task-input');
const categorySelect    = document.getElementById('category-select');
const timerLengthInput  = document.getElementById('timer-length');
const prioritySelect    = document.getElementById('priority-select');  // Feature 24
const taskList          = document.getElementById('task-list');
const emptyState        = document.getElementById('empty-state');
const emptyMessage      = document.getElementById('empty-message');
const totalCount        = document.getElementById('total-count');
const pendingCount      = document.getElementById('pending-count');
const doneCount         = document.getElementById('done-count');
const searchInput       = document.getElementById('search-input');
const catFilters        = document.getElementById('cat-filters');
const priorityFilters   = document.getElementById('priority-filters');  // Feature 24
const loadingEl         = document.getElementById('loading');
const notificationEl    = document.getElementById('notification');
const darkModeToggle    = document.getElementById('dark-mode-toggle');  // Feature 22
const exportBtn         = document.getElementById('export-btn');  // Feature 25

// ─── Notification (Feature 15) ─────────────────────────────────────────────────
// Auto-dismissing toast that appears on add, delete, complete, and edit.

let notifTimer = null;

function showNotification(message, type) {
  // type: 'add' | 'delete' | 'complete' | 'edit'
  clearTimeout(notifTimer);
  notificationEl.textContent = message;
  notificationEl.className = 'notification show type-' + type;

  // Auto-dismiss after 2.5 seconds
  notifTimer = setTimeout(function() {
    notificationEl.className = 'notification';
  }, 2500);
}

// ─── Loading state (Feature 16) ────────────────────────────────────────────────
// showLoading / hideLoading wrap any async operation.

function showLoading() {
  loadingEl.classList.add('visible');
  taskList.style.display = 'none';
}

function hideLoading() {
  loadingEl.classList.remove('visible');
  taskList.style.display = '';
}

// ─── Filtered view ─────────────────────────────────────────────────────────────
// Features 11 + 12 + 24: Returns the subset of tasks matching category + search query + priority.

function getFilteredTasks() {
  return tasks.filter(function(task) {
    var matchesCat      = activeFilter === 'all' || task.category === activeFilter;
    var matchesSearch   = task.text.toLowerCase().includes(searchQuery.toLowerCase());
    var matchesPriority = activePriorityFilter === 'all' || task.priority === activePriorityFilter;
    return matchesCat && matchesSearch && matchesPriority;
  });
}

// ─── Render ────────────────────────────────────────────────────────────────────
// Rebuilds the task list from state. Called after every state change.

function renderTasks() {
  taskList.innerHTML = '';
  const visible = getFilteredTasks();

  visible.forEach(function(task) {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' completed' : '');
    li.dataset.id = task.id;

    const timerDisplay = formatTime(task.timerRemaining);
    const timerBtnText = task.timerRunning ? 'Pause' : 'Start';
    const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
    li.innerHTML = `
      <div class="task-check" role="button" tabindex="0" aria-label="Toggle complete">
        <svg class="check-icon" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <polyline points="2,6 5,9 10,3" stroke="white" stroke-width="1.8"
            stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="task-body">
        <span class="task-text">${escapeHtml(task.text)}</span>
        <span class="task-cat cat-${task.category}">${capitalize(task.category)}</span>
        <span class="task-priority priority-${task.priority}">${priorityLabel}</span>
      </div>
      <div class="task-timer" data-action="timer-section">
        <div class="timer-display">${timerDisplay}</div>
        <button class="timer-btn" data-action="timer-${task.timerRunning ? 'pause' : 'start'}" aria-label="${timerBtnText} timer">${timerBtnText}</button>
        <button class="timer-btn timer-reset" data-action="timer-reset" aria-label="Reset timer">Reset</button>
      </div>
      <button class="delete-btn" aria-label="Delete task" data-action="delete">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <line x1="2" y1="2" x2="12" y2="12" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round"/>
          <line x1="12" y1="2" x2="2" y2="12" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </button>
    `;

    taskList.appendChild(li);
  });

  updateEmpty(visible.length);
  updateCounters();
}

// ─── Empty state ───────────────────────────────────────────────────────────────

function updateEmpty(visibleCount) {
  if (visibleCount === 0) {
    emptyState.classList.add('visible');
    if (tasks.length === 0) {
      emptyMessage.textContent = 'No tasks yet — add one above.';
    } else {
      emptyMessage.textContent = 'No tasks match your current filter.';
    }
  } else {
    emptyState.classList.remove('visible');
  }
}

// ─── Counters (Feature 14) ─────────────────────────────────────────────────────
// Always reflects the full tasks array, not the filtered view.

function updateCounters() {
  const total   = tasks.length;
  const done    = tasks.filter(function(t) { return t.completed; }).length;
  const pending = total - done;

  totalCount.textContent   = total;
  pendingCount.textContent = pending;
  doneCount.textContent    = done;
}

// ─── Add Task (Feature 1) ──────────────────────────────────────────────────────

form.addEventListener('submit', function(event) {
  event.preventDefault();  // Feature 7: stop page reload

  const text = taskInput.value.trim();
  if (!text) return;

  const minutes = parseInt(timerLengthInput.value, 10);
  const duration = Number.isInteger(minutes) && minutes > 0 ? minutes * 60 : 300;

  const newTask = {
    id:        nextId++,
    text:      text,
    completed: false,
    category:  categorySelect.value,  // Feature 10
    priority:  prioritySelect.value,  // Feature 24
    timerSeconds:   duration,
    timerRemaining: duration,
    timerRunning:   false // Feature 18: Pause/resume state
  };

  tasks.push(newTask);
  taskInput.value = '';

  renderTasks();
  showNotification('Task added', 'add');  // Feature 15
  saveTasksDebounced();  // Feature 23: Save to localStorage
});

function updateTimerDisplay(id) {
  const task = tasks.find(function(t) { return t.id === id; });
  if (!task) return;

  const item = document.querySelector('.task-item[data-id="' + id + '"]');
  if (!item) return;

  const display = item.querySelector('.timer-display');
  const button = item.querySelector('.timer-btn');

  if (display) {
    display.textContent = formatTime(task.timerRemaining);
  }
  if (button) {
    button.textContent = task.timerRunning ? 'Pause' : 'Start';
    button.dataset.action = 'timer-' + (task.timerRunning ? 'pause' : 'start');
    button.setAttribute('aria-label', task.timerRunning ? 'Pause timer' : 'Start timer');
  }
}

function enterEditMode(item, task, textEl) {
  if (!task || task.completed) return;

  const editInput = document.createElement('input');
  editInput.type      = 'text';
  editInput.className = 'task-edit-input';
  editInput.value     = task.text;
  editInput.maxLength = 120;

  textEl.replaceWith(editInput);
  editInput.focus();
  editInput.select();

  function commitEdit() {
    const newText = editInput.value.trim();
    if (newText && newText !== task.text) {
      tasks = tasks.map(function(t) {
        return t.id === task.id ? Object.assign({}, t, { text: newText }) : t;
      });
      showNotification('Task updated', 'edit');
    }
    renderTasks();
    saveTasksDebounced();
  }

  editInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter')  { e.preventDefault(); commitEdit(); }
    if (e.key === 'Escape') { renderTasks(); }
  });
  editInput.addEventListener('blur', commitEdit);
}

// ─── Event delegation — complete, delete, timer, edit (Features 2, 3, 5, 6, 9) ───
// One listener on the list handles clicks for all task rows.
// event.target (Feature 6) tells us exactly what was clicked.

taskList.addEventListener('click', function(event) {
  const target = event.target;
  const item = target.closest('.task-item');
  if (!item) return;

  const id = parseInt(item.dataset.id, 10);
  const action = target.dataset.action || target.closest('[data-action]')?.dataset.action;

  // Feature 2: Delete
  if (action === 'delete') {
    deleteTask(id);
    return;
  }

  // Feature 18: Timer controls
  if (action === 'timer-start') {
    startTimer(id);
    return;
  }
  if (action === 'timer-pause') {
    pauseTimer(id);
    return;
  }
  if (action === 'timer-reset') {
    resetTimer(id);
    return;
  }

  const task = tasks.find(function(t) { return t.id === id; });
  if (!task) return;

  // Feature 9: Click or dblclick task text to edit it inline.
  const textEl = target.closest('.task-text');
  if (textEl && !task.completed) {
    enterEditMode(item, task, textEl);
    return;
  }

  // Feature 3: Toggle complete only when clicking the checkbox area.
  const checkToggle = target.closest('.task-check');
  if (checkToggle) {
    toggleComplete(id);
    return;
  }
});

// ─── Feature 9: Inline edit on double-click ────────────────────────────────────
// Double-clicking the task text replaces it with an <input> for editing.

taskList.addEventListener('dblclick', function(event) {
  const target = event.target;
  const textEl = target.closest('.task-text');
  if (!textEl) return;

  const item = target.closest('.task-item');
  if (!item) return;

  const id   = parseInt(item.dataset.id, 10);
  const task = tasks.find(function(t) { return t.id === id; });
  if (!task || task.completed) return;

  enterEditMode(item, task, textEl);
});

// ─── Delete (Feature 2) ────────────────────────────────────────────────────────
// Also clears any running timer for this task (Feature 18)

function deleteTask(id) {
  if (timerIntervals[id]) {
    clearInterval(timerIntervals[id]);
    delete timerIntervals[id];
  }
  tasks = tasks.filter(function(t) { return t.id !== id; });
  renderTasks();
  showNotification('Task deleted', 'delete');  // Feature 15
  saveTasksDebounced();  // Feature 23: Save to localStorage
}

// ─── Toggle complete (Feature 3) ──────────────────────────────────────────────

function toggleComplete(id) {
  let becameComplete = false;
  tasks = tasks.map(function(t) {
    if (t.id === id) {
      becameComplete = !t.completed;
      return Object.assign({}, t, { completed: !t.completed });
    }
    return t;
  });
  renderTasks();
  showNotification(
    becameComplete ? 'Task completed ✓' : 'Task reopened',
    'complete'
  );  // Feature 15
  saveTasksDebounced();  // Feature 23: Save to localStorage
}

// ─── Feature 11: Category filter buttons ───────────────────────────────────────

catFilters.addEventListener('click', function(event) {
  const btn = event.target.closest('.cat-btn');
  if (!btn) return;

  // Update active state
  document.querySelectorAll('.cat-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  btn.classList.add('active');

  activeFilter = btn.dataset.cat;
  renderTasks();
});

// ─── Features 12 + 13: Search with debounce ────────────────────────────────────
// Feature 12: Live filtering by text
// Feature 13: Debounce — waits 300 ms after the user stops typing before filtering.
//             This avoids re-rendering on every single keystroke.

let debounceTimer = null;

searchInput.addEventListener('input', function(event) {
  // Clear any pending timer so we reset the 300 ms window
  clearTimeout(debounceTimer);

  // Schedule the actual filter update after 300 ms of silence
  debounceTimer = setTimeout(function() {
    searchQuery = event.target.value;
    renderTasks();
  }, 300);
});

// ─── Feature 17 + 18: Timer Functions ─────────────────────────────────────────
// setInterval / clearInterval for countdown timers

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
}

function startTimer(id) {
  const task = tasks.find(function(t) { return t.id === id; });
  if (!task || task.timerRunning) return;

  task.timerRunning = true;
  renderTasks();

  if (timerIntervals[id]) {
    clearInterval(timerIntervals[id]);
  }

  timerIntervals[id] = setInterval(function() {
    task.timerRemaining--;
    if (task.timerRemaining <= 0) {
      task.timerRemaining = 0;
      pauseTimer(id);
      showNotification('⏱️ Timer finished!', 'complete');
      saveTasksDebounced();
      return;
    }
    updateTimerDisplay(id);
    saveTasksDebounced();  // Feature 23: Save to localStorage
  }, 1000);
}

function pauseTimer(id) {
  const task = tasks.find(function(t) { return t.id === id; });
  if (!task) return;

  task.timerRunning = false;
  if (timerIntervals[id]) {
    clearInterval(timerIntervals[id]);
    delete timerIntervals[id];
  }
  renderTasks();
  saveTasksDebounced();  // Feature 23: Save to localStorage
}

function resetTimer(id) {
  const task = tasks.find(function(t) { return t.id === id; });
  if (!task) return;

  pauseTimer(id);
  task.timerRemaining = task.timerSeconds;
  renderTasks();
  saveTasksDebounced();  // Feature 23: Save to localStorage
}

// ─── Utilities ─────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ─── Feature 23: localStorage Persistence (wrapped in Promise) ─────────────────
// Save/load tasks using localStorage with Promise-based API

function saveTasks() {
  return new Promise(function(resolve, reject) {
    try {
      const serialized = JSON.stringify(tasks);
      localStorage.setItem('tasks', serialized);
      resolve(true);
    } catch (error) {
      console.error('Error saving tasks:', error);
      reject(error);
    }
  });
}

function loadTasks() {
  return new Promise(function(resolve, reject) {
    try {
      const stored = localStorage.getItem('tasks');
      if (stored) {
        tasks = JSON.parse(stored);
        // Recalculate nextId based on highest existing ID
        if (tasks.length > 0) {
          nextId = Math.max(...tasks.map(function(t) { return t.id; })) + 1;
        }
        resolve(tasks);
      } else {
        resolve([]);
      }
    } catch (error) {
      console.error('Error loading tasks:', error);
      reject(error);
    }
  });
}

// ─── Feature 22: Dark mode toggle ─────────────────────────────────────────────

function initDarkMode() {
  // Check if dark mode was previously set in localStorage
  const darkModeEnabled = localStorage.getItem('darkMode') === 'true';
  if (darkModeEnabled) {
    document.body.classList.add('dark-mode');
  }
}

darkModeToggle.addEventListener('click', function() {
  document.body.classList.toggle('dark-mode');
  const isDarkMode = document.body.classList.contains('dark-mode');
  localStorage.setItem('darkMode', isDarkMode);
  showNotification(isDarkMode ? '🌙 Dark mode on' : '☀️ Light mode on', 'complete');
});

// ─── Feature 24: Priority filter ──────────────────────────────────────────────

priorityFilters.addEventListener('click', function(event) {
  const btn = event.target.closest('.priority-btn');
  if (!btn) return;

  // Update active state
  document.querySelectorAll('.priority-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  btn.classList.add('active');

  activePriorityFilter = btn.dataset.priority;
  renderTasks();
});

// ─── Feature 25: Export tasks as JSON ─────────────────────────────────────────

exportBtn.addEventListener('click', function() {
  if (tasks.length === 0) {
    showNotification('No tasks to export', 'complete');
    return;
  }

  const dataStr = JSON.stringify(tasks, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tasks-' + new Date().toISOString().split('T')[0] + '.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  
  showNotification('✓ Tasks exported as JSON', 'complete');
});

// ─── Initialization ───────────────────────────────────────────────────────────

async function initializeApp() {
  // Initialize dark mode (Feature 22)
  initDarkMode();
  
  // Load tasks from localStorage (Feature 23)
  try {
    showLoading();
    await loadTasks();
  } catch (error) {
    console.error('Error loading tasks from storage:', error);
  }
  
  // Load categories from API (Features 19, 20, 21)
  try {
    const response = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=1');
    
    // Feature 21: Check for HTTP errors
    if (!response.ok) {
      throw new Error('Failed to fetch categories: HTTP ' + response.status);
    }
    
    const data = await response.json();
    
    // Extract unique categories from post tags (simulate)
    categories = [
      { id: 1, name: 'General', color: '#888780' },
      { id: 2, name: 'Work', color: '#185FA5' },
      { id: 3, name: 'Personal', color: '#854F0B' },
      { id: 4, name: 'School', color: '#3B6D11' },
      { id: 5, name: 'Health', color: '#993556' }
    ];
    
    hideLoading();
    renderTasks();
  } catch (error) {
    // Feature 21: Graceful error handling with user feedback
    console.error('Error loading categories:', error);
    hideLoading();
    showNotification('⚠️ Could not load categories, using defaults', 'complete');
    renderTasks();
  }
}

// Save tasks whenever they change (Feature 23)
function saveTasksDebounced() {
  saveTasks().catch(function(error) {
    console.error('Failed to save tasks:', error);
  });
}

// Wrap original form submit to also save
const originalFormListener = form.onclick;
form.addEventListener('submit', function() {
  setTimeout(saveTasksDebounced, 100);
});

// Start the app
initializeApp();