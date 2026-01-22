// FocusOS - Energy-Aware Scheduler
// Learns productivity patterns and suggests optimal task timing

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS, ENERGY_LEVELS, TIME } from '../utils/constants.js';
import { getHourOfDay, determineEnergyLevel, generateSuggestions } from '../utils/analytics.js';

class EnergyScheduler {
    constructor() {
        this.settings = null;
        this.recordInterval = null;
    }

    async init() {
        this.settings = await storage.getSettings();

        // Record energy data every 15 minutes
        this.recordInterval = setInterval(() => this.recordCurrentEnergy(), 15 * TIME.MINUTE);

        // Also record on init
        await this.recordCurrentEnergy();
    }

    async recordCurrentEnergy() {
        const hour = getHourOfDay();

        // Get current productivity indicators
        const timeData = await storage.getToday(STORAGE_KEYS.TIME_DATA) || {};
        const switches = await storage.getToday(STORAGE_KEYS.SWITCHES) || [];

        // Calculate current hour's productivity
        let workSeconds = 0;
        let distractionSeconds = 0;
        for (const data of Object.values(timeData)) {
            if (data.classification === 'work') workSeconds += data.seconds;
            if (data.classification === 'distraction') distractionSeconds += data.seconds;
        }

        const totalSeconds = workSeconds + distractionSeconds;
        const productivityRatio = totalSeconds > 0 ? workSeconds / totalSeconds : 0.5;
        const currentScore = Math.round(productivityRatio * 100);

        // Update hourly patterns
        await storage.update(STORAGE_KEYS.ENERGY_PATTERNS, (patterns) => {
            if (!patterns) patterns = {};
            if (!patterns[hour]) {
                patterns[hour] = { totalScore: 0, samples: 0, avgScore: 50 };
            }

            patterns[hour].totalScore += currentScore;
            patterns[hour].samples += 1;
            patterns[hour].avgScore = Math.round(patterns[hour].totalScore / patterns[hour].samples);

            return patterns;
        });
    }

    async getEnergyPatterns() {
        const patterns = await storage.get(STORAGE_KEYS.ENERGY_PATTERNS) || {};

        // Build 24-hour view
        const hourlyData = [];
        for (let hour = 0; hour < 24; hour++) {
            const data = patterns[hour] || { avgScore: 50, samples: 0 };
            const level = determineEnergyLevel(patterns, hour);

            hourlyData.push({
                hour,
                hourLabel: hour.toString().padStart(2, '0') + ':00',
                avgScore: data.avgScore,
                samples: data.samples,
                level,
                ...ENERGY_LEVELS[level]
            });
        }

        return hourlyData;
    }

    async getCurrentEnergy() {
        const hour = getHourOfDay();
        const patterns = await storage.get(STORAGE_KEYS.ENERGY_PATTERNS) || {};
        const level = determineEnergyLevel(patterns, hour);
        const data = patterns[hour] || { avgScore: 50, samples: 0 };

        return {
            hour,
            level,
            score: data.avgScore,
            samples: data.samples,
            ...ENERGY_LEVELS[level]
        };
    }

    async getSuggestions() {
        const currentEnergy = await this.getCurrentEnergy();
        const hour = getHourOfDay();
        const suggestions = generateSuggestions(currentEnergy.level, hour, this.settings);

        // Add task-type specific suggestions based on energy
        if (currentEnergy.level === 'HIGH') {
            suggestions.push({
                type: 'deep',
                message: 'Ideal for: Coding, Writing, Problem-solving',
                icon: '🧠',
                taskTypes: ['coding', 'writing', 'analysis']
            });
        } else if (currentEnergy.level === 'MEDIUM') {
            suggestions.push({
                type: 'routine',
                message: 'Ideal for: Emails, Meetings, Planning',
                icon: '📋',
                taskTypes: ['email', 'meetings', 'planning']
            });
        } else {
            suggestions.push({
                type: 'light',
                message: 'Ideal for: Reading, Organizing, Learning',
                icon: '📚',
                taskTypes: ['reading', 'organizing', 'learning']
            });
        }

        return {
            currentEnergy,
            suggestions
        };
    }

    async getPeakHours() {
        const patterns = await this.getEnergyPatterns();

        // Find top 3 productive hours
        const sorted = [...patterns]
            .filter(p => p.samples > 0)
            .sort((a, b) => b.avgScore - a.avgScore);

        const peakHours = sorted.slice(0, 3).map(p => ({
            hour: p.hour,
            hourLabel: p.hourLabel,
            score: p.avgScore
        }));

        // Find low energy hours
        const lowHours = sorted.slice(-3).reverse().map(p => ({
            hour: p.hour,
            hourLabel: p.hourLabel,
            score: p.avgScore
        }));

        return {
            peakHours,
            lowHours,
            recommendation: this.generateTimeRecommendation(peakHours, lowHours)
        };
    }

    generateTimeRecommendation(peakHours, lowHours) {
        if (peakHours.length === 0) {
            return "Keep using FocusOS to learn your patterns!";
        }

        const peakRange = peakHours.map(p => p.hour).sort((a, b) => a - b);
        const lowRange = lowHours.map(p => p.hour).sort((a, b) => a - b);

        let recommendation = `🎯 Your peak hours: ${peakHours.map(p => p.hourLabel).join(', ')}. `;

        if (peakRange[0] < 12) {
            recommendation += "You're a morning person! Schedule important work early.";
        } else if (peakRange[0] < 17) {
            recommendation += "You peak in the afternoon! Save complex tasks for post-lunch.";
        } else {
            recommendation += "You're an evening warrior! Creative work shines later.";
        }

        return recommendation;
    }

    async getDailySchedule() {
        const patterns = await this.getEnergyPatterns();
        const schedule = [];

        // Group hours by energy level
        let currentBlock = null;

        for (const hourData of patterns) {
            if (!currentBlock || currentBlock.level !== hourData.level) {
                if (currentBlock) {
                    schedule.push(currentBlock);
                }
                currentBlock = {
                    level: hourData.level,
                    startHour: hourData.hour,
                    endHour: hourData.hour,
                    label: hourData.label,
                    color: hourData.color,
                    icon: hourData.icon,
                    suggestedTasks: this.getTasksForLevel(hourData.level)
                };
            } else {
                currentBlock.endHour = hourData.hour;
            }
        }

        if (currentBlock) {
            schedule.push(currentBlock);
        }

        return schedule;
    }

    getTasksForLevel(level) {
        const tasks = {
            HIGH: ['Deep work', 'Complex coding', 'Important decisions', 'Creative tasks'],
            MEDIUM: ['Meetings', 'Emails', 'Planning', 'Collaboration'],
            LOW: ['Reading', 'Admin tasks', 'Breaks', 'Learning']
        };
        return tasks[level] || tasks.MEDIUM;
    }

    destroy() {
        if (this.recordInterval) {
            clearInterval(this.recordInterval);
        }
    }
}

export const energyScheduler = new EnergyScheduler();
export default energyScheduler;
