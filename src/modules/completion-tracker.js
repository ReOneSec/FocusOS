// FocusOS - Micro-Completion Tracker
// Tracks emails sent, forms submitted, code commits, docs edited

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS, COMPLETION_TYPES } from '../utils/constants.js';

class CompletionTracker {
    constructor() {
        this.settings = null;
    }

    async init() {
        this.settings = await storage.getSettings();
    }

    // Record a completion
    async recordCompletion(type, metadata = {}) {
        const validTypes = Object.keys(COMPLETION_TYPES).map(k => k.toLowerCase());
        if (!validTypes.includes(type.toLowerCase())) {
            console.warn(`[FocusOS] Unknown completion type: ${type}`);
            return false;
        }

        await storage.updateToday(STORAGE_KEYS.COMPLETIONS, (completions) => {
            const normalizedType = type.toLowerCase();
            if (!completions[normalizedType]) {
                completions[normalizedType] = {
                    count: 0,
                    items: []
                };
            }
            completions[normalizedType].count += 1;
            completions[normalizedType].items.push({
                timestamp: Date.now(),
                ...metadata
            });

            // Keep only last 50 items per type
            if (completions[normalizedType].items.length > 50) {
                completions[normalizedType].items = completions[normalizedType].items.slice(-50);
            }

            return completions;
        });

        return true;
    }

    // Get today's completions
    async getTodayCompletions() {
        const completions = await storage.getToday(STORAGE_KEYS.COMPLETIONS) || {};

        const result = {
            total: 0,
            byType: {}
        };

        for (const [typeKey, typeData] of Object.entries(COMPLETION_TYPES)) {
            const key = typeKey.toLowerCase();
            const data = completions[key] || { count: 0, items: [] };
            result.byType[key] = {
                ...typeData,
                count: data.count,
                recentItems: data.items?.slice(-5) || []
            };
            result.total += data.count;
        }

        return result;
    }

    // Get completion stats for date range
    async getStats(days = 7) {
        const allData = await storage.get(STORAGE_KEYS.COMPLETIONS) || {};
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        const cutoffKey = cutoff.toISOString().split('T')[0];

        const stats = {
            totalCompletions: 0,
            byType: {},
            dailyStats: [],
            avgDaily: 0
        };

        // Initialize byType
        for (const [typeKey, typeData] of Object.entries(COMPLETION_TYPES)) {
            stats.byType[typeKey.toLowerCase()] = {
                ...typeData,
                total: 0
            };
        }

        for (const [date, completions] of Object.entries(allData)) {
            if (date >= cutoffKey) {
                let dayTotal = 0;
                const dayBreakdown = {};

                for (const [type, data] of Object.entries(completions)) {
                    const count = data.count || 0;
                    dayTotal += count;
                    dayBreakdown[type] = count;

                    if (stats.byType[type]) {
                        stats.byType[type].total += count;
                    }
                }

                stats.dailyStats.push({
                    date,
                    total: dayTotal,
                    breakdown: dayBreakdown
                });
                stats.totalCompletions += dayTotal;
            }
        }

        stats.avgDaily = Math.round(stats.totalCompletions / days);
        stats.dailyStats.sort((a, b) => a.date.localeCompare(b.date));

        return stats;
    }

    // Get visual progress data for display
    async getProgressData() {
        const today = await this.getTodayCompletions();
        const stats = await this.getStats(7);

        const progressBars = [];
        for (const [type, data] of Object.entries(today.byType)) {
            const avgForType = stats.byType[type]?.total / 7 || 0;
            const progress = avgForType > 0 ? Math.min((data.count / avgForType) * 100, 100) : 0;

            progressBars.push({
                type,
                label: data.label,
                icon: data.icon,
                count: data.count,
                avgDaily: Math.round(avgForType),
                progress: Math.round(progress)
            });
        }

        return {
            today: today.total,
            progressBars,
            weeklyTotal: stats.totalCompletions,
            avgDaily: stats.avgDaily
        };
    }

    // Get motivational message based on completions
    getMotivationalMessage(totalCompletions) {
        if (totalCompletions === 0) {
            return { message: "Start your first task! 🚀", severity: 'info' };
        }
        if (totalCompletions < 5) {
            return { message: "You're warming up! Keep going 💪", severity: 'info' };
        }
        if (totalCompletions < 10) {
            return { message: "Great progress today! 🌟", severity: 'success' };
        }
        if (totalCompletions < 20) {
            return { message: "You're on fire! 🔥", severity: 'success' };
        }
        return { message: "Unstoppable! 🏆", severity: 'success' };
    }
}

export const completionTracker = new CompletionTracker();
export default completionTracker;
