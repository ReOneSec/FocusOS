// FocusOS - Service Worker (Background Script)
// Central coordinator for all extension features

import { storage } from '../utils/storage.js';
import { MESSAGE_TYPES } from '../utils/constants.js';
import { tabManager } from '../modules/tab-manager.js';
import { timeTracker } from '../modules/time-tracker.js';
import { todoManager } from '../modules/todo-manager.js';
import { decisionTracker } from '../modules/decision-tracker.js';
import { contextSwitchTracker } from '../modules/context-switch.js';
import { deepWorkDetector } from '../modules/deep-work.js';
import { justStartMode } from '../modules/just-start.js';
import { completionTracker } from '../modules/completion-tracker.js';
import { energyScheduler } from '../modules/energy-scheduler.js';
import { breakGenerator } from '../modules/break-generator.js';
import { futureSimulator } from '../modules/future-simulator.js';
import { soundscapes } from '../modules/soundscapes.js';
import { focusShield } from '../modules/focus-shield.js';

console.log('[FocusOS] Service worker starting...');

// Initialize all modules
async function initializeExtension() {
    try {
        // Initialize storage first
        await storage.init();
        console.log('[FocusOS] Storage initialized');

        // Initialize all feature modules
        await Promise.all([
            timeTracker.init(),
            contextSwitchTracker.init(),
            decisionTracker.init(),
            deepWorkDetector.init(),
            justStartMode.init(),
            completionTracker.init(),
            energyScheduler.init(),
            breakGenerator.init(),
            futureSimulator.init(),
            soundscapes.init(),
            focusShield.init()
        ]);

        console.log('[FocusOS] All modules initialized');

        // Set up alarms for periodic tasks
        setupAlarms();

        console.log('[FocusOS] Extension ready! 🚀');
    } catch (error) {
        console.error('[FocusOS] Initialization error:', error);
    }
}

// Setup periodic alarms
function setupAlarms() {
    // Clean old data daily
    chrome.alarms.create('cleanOldData', { periodInMinutes: 1440 }); // 24 hours

    // Periodic analytics update
    chrome.alarms.create('updateAnalytics', { periodInMinutes: 5 });
}

// Handle alarms
chrome.alarms.onAlarm.addListener(async (alarm) => {
    switch (alarm.name) {
        case 'cleanOldData':
            await storage.cleanOldData('timeData', 30);
            await storage.cleanOldData('switches', 30);
            await storage.cleanOldData('decisions', 30);
            console.log('[FocusOS] Old data cleaned');
            break;
        case 'updateAnalytics':
            // Any periodic analytics work
            break;
    }
});

// Message handler for popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message, sender)
        .then(sendResponse)
        .catch(error => {
            console.error('[FocusOS] Message handler error:', error);
            sendResponse({ error: error.message });
        });
    return true; // Keep channel open for async response
});

async function handleMessage(message, sender) {
    const { type, data } = message;

    switch (type) {
        // Tab Manager
        case MESSAGE_TYPES.GET_TAB_GROUPS:
            return await tabManager.groupTabsByTopic();

        case MESSAGE_TYPES.SAVE_SESSION:
            return await tabManager.saveSession(data?.name);

        case MESSAGE_TYPES.RESTORE_SESSION:
            return await tabManager.restoreSession(data?.sessionId, data?.newWindow);

        case MESSAGE_TYPES.GET_UNUSED_TABS:
            return await tabManager.getUnusedTabs(data?.days || 7);

        // Time Tracker
        case MESSAGE_TYPES.GET_TIME_DATA:
            return await timeTracker.getSummary();

        case MESSAGE_TYPES.GET_CURRENT_SITE_TIME:
            return await timeTracker.getCurrentSiteTime();

        case MESSAGE_TYPES.GET_PRODUCTIVITY_SCORE:
            return await timeTracker.getProductivityScore();

        // To-Do Manager
        case MESSAGE_TYPES.GET_TODOS:
            return await todoManager.getAllTasks();

        case MESSAGE_TYPES.ADD_TODO:
            return await todoManager.addTask(data.url, data.text, data.options);

        case MESSAGE_TYPES.UPDATE_TODO:
            return await todoManager.updateTask(data.id, data.updates);

        case MESSAGE_TYPES.DELETE_TODO:
            return await todoManager.deleteTask(data.id);

        case MESSAGE_TYPES.GET_TODOS_FOR_URL:
            return await todoManager.getTasksForUrl(data.url);

        // Decision Tracker
        case MESSAGE_TYPES.RECORD_DECISION:
            return await decisionTracker.recordDecision(data.decision, data.url, data.timeSpent);

        case MESSAGE_TYPES.GET_DECISION_STATS:
            return await decisionTracker.getWeeklyStats();

        // Context Switch
        case MESSAGE_TYPES.GET_SWITCH_DATA:
            return await contextSwitchTracker.getTodayStats();

        // Deep Work
        case MESSAGE_TYPES.GET_FOCUS_STATUS:
            return await deepWorkDetector.getFocusStatus();

        case MESSAGE_TYPES.START_DEEP_WORK:
            return await deepWorkDetector.startManualDeepWork();

        case MESSAGE_TYPES.END_DEEP_WORK:
            return await deepWorkDetector.endManualDeepWork();

        // Just Start Mode
        case MESSAGE_TYPES.START_JUST_START:
            return await justStartMode.start(data?.minutes || 5);

        case MESSAGE_TYPES.END_JUST_START:
            return await justStartMode.end(data?.reason);

        case MESSAGE_TYPES.GET_JUST_START_STATUS:
            return await justStartMode.getStatus();

        // Completion Tracker
        case MESSAGE_TYPES.RECORD_COMPLETION:
            return await completionTracker.recordCompletion(data.type, data.metadata);

        case MESSAGE_TYPES.GET_COMPLETIONS:
            return await completionTracker.getProgressData();

        // Energy Scheduler
        case MESSAGE_TYPES.GET_ENERGY_DATA:
            return await energyScheduler.getEnergyPatterns();

        case MESSAGE_TYPES.GET_SUGGESTIONS:
            return await energyScheduler.getSuggestions();

        // Break Generator
        case MESSAGE_TYPES.GET_BREAK:
            return breakGenerator.getRandomBreak();

        case MESSAGE_TYPES.COMPLETE_BREAK:
            return await breakGenerator.completeBreak(data.breakId);

        // Soundscapes
        case 'PLAY_SOUNDSCAPE':
            return await soundscapes.play(data.trackId);

        case 'STOP_SOUNDSCAPE':
            return soundscapes.pause();

        case 'SET_VOLUME':
            return soundscapes.setVolume(data.volume);

        case 'GET_SOUNDSCAPE_STATUS':
            return soundscapes.getStatus();

        // Focus Shield
        case 'ENABLE_SHIELD':
            focusShield.enableShield();
            return true;

        case 'DISABLE_SHIELD':
            focusShield.disableShield();
            return true;

        // Future Simulator
        case MESSAGE_TYPES.GET_IMPACT:
            return await futureSimulator.getImpact();

        // Settings
        case MESSAGE_TYPES.GET_SETTINGS:
            return await storage.getSettings();

        case MESSAGE_TYPES.UPDATE_SETTINGS:
            return await storage.updateSettings(data);

        // Get all stats for dashboard
        case 'GET_DASHBOARD_DATA':
            return await getDashboardData();

        // Get all sessions
        case 'GET_SESSIONS':
            return await tabManager.getSessions();

        // Delete session
        case 'DELETE_SESSION':
            return await tabManager.deleteSession(data.sessionId);

        // Create tab groups
        case 'CREATE_TAB_GROUPS':
            return await tabManager.createTabGroups();

        // Close unused tabs
        case 'CLOSE_UNUSED_TABS':
            return await tabManager.closeUnusedTabs(data?.days || 7);

        // Get tab stats
        case 'GET_TAB_STATS':
            return await tabManager.getTabStats();

        // Toggle task
        case 'TOGGLE_TODO':
            return await todoManager.toggleTask(data.id);

        // Get weekly switch stats
        case 'GET_WEEKLY_SWITCHES':
            return await contextSwitchTracker.getWeeklyStats();

        // Get deep work stats
        case 'GET_DEEP_WORK_STATS':
            return await deepWorkDetector.getTodayStats();

        // Force decision prompt
        case 'FORCE_DECISION_PROMPT':
            return await decisionTracker.forcePrompt();

        // Force break
        case 'FORCE_BREAK':
            return await breakGenerator.forceBreak();

        // Get break info
        case 'GET_BREAK_INFO':
            return await breakGenerator.getNextBreakInfo();

        // Get future summary
        case 'GET_FUTURE_SUMMARY':
            return await futureSimulator.getQuickSummary();

        // Get peak hours
        case 'GET_PEAK_HOURS':
            return await energyScheduler.getPeakHours();

        // Export data
        case 'EXPORT_DATA':
            return await storage.exportAll();

        // Import data
        case 'IMPORT_DATA':
            return await storage.importData(data);

        default:
            console.warn('[FocusOS] Unknown message type:', type);
            return { error: 'Unknown message type' };
    }
}

// Aggregate dashboard data
async function getDashboardData() {
    const [
        timeSummary,
        productivityScore,
        switchStats,
        focusStatus,
        completions,
        justStartStatus,
        currentEnergy,
        breakInfo,
        futureSummary,
        tabStats,
        todoStats
    ] = await Promise.all([
        timeTracker.getSummary(),
        timeTracker.getProductivityScore(),
        contextSwitchTracker.getTodayStats(),
        deepWorkDetector.getFocusStatus(),
        completionTracker.getTodayCompletions(),
        justStartMode.getStatus(),
        energyScheduler.getCurrentEnergy(),
        breakGenerator.getNextBreakInfo(),
        futureSimulator.getQuickSummary(),
        tabManager.getTabStats(),
        todoManager.getStats()
    ]);

    return {
        time: timeSummary,
        score: productivityScore.score,
        scoreBreakdown: productivityScore.breakdown,
        switches: switchStats,
        focus: focusStatus,
        completions,
        justStart: justStartStatus,
        energy: currentEnergy,
        break: breakInfo,
        future: futureSummary,
        tabs: tabStats,
        todos: todoStats
    };
}

// Initialize on load
initializeExtension();

// Handle extension install/update
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('[FocusOS] Extension installed!');
        // Could open onboarding page here
    } else if (details.reason === 'update') {
        console.log('[FocusOS] Extension updated to version', chrome.runtime.getManifest().version);
    }
});

// Keep service worker alive with periodic heartbeat
setInterval(() => {
    // This helps prevent service worker from going to sleep
}, 20000);
