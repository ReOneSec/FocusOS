// FocusOS - Website-Based To-Do Manager
// Tasks attached to specific websites, pop up when site opens

import { storage } from '../utils/storage.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getDomain, generateId } from '../utils/analytics.js';

class TodoManager {
    constructor() {
        this.init();
    }

    async init() {
        // Listen for tab updates to check for matching tasks
        chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url) {
                await this.checkForTasks(tabId, tab.url);
            }
        });
    }

    // Check if there are tasks for the current URL
    async checkForTasks(tabId, url) {
        const tasks = await this.getTasksForUrl(url);
        const pendingTasks = tasks.filter(t => !t.completed);

        if (pendingTasks.length > 0) {
            // Send message to content script to show overlay
            try {
                await chrome.tabs.sendMessage(tabId, {
                    type: 'SHOW_TODO_REMINDER',
                    tasks: pendingTasks
                });
            } catch (error) {
                // Content script might not be loaded yet
                console.log('[FocusOS] Could not send todo reminder:', error);
            }
        }
    }

    // Add a new task
    async addTask(urlPattern, taskText, options = {}) {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];

        const task = {
            id: generateId(),
            urlPattern: this.normalizeUrlPattern(urlPattern),
            domain: getDomain(urlPattern),
            text: taskText,
            completed: false,
            createdAt: Date.now(),
            completedAt: null,
            priority: options.priority || 'medium',
            dueDate: options.dueDate || null,
            notes: options.notes || ''
        };

        todos.push(task);
        await storage.setSync(STORAGE_KEYS.TODOS, todos);

        return task;
    }

    // Normalize URL pattern for matching
    normalizeUrlPattern(url) {
        try {
            const urlObj = new URL(url);
            // Store just the hostname and pathname for matching
            return urlObj.hostname + urlObj.pathname.replace(/\/$/, '');
        } catch {
            return url;
        }
    }

    // Get all tasks
    async getAllTasks() {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        return todos.sort((a, b) => {
            // Sort by completion status, then by creation date
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return b.createdAt - a.createdAt;
        });
    }

    // Get tasks for a specific URL
    async getTasksForUrl(url) {
        const todos = await this.getAllTasks();
        const normalizedUrl = this.normalizeUrlPattern(url);
        const domain = getDomain(url);

        return todos.filter(task => {
            // Match exact pattern or domain
            return normalizedUrl.includes(task.urlPattern) ||
                task.urlPattern.includes(normalizedUrl) ||
                task.domain === domain;
        });
    }

    // Get tasks grouped by domain
    async getTasksByDomain() {
        const todos = await this.getAllTasks();
        const grouped = {};

        for (const task of todos) {
            if (!grouped[task.domain]) {
                grouped[task.domain] = [];
            }
            grouped[task.domain].push(task);
        }

        return grouped;
    }

    // Get task by ID
    async getTask(taskId) {
        const todos = await this.getAllTasks();
        return todos.find(t => t.id === taskId) || null;
    }

    // Update a task
    async updateTask(taskId, updates) {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        const index = todos.findIndex(t => t.id === taskId);

        if (index === -1) return null;

        todos[index] = { ...todos[index], ...updates };
        await storage.setSync(STORAGE_KEYS.TODOS, todos);

        return todos[index];
    }

    // Complete a task
    async completeTask(taskId) {
        return this.updateTask(taskId, {
            completed: true,
            completedAt: Date.now()
        });
    }

    // Uncomplete a task
    async uncompleteTask(taskId) {
        return this.updateTask(taskId, {
            completed: false,
            completedAt: null
        });
    }

    // Toggle task completion
    async toggleTask(taskId) {
        const task = await this.getTask(taskId);
        if (!task) return null;

        if (task.completed) {
            return this.uncompleteTask(taskId);
        } else {
            return this.completeTask(taskId);
        }
    }

    // Delete a task
    async deleteTask(taskId) {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        const filtered = todos.filter(t => t.id !== taskId);
        await storage.setSync(STORAGE_KEYS.TODOS, filtered);
        return true;
    }

    // Delete completed tasks
    async clearCompleted() {
        const todos = await storage.getSync(STORAGE_KEYS.TODOS) || [];
        const filtered = todos.filter(t => !t.completed);
        await storage.setSync(STORAGE_KEYS.TODOS, filtered);
        return todos.length - filtered.length;
    }

    // Get task statistics
    async getStats() {
        const todos = await this.getAllTasks();
        const completed = todos.filter(t => t.completed);
        const pending = todos.filter(t => !t.completed);
        const domains = new Set(todos.map(t => t.domain));

        return {
            total: todos.length,
            completed: completed.length,
            pending: pending.length,
            completionRate: todos.length > 0 ? Math.round((completed.length / todos.length) * 100) : 0,
            domainCount: domains.size
        };
    }

    // Add task for current tab
    async addTaskForCurrentTab(taskText, options = {}) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.url) return null;

        return this.addTask(tab.url, taskText, options);
    }
}

export const todoManager = new TodoManager();
export default todoManager;
