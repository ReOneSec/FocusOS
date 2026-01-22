// FocusOS - Deep Work Auto-Detector
// Detects focus streaks and auto-enables focus mode

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS, TIME } from '../utils/constants.js';
import { generateId, formatTime, classifySite } from '../utils/analytics.js';

class DeepWorkDetector {
    constructor() {
        this.focusStartTime = null;
        this.currentDomain = null;
        this.isInDeepWork = false;
        this.checkInterval = null;
        this.settings = null;
        this.workDomains = new Set();
    }

    async init() {
        this.settings = await storage.getSettings();

        // Track tab changes
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            await this.onTabChange(activeInfo.tabId);
        });

        // Check focus status periodically
        this.checkInterval = setInterval(() => this.checkFocusStreak(), 60000);

        // Initialize with current tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            await this.onTabChange(activeTab.id);
        }
    }

    async onTabChange(tabId) {
        try {
            const tab = await chrome.tabs.get(tabId);
            const classification = classifySite(tab.url, this.settings);
            const isWorkSite = classification === 'work' || classification === 'neutral';

            if (isWorkSite) {
                // Continue or start focus session
                if (!this.focusStartTime) {
                    this.focusStartTime = Date.now();
                }
                this.workDomains.add(tab.url);
            } else {
                // Broke focus - switched to distraction
                await this.endFocusSession('distraction');
            }

            await this.checkFocusStreak();
        } catch (error) {
            // Tab might have been closed
        }
    }

    async checkFocusStreak() {
        if (!this.focusStartTime) return;

        const thresholdMs = (this.settings?.focusStreakMinutes || 25) * TIME.MINUTE;
        const focusDuration = Date.now() - this.focusStartTime;

        if (focusDuration >= thresholdMs && !this.isInDeepWork) {
            await this.enterDeepWork();
        }
    }

    async enterDeepWork() {
        this.isInDeepWork = true;

        // Record the streak
        await storage.updateToday(STORAGE_KEYS.DEEP_WORK_STREAKS, (streaks) => {
            if (!Array.isArray(streaks)) streaks = [];
            streaks.push({
                id: generateId(),
                startTime: this.focusStartTime,
                endTime: null,
                ongoing: true
            });
            return streaks;
        });

        // Notify user subtly
        if (this.settings?.celebrateStreaks) {
            await this.celebrateStreak();
        }

        // Optional: Auto-mute notifications (if supported)
        // This is limited in Chrome extensions but we record the intent
        console.log('[FocusOS] Deep work mode activated! 🎯');
    }

    async celebrateStreak() {
        const focusMinutes = Math.floor((Date.now() - this.focusStartTime) / TIME.MINUTE);

        // Send subtle notification
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                await chrome.tabs.sendMessage(tab.id, {
                    type: 'SHOW_CELEBRATION',
                    data: {
                        message: `🔥 ${focusMinutes} minutes of deep work!`,
                        subtitle: 'Keep the momentum going',
                        duration: 3000
                    }
                });
            }
        } catch (error) {
            // Content script might not be available
        }
    }

    async endFocusSession(reason = 'manual') {
        if (!this.isInDeepWork) {
            // Reset without recording if wasn't in deep work yet
            this.focusStartTime = null;
            this.workDomains.clear();
            return;
        }

        const endTime = Date.now();
        const duration = endTime - this.focusStartTime;

        // Update the current streak
        await storage.updateToday(STORAGE_KEYS.DEEP_WORK_STREAKS, (streaks) => {
            if (!Array.isArray(streaks)) return [];
            const lastStreak = streaks[streaks.length - 1];
            if (lastStreak && lastStreak.ongoing) {
                lastStreak.endTime = endTime;
                lastStreak.duration = duration;
                lastStreak.durationFormatted = formatTime(Math.floor(duration / 1000));
                lastStreak.reason = reason;
                lastStreak.ongoing = false;
            }
            return streaks;
        });

        // Reset state
        this.isInDeepWork = false;
        this.focusStartTime = null;
        this.workDomains.clear();
    }

    async getFocusStatus() {
        const streaks = await storage.getToday(STORAGE_KEYS.DEEP_WORK_STREAKS) || [];
        const currentStreak = this.isInDeepWork && this.focusStartTime
            ? {
                ongoing: true,
                duration: Date.now() - this.focusStartTime,
                durationFormatted: formatTime(Math.floor((Date.now() - this.focusStartTime) / 1000))
            }
            : null;

        const completedStreaks = streaks.filter(s => !s.ongoing);
        const totalDeepWorkTime = completedStreaks.reduce((sum, s) => sum + (s.duration || 0), 0);

        return {
            isInDeepWork: this.isInDeepWork,
            currentStreak,
            streaksToday: completedStreaks.length,
            totalDeepWorkTime,
            totalDeepWorkFormatted: formatTime(Math.floor(totalDeepWorkTime / 1000))
        };
    }

    async getTodayStats() {
        const status = await this.getFocusStatus();
        const streaks = await storage.getToday(STORAGE_KEYS.DEEP_WORK_STREAKS) || [];

        // Find longest streak
        let longestStreak = 0;
        for (const streak of streaks) {
            if (streak.duration && streak.duration > longestStreak) {
                longestStreak = streak.duration;
            }
        }

        return {
            ...status,
            longestStreak,
            longestStreakFormatted: formatTime(Math.floor(longestStreak / 1000)),
            allStreaks: streaks.map(s => ({
                ...s,
                startTimeFormatted: new Date(s.startTime).toLocaleTimeString(),
                endTimeFormatted: s.endTime ? new Date(s.endTime).toLocaleTimeString() : 'Ongoing'
            }))
        };
    }

    async getWeeklyStats() {
        const allData = await storage.get(STORAGE_KEYS.DEEP_WORK_STREAKS) || {};
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekAgoKey = weekAgo.toISOString().split('T')[0];

        const stats = {
            totalStreaks: 0,
            totalDeepWorkMs: 0,
            dailyStats: []
        };

        for (const [date, streaks] of Object.entries(allData)) {
            if (date >= weekAgoKey) {
                const dayTotal = streaks.reduce((sum, s) => sum + (s.duration || 0), 0);
                stats.dailyStats.push({
                    date,
                    streaks: streaks.length,
                    totalMs: dayTotal,
                    totalFormatted: formatTime(Math.floor(dayTotal / 1000))
                });
                stats.totalStreaks += streaks.length;
                stats.totalDeepWorkMs += dayTotal;
            }
        }

        stats.totalDeepWorkFormatted = formatTime(Math.floor(stats.totalDeepWorkMs / 1000));
        stats.avgDailyStreaks = Math.round(stats.totalStreaks / 7);
        stats.dailyStats.sort((a, b) => a.date.localeCompare(b.date));

        return stats;
    }

    // Manually start deep work mode
    async startManualDeepWork() {
        this.focusStartTime = Date.now();
        this.isInDeepWork = true;
        await this.enterDeepWork();
        return true;
    }

    // Manually end deep work mode
    async endManualDeepWork() {
        await this.endFocusSession('manual');
        return true;
    }

    destroy() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
    }
}

export const deepWorkDetector = new DeepWorkDetector();
export default deepWorkDetector;
