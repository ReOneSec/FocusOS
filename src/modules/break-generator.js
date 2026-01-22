// FocusOS - Productive Break Generator
// Generates micro-breaks: stretch, breathe, water reminders (30-90 seconds)

import { storage } from '../utils/storage.js';
import { BREAK_TYPES, TIME } from '../utils/constants.js';

class BreakGenerator {
    constructor() {
        this.settings = null;
        this.lastBreakTime = null;
        this.breakCheckInterval = null;
        this.breaksDueToday = 0;
    }

    async init() {
        this.settings = await storage.getSettings();
        this.lastBreakTime = await storage.get('lastBreakTime') || Date.now();

        // Check if break is due periodically
        this.breakCheckInterval = setInterval(() => this.checkBreakDue(), TIME.MINUTE);
    }

    async checkBreakDue() {
        const intervalMs = (this.settings?.breakIntervalMinutes || 45) * TIME.MINUTE;
        const timeSinceBreak = Date.now() - this.lastBreakTime;

        if (timeSinceBreak >= intervalMs) {
            await this.suggestBreak();
        }
    }

    async suggestBreak() {
        const breakType = this.getRandomBreak();

        // Send to active tab
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                await chrome.tabs.sendMessage(tab.id, {
                    type: 'SHOW_BREAK_REMINDER',
                    data: breakType
                });
            }
        } catch (error) {
            console.log('[FocusOS] Could not show break reminder:', error);
        }

        this.breaksDueToday++;
    }

    getRandomBreak() {
        const index = Math.floor(Math.random() * BREAK_TYPES.length);
        return { ...BREAK_TYPES[index] };
    }

    getBreakByType(type) {
        return BREAK_TYPES.find(b => b.id === type) || this.getRandomBreak();
    }

    async completeBreak(breakId) {
        this.lastBreakTime = Date.now();
        await storage.set('lastBreakTime', this.lastBreakTime);

        // Record break
        await storage.updateToday('breaks', (breaks) => {
            if (!Array.isArray(breaks)) breaks = [];
            breaks.push({
                type: breakId,
                timestamp: Date.now()
            });
            return breaks;
        });

        return true;
    }

    async skipBreak() {
        // Don't record, but reset timer
        this.lastBreakTime = Date.now();
        await storage.set('lastBreakTime', this.lastBreakTime);
    }

    async snoozeBreak(minutes = 10) {
        // Delay the break by X minutes
        this.lastBreakTime = Date.now() - (this.settings?.breakIntervalMinutes || 45) * TIME.MINUTE + (minutes * TIME.MINUTE);
        await storage.set('lastBreakTime', this.lastBreakTime);
        return { nextBreakIn: minutes };
    }

    async getTodayBreaks() {
        const breaks = await storage.getToday('breaks') || [];

        const byType = {};
        for (const breakType of BREAK_TYPES) {
            byType[breakType.id] = {
                ...breakType,
                count: 0
            };
        }

        for (const b of breaks) {
            if (byType[b.type]) {
                byType[b.type].count++;
            }
        }

        return {
            total: breaks.length,
            byType: Object.values(byType),
            lastBreak: breaks.length > 0 ? breaks[breaks.length - 1] : null
        };
    }

    async getNextBreakInfo() {
        const intervalMs = (this.settings?.breakIntervalMinutes || 45) * TIME.MINUTE;
        const nextBreakTime = this.lastBreakTime + intervalMs;
        const remaining = nextBreakTime - Date.now();

        if (remaining <= 0) {
            return {
                isDue: true,
                message: 'Break time!',
                suggestedBreak: this.getRandomBreak()
            };
        }

        const minutes = Math.ceil(remaining / TIME.MINUTE);
        return {
            isDue: false,
            nextBreakTime,
            remaining,
            remainingMinutes: minutes,
            message: `Next break in ${minutes} min`
        };
    }

    async getWeeklyStats() {
        const allData = await storage.get('breaks') || {};
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekAgoKey = weekAgo.toISOString().split('T')[0];

        let totalBreaks = 0;
        const byType = {};

        for (const breakType of BREAK_TYPES) {
            byType[breakType.id] = 0;
        }

        for (const [date, breaks] of Object.entries(allData)) {
            if (date >= weekAgoKey) {
                totalBreaks += breaks.length;
                for (const b of breaks) {
                    if (byType[b.type] !== undefined) {
                        byType[b.type]++;
                    }
                }
            }
        }

        return {
            totalBreaks,
            avgPerDay: Math.round(totalBreaks / 7),
            byType: Object.entries(byType).map(([type, count]) => ({
                type,
                count,
                ...BREAK_TYPES.find(b => b.id === type)
            }))
        };
    }

    // Force a break (for testing or manual trigger)
    async forceBreak() {
        const breakType = this.getRandomBreak();

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                await chrome.tabs.sendMessage(tab.id, {
                    type: 'SHOW_BREAK_REMINDER',
                    data: breakType
                });
            }
        } catch (error) {
            console.log('[FocusOS] Could not show break reminder:', error);
        }

        return breakType;
    }

    destroy() {
        if (this.breakCheckInterval) {
            clearInterval(this.breakCheckInterval);
        }
    }
}

export const breakGenerator = new BreakGenerator();
export default breakGenerator;
