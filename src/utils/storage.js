// FocusOS Storage Utility
// Unified API for Chrome storage operations

import { STORAGE_KEYS, DEFAULT_SETTINGS } from './constants.js';

class StorageManager {
    constructor() {
        this.cache = new Map();
        this.initialized = false;
    }

    // Initialize storage with defaults
    async init() {
        if (this.initialized) return;

        const settings = await this.get(STORAGE_KEYS.SETTINGS);
        if (!settings) {
            await this.set(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
        }

        this.initialized = true;
    }

    // Get data from local storage
    async get(key) {
        try {
            const result = await chrome.storage.local.get(key);
            return result[key] || null;
        } catch (error) {
            console.error(`[FocusOS] Storage get error for ${key}:`, error);
            return null;
        }
    }

    // Set data in local storage
    async set(key, value) {
        try {
            await chrome.storage.local.set({ [key]: value });
            this.cache.set(key, value);
            return true;
        } catch (error) {
            console.error(`[FocusOS] Storage set error for ${key}:`, error);
            return false;
        }
    }

    // Get data from sync storage (cross-device)
    async getSync(key) {
        try {
            const result = await chrome.storage.sync.get(key);
            return result[key] || null;
        } catch (error) {
            console.error(`[FocusOS] Sync storage get error for ${key}:`, error);
            return null;
        }
    }

    // Set data in sync storage (cross-device)
    async setSync(key, value) {
        try {
            await chrome.storage.sync.set({ [key]: value });
            return true;
        } catch (error) {
            console.error(`[FocusOS] Sync storage set error for ${key}:`, error);
            return false;
        }
    }

    // Update nested data
    async update(key, updater) {
        const current = await this.get(key) || {};
        const updated = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
        return this.set(key, updated);
    }

    // Get today's date key
    getTodayKey() {
        return new Date().toISOString().split('T')[0];
    }

    // Get data for today
    async getToday(key) {
        const data = await this.get(key) || {};
        return data[this.getTodayKey()] || null;
    }

    // Set data for today
    async setToday(key, value) {
        const data = await this.get(key) || {};
        data[this.getTodayKey()] = value;
        return this.set(key, data);
    }

    // Update data for today
    async updateToday(key, updater) {
        const data = await this.get(key) || {};
        const todayKey = this.getTodayKey();
        const current = data[todayKey] || {};
        data[todayKey] = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
        return this.set(key, data);
    }

    // Clear old data (keep last N days)
    async cleanOldData(key, keepDays = 30) {
        const data = await this.get(key) || {};
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - keepDays);
        const cutoffKey = cutoff.toISOString().split('T')[0];

        const cleaned = {};
        for (const [date, value] of Object.entries(data)) {
            if (date >= cutoffKey) {
                cleaned[date] = value;
            }
        }

        return this.set(key, cleaned);
    }

    // Get settings
    async getSettings() {
        const settings = await this.get(STORAGE_KEYS.SETTINGS);
        return { ...DEFAULT_SETTINGS, ...settings };
    }

    // Update settings
    async updateSettings(updates) {
        const current = await this.getSettings();
        const updated = { ...current, ...updates };
        return this.set(STORAGE_KEYS.SETTINGS, updated);
    }

    // Export all data
    async exportAll() {
        const local = await chrome.storage.local.get(null);
        const sync = await chrome.storage.sync.get(null);
        return { local, sync, exportedAt: new Date().toISOString() };
    }

    // Import data
    async importData(data) {
        if (data.local) {
            await chrome.storage.local.set(data.local);
        }
        if (data.sync) {
            await chrome.storage.sync.set(data.sync);
        }
        return true;
    }

    // Clear all data
    async clearAll() {
        await chrome.storage.local.clear();
        await chrome.storage.sync.clear();
        this.cache.clear();
        this.initialized = false;
    }
}

// Singleton instance
export const storage = new StorageManager();
export default storage;
