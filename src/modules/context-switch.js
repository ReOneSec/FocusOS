// FocusOS - Context-Switch Penalty Tracker
// Tracks tab/site switches and calculates productivity penalty

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getDomain, formatTime, calculateSwitchPenalty } from '../utils/analytics.js';

class ContextSwitchTracker {
    constructor() {
        this.lastTabId = null;
        this.lastDomain = null;
        this.lastSwitchTime = null;
        this.settings = null;
    }

    async init() {
        this.settings = await storage.getSettings();

        // Track tab activations
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            await this.onTabSwitch(activeInfo.tabId);
        });

        // Initialize with current tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            this.lastTabId = activeTab.id;
            this.lastDomain = getDomain(activeTab.url);
            this.lastSwitchTime = Date.now();
        }
    }

    async onTabSwitch(newTabId) {
        try {
            const tab = await chrome.tabs.get(newTabId);
            const newDomain = getDomain(tab.url);

            // Only count as switch if domain changed
            if (this.lastDomain && newDomain && this.lastDomain !== newDomain) {
                await this.recordSwitch(this.lastDomain, newDomain);
            }

            this.lastTabId = newTabId;
            this.lastDomain = newDomain;
            this.lastSwitchTime = Date.now();
        } catch (error) {
            // Tab might have been closed
        }
    }

    async recordSwitch(fromDomain, toDomain) {
        await storage.updateToday(STORAGE_KEYS.SWITCHES, (switches) => {
            if (!Array.isArray(switches)) switches = [];
            switches.push({
                from: fromDomain,
                to: toDomain,
                timestamp: Date.now()
            });
            return switches;
        });
    }

    async getTodaySwitches() {
        const switches = await storage.getToday(STORAGE_KEYS.SWITCHES) || [];
        return switches;
    }

    async getTodayStats() {
        const switches = await this.getTodaySwitches();
        const penaltySeconds = this.settings?.contextSwitchPenaltySeconds || 23;
        const totalPenalty = calculateSwitchPenalty(switches.length, penaltySeconds);

        // Calculate switches per hour
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const hoursElapsed = Math.max((now - startOfDay) / (1000 * 60 * 60), 1);
        const switchesPerHour = Math.round(switches.length / hoursElapsed);

        // Find most common switch patterns
        const patterns = {};
        for (const s of switches) {
            const pattern = `${s.from} → ${s.to}`;
            patterns[pattern] = (patterns[pattern] || 0) + 1;
        }
        const topPatterns = Object.entries(patterns)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([pattern, count]) => ({ pattern, count }));

        return {
            totalSwitches: switches.length,
            penaltySeconds: totalPenalty,
            penaltyFormatted: formatTime(totalPenalty),
            switchesPerHour,
            topPatterns,
            switches: switches.slice(-20).reverse() // Last 20 switches
        };
    }

    async getWeeklyStats() {
        const allData = await storage.get(STORAGE_KEYS.SWITCHES) || {};
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekAgoKey = weekAgo.toISOString().split('T')[0];
        const penaltySeconds = this.settings?.contextSwitchPenaltySeconds || 23;

        const stats = {
            totalSwitches: 0,
            totalPenaltySeconds: 0,
            dailyStats: [],
            avgDailySwitches: 0
        };

        for (const [date, switches] of Object.entries(allData)) {
            if (date >= weekAgoKey) {
                const dayPenalty = calculateSwitchPenalty(switches.length, penaltySeconds);
                stats.dailyStats.push({
                    date,
                    switches: switches.length,
                    penaltySeconds: dayPenalty,
                    penaltyFormatted: formatTime(dayPenalty)
                });
                stats.totalSwitches += switches.length;
                stats.totalPenaltySeconds += dayPenalty;
            }
        }

        stats.avgDailySwitches = Math.round(stats.totalSwitches / 7);
        stats.totalPenaltyFormatted = formatTime(stats.totalPenaltySeconds);
        stats.dailyStats.sort((a, b) => a.date.localeCompare(b.date));

        return stats;
    }

    // Get summary message for display
    async getSummaryMessage() {
        const stats = await this.getTodayStats();

        if (stats.totalSwitches === 0) {
            return {
                message: "No context switches yet today. Great focus! 🎯",
                severity: 'success'
            };
        }

        if (stats.totalSwitches < 10) {
            return {
                message: `${stats.totalSwitches} context switches (~${stats.penaltyFormatted} lost). Good control! ✨`,
                severity: 'success'
            };
        }

        if (stats.totalSwitches < 30) {
            return {
                message: `${stats.totalSwitches} context switches. You've lost ~${stats.penaltyFormatted} today. ⚠️`,
                severity: 'warning'
            };
        }

        return {
            message: `${stats.totalSwitches} context switches! You've lost ~${stats.penaltyFormatted} today. 🚨`,
            severity: 'error'
        };
    }
}

export const contextSwitchTracker = new ContextSwitchTracker();
export default contextSwitchTracker;
