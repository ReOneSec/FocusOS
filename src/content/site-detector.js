// FocusOS - Site Detector Content Script
// Detects completions: emails sent, forms submitted, code commits, docs edited

(function () {
    'use strict';

    // Avoid duplicate injection
    if (window.__focusOS_siteDetector) return;
    window.__focusOS_siteDetector = true;

    const host = window.location.hostname;

    // Detection patterns for different completion types
    const patterns = {
        email: {
            hosts: ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'mail.yahoo.com'],
            selectors: {
                gmail: '[data-tooltip="Send ‪(⌘Enter)‬"]',
                outlook: 'button[aria-label*="Send"]'
            },
            urlPatterns: ['/compose', '/mail/u/']
        },
        form: {
            // Generic form submission detection
            formSelector: 'form'
        },
        commit: {
            hosts: ['github.com', 'gitlab.com', 'bitbucket.org'],
            selectors: {
                github: 'button[type="submit"][data-disable-with*="Commit"]',
                gitlab: 'button.js-project-fork-toggle'
            },
            urlPatterns: ['/commit', '/commits', '/pull/', '/merge_requests']
        },
        doc: {
            hosts: ['docs.google.com', 'notion.so', 'coda.io', 'airtable.com'],
            urlPatterns: ['/document/', '/d/', '/page/']
        }
    };

    // Send completion to background
    function recordCompletion(type, metadata = {}) {
        chrome.runtime.sendMessage({
            type: 'RECORD_COMPLETION',
            data: { type, metadata: { ...metadata, url: window.location.href } }
        });
    }

    // Gmail send detection
    function setupGmailDetection() {
        if (!host.includes('mail.google.com')) return;

        // Watch for send button clicks
        document.addEventListener('click', (e) => {
            const target = e.target;
            const sendButton = target.closest('[data-tooltip*="Send"]');
            if (sendButton) {
                setTimeout(() => {
                    recordCompletion('email', { service: 'gmail' });
                }, 500);
            }
        }, true);

        // Also watch for keyboard shortcut (Cmd/Ctrl + Enter)
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                const composeWindow = document.querySelector('[role="dialog"]');
                if (composeWindow) {
                    setTimeout(() => {
                        recordCompletion('email', { service: 'gmail', method: 'keyboard' });
                    }, 500);
                }
            }
        }, true);
    }

    // GitHub commit detection
    function setupGitHubDetection() {
        if (!host.includes('github.com')) return;

        document.addEventListener('click', (e) => {
            const target = e.target;

            // Commit button
            const commitButton = target.closest('button[type="submit"]');
            if (commitButton && commitButton.textContent.toLowerCase().includes('commit')) {
                setTimeout(() => {
                    recordCompletion('commit', { service: 'github' });
                }, 1000);
            }

            // PR merge button
            const mergeButton = target.closest('button.btn-primary');
            if (mergeButton && mergeButton.textContent.toLowerCase().includes('merge')) {
                setTimeout(() => {
                    recordCompletion('commit', { service: 'github', type: 'merge' });
                }, 1000);
            }
        }, true);
    }

    // Google Docs edit detection  
    function setupDocsDetection() {
        if (!host.includes('docs.google.com')) return;

        let lastEditTime = 0;
        const EDIT_DEBOUNCE = 30000; // 30 seconds

        // Watch for typing/editing
        document.addEventListener('input', () => {
            const now = Date.now();
            if (now - lastEditTime > EDIT_DEBOUNCE) {
                lastEditTime = now;
                recordCompletion('doc', { service: 'google-docs' });
            }
        }, true);
    }

    // Notion edit detection
    function setupNotionDetection() {
        if (!host.includes('notion.so')) return;

        let lastEditTime = 0;
        const EDIT_DEBOUNCE = 30000;

        document.addEventListener('input', () => {
            const now = Date.now();
            if (now - lastEditTime > EDIT_DEBOUNCE) {
                lastEditTime = now;
                recordCompletion('doc', { service: 'notion' });
            }
        }, true);
    }

    // Generic form submission detection
    function setupFormDetection() {
        document.addEventListener('submit', (e) => {
            const form = e.target;

            // Skip login/search forms
            const inputs = form.querySelectorAll('input');
            const isSearch = form.querySelector('input[type="search"]') ||
                form.getAttribute('role') === 'search';
            const isLogin = form.querySelector('input[type="password"]') && inputs.length <= 3;

            if (!isSearch && !isLogin && inputs.length > 2) {
                recordCompletion('form', {
                    fields: inputs.length,
                    url: window.location.href
                });
            }
        }, true);
    }

    // Outlook detection
    function setupOutlookDetection() {
        if (!host.includes('outlook')) return;

        document.addEventListener('click', (e) => {
            const target = e.target;
            const sendButton = target.closest('button[aria-label*="Send"]');
            if (sendButton) {
                setTimeout(() => {
                    recordCompletion('email', { service: 'outlook' });
                }, 500);
            }
        }, true);
    }

    // GitLab detection
    function setupGitLabDetection() {
        if (!host.includes('gitlab')) return;

        document.addEventListener('click', (e) => {
            const target = e.target;
            const commitButton = target.closest('input[type="submit"][value*="Commit"]');
            if (commitButton) {
                setTimeout(() => {
                    recordCompletion('commit', { service: 'gitlab' });
                }, 1000);
            }
        }, true);
    }

    // Initialize all detectors
    function init() {
        setupGmailDetection();
        setupGitHubDetection();
        setupDocsDetection();
        setupNotionDetection();
        setupFormDetection();
        setupOutlookDetection();
        setupGitLabDetection();

        console.log('[FocusOS] Site detector active');
    }

    // Wait for DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
