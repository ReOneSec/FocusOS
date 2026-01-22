// FocusOS - Overlay Content Script
// Handles all on-page overlays: time mirror, decision prompts, breaks, celebrations

(function () {
    'use strict';

    // Avoid duplicate injection
    if (window.__focusOS_overlay) return;
    window.__focusOS_overlay = true;

    // Overlay container
    let overlayContainer = null;
    let silentMirror = null;

    // Create main overlay container
    function createOverlayContainer() {
        if (overlayContainer) return overlayContainer;

        overlayContainer = document.createElement('div');
        overlayContainer.id = 'focusos-overlay-container';
        document.body.appendChild(overlayContainer);

        return overlayContainer;
    }

    // Create or update silent time mirror
    function createSilentMirror() {
        if (silentMirror) return silentMirror;

        silentMirror = document.createElement('div');
        silentMirror.id = 'focusos-silent-mirror';
        silentMirror.className = 'focusos-silent-mirror';
        silentMirror.innerHTML = `
      <div class="focusos-mirror-content">
        <span class="focusos-mirror-time">0:00</span>
        <span class="focusos-mirror-label">on this site today</span>
      </div>
    `;

        createOverlayContainer().appendChild(silentMirror);

        // Update time periodically
        updateSilentMirror();
        setInterval(updateSilentMirror, 10000); // Every 10 seconds

        return silentMirror;
    }

    async function updateSilentMirror() {
        if (!silentMirror) return;

        try {
            const response = await chrome.runtime.sendMessage({ type: 'GET_CURRENT_SITE_TIME' });
            if (response && response.formatted) {
                const timeElement = silentMirror.querySelector('.focusos-mirror-time');
                if (timeElement) {
                    timeElement.textContent = response.formatted;

                    // Color based on classification
                    silentMirror.classList.remove('work', 'distraction', 'neutral');
                    silentMirror.classList.add(response.classification || 'neutral');
                }
            }
        } catch (error) {
            // Extension might not be ready yet
        }
    }

    // Show decision freeze prompt
    function showDecisionPrompt(data) {
        const overlay = document.createElement('div');
        overlay.className = 'focusos-overlay focusos-decision-overlay';
        overlay.innerHTML = `
      <div class="focusos-overlay-backdrop"></div>
      <div class="focusos-modal focusos-decision-modal">
        <div class="focusos-modal-header">
          <span class="focusos-modal-icon">🤔</span>
          <h2>Decision Time</h2>
        </div>
        <p class="focusos-modal-message">
          You've been on this page for <strong>${data.timeSpent} minutes</strong>.
          <br>What would you like to do?
        </p>
        <div class="focusos-decision-options">
          ${data.options.map(opt => `
            <button class="focusos-decision-btn" data-decision="${opt.id}">
              <span class="focusos-btn-icon">${opt.icon}</span>
              <span class="focusos-btn-label">${opt.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;

        overlay.querySelectorAll('.focusos-decision-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const decision = btn.dataset.decision;
                await chrome.runtime.sendMessage({
                    type: 'RECORD_DECISION',
                    data: { decision, url: data.url, timeSpent: data.timeSpent }
                });
                overlay.remove();
            });
        });

        overlay.querySelector('.focusos-overlay-backdrop').addEventListener('click', () => {
            overlay.remove();
        });

        createOverlayContainer().appendChild(overlay);
    }

    // Show todo reminder
    function showTodoReminder(tasks) {
        const overlay = document.createElement('div');
        overlay.className = 'focusos-overlay focusos-todo-overlay';
        overlay.innerHTML = `
      <div class="focusos-toast focusos-todo-toast">
        <div class="focusos-toast-header">
          <span class="focusos-toast-icon">📋</span>
          <span class="focusos-toast-title">Tasks for this site</span>
          <button class="focusos-toast-close">&times;</button>
        </div>
        <ul class="focusos-todo-list">
          ${tasks.map(task => `
            <li class="focusos-todo-item" data-id="${task.id}">
              <input type="checkbox" class="focusos-todo-checkbox" ${task.completed ? 'checked' : ''}>
              <span class="focusos-todo-text">${task.text}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;

        overlay.querySelector('.focusos-toast-close').addEventListener('click', () => {
            overlay.remove();
        });

        overlay.querySelectorAll('.focusos-todo-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', async (e) => {
                const taskId = e.target.closest('.focusos-todo-item').dataset.id;
                await chrome.runtime.sendMessage({
                    type: 'TOGGLE_TODO',
                    data: { id: taskId }
                });
            });
        });

        // Auto-hide after 10 seconds
        setTimeout(() => {
            if (overlay.parentNode) {
                overlay.classList.add('focusos-fade-out');
                setTimeout(() => overlay.remove(), 300);
            }
        }, 10000);

        createOverlayContainer().appendChild(overlay);
    }

    // Show celebration (for deep work streaks)
    function showCelebration(data) {
        const celebration = document.createElement('div');
        celebration.className = 'focusos-celebration';
        celebration.innerHTML = `
      <div class="focusos-celebration-content">
        <span class="focusos-celebration-icon">🔥</span>
        <span class="focusos-celebration-message">${data.message}</span>
        <span class="focusos-celebration-subtitle">${data.subtitle || ''}</span>
      </div>
    `;

        createOverlayContainer().appendChild(celebration);

        // Animate in
        requestAnimationFrame(() => {
            celebration.classList.add('focusos-celebration-show');
        });

        // Auto-remove
        setTimeout(() => {
            celebration.classList.remove('focusos-celebration-show');
            setTimeout(() => celebration.remove(), 300);
        }, data.duration || 3000);
    }

    // Show break reminder
    function showBreakReminder(breakData) {
        const overlay = document.createElement('div');
        overlay.className = 'focusos-overlay focusos-break-overlay';
        overlay.innerHTML = `
      <div class="focusos-overlay-backdrop focusos-break-backdrop"></div>
      <div class="focusos-modal focusos-break-modal">
        <div class="focusos-modal-header">
          <span class="focusos-modal-icon">${breakData.icon}</span>
          <h2>${breakData.name}</h2>
        </div>
        <p class="focusos-break-instruction">${breakData.instruction}</p>
        <div class="focusos-break-timer">
          <span class="focusos-break-seconds">${breakData.duration}</span>
          <span class="focusos-break-label">seconds</span>
        </div>
        <div class="focusos-break-actions">
          <button class="focusos-btn focusos-btn-primary focusos-break-done">Done</button>
          <button class="focusos-btn focusos-btn-secondary focusos-break-skip">Skip</button>
        </div>
      </div>
    `;

        let countdown = breakData.duration;
        const timerEl = overlay.querySelector('.focusos-break-seconds');
        const intervalId = setInterval(() => {
            countdown--;
            timerEl.textContent = countdown;
            if (countdown <= 0) {
                clearInterval(intervalId);
                chrome.runtime.sendMessage({
                    type: 'COMPLETE_BREAK',
                    data: { breakId: breakData.id }
                });
                overlay.remove();
            }
        }, 1000);

        overlay.querySelector('.focusos-break-done').addEventListener('click', () => {
            clearInterval(intervalId);
            chrome.runtime.sendMessage({
                type: 'COMPLETE_BREAK',
                data: { breakId: breakData.id }
            });
            overlay.remove();
        });

        overlay.querySelector('.focusos-break-skip').addEventListener('click', () => {
            clearInterval(intervalId);
            overlay.remove();
        });

        createOverlayContainer().appendChild(overlay);
    }

    // Show Just Start mode overlay
    function showJustStartMode(data) {
        // Remove existing if any
        const existing = document.querySelector('.focusos-juststart-overlay');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.className = 'focusos-juststart-overlay';
        overlay.innerHTML = `
      <div class="focusos-juststart-timer">
        <span class="focusos-juststart-time">${data.minutes}:00</span>
      </div>
      <p class="focusos-juststart-message">${data.message}</p>
    `;

        let remaining = data.duration;
        const timerEl = overlay.querySelector('.focusos-juststart-time');

        const intervalId = setInterval(() => {
            remaining -= 1000;
            if (remaining <= 0) {
                clearInterval(intervalId);
                return;
            }
            const mins = Math.floor(remaining / 60000);
            const secs = Math.floor((remaining % 60000) / 1000);
            timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
        }, 1000);

        document.body.appendChild(overlay);
    }

    // End Just Start mode
    function endJustStartMode(data) {
        const overlay = document.querySelector('.focusos-juststart-overlay');
        if (overlay) {
            overlay.classList.add('focusos-fade-out');
            setTimeout(() => overlay.remove(), 300);
        }

        if (data.askToContinue) {
            showCelebration({
                message: data.message,
                subtitle: 'Want to continue?',
                duration: 4000
            });
        }
    }

    // Show future impact visualization
    function showFutureImpact(data) {
        const overlay = document.createElement('div');
        overlay.className = 'focusos-overlay focusos-future-overlay';
        overlay.innerHTML = `
      <div class="focusos-overlay-backdrop"></div>
      <div class="focusos-modal focusos-future-modal">
        <div class="focusos-modal-header">
          <span class="focusos-modal-icon">⏳</span>
          <h2>Future You Simulator</h2>
        </div>
        
        <div class="focusos-future-comparison">
          <div class="focusos-future-option focusos-future-stop">
            <h3>If you stop now</h3>
            <div class="focusos-future-stat" style="color: ${data.stopNow.tomorrowLoadColor}">
              ${data.stopNow.message}
            </div>
            <div class="focusos-future-load">Tomorrow: ${data.stopNow.tomorrowLoad}</div>
          </div>
          
          <div class="focusos-future-option focusos-future-continue">
            <h3>If you continue</h3>
            <div class="focusos-future-stat" style="color: ${data.continue.tomorrowLoadColor}">
              ${data.continue.message}
            </div>
            <div class="focusos-future-load">Tomorrow: ${data.continue.tomorrowLoad}</div>
          </div>
        </div>

        <div class="focusos-future-recommendation">
          <span class="focusos-rec-icon">${data.recommendation.icon}</span>
          <span class="focusos-rec-message">${data.recommendation.message}</span>
        </div>

        <button class="focusos-btn focusos-btn-primary focusos-future-close">Got it</button>
      </div>
    `;

        overlay.querySelector('.focusos-future-close').addEventListener('click', () => {
            overlay.remove();
        });

        overlay.querySelector('.focusos-overlay-backdrop').addEventListener('click', () => {
            overlay.remove();
        });

        createOverlayContainer().appendChild(overlay);
    }

    // Message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        switch (message.type) {
            case 'SHOW_DECISION_PROMPT':
                showDecisionPrompt(message.data);
                break;

            case 'SHOW_TODO_REMINDER':
                showTodoReminder(message.tasks);
                break;

            case 'SHOW_CELEBRATION':
                showCelebration(message.data);
                break;

            case 'SHOW_BREAK_REMINDER':
                showBreakReminder(message.data);
                break;

            case 'START_JUST_START_MODE':
                showJustStartMode(message.data);
                break;

            case 'END_JUST_START_MODE':
                endJustStartMode(message.data);
                break;

            case 'SHOW_FUTURE_IMPACT':
                showFutureImpact(message.data);
                break;

            case 'TOGGLE_SILENT_MIRROR':
                if (message.show) {
                    createSilentMirror();
                    silentMirror.classList.add('focusos-mirror-visible');
                } else if (silentMirror) {
                    silentMirror.classList.remove('focusos-mirror-visible');
                }
                break;
        }
        sendResponse({ success: true });
    });

    // Initialize
    function init() {
        createOverlayContainer();

        // Check settings and show silent mirror if enabled
        chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }).then(settings => {
            if (settings && settings.showSilentMirror) {
                createSilentMirror();
                silentMirror.classList.add('focusos-mirror-visible');
            }
        }).catch(() => {
            // Extension might not be ready
        });

        console.log('[FocusOS] Overlay system active');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
