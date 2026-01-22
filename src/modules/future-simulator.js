// FocusOS - Future You Simulator
// Shows the impact of stopping now on tomorrow's workload

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { formatDate } from '../utils/analytics.js';

class FutureSimulator {
    constructor() {
        this.settings = null;
    }

    async init() {
        this.settings = await storage.getSettings();
    }

    async getImpact() {
        // Get pending tasks
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        const pendingTasks = todos.filter(t => !t.completed);

        // Get current productivity data
        const timeData = await storage.getToday(STORAGE_KEYS.TIME_DATA) || {};
        let workSeconds = 0;
        for (const data of Object.values(timeData)) {
            if (data.classification === 'work') {
                workSeconds += data.seconds;
            }
        }

        // Calculate projections
        const now = new Date();
        const currentHour = now.getHours();
        const remainingWorkHours = Math.max(18 - currentHour, 0); // Assume work until 6 PM

        // Simulate stopping now
        const ifStopNow = {
            pendingTasks: pendingTasks.length,
            tasksMoveToTomorrow: pendingTasks.length,
            todayWorkHours: Math.round(workSeconds / 3600 * 10) / 10,
            tomorrowLoad: 'Heavy',
            tomorrowLoadColor: '#ef4444',
            message: `${pendingTasks.length} task(s) will roll over to tomorrow.`,
            visualization: this.generateTimelineVisualization(pendingTasks, true)
        };

        // Simulate continuing
        const estimatedTasksCompletable = Math.min(
            pendingTasks.length,
            Math.floor(remainingWorkHours * 2) // Assume 2 tasks per hour
        );

        const ifContinue = {
            tasksCompletable: estimatedTasksCompletable,
            remainingHours: remainingWorkHours,
            tomorrowLoad: estimatedTasksCompletable >= pendingTasks.length ? 'Light' : 'Moderate',
            tomorrowLoadColor: estimatedTasksCompletable >= pendingTasks.length ? '#22c55e' : '#eab308',
            message: `Complete ${estimatedTasksCompletable} more task(s) for a lighter tomorrow.`,
            visualization: this.generateTimelineVisualization(
                pendingTasks.slice(estimatedTasksCompletable),
                false
            )
        };

        return {
            stopNow: ifStopNow,
            continue: ifContinue,
            recommendation: this.generateRecommendation(ifStopNow, ifContinue, currentHour)
        };
    }

    generateTimelineVisualization(movingTasks, isStopNow) {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const todayStr = formatDate(today);
        const tomorrowStr = formatDate(tomorrow);

        const timeline = [
            {
                date: todayStr,
                label: 'Today',
                tasks: isStopNow ? [] : movingTasks.slice(0, 3).map(t => t.text),
                status: isStopNow ? 'stopped' : 'active',
                color: isStopNow ? '#6b7280' : '#22c55e'
            },
            {
                date: tomorrowStr,
                label: 'Tomorrow',
                tasks: movingTasks.slice(0, 5).map(t => t.text),
                status: movingTasks.length > 0 ? 'overloaded' : 'clear',
                color: movingTasks.length > 3 ? '#ef4444' : movingTasks.length > 0 ? '#eab308' : '#22c55e'
            }
        ];

        return timeline;
    }

    generateRecommendation(stopNow, continueWork, currentHour) {
        // Late night - recommend stopping
        if (currentHour >= 21) {
            return {
                action: 'stop',
                message: "It's late. Rest now and tackle tomorrow fresh. 🌙",
                icon: '😴'
            };
        }

        // High pending load - recommend continuing
        if (stopNow.pendingTasks > 5) {
            return {
                action: 'continue',
                message: "Heavy backlog ahead. Even 30 more minutes helps! ⚡",
                icon: '💪'
            };
        }

        // Light load - OK to stop
        if (stopNow.pendingTasks <= 2) {
            return {
                action: 'stop',
                message: "You're in good shape! Feel free to wrap up. ✨",
                icon: '🎉'
            };
        }

        // Default - balanced suggestion
        return {
            action: 'continue',
            message: "A little more focus now saves future stress. 🎯",
            icon: '⏳'
        };
    }

    async showImpactOverlay() {
        const impact = await this.getImpact();

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                await chrome.tabs.sendMessage(tab.id, {
                    type: 'SHOW_FUTURE_IMPACT',
                    data: impact
                });
            }
        } catch (error) {
            console.log('[FocusOS] Could not show impact overlay:', error);
        }

        return impact;
    }

    // Get simple one-liner for popup
    async getQuickSummary() {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        const pendingTasks = todos.filter(t => !t.completed);

        if (pendingTasks.length === 0) {
            return {
                message: "All clear! No tasks pending. 🎉",
                severity: 'success'
            };
        }

        if (pendingTasks.length === 1) {
            return {
                message: "Just 1 task left. You've got this!",
                severity: 'info'
            };
        }

        if (pendingTasks.length <= 3) {
            return {
                message: `${pendingTasks.length} tasks left. Smooth sailing ahead! 🚀`,
                severity: 'info'
            };
        }

        return {
            message: `${pendingTasks.length} tasks pending. Tomorrow might be tough! ⚠️`,
            severity: 'warning'
        };
    }
}

export const futureSimulator = new FutureSimulator();
export default futureSimulator;
