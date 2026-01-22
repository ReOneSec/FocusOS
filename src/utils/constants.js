// FocusOS Constants and Default Configuration

export const APP_NAME = 'FocusOS';
export const APP_VERSION = '1.0.0';

// Storage Keys
export const STORAGE_KEYS = {
  TIME_DATA: 'timeData',
  SESSIONS: 'sessions',
  TODOS: 'todos',
  SWITCHES: 'switches',
  COMPLETIONS: 'completions',
  ENERGY_PATTERNS: 'energyPatterns',
  SETTINGS: 'settings',
  DEEP_WORK_STREAKS: 'deepWorkStreaks',
  DECISIONS: 'decisions'
};

// Default Settings
export const DEFAULT_SETTINGS = {
  // Work/Distraction Classification
  workSites: [
    'github.com',
    'gitlab.com',
    'stackoverflow.com',
    'docs.google.com',
    'notion.so',
    'figma.com',
    'linear.app',
    'jira.atlassian.com',
    'trello.com',
    'slack.com',
    'teams.microsoft.com'
  ],
  distractionSites: [
    'youtube.com',
    'netflix.com',
    'twitter.com',
    'x.com',
    'facebook.com',
    'instagram.com',
    'tiktok.com',
    'reddit.com',
    'twitch.tv',
    '9gag.com'
  ],
  
  // AI Classification Settings
  useAIClassification: true,
  aiClassificationKeywords: {
    work: ['code', 'docs', 'documentation', 'api', 'dashboard', 'admin', 'project', 'task', 'work', 'business', 'mail', 'email', 'calendar', 'meeting'],
    distraction: ['video', 'watch', 'stream', 'game', 'play', 'meme', 'funny', 'entertainment', 'social', 'feed', 'scroll', 'viral']
  },
  
  // Feature Thresholds
  freezeThresholdMinutes: 10,
  focusStreakMinutes: 25,
  justStartMinutes: 5,
  unusedTabDays: 7,
  
  // Context Switch Settings
  contextSwitchPenaltySeconds: 23, // Research suggests ~23 seconds per switch
  
  // Break Settings
  breakIntervalMinutes: 45,
  breakDurationSeconds: 60,
  
  // Feature Toggles
  features: {
    tabManager: true,
    timeTracker: true,
    todoManager: true,
    decisionTracker: true,
    silentMirror: true,
    contextSwitch: true,
    deepWork: true,
    justStart: true,
    completionTracker: true,
    energyScheduler: true,
    breakGenerator: true,
    futureSimulator: true
  },
  
  // UI Settings
  theme: 'dark',
  showSilentMirror: true,
  celebrateStreaks: true
};

// Time Constants
export const TIME = {
  SECOND: 1000,
  MINUTE: 60 * 1000,
  HOUR: 60 * 60 * 1000,
  DAY: 24 * 60 * 60 * 1000,
  WEEK: 7 * 24 * 60 * 60 * 1000
};

// Productivity Score Weights
export const SCORE_WEIGHTS = {
  workTime: 0.4,
  lowDistractionTime: 0.2,
  focusStreaks: 0.2,
  completions: 0.1,
  lowContextSwitches: 0.1
};

// Break Types
export const BREAK_TYPES = [
  {
    id: 'stretch',
    name: 'Stretch Break',
    icon: '🧘',
    instruction: 'Stand up and stretch your arms above your head. Roll your shoulders.',
    duration: 30
  },
  {
    id: 'breathe',
    name: 'Breathing Exercise',
    icon: '🌬️',
    instruction: 'Take 5 deep breaths. Inhale for 4 seconds, hold for 4, exhale for 4.',
    duration: 60
  },
  {
    id: 'water',
    name: 'Hydration Break',
    icon: '💧',
    instruction: 'Drink a glass of water. Stay hydrated for better focus.',
    duration: 30
  },
  {
    id: 'eyes',
    name: 'Eye Rest',
    icon: '👀',
    instruction: 'Look at something 20 feet away for 20 seconds. Blink slowly.',
    duration: 30
  },
  {
    id: 'walk',
    name: 'Quick Walk',
    icon: '🚶',
    instruction: 'Take a quick walk around the room. Move your body.',
    duration: 90
  }
];

// Energy Levels
export const ENERGY_LEVELS = {
  HIGH: { label: 'High Energy', color: '#22c55e', icon: '⚡' },
  MEDIUM: { label: 'Medium Energy', color: '#eab308', icon: '🔋' },
  LOW: { label: 'Low Energy', color: '#ef4444', icon: '🪫' }
};

// Completion Types
export const COMPLETION_TYPES = {
  EMAIL: { id: 'email', label: 'Emails Sent', icon: '📧' },
  FORM: { id: 'form', label: 'Forms Submitted', icon: '📝' },
  COMMIT: { id: 'commit', label: 'Code Commits', icon: '💻' },
  DOC: { id: 'doc', label: 'Docs Edited', icon: '📄' }
};

// Message Types for Extension Communication
export const MESSAGE_TYPES = {
  // Tab Manager
  GET_TAB_GROUPS: 'GET_TAB_GROUPS',
  SAVE_SESSION: 'SAVE_SESSION',
  RESTORE_SESSION: 'RESTORE_SESSION',
  GET_UNUSED_TABS: 'GET_UNUSED_TABS',
  
  // Time Tracker
  GET_TIME_DATA: 'GET_TIME_DATA',
  GET_CURRENT_SITE_TIME: 'GET_CURRENT_SITE_TIME',
  GET_PRODUCTIVITY_SCORE: 'GET_PRODUCTIVITY_SCORE',
  
  // To-Do
  GET_TODOS: 'GET_TODOS',
  ADD_TODO: 'ADD_TODO',
  UPDATE_TODO: 'UPDATE_TODO',
  DELETE_TODO: 'DELETE_TODO',
  GET_TODOS_FOR_URL: 'GET_TODOS_FOR_URL',
  
  // Decision Tracker
  RECORD_DECISION: 'RECORD_DECISION',
  GET_DECISION_STATS: 'GET_DECISION_STATS',
  
  // Context Switch
  GET_SWITCH_DATA: 'GET_SWITCH_DATA',
  
  // Deep Work
  GET_FOCUS_STATUS: 'GET_FOCUS_STATUS',
  START_DEEP_WORK: 'START_DEEP_WORK',
  END_DEEP_WORK: 'END_DEEP_WORK',
  
  // Just Start
  START_JUST_START: 'START_JUST_START',
  END_JUST_START: 'END_JUST_START',
  GET_JUST_START_STATUS: 'GET_JUST_START_STATUS',
  
  // Completions
  RECORD_COMPLETION: 'RECORD_COMPLETION',
  GET_COMPLETIONS: 'GET_COMPLETIONS',
  
  // Energy
  GET_ENERGY_DATA: 'GET_ENERGY_DATA',
  GET_SUGGESTIONS: 'GET_SUGGESTIONS',
  
  // Breaks
  GET_BREAK: 'GET_BREAK',
  COMPLETE_BREAK: 'COMPLETE_BREAK',
  
  // Future Simulator
  GET_IMPACT: 'GET_IMPACT',
  
  // Settings
  GET_SETTINGS: 'GET_SETTINGS',
  UPDATE_SETTINGS: 'UPDATE_SETTINGS',
  
  // Overlay
  SHOW_OVERLAY: 'SHOW_OVERLAY',
  HIDE_OVERLAY: 'HIDE_OVERLAY'
};
