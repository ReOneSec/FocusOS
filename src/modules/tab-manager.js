// FocusOS - Smart Tab Memory Manager
// Auto-groups tabs by topic, saves/restores sessions, tracks unused tabs

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getDomain, generateId, daysSinceAccess } from '../utils/analytics.js';

class TabManager {
    constructor() {
        this.tabAccessTimes = new Map();
        this.init();
    }

    async init() {
        // Track tab access times
        chrome.tabs.onActivated.addListener((activeInfo) => {
            this.recordTabAccess(activeInfo.tabId);
        });

        chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
            if (changeInfo.status === 'complete') {
                this.recordTabAccess(tabId);
            }
        });

        // Load saved access times
        const saved = await storage.get('tabAccessTimes') || {};
        for (const [tabId, time] of Object.entries(saved)) {
            this.tabAccessTimes.set(parseInt(tabId), time);
        }
    }

    async recordTabAccess(tabId) {
        this.tabAccessTimes.set(tabId, Date.now());
        await this.saveAccessTimes();
    }

    async saveAccessTimes() {
        const data = Object.fromEntries(this.tabAccessTimes);
        await storage.set('tabAccessTimes', data);
    }

    // Group tabs by domain/topic
    async groupTabsByTopic() {
        const tabs = await chrome.tabs.query({});
        const groups = {};

        for (const tab of tabs) {
            if (!tab.url || tab.url.startsWith('chrome://')) continue;

            const domain = getDomain(tab.url);
            if (!domain) continue;

            // Get or create group for this domain
            const groupKey = this.getGroupKey(domain);
            if (!groups[groupKey]) {
                groups[groupKey] = {
                    name: this.getGroupName(domain),
                    color: this.getGroupColor(domain),
                    tabs: []
                };
            }
            groups[groupKey].tabs.push(tab);
        }

        return groups;
    }

    // Create Chrome tab groups
    async createTabGroups() {
        const groups = await this.groupTabsByTopic();
        const createdGroups = [];

        for (const [key, group] of Object.entries(groups)) {
            if (group.tabs.length < 2) continue;

            const tabIds = group.tabs.map(t => t.id);
            try {
                const groupId = await chrome.tabs.group({ tabIds });
                await chrome.tabGroups.update(groupId, {
                    title: group.name,
                    color: group.color,
                    collapsed: false
                });
                createdGroups.push({ groupId, ...group });
            } catch (error) {
                console.error('[FocusOS] Error creating tab group:', error);
            }
        }

        return createdGroups;
    }

    getGroupKey(domain) {
        // Normalize domain for grouping
        const parts = domain.split('.');
        if (parts.length > 2) {
            return parts.slice(-2).join('.');
        }
        return domain;
    }

    getGroupName(domain) {
        const names = {
            'github.com': '💻 GitHub',
            'google.com': '🔍 Google',
            'youtube.com': '📺 YouTube',
            'stackoverflow.com': '📚 Stack Overflow',
            'twitter.com': '🐦 Twitter',
            'x.com': '🐦 X',
            'linkedin.com': '💼 LinkedIn',
            'reddit.com': '📱 Reddit',
            'notion.so': '📝 Notion',
            'figma.com': '🎨 Figma',
            'slack.com': '💬 Slack',
            'discord.com': '🎮 Discord'
        };
        return names[domain] || domain.charAt(0).toUpperCase() + domain.slice(1).split('.')[0];
    }

    getGroupColor(domain) {
        const colors = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];
        const hash = domain.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return colors[hash % colors.length];
    }

    // Save current session
    async saveSession(name) {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const sessionTabs = tabs
            .filter(t => t.url && !t.url.startsWith('chrome://'))
            .map(t => ({
                url: t.url,
                title: t.title,
                pinned: t.pinned,
                favIconUrl: t.favIconUrl
            }));

        const session = {
            id: generateId(),
            name: name || `Session ${new Date().toLocaleString()}`,
            tabs: sessionTabs,
            createdAt: Date.now(),
            tabCount: sessionTabs.length
        };

        const sessions = await storage.get(STORAGE_KEYS.SESSIONS) || [];
        sessions.unshift(session);
        await storage.set(STORAGE_KEYS.SESSIONS, sessions);

        return session;
    }

    // Get all sessions
    async getSessions() {
        return await storage.get(STORAGE_KEYS.SESSIONS) || [];
    }

    // Restore a session
    async restoreSession(sessionId, newWindow = false) {
        const sessions = await storage.get(STORAGE_KEYS.SESSIONS) || [];
        const session = sessions.find(s => s.id === sessionId);

        if (!session) return null;

        if (newWindow) {
            // Create new window with first tab
            const firstTab = session.tabs[0];
            const window = await chrome.windows.create({ url: firstTab.url });

            // Add remaining tabs
            for (let i = 1; i < session.tabs.length; i++) {
                await chrome.tabs.create({
                    windowId: window.id,
                    url: session.tabs[i].url,
                    pinned: session.tabs[i].pinned
                });
            }
        } else {
            // Restore in current window
            for (const tab of session.tabs) {
                await chrome.tabs.create({
                    url: tab.url,
                    pinned: tab.pinned
                });
            }
        }

        return session;
    }

    // Delete a session
    async deleteSession(sessionId) {
        const sessions = await storage.get(STORAGE_KEYS.SESSIONS) || [];
        const filtered = sessions.filter(s => s.id !== sessionId);
        await storage.set(STORAGE_KEYS.SESSIONS, filtered);
        return true;
    }

    // Get tabs not used in X days
    async getUnusedTabs(days = 7) {
        const tabs = await chrome.tabs.query({});
        const unusedTabs = [];

        for (const tab of tabs) {
            if (!tab.url || tab.url.startsWith('chrome://')) continue;

            const lastAccess = this.tabAccessTimes.get(tab.id);
            if (!lastAccess || daysSinceAccess(lastAccess) >= days) {
                unusedTabs.push({
                    ...tab,
                    lastAccess,
                    daysSinceAccess: lastAccess ? daysSinceAccess(lastAccess) : 'Never'
                });
            }
        }

        return unusedTabs;
    }

    // Close unused tabs
    async closeUnusedTabs(days = 7) {
        const unusedTabs = await this.getUnusedTabs(days);
        const tabIds = unusedTabs.map(t => t.id);

        if (tabIds.length > 0) {
            await chrome.tabs.remove(tabIds);
        }

        return tabIds.length;
    }

    // Get tab statistics
    async getTabStats() {
        const tabs = await chrome.tabs.query({});
        const groups = await this.groupTabsByTopic();
        const unusedTabs = await this.getUnusedTabs(7);

        return {
            totalTabs: tabs.length,
            groupCount: Object.keys(groups).length,
            unusedCount: unusedTabs.length,
            groups: Object.entries(groups).map(([key, group]) => ({
                name: group.name,
                count: group.tabs.length
            }))
        };
    }
}

export const tabManager = new TabManager();
export default tabManager;
