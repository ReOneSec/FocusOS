// FocusOS - Just Start Mode
// Minimal focus mode with 5-minute countdown

import { storage } from '../utils/storage.js';
import { TIME } from '../utils/constants.js';

class JustStartMode {
    constructor() {
        this.isActive = false;
        this.startTime = null;
        this.duration = 5 * TIME.MINUTE; // 5 minutes default
        this.timerId = null;
        this.currentTabId = null;
    }

    async init() {
        // Check if mode was active (in case of service worker restart)
        const state = await storage.get('justStartState');
        if (state && state.isActive) {
            const elapsed = Date.now() - state.startTime;
            if (elapsed < state.duration) {
                // Resume the session
                this.isActive = true;
                this.startTime = state.startTime;
                this.duration = state.duration;
                this.currentTabId = state.tabId;
                this.scheduleEnd(state.duration - elapsed);
            }
        }
    }

    async start(minutes = 5) {
        this.isActive = true;
        this.startTime = Date.now();
        this.duration = minutes * TIME.MINUTE;

        // Get current tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab) {
            this.currentTabId = tab.id;
        }

        // Save state
        await storage.set('justStartState', {
            isActive: true,
            startTime: this.startTime,
            duration: this.duration,
            tabId: this.currentTabId
        });

        // Send message to show overlay
        if (this.currentTabId) {
            try {
                await chrome.tabs.sendMessage(this.currentTabId, {
                    type: 'START_JUST_START_MODE',
                    data: {
                        duration: this.duration,
                        minutes,
                        message: `Just ${minutes} minutes. You've got this.`
                    }
                });
            } catch (error) {
                console.log('[FocusOS] Could not start Just Start overlay:', error);
            }
        }

        // Schedule natural end
        this.scheduleEnd(this.duration);

        return {
            success: true,
            endTime: this.startTime + this.duration
        };
    }

    scheduleEnd(remainingMs) {
        if (this.timerId) {
            clearTimeout(this.timerId);
        }

        this.timerId = setTimeout(() => {
            this.naturalEnd();
        }, remainingMs);
    }

    async naturalEnd() {
        // The time is up - unlock naturally without fanfare
        await this.end('completed');

        // Send a subtle notification
        if (this.currentTabId) {
            try {
                await chrome.tabs.sendMessage(this.currentTabId, {
                    type: 'END_JUST_START_MODE',
                    data: {
                        reason: 'completed',
                        message: 'Great job! You did it. 🎉',
                        askToContinue: true
                    }
                });
            } catch (error) {
                console.log('[FocusOS] Could not end Just Start overlay:', error);
            }
        }
    }

    async end(reason = 'manual') {
        const wasActive = this.isActive;
        const elapsed = this.startTime ? Date.now() - this.startTime : 0;

        this.isActive = false;
        this.startTime = null;

        if (this.timerId) {
            clearTimeout(this.timerId);
            this.timerId = null;
        }

        await storage.set('justStartState', { isActive: false });

        // Notify content script
        if (this.currentTabId) {
            try {
                await chrome.tabs.sendMessage(this.currentTabId, {
                    type: 'END_JUST_START_MODE',
                    data: {
                        reason,
                        elapsed
                    }
                });
            } catch (error) {
                // Content script might not be available
            }
        }

        return {
            wasActive,
            reason,
            elapsed,
            completed: reason === 'completed'
        };
    }

    async getStatus() {
        if (!this.isActive) {
            return {
                isActive: false,
                remaining: 0,
                remainingFormatted: '0:00'
            };
        }

        const elapsed = Date.now() - this.startTime;
        const remaining = Math.max(this.duration - elapsed, 0);
        const remainingSeconds = Math.ceil(remaining / 1000);
        const minutes = Math.floor(remainingSeconds / 60);
        const seconds = remainingSeconds % 60;

        return {
            isActive: true,
            startTime: this.startTime,
            duration: this.duration,
            elapsed,
            remaining,
            remainingFormatted: `${minutes}:${seconds.toString().padStart(2, '0')}`,
            progress: (elapsed / this.duration) * 100
        };
    }

    async extendSession(additionalMinutes = 5) {
        if (!this.isActive) return null;

        this.duration += additionalMinutes * TIME.MINUTE;
        const remaining = (this.startTime + this.duration) - Date.now();

        await storage.set('justStartState', {
            isActive: true,
            startTime: this.startTime,
            duration: this.duration,
            tabId: this.currentTabId
        });

        this.scheduleEnd(remaining);

        return {
            success: true,
            newDuration: this.duration,
            endTime: this.startTime + this.duration
        };
    }

    // Get stats
    async getStats() {
        const sessions = await storage.get('justStartSessions') || [];

        const completed = sessions.filter(s => s.completed);
        const totalMinutes = completed.reduce((sum, s) => sum + (s.duration || 0), 0) / TIME.MINUTE;

        return {
            totalSessions: sessions.length,
            completedSessions: completed.length,
            completionRate: sessions.length > 0
                ? Math.round((completed.length / sessions.length) * 100)
                : 0,
            totalMinutesFocused: Math.round(totalMinutes)
        };
    }

    // Record completed session
    async recordSession(completed) {
        const sessions = await storage.get('justStartSessions') || [];
        sessions.push({
            date: new Date().toISOString(),
            duration: this.duration,
            completed,
            tabId: this.currentTabId
        });

        // Keep last 100 sessions
        if (sessions.length > 100) {
            sessions.shift();
        }

        await storage.set('justStartSessions', sessions);
    }
}

export const justStartMode = new JustStartMode();
export default justStartMode;
