// FocusOS - Decision Freeze Breaker
// Detects when user is stuck too long on a page and prompts for decision

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { generateId } from '../utils/analytics.js';

class DecisionTracker {
    constructor() {
        this.currentTabId = null;
        this.currentUrl = null;
        this.pageLoadTime = null;
        this.lastInteractionTime = null;
        this.freezeCheckInterval = null;
        this.settings = null;
        this.hasPromptedForCurrentPage = false;
    }

    async init() {
        this.settings = await storage.getSettings();

        // Track tab changes
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            await this.onTabChange(activeInfo.tabId);
        });

        chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
            if (changeInfo.url && tabId === this.currentTabId) {
                await this.onPageChange(tab.url);
            }
        });

        // Initialize with current tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            await this.onTabChange(activeTab.id);
        }

        // Check for freeze every 30 seconds
        this.freezeCheckInterval = setInterval(() => this.checkForFreeze(), 30000);
    }

    async onTabChange(tabId) {
        try {
            const tab = await chrome.tabs.get(tabId);
            this.currentTabId = tabId;
            this.currentUrl = tab.url;
            this.pageLoadTime = Date.now();
            this.lastInteractionTime = Date.now();
            this.hasPromptedForCurrentPage = false;
        } catch (error) {
            this.resetState();
        }
    }

    async onPageChange(url) {
        this.currentUrl = url;
        this.pageLoadTime = Date.now();
        this.lastInteractionTime = Date.now();
        this.hasPromptedForCurrentPage = false;
    }

    resetState() {
        this.currentTabId = null;
        this.currentUrl = null;
        this.pageLoadTime = null;
        this.lastInteractionTime = null;
        this.hasPromptedForCurrentPage = false;
    }

    recordInteraction() {
        this.lastInteractionTime = Date.now();
    }

    async checkForFreeze() {
        if (!this.pageLoadTime || !this.currentTabId || this.hasPromptedForCurrentPage) {
            return;
        }

        const thresholdMs = (this.settings?.freezeThresholdMinutes || 10) * 60 * 1000;
        const timeOnPage = Date.now() - this.pageLoadTime;

        if (timeOnPage >= thresholdMs) {
            await this.triggerFreezePrompt();
        }
    }

    async triggerFreezePrompt() {
        if (this.hasPromptedForCurrentPage) return;
        this.hasPromptedForCurrentPage = true;

        const timeSpent = Math.floor((Date.now() - this.pageLoadTime) / 60000);

        try {
            await chrome.tabs.sendMessage(this.currentTabId, {
                type: 'SHOW_DECISION_PROMPT',
                data: {
                    url: this.currentUrl,
                    timeSpent,
                    options: [
                        { id: 'continue', label: 'Continue Working', icon: '✅' },
                        { id: 'switch', label: 'Switch Task', icon: '🔄' },
                        { id: 'skip', label: 'Need More Time', icon: '⏰' }
                    ]
                }
            });
        } catch (error) {
            console.log('[FocusOS] Could not show decision prompt:', error);
        }
    }

    async recordDecision(decision, url, timeSpent) {
        const decisions = await storage.getToday(STORAGE_KEYS.DECISIONS) || [];

        decisions.push({
            id: generateId(),
            decision,
            url,
            timeSpent,
            timestamp: Date.now()
        });

        await storage.setToday(STORAGE_KEYS.DECISIONS, decisions);

        // Reset for current page
        this.pageLoadTime = Date.now();
        this.hasPromptedForCurrentPage = false;

        return true;
    }

    async getTodayStats() {
        const decisions = await storage.getToday(STORAGE_KEYS.DECISIONS) || [];

        const stats = {
            total: decisions.length,
            continue: 0,
            switch: 0,
            skip: 0,
            totalIndecisionMinutes: 0
        };

        for (const d of decisions) {
            stats[d.decision] = (stats[d.decision] || 0) + 1;
            stats.totalIndecisionMinutes += d.timeSpent;
        }

        return stats;
    }

    async getWeeklyStats() {
        const allData = await storage.get(STORAGE_KEYS.DECISIONS) || {};
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekAgoKey = weekAgo.toISOString().split('T')[0];

        const stats = {
            totalDecisions: 0,
            totalIndecisionMinutes: 0,
            dailyStats: [],
            patterns: {}
        };

        for (const [date, decisions] of Object.entries(allData)) {
            if (date >= weekAgoKey) {
                const dayStats = {
                    date,
                    decisions: decisions.length,
                    indecisionMinutes: decisions.reduce((sum, d) => sum + d.timeSpent, 0)
                };
                stats.dailyStats.push(dayStats);
                stats.totalDecisions += decisions.length;
                stats.totalIndecisionMinutes += dayStats.indecisionMinutes;
            }
        }

        stats.avgDailyIndecision = Math.round(stats.totalIndecisionMinutes / 7);
        stats.dailyStats.sort((a, b) => a.date.localeCompare(b.date));

        return stats;
    }

    // Force show prompt (for testing or manual trigger)
    async forcePrompt() {
        this.hasPromptedForCurrentPage = false;
        await this.triggerFreezePrompt();
    }

    destroy() {
        if (this.freezeCheckInterval) {
            clearInterval(this.freezeCheckInterval);
        }
    }
}

export const decisionTracker = new DecisionTracker();
export default decisionTracker;
