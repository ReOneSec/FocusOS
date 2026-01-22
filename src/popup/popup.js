// FocusOS Popup Controller
// Handles UI interactions and data display

import {
    formatTime,
    getRelativeTime,
    classifySite
} from '../utils/analytics.js';

// DOM Elements
const elements = {
    navTabs: document.querySelectorAll('.nav-tab'),
    views: document.querySelectorAll('.view'),
    scoreCircle: document.getElementById('scoreCircle'),
    scoreNumber: document.getElementById('scoreNumber'),

    // Stats
    totalTime: document.getElementById('totalTime'),
    workTime: document.getElementById('workTime'),
    focusStreaks: document.getElementById('focusStreaks'),

    // Cards
    currentSiteDomain: document.getElementById('currentSiteDomain'),
    currentSiteTime: document.getElementById('currentSiteTime'),
    switchCount: document.getElementById('switchCount'),
    switchPenalty: document.getElementById('switchPenalty'),
    completionCount: document.getElementById('completionCount'),
    energyLevel: document.getElementById('energyLevel'),
    energySuggestion: document.getElementById('energySuggestion'),
    energyIcon: document.getElementById('energyIcon'),
    futureMessage: document.getElementById('futureMessage'),

    // Lists
    sessionsList: document.getElementById('sessionsList'),
    tasksList: document.getElementById('tasksList'),
    topSites: document.getElementById('topSites'),
    breakStats: document.getElementById('breakStats'),

    // Tab Stats
    totalTabs: document.getElementById('totalTabs'),
    unusedTabs: document.getElementById('unusedTabs'),
    savedSessions: document.getElementById('savedSessions'),

    // Buttons
    justStartBtn: document.getElementById('justStartBtn'),
    takeBreakBtn: document.getElementById('takeBreakBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    groupTabsBtn: document.getElementById('groupTabsBtn'),
    saveSessionBtn: document.getElementById('saveSessionBtn'),
    closeUnusedBtn: document.getElementById('closeUnusedBtn'),
    addTaskBtn: document.getElementById('addTaskBtn'),
    triggerDecisionBtn: document.getElementById('triggerDecisionBtn'),

    // Inputs
    newTaskInput: document.getElementById('newTaskInput'),

    // Other
    breakTimer: document.getElementById('breakTimer'),
    energyChart: document.getElementById('energyChart'),
    peakHoursTip: document.getElementById('peakHoursTip'),
    weekSwitches: document.getElementById('weekSwitches'),
    weekPenalty: document.getElementById('weekPenalty'),

    // Focus View
    focusIndicator: document.getElementById('focusIndicator'),
    focusTime: document.getElementById('focusTime'),
    justStartStatus: document.getElementById('justStartStatus')
};

// State
let currentState = {
    view: 'dashboard',
    data: null
};

// Initialize
async function init() {
    setupNavigation();
    setupEventListeners();
    await loadDashboardData();

    // Periodic refresh
    setInterval(loadDashboardData, 5000);
}

// Navigation
function setupNavigation() {
    elements.navTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Update UI
            elements.navTabs.forEach(t => t.classList.remove('active'));
            elements.views.forEach(v => v.classList.remove('active'));

            tab.classList.add('active');
            const viewId = tab.dataset.view;
            document.getElementById(`${viewId}View`).classList.add('active');

            currentState.view = viewId;
            refreshView(viewId);
        });
    });
}

// Event Listeners
function setupEventListeners() {
    // Just Start Button
    elements.justStartBtn.addEventListener('click', async () => {
        // Switch to focus tab
        document.querySelector('[data-view="focus"]').click();
    });

    // Take Break Button
    elements.takeBreakBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'FORCE_BREAK' });
        window.close(); // Close popup so user sees the break overlay
    });

    // Settings Button
    elements.settingsBtn.addEventListener('click', () => {
        chrome.runtime.openOptionsPage();
    });

    // Tab Management
    elements.groupTabsBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'CREATE_TAB_GROUPS' });
        showMessage('Tabs grouped by topic! 🗳️');
        refreshView('tabs');
    });

    elements.saveSessionBtn.addEventListener('click', async () => {
        const name = prompt('Name this session:');
        if (name) {
            await chrome.runtime.sendMessage({ type: 'SAVE_SESSION', data: { name } });
            showMessage('Session saved! 💾');
            refreshView('tabs');
        }
    });

    elements.closeUnusedBtn.addEventListener('click', async () => {
        if (confirm('Close all tabs not used in the last 7 days?')) {
            const result = await chrome.runtime.sendMessage({ type: 'CLOSE_UNUSED_TABS' });
            showMessage(`Closed ${result} unused tabs! 🧹`);
            refreshView('tabs');
        }
    });

    // Task Management
    elements.addTaskBtn.addEventListener('click', addTask);
    elements.newTaskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    // Focus Actions
    elements.triggerDecisionBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'FORCE_DECISION_PROMPT' });
        window.close();
    });

    // Just Start Options
    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const minutes = parseInt(btn.dataset.minutes);
            await chrome.runtime.sendMessage({
                type: 'START_JUST_START',
                data: { minutes }
            });
            loadDashboardData();
        });
    });

    // Soundscape Controls
    document.querySelectorAll('.sound-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (btn.classList.contains('stop')) {
                await chrome.runtime.sendMessage({ type: 'STOP_SOUNDSCAPE' });
            } else {
                const track = btn.dataset.track;
                await chrome.runtime.sendMessage({ type: 'PLAY_SOUNDSCAPE', data: { trackId: track } });
            }
            updateSoundStatus();
        });
    });

    document.getElementById('volumeSlider')?.addEventListener('input', async (e) => {
        await chrome.runtime.sendMessage({
            type: 'SET_VOLUME',
            data: { volume: parseFloat(e.target.value) }
        });
    });
}

// Add Task
async function addTask() {
    const text = elements.newTaskInput.value.trim();
    if (!text) return;

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
        await chrome.runtime.sendMessage({
            type: 'ADD_TODO',
            data: { url: tab.url, text }
        });
        elements.newTaskInput.value = '';
        refreshView('tasks');
        showMessage('Task added for this site! ✅');
    }
}

// Load Data
async function loadDashboardData() {
    const data = await chrome.runtime.sendMessage({ type: 'GET_DASHBOARD_DATA' });
    currentState.data = data;

    updateDashboard(data);

    // Update other views if active
    if (currentState.view !== 'dashboard') {
        refreshView(currentState.view);
    }
}

// Update Dashboard UI
function updateDashboard(data) {
    // Score
    elements.scoreNumber.textContent = data.score;
    const circumference = 283;
    const offset = circumference - (data.score / 100) * circumference;
    elements.scoreCircle.style.strokeDashoffset = offset;

    // Score Details
    elements.totalTime.textContent = data.scoreBreakdown.totalTime;
    elements.workTime.textContent = data.scoreBreakdown.workTime;
    elements.focusStreaks.textContent = data.scoreBreakdown.focusStreaks;

    // Stats Cards
    elements.currentSiteDomain.textContent = data.time.currentSite.domain || 'New Tab';
    elements.currentSiteTime.textContent = data.time.currentSite.formatted;

    elements.switchCount.textContent = data.switches.totalSwitches;
    elements.switchPenalty.textContent = `${data.switches.penaltyFormatted} lost`;

    elements.completionCount.textContent = data.completions.total;

    // Energy
    elements.energyLevel.textContent = data.energy.label;
    elements.energyLevel.style.color = data.energy.color;
    elements.energyIcon.textContent = data.energy.icon;
    if (data.energy.suggestions && data.energy.suggestions.length > 0) {
        elements.energySuggestion.textContent = data.energy.suggestions[0].message;
    }

    // Future
    elements.futureMessage.textContent = data.future.message;

    // Break Timer
    elements.breakTimer.textContent = data.break.message;
}

// Refresh specific view
async function refreshView(viewId) {
    const data = currentState.data;
    if (!data) return;

    switch (viewId) {
        case 'tabs':
            updateTabsView(data);
            break;
        case 'tasks':
            updateTasksView(data);
            break;
        case 'focus':
            updateFocusView(data);
            break;
        case 'insights':
            updateInsightsView(data);
            break;
    }
}

// View Updaters
function updateTabsView(data) {
    elements.totalTabs.textContent = data.tabs.totalTabs;
    elements.unusedTabs.textContent = data.tabs.unusedCount;

    // Fetch sessions separately as they're not in dashboard data
    chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }).then(sessions => {
        elements.savedSessions.textContent = sessions.length;
        renderSessionsList(sessions);
    });
}

function renderSessionsList(sessions) {
    elements.sessionsList.innerHTML = '';

    if (sessions.length === 0) {
        elements.sessionsList.innerHTML = '<div class="empty-state">No saved sessions yet</div>';
        return;
    }

    sessions.forEach(session => {
        const el = document.createElement('div');
        el.className = 'session-item';
        el.innerHTML = `
      <div class="session-info">
        <div>
          <div class="session-name">${session.name}</div>
          <div class="session-tabs">${session.tabs.length} tabs • ${new Date(session.createdAt).toLocaleDateString()}</div>
        </div>
      </div>
      <div class="session-actions-inline">
        <button class="session-action-btn restore" title="Restore">🚀</button>
        <button class="session-action-btn delete" title="Delete">🗑️</button>
      </div>
    `;

        el.querySelector('.restore').addEventListener('click', async () => {
            await chrome.runtime.sendMessage({
                type: 'RESTORE_SESSION',
                data: { sessionId: session.id, newWindow: true }
            });
            window.close();
        });

        el.querySelector('.delete').addEventListener('click', async () => {
            if (confirm('Delete this session?')) {
                await chrome.runtime.sendMessage({
                    type: 'DELETE_SESSION',
                    data: { sessionId: session.id }
                });
                refreshView('tabs');
            }
        });

        elements.sessionsList.appendChild(el);
    });
}

function updateTasksView(data) {
    document.getElementById('tasksPending').textContent = data.todos.pending;

    chrome.runtime.sendMessage({ type: 'GET_TODOS' }).then(todos => {
        renderTasksList(todos);
    });
}

function renderTasksList(todos) {
    elements.tasksList.innerHTML = '';

    if (todos.length === 0) {
        elements.tasksList.innerHTML = '<div class="empty-state">No tasks yet. Add one above!</div>';
        return;
    }

    todos.forEach(task => {
        const el = document.createElement('div');
        el.className = 'task-item';
        el.innerHTML = `
      <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
      <div class="task-content">
        <div class="task-text ${task.completed ? 'completed' : ''}">${task.text}</div>
        <div class="task-domain">${task.domain}</div>
      </div>
      <button class="task-delete">&times;</button>
    `;

        el.querySelector('.task-checkbox').addEventListener('change', async () => {
            await chrome.runtime.sendMessage({ type: 'TOGGLE_TODO', data: { id: task.id } });
            refreshView('tasks');
        });

        el.querySelector('.task-delete').addEventListener('click', async () => {
            await chrome.runtime.sendMessage({ type: 'DELETE_TODO', data: { id: task.id } });
            refreshView('tasks');
        });

        elements.tasksList.appendChild(el);
    });
}

function updateFocusView(data) {
    // Focus Status
    if (data.focus.isInDeepWork) {
        elements.focusIndicator.classList.add('active');
        elements.focusIndicator.querySelector('.focus-label').textContent = 'Deep Work Active';
        elements.focusTime.textContent = data.focus.currentStreak.durationFormatted;
    } else {
        elements.focusIndicator.classList.remove('active');
        elements.focusIndicator.querySelector('.focus-label').textContent = 'Not in deep work';
        elements.focusTime.textContent = '0:00';
    }

    // Stats
    document.getElementById('todayStreaks').textContent = data.focus.streaksToday;
    document.getElementById('longestStreak').textContent = data.focus.longestStreakFormatted || '0m';
    document.getElementById('totalDeepWork').textContent = data.focus.totalDeepWorkFormatted;

    // Just Start Status
    if (data.justStart.isActive) {
        elements.justStartStatus.textContent = `Active: ${data.justStart.remainingFormatted} remaining`;
        elements.justStartStatus.style.color = '#8b5cf6';
    } else {
        elements.justStartStatus.textContent = 'Inactive';
        elements.justStartStatus.style.color = '#94a3b8';
    }

    updateSoundStatus();
}

async function updateSoundStatus() {
    try {
        const status = await chrome.runtime.sendMessage({ type: 'GET_SOUNDSCAPE_STATUS' });

        document.querySelectorAll('.sound-btn').forEach(btn => {
            btn.classList.remove('active');
            if (status.isPlaying && status.currentTrack && btn.dataset.track === status.currentTrack.id) {
                btn.classList.add('active');
            }
        });

        const slider = document.getElementById('volumeSlider');
        if (slider) slider.value = status.volume;
    } catch (e) {
        console.log('Soundscape not ready');
    }
}

function updateInsightsView(data) {
    // Update Energy Chart
    updateEnergyChart();

    // Context Switches
    // Fetch weekly stats
    chrome.runtime.sendMessage({ type: 'GET_WEEKLY_SWITCHES' }).then(stats => {
        elements.weekSwitches.textContent = stats.totalSwitches;
        elements.weekPenalty.textContent = stats.totalPenaltyFormatted;
    });

    // Top Sites
    const topSites = data.time.topSites || [];
    elements.topSites.innerHTML = topSites.map((site, index) => `
    <div class="site-item">
      <div class="site-rank">#${index + 1}</div>
      <div class="site-info">
        <div class="site-domain">${site.domain}</div>
        <div class="site-bar">
          <div class="site-bar-fill ${site.classification}" style="width: ${Math.min((site.seconds / topSites[0].seconds) * 100, 100)}%"></div>
        </div>
      </div>
      <div class="site-time">${site.formatted}</div>
    </div>
  `).join('');

    // Break Stats
    // Fetch weekly stats
    chrome.runtime.sendMessage({ type: 'GET_WEEKLY_SWITCHES' }).then(() => {
        // Actually we need break stats
        const breaks = data.break ? [data.break] : []; // Placeholder, real implementation would get break history
        // Since dashboard data doesn't return full break history, we'd need another message
        // For now showing dummy empty state or partial
    });
}

async function updateEnergyChart() {
    const data = await chrome.runtime.sendMessage({ type: 'GET_ENERGY_DATA' });
    const tips = await chrome.runtime.sendMessage({ type: 'GET_PEAK_HOURS' });

    elements.energyChart.innerHTML = '';

    // Draw bars for 24 hours
    data.forEach((hourData, index) => {
        // Simplify: show every 2nd hour label
        if (index % 2 === 0) {
            const bar = document.createElement('div');
            bar.className = `energy-bar ${hourData.level.toLowerCase()}`;
            bar.style.height = `${hourData.avgScore}%`;
            bar.title = `${hourData.hourLabel}: ${hourData.avgScore}% Energy`;
            elements.energyChart.appendChild(bar);
        }
    });

    if (tips && tips.recommendation) {
        elements.peakHoursTip.textContent = tips.recommendation;
    }
}

// Show temporary toast message
function showMessage(msg) {
    // Simple toast implementation
    const toast = document.createElement('div');
    toast.style.cssText = `
    position: fixed;
    bottom: 60px;
    left: 50%;
    transform: translateX(-50%);
    background: #3b82f6;
    color: white;
    padding: 8px 16px;
    border-radius: 20px;
    font-size: 12px;
    z-index: 100;
    animation: fadeIn 0.3s ease;
  `;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Start
init();
