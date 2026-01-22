// FocusOS - Time Tracker Module
// Tracks time spent on websites, classifies as work/distraction, calculates productivity score

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getDomain, classifySite, calculateProductivityScore, formatTime } from '../utils/analytics.js';

class TimeTracker {
    constructor() {
        this.currentTab = null;
        this.currentDomain = null;
        this.startTime = null;
        this.intervalId = null;
        this.settings = null;
    }

    async init() {
        this.settings = await storage.getSettings();

        // Start tracking active tab
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            await this.onTabChange(activeInfo.tabId);
        });

        chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
            if (changeInfo.url && tabId === this.currentTab) {
                await this.onTabChange(tabId);
            }
        });

        chrome.windows.onFocusChanged.addListener(async (windowId) => {
            if (windowId === chrome.windows.WINDOW_ID_NONE) {
                // Browser lost focus - pause tracking
                await this.saveCurrentSession();
            } else {
                // Browser gained focus - resume tracking
                const [tab] = await chrome.tabs.query({ active: true, windowId });
                if (tab) {
                    await this.onTabChange(tab.id);
                }
            }
        });

        // Initialize with current active tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            await this.onTabChange(activeTab.id);
        }

        // Periodic save (every 30 seconds)
        this.intervalId = setInterval(() => this.saveCurrentSession(), 30000);
    }

    async onTabChange(tabId) {
        // Save current session first
        await this.saveCurrentSession();

        // Start new session
        try {
            const tab = await chrome.tabs.get(tabId);
            if (tab.url && !tab.url.startsWith('chrome://')) {
                this.currentTab = tabId;
                this.currentDomain = getDomain(tab.url);
                this.startTime = Date.now();
            } else {
                this.currentTab = null;
                this.currentDomain = null;
                this.startTime = null;
            }
        } catch (error) {
            // Tab might have been closed
            this.currentTab = null;
            this.currentDomain = null;
            this.startTime = null;
        }
    }

    async saveCurrentSession() {
        if (!this.currentDomain || !this.startTime) return;

        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        if (elapsed < 1) return;

        // Update time data
        await storage.updateToday(STORAGE_KEYS.TIME_DATA, (data) => {
            if (!data[this.currentDomain]) {
                data[this.currentDomain] = { seconds: 0, visits: 0, classification: null };
            }
            data[this.currentDomain].seconds += elapsed;
            data[this.currentDomain].visits += 1;
            data[this.currentDomain].classification = classifySite(
                `https://${this.currentDomain}`,
                this.settings
            );
            return data;
        });

        // Reset start time
        this.startTime = Date.now();
    }

    // Get today's time data
    async getTodayData() {
        return await storage.getToday(STORAGE_KEYS.TIME_DATA) || {};
    }

    // Get time data for specific date
    async getDataForDate(date) {
        const allData = await storage.get(STORAGE_KEYS.TIME_DATA) || {};
        return allData[date] || {};
    }

    // Get time data for date range
    async getDataForRange(startDate, endDate) {
        const allData = await storage.get(STORAGE_KEYS.TIME_DATA) || {};
        const result = {};

        for (const [date, data] of Object.entries(allData)) {
            if (date >= startDate && date <= endDate) {
                result[date] = data;
            }
        }

        return result;
    }

    // Get current site time for today
    async getCurrentSiteTime() {
        if (!this.currentDomain) return { domain: null, seconds: 0, formatted: '0s' };

        const todayData = await this.getTodayData();
        const siteData = todayData[this.currentDomain] || { seconds: 0 };

        // Add current session time
        const currentSession = this.startTime ? Math.floor((Date.now() - this.startTime) / 1000) : 0;
        const totalSeconds = siteData.seconds + currentSession;

        return {
            domain: this.currentDomain,
            seconds: totalSeconds,
            formatted: formatTime(totalSeconds),
            classification: classifySite(`https://${this.currentDomain}`, this.settings)
        };
    }

    // Get all site times for today
    async getAllSiteTimes() {
        const todayData = await this.getTodayData();
        const sites = [];

        for (const [domain, data] of Object.entries(todayData)) {
            sites.push({
                domain,
                seconds: data.seconds,
                visits: data.visits,
                formatted: formatTime(data.seconds),
                classification: data.classification || classifySite(`https://${domain}`, this.settings)
            });
        }

        // Sort by time spent
        sites.sort((a, b) => b.seconds - a.seconds);
        return sites;
    }

    // Calculate productivity score for today
    async getProductivityScore() {
        const todayData = await this.getTodayData();
        const switchData = await storage.getToday(STORAGE_KEYS.SWITCHES) || [];
        const completions = await storage.getToday(STORAGE_KEYS.COMPLETIONS) || {};
        const streaks = await storage.getToday(STORAGE_KEYS.DEEP_WORK_STREAKS) || [];

        let workSeconds = 0;
        let distractionSeconds = 0;
        let neutralSeconds = 0;

        for (const [domain, data] of Object.entries(todayData)) {
            const classification = data.classification || classifySite(`https://${domain}`, this.settings);
            switch (classification) {
                case 'work':
                    workSeconds += data.seconds;
                    break;
                case 'distraction':
                    distractionSeconds += data.seconds;
                    break;
                default:
                    neutralSeconds += data.seconds;
            }
        }

        const totalCompletions = Object.values(completions).reduce((a, b) => a + b, 0);

        const score = calculateProductivityScore({
            workSeconds,
            distractionSeconds,
            neutralSeconds,
            focusStreaks: streaks.length,
            completions: totalCompletions,
            contextSwitches: switchData.length
        });

        return {
            score,
            breakdown: {
                workTime: formatTime(workSeconds),
                distractionTime: formatTime(distractionSeconds),
                neutralTime: formatTime(neutralSeconds),
                totalTime: formatTime(workSeconds + distractionSeconds + neutralSeconds),
                focusStreaks: streaks.length,
                completions: totalCompletions,
                contextSwitches: switchData.length
            }
        };
    }

    // Get summary stats
    async getSummary() {
        const todayData = await this.getTodayData();
        const score = await this.getProductivityScore();
        const currentSite = await this.getCurrentSiteTime();
        const topSites = await this.getAllSiteTimes();

        return {
            currentSite,
            score: score.score,
            breakdown: score.breakdown,
            topSites: topSites.slice(0, 5)
        };
    }

    destroy() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
        }
    }
}

export const timeTracker = new TimeTracker();
export default timeTracker;
