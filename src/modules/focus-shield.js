// FocusOS - Focus Shield (Content Blocker)
// Blocks distraction sites during deep work sessions

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { classifySite } from '../utils/analytics.js';

class FocusShield {
    constructor() {
        this.isActive = false;
        this.mode = 'passive'; // 'passive' (monitor) or 'active' (block)
        this.settings = null;
    }

    async init() {
        this.settings = await storage.getSettings();

        // Listen for deep work or Just Start activation
        chrome.runtime.onMessage.addListener(async (message) => {
            if (message.type === 'START_DEEP_WORK' || message.type === 'START_JUST_START') {
                this.enableShield();
            } else if (message.type === 'END_DEEP_WORK' || message.type === 'END_JUST_START') {
                this.disableShield();
            }
        });

        // Check active tab periodically if shielded
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            if (this.isActive) await this.checkAndBlock(activeInfo.tabId);
        });

        chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
            if (this.isActive && changeInfo.status === 'complete') {
                await this.checkAndBlock(tabId, tab.url);
            }
        });
    }

    enableShield() {
        this.isActive = true;
        console.log('[FocusOS] Focus Shield ACTIVATED 🛡️');
    }

    disableShield() {
        this.isActive = false;
        console.log('[FocusOS] Focus Shield DEACTIVATED');
    }

    async checkAndBlock(tabId, url = null) {
        if (!this.isActive) return;

        if (!url) {
            const tab = await chrome.tabs.get(tabId);
            url = tab.url;
        }

        if (!url || url.startsWith('chrome://')) return;

        const classification = classifySite(url, this.settings);

        // If it's a distraction site or listed in blocked list
        if (classification === 'distraction') {
            await this.blockTab(tabId, url);
        }
    }

    async blockTab(tabId, url) {
        console.log(`[FocusOS] Blocking distraction: ${url}`);

        // Inject blocking overlay
        try {
            await chrome.tabs.sendMessage(tabId, {
                type: 'SHOW_SHIELD_OVERLAY',
                data: {
                    url: url,
                    quote: this.getRandomMotivationalQuote()
                }
            });
        } catch (e) {
            console.log('[FocusOS] Could not inject shield, might need scripting permission check');
        }
    }

    getRandomMotivationalQuote() {
        const quotes = [
            "The best way out is always through.",
            "Focus determines your reality.",
            "Don't trade what you want most for what you want now.",
            "Deep work constitutes the best life.",
            "Stay hungry, stay foolish. And focused.",
            "You can do anything, but not everything."
        ];
        return quotes[Math.floor(Math.random() * quotes.length)];
    }
}

export const focusShield = new FocusShield();
export default focusShield;
