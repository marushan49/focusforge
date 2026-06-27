# FocusForge — Website Blocker & Pomodoro

A beautiful Chrome extension that helps you stay focused by blocking distracting websites during Pomodoro-style focus sessions.

## Features

### 🎯 Website Blocking
- Block distracting websites during focus sessions
- Uses Chrome's `declarativeNetRequest` API (MV3 compliant)
- Beautiful, motivational blocking page with countdown timer
- Quick-block: right-click any link to add it to your blocklist

### ⏱️ Pomodoro Timer
- 25-minute work / 5-minute break (fully customizable)
- Long breaks after configurable number of sessions
- Visual progress ring in popup
- Keyboard shortcut (Alt+F) to toggle sessions

### 📊 Focus Stats
- Daily tracking: time focused, sites blocked, sessions completed
- Streak counter for consecutive days with focus sessions
- Weekly chart overview (Premium)

### 🔥 Streak System
- Track consecutive days of productivity
- Motivates you to maintain your focus habit

### ⚡ Premium Features
- Free: 3 blocked sites, 2 sessions/day
- Premium: Unlimited sites, unlimited sessions, detailed analytics

## Tech Stack
- **Manifest V3** — Latest Chrome extension standard
- **declarativeNetRequest** — Efficient, privacy-respecting blocking
- **chrome.storage.local** — Persistent data storage
- **chrome.alarms** — Reliable background timing
- **chrome.sidePanel** — Full stats and settings panel
- **ExtPay** stub ready for monetization

## Installation (Development)
1. Open Chrome → `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `extension/` directory

## File Structure
```
extension/
├── manifest.json          # Extension configuration
├── background.js          # Service worker (timer, blocking, notifications)
├── content.js             # Content script (fallback block page)
├── rules.json             # Static declarativeNetRequest rules
├── icons/                 # Generated PNG icons (16, 32, 48, 128)
├── popup/                 # Popup UI (timer controls)
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── sidepanel/             # Side panel (stats, settings, blocklist)
│   ├── sidepanel.html
│   ├── sidepanel.css
│   └── sidepanel.js
├── blocked/               # Block page (redirect target)
│   ├── blocked.html
│   ├── blocked.css
│   └── blocked.js
├── styles/                # Content script styles
│   └── blocked.css
└── _locales/en/           # i18n strings
    └── messages.json
```

## Privacy
FocusForge stores all data locally on your device. No data is sent to external servers. The extension requires host permissions only to enable website blocking functionality.

## License
MIT
