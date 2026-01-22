// FocusOS Options Controller

document.addEventListener('DOMContentLoaded', async () => {
    // Load settings
    const settings = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });

    if (settings) {
        document.getElementById('showSilentMirror').checked = settings.showSilentMirror;
        document.getElementById('celebrateStreaks').checked = settings.celebrateStreaks;
        document.getElementById('useAIClassification').checked = settings.useAIClassification;

        document.getElementById('workSites').value = settings.workSites.join('\n');
        document.getElementById('distractionSites').value = settings.distractionSites.join('\n');

        document.getElementById('focusStreakMinutes').value = settings.focusStreakMinutes;
        document.getElementById('freezeThresholdMinutes').value = settings.freezeThresholdMinutes;
        document.getElementById('breakIntervalMinutes').value = settings.breakIntervalMinutes;
    }

    // Save settings
    document.getElementById('saveBtn').addEventListener('click', async () => {
        const updates = {
            showSilentMirror: document.getElementById('showSilentMirror').checked,
            celebrateStreaks: document.getElementById('celebrateStreaks').checked,
            useAIClassification: document.getElementById('useAIClassification').checked,

            workSites: document.getElementById('workSites').value.split('\n').map(s => s.trim()).filter(Boolean),
            distractionSites: document.getElementById('distractionSites').value.split('\n').map(s => s.trim()).filter(Boolean),

            focusStreakMinutes: parseInt(document.getElementById('focusStreakMinutes').value),
            freezeThresholdMinutes: parseInt(document.getElementById('freezeThresholdMinutes').value),
            breakIntervalMinutes: parseInt(document.getElementById('breakIntervalMinutes').value)
        };

        await chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', data: updates });

        // Toggle silent mirror immediately if changed
        await chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, {
                    type: 'TOGGLE_SILENT_MIRROR',
                    show: updates.showSilentMirror
                }).catch(() => { });
            });
        });

        const status = document.getElementById('saveStatus');
        status.classList.add('show');
        setTimeout(() => status.classList.remove('show'), 2000);
    });
});
