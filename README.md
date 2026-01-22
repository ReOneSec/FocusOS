# FocusOS ⚡
> **The Intelligent Productivity Engine for Chrome.**
> One extension. Zero noise. Maximum execution.

![FocusOS](https://raw.githubusercontent.com/placeholder-user/placeholder-repo/main/docs/promo.png)
*(Note: Replace with actual screenshot)*

## 📖 Overview
FocusOS is a comprehensive, all-in-one productivity extension integrated directly into your browser workflow. Unlike fragmented tools, FocusOS combines 12 powerful features into a single, cohesive system designed to eliminate context switching, reduce decision fatigue, and maximize deep work.

## ✨ Core Features

### 🧠 Intelligent Focus
*   **Deep Work Auto-Detector**: Automatically detects focus streaks and celebrates milestones.
*   **Focus Shield**: Active blocking overlay for distraction sites during focus sessions, with motivational quotes.
*   **Soundscapes**: Built-in ambient noise player (Rain, Cafe, White Noise) to mask distractions.
*   **Just Start Mode**: A 5-minute countdown to overcome procrastination friction.
*   **Decision Freeze Breaker**: Detects analysis paralysis on pages and forces a decision.

### 📊 Analytics & Insights
*   **Micro Task Tracker**: Tracks time per site with AI-assisted Work vs. Distraction classification.
*   **Productivity Score**: Daily 0-100 score based on focus, time, and context switching.
*   **Context-Switch Penalty**: Quantifies lost time (23s per switch) to discourage multitasking.
*   **Energy-Aware Scheduler**: Learns your peak hours and suggests tasks accordingly.

### 🛠️ Workflow Tools
*   **Smart Tab Memory Manager**: Auto-groups tabs by topic and saves/restores sessions.
*   **Website-Based To-Do**: Attach tasks to specific URLs (e.g., "Review PR" on GitHub).
*   **Silent Time Mirror**: Non-intrusive on-screen timer showing time spent on current site.
*   **Micro-Completion Tracker**: Automatically counts emails sent, commits pushed, and forms submitted.
*   **Future You Simulator**: Visualizes the impact of postponing work on tomorrow's load.

## 🏗️ System Architecture

FocusOS is built on **Manifest V3** using a modular architecture centered around a robust Service Worker.

```mermaid
graph TB
    subgraph "Extension Core"
        SW["Service Worker<br/>(Central Hub)"]
        Storage[("Chrome Storage")]
        Alarms["Alarms / Scheduler"]
    end

    subgraph "UI Layer"
        Popup["Popup Dashboard<br/>(HTML/CSS/JS)"]
        Overlay["Content Script Overlay<br/>(In-Page UI)"]
        Options["Options Page"]
    end

    subgraph "Feature Modules"
        TM[Tab Manager]
        TT[Time Tracker]
        TD[To-Do System]
        DT[Decision Tracker]
        CS[Context Switch]
        DW[Deep Work]
        ES[Energy Scheduler]
        JS[Just Start]
        BG[Break Generator]
    end

    %% Flow Connections
    Popup --> SW
    Overlay --> SW
    Options --> SW

    SW --> TM
    SW --> TT
    SW --> TD
    SW --> DT
    SW --> CS
    SW --> DW
    SW --> ES
    SW --> JS
    SW --> BG

    TM --> Storage
    TT --> Storage
    TD --> Storage
    ES --> Storage
    
    %% External Interactions
    Browser["Browser Events<br/>(Tabs, Windows, nav)"] --> SW
    SW --> Overlay
    
    classDef core fill:#8b5cf6,stroke:#fff,stroke-width:2px,color:#fff;
    classDef ui fill:#1e1e2e,stroke:#8b5cf6,stroke-width:1px,color:#fff;
    classDef module fill:#232330,stroke:#64748b,stroke-width:1px,color:#fff;
    
    class SW,Storage,Alarms core;
    class Popup,Overlay,Options ui;
    class TM,TT,TD,DT,CS,DW,ES,JS,BG module;
```
## 🚀 Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/ReOneSec.git
    ```
2.  **Open Chrome Extensions:**
    *   Navigate to `chrome://extensions` in your browser.
3.  **Enable Developer Mode:**
    *   Toggle the switch in the top-right corner.
4.  **Load Unpacked:**
    *   Click "Load unpacked" and select the `FocusOS` directory.
5.  **Pin Extension:**
    *   Pin FocusOS to your toolbar for easy access.

## 📁 Project Structure

```
FocusOS/
├── manifest.json              # Extension Logic & Permissions (V3)
├── src/
│   ├── background/
│   │   └── service-worker.js  # Central event handler
│   ├── content/
│   │   ├── overlay.js         # In-page UI logic
│   │   ├── overlay.css        # In-page UI styles
│   │   └── site-detector.js   # Interaction detection logic
│   ├── modules/               # Feature-specific logic
│   │   ├── time-tracker.js
│   │   ├── tab-manager.js
│   │   └── ... (11 modules)
│   ├── popup/                 # Main Dashboard
│   ├── options/               # Settings Page
│   └── utils/                 # Analytics & Storage helpers
└── icons/                     # App Icons
```

## 💻 Technologies
*   **HTML5 / CSS3**: Custom properties, Flexbox/Grid, Glassmorphism design.
*   **JavaScript (ES6+)**: Modular Modules, Async/Await.
*   **Chrome Extension API**: Storage, Tabs, Alarms, Notifications, scripting.

## 📄 License
MIT License - Free to hack and improve!
