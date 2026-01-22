// FocusOS Analytics Utility
// Local analytics calculations and helpers

import { SCORE_WEIGHTS, TIME, DEFAULT_SETTINGS } from './constants.js';

// Extract domain from URL
export function getDomain(url) {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname.replace('www.', '');
    } catch {
        return null;
    }
}

// Classify site as work, distraction, or neutral
export function classifySite(url, settings = DEFAULT_SETTINGS) {
    const domain = getDomain(url);
    if (!domain) return 'neutral';

    // Check user-defined lists first
    if (settings.workSites.some(site => domain.includes(site))) {
        return 'work';
    }
    if (settings.distractionSites.some(site => domain.includes(site))) {
        return 'distraction';
    }

    // AI-based classification using keywords
    if (settings.useAIClassification) {
        const urlLower = url.toLowerCase();
        const titleLower = document?.title?.toLowerCase() || '';
        const combined = urlLower + ' ' + titleLower;

        const workScore = settings.aiClassificationKeywords.work.filter(
            keyword => combined.includes(keyword)
        ).length;

        const distractionScore = settings.aiClassificationKeywords.distraction.filter(
            keyword => combined.includes(keyword)
        ).length;

        if (workScore > distractionScore) return 'work';
        if (distractionScore > workScore) return 'distraction';
    }

    return 'neutral';
}

// Calculate productivity score (0-100)
export function calculateProductivityScore(data) {
    const {
        workSeconds = 0,
        distractionSeconds = 0,
        neutralSeconds = 0,
        focusStreaks = 0,
        completions = 0,
        contextSwitches = 0
    } = data;

    const totalSeconds = workSeconds + distractionSeconds + neutralSeconds;
    if (totalSeconds === 0) return 0;

    // Work time ratio (0-100)
    const workRatio = (workSeconds / totalSeconds) * 100;

    // Low distraction ratio (0-100)
    const distractionRatio = 100 - (distractionSeconds / totalSeconds) * 100;

    // Focus streaks score (capped at 100)
    const focusScore = Math.min(focusStreaks * 20, 100);

    // Completions score (capped at 100)
    const completionScore = Math.min(completions * 10, 100);

    // Low context switches score (inverse, capped)
    const switchScore = Math.max(100 - contextSwitches * 2, 0);

    // Weighted final score
    const score =
        workRatio * SCORE_WEIGHTS.workTime +
        distractionRatio * SCORE_WEIGHTS.lowDistractionTime +
        focusScore * SCORE_WEIGHTS.focusStreaks +
        completionScore * SCORE_WEIGHTS.completions +
        switchScore * SCORE_WEIGHTS.lowContextSwitches;

    return Math.round(Math.min(Math.max(score, 0), 100));
}

// Format seconds to human-readable time
export function formatTime(seconds) {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

// Format date for display
export function formatDate(date) {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });
}

// Get relative time (e.g., "2 hours ago")
export function getRelativeTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < TIME.MINUTE) return 'just now';
    if (diff < TIME.HOUR) return `${Math.floor(diff / TIME.MINUTE)}m ago`;
    if (diff < TIME.DAY) return `${Math.floor(diff / TIME.HOUR)}h ago`;
    if (diff < TIME.WEEK) return `${Math.floor(diff / TIME.DAY)}d ago`;
    return formatDate(timestamp);
}

// Group tabs by domain
export function groupTabsByDomain(tabs) {
    const groups = {};

    for (const tab of tabs) {
        const domain = getDomain(tab.url);
        if (!domain) continue;

        if (!groups[domain]) {
            groups[domain] = [];
        }
        groups[domain].push(tab);
    }

    return groups;
}

// Calculate context switch penalty
export function calculateSwitchPenalty(switches, penaltySeconds = 23) {
    return switches * penaltySeconds;
}

// Get hour of day (0-23)
export function getHourOfDay() {
    return new Date().getHours();
}

// Determine energy level based on historical data
export function determineEnergyLevel(hourlyData, currentHour) {
    if (!hourlyData || !hourlyData[currentHour]) {
        return 'MEDIUM';
    }

    const { avgScore } = hourlyData[currentHour];
    if (avgScore >= 70) return 'HIGH';
    if (avgScore >= 40) return 'MEDIUM';
    return 'LOW';
}

// Generate suggestions based on energy and time
export function generateSuggestions(energyLevel, currentHour, settings) {
    const suggestions = [];

    if (energyLevel === 'HIGH') {
        suggestions.push({
            type: 'focus',
            message: 'Great energy! Perfect time for deep work.',
            icon: '🎯'
        });
        suggestions.push({
            type: 'task',
            message: 'Tackle your most challenging task now.',
            icon: '💪'
        });
    } else if (energyLevel === 'LOW') {
        suggestions.push({
            type: 'break',
            message: 'Energy is low. Consider a short break.',
            icon: '☕'
        });
        suggestions.push({
            type: 'task',
            message: 'Good time for routine tasks or reading.',
            icon: '📖'
        });
    }

    // Time-based suggestions
    if (currentHour >= 9 && currentHour <= 11) {
        suggestions.push({
            type: 'peak',
            message: 'Morning peak hours - maximize focus!',
            icon: '🌅'
        });
    } else if (currentHour >= 14 && currentHour <= 15) {
        suggestions.push({
            type: 'slump',
            message: 'Post-lunch slump - stay active!',
            icon: '😴'
        });
    }

    return suggestions;
}

// Calculate days since last access
export function daysSinceAccess(lastAccess) {
    const now = Date.now();
    const diff = now - lastAccess;
    return Math.floor(diff / TIME.DAY);
}

// Generate unique ID
export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Debounce function
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Throttle function
export function throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}
