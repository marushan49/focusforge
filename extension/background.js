// FocusForge Background Service Worker (MV3)
// Handles timer logic, blocking rules, notifications, context menus

const DEFAULT_SETTINGS = {
  workDuration: 25, // minutes
  breakDuration: 5,
  longBreakDuration: 15,
  sessionsBeforeLongBreak: 4,
  blocklist: ['facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'reddit.com', 'youtube.com', 'tiktok.com'],
  allowlist: [],
  isPremium: false,
  maxBlockedSitesFree: 3,
  maxSessionsFree: 2,
  notificationsEnabled: true,
  autoStartBreak: false,
  autoStartWork: false,
  blockDuringBreak: false
};

const MOTIVATIONAL_QUOTES = [
  "The secret of getting ahead is getting started. — Mark Twain",
  "Focus on being productive instead of busy. — Tim Ferriss",
  "It's not that I'm so smart, it's just that I stay with problems longer. — Einstein",
  "The successful warrior is the average man, with laser-like focus. — Bruce Lee",
  "Concentrate all your thoughts upon the work at hand. — Alexander Graham Bell",
  "Do what you can, with what you have, where you are. — Theodore Roosevelt",
  "Small daily improvements are the key to staggering long-term results.",
  "Your focus determines your reality. — George Lucas",
  "Energy flows where attention goes.",
  "Deep work is the superpower of the 21st century. — Cal Newport"
];

// State
let timerState = {
  isRunning: false,
  mode: 'idle', // 'work', 'break', 'longBreak', 'idle'
  timeRemaining: 0, // seconds
  sessionsCompleted: 0,
  startedAt: null
};

// Initialize
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.local.set({
      settings: DEFAULT_SETTINGS,
      stats: getDefaultStats(),
      timerState: timerState,
      streakData: { currentStreak: 0, lastSessionDate: null, longestStreak: 0 }
    });
  }
  setupContextMenu();
  await updateBlockingRules();
});

chrome.runtime.onStartup.addListener(async () => {
  setupContextMenu();
  const data = await chrome.storage.local.get(['timerState']);
  if (data.timerState) {
    timerState = data.timerState;
    if (timerState.isRunning) {
      // Recover timer state
      startAlarm();
    }
  }
  await updateBlockingRules();
});

// Context Menu
function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'focusforge-block-site',
      title: 'Add to FocusForge blocklist',
      contexts: ['link', 'page']
    });
    chrome.contextMenus.create({
      id: 'focusforge-start-focus',
      title: 'Start Focus Session',
      contexts: ['action']
    });
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'focusforge-block-site') {
    let url;
    if (info.linkUrl) {
      url = info.linkUrl;
    } else if (info.pageUrl) {
      url = info.pageUrl;
    } else if (tab && tab.url) {
      url = tab.url;
    }
    if (url) {
      try {
        const hostname = new URL(url).hostname.replace('www.', '');
        await addToBlocklist(hostname);
      } catch (e) {
        console.error('Invalid URL:', url);
      }
    }
  } else if (info.menuItemId === 'focusforge-start-focus') {
    await startFocusSession();
  }
});

// Blocklist management
async function addToBlocklist(domain) {
  const data = await chrome.storage.local.get(['settings']);
  const settings = data.settings || DEFAULT_SETTINGS;
  
  if (!settings.isPremium && settings.blocklist.length >= settings.maxBlockedSitesFree) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'FocusForge — Free Tier Limit',
      message: `Free tier allows ${settings.maxBlockedSitesFree} blocked sites. Upgrade to Premium for unlimited!`
    });
    return false;
  }
  
  if (!settings.blocklist.includes(domain)) {
    settings.blocklist.push(domain);
    await chrome.storage.local.set({ settings });
    await updateBlockingRules();
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'FocusForge',
      message: `${domain} added to blocklist`
    });
    return true;
  }
  return false;
}

// Update declarativeNetRequest rules
async function updateBlockingRules() {
  const data = await chrome.storage.local.get(['settings', 'timerState']);
  const settings = data.settings || DEFAULT_SETTINGS;
  const state = data.timerState || timerState;
  
  // Only block during work sessions (or always if configured)
  const shouldBlock = state.isRunning && state.mode === 'work';
  
  // Remove all existing dynamic rules
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeIds = existingRules.map(r => r.id);
  
  if (removeIds.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: removeIds
    });
  }
  
  if (!shouldBlock) return;
  
  // Get active blocklist (respect free tier limits)
  let activeBlocklist = settings.blocklist;
  if (!settings.isPremium) {
    activeBlocklist = activeBlocklist.slice(0, settings.maxBlockedSitesFree);
  }
  
  // Filter out allowlisted sites during break
  if (state.mode === 'break' || state.mode === 'longBreak') {
    if (!settings.blockDuringBreak) return;
    activeBlocklist = activeBlocklist.filter(d => !settings.allowlist.includes(d));
  }
  
  // Create redirect rules
  const rules = activeBlocklist.map((domain, index) => ({
    id: index + 1,
    priority: 1,
    action: {
      type: 'redirect',
      redirect: {
        extensionPath: `/blocked/blocked.html?domain=${encodeURIComponent(domain)}`
      }
    },
    condition: {
      urlFilter: `||${domain}`,
      resourceTypes: ['main_frame']
    }
  }));
  
  if (rules.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: rules
    });
  }
}

// Timer / Pomodoro Logic
async function startFocusSession() {
  const data = await chrome.storage.local.get(['settings', 'stats']);
  const settings = data.settings || DEFAULT_SETTINGS;
  let stats = data.stats || getDefaultStats();
  
  // Check free tier session limit
  const today = new Date().toISOString().split('T')[0];
  if (stats.date !== today) {
    stats = getDefaultStats();
  }
  
  if (!settings.isPremium && stats.sessionsCompleted >= settings.maxSessionsFree) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'FocusForge — Free Tier Limit',
      message: `Free tier allows ${settings.maxSessionsFree} sessions/day. Upgrade to Premium for unlimited!`
    });
    broadcastState();
    return;
  }
  
  timerState = {
    isRunning: true,
    mode: 'work',
    timeRemaining: settings.workDuration * 60,
    sessionsCompleted: timerState.sessionsCompleted,
    startedAt: Date.now()
  };
  
  await chrome.storage.local.set({ timerState });
  await updateBlockingRules();
  startAlarm();
  broadcastState();
  
  // Update badge
  chrome.action.setBadgeText({ text: '🔥' });
  chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
}

async function startBreak() {
  const data = await chrome.storage.local.get(['settings']);
  const settings = data.settings || DEFAULT_SETTINGS;
  
  const isLongBreak = (timerState.sessionsCompleted + 1) % settings.sessionsBeforeLongBreak === 0;
  const duration = isLongBreak ? settings.longBreakDuration : settings.breakDuration;
  
  timerState = {
    isRunning: true,
    mode: isLongBreak ? 'longBreak' : 'break',
    timeRemaining: duration * 60,
    sessionsCompleted: timerState.sessionsCompleted + 1,
    startedAt: Date.now()
  };
  
  await chrome.storage.local.set({ timerState });
  await updateBlockingRules();
  startAlarm();
  broadcastState();
  
  chrome.action.setBadgeText({ text: '☕' });
  chrome.action.setBadgeBackgroundColor({ color: '#FF9800' });
}

async function pauseTimer() {
  timerState.isRunning = false;
  await chrome.alarms.clear('focusforge-tick');
  await chrome.storage.local.set({ timerState });
  await updateBlockingRules();
  broadcastState();
}

async function resumeTimer() {
  timerState.isRunning = true;
  timerState.startedAt = Date.now();
  startAlarm();
  await chrome.storage.local.set({ timerState });
  await updateBlockingRules();
  broadcastState();
}

async function stopTimer() {
  timerState = {
    isRunning: false,
    mode: 'idle',
    timeRemaining: 0,
    sessionsCompleted: timerState.sessionsCompleted,
    startedAt: null
  };
  
  await chrome.alarms.clear('focusforge-tick');
  await chrome.storage.local.set({ timerState });
  await updateBlockingRules();
  broadcastState();
  
  chrome.action.setBadgeText({ text: '' });
}

async function skipSession() {
  if (timerState.mode === 'work') {
    await completeWorkSession();
  } else {
    await completeBreakSession();
  }
}

async function completeWorkSession() {
  // Update stats
  const data = await chrome.storage.local.get(['settings', 'stats', 'streakData']);
  const settings = data.settings || DEFAULT_SETTINGS;
  let stats = data.stats || getDefaultStats();
  let streakData = data.streakData || { currentStreak: 0, lastSessionDate: null, longestStreak: 0 };
  
  const today = new Date().toISOString().split('T')[0];
  if (stats.date !== today) {
    stats = getDefaultStats();
  }
  
  stats.sessionsCompleted++;
  stats.totalFocusTime += settings.workDuration;
  
  // Update streak
  if (streakData.lastSessionDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (streakData.lastSessionDate === yesterday) {
      streakData.currentStreak++;
    } else if (streakData.lastSessionDate !== today) {
      streakData.currentStreak = 1;
    }
    streakData.lastSessionDate = today;
    streakData.longestStreak = Math.max(streakData.longestStreak, streakData.currentStreak);
  }
  
  await chrome.storage.local.set({ stats, streakData });
  
  // Notification
  if (settings.notificationsEnabled) {
    const quote = MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)];
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: '🎉 Focus Session Complete!',
      message: `Great work! ${quote}`,
      buttons: [{ title: 'Start Break' }, { title: 'Keep Working' }]
    });
  }
  
  if (settings.autoStartBreak) {
    await startBreak();
  } else {
    await startBreak();
  }
}

async function completeBreakSession() {
  const data = await chrome.storage.local.get(['settings']);
  const settings = data.settings || DEFAULT_SETTINGS;
  
  if (settings.notificationsEnabled) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: '⏰ Break Over!',
      message: 'Ready to focus again? Start your next session!',
      buttons: [{ title: 'Start Focus' }, { title: 'Extend Break' }]
    });
  }
  
  if (settings.autoStartWork) {
    await startFocusSession();
  } else {
    timerState = {
      isRunning: false,
      mode: 'idle',
      timeRemaining: 0,
      sessionsCompleted: timerState.sessionsCompleted,
      startedAt: null
    };
    await chrome.storage.local.set({ timerState });
    await updateBlockingRules();
    broadcastState();
    chrome.action.setBadgeText({ text: '' });
  }
}

// Alarm handling
function startAlarm() {
  chrome.alarms.create('focusforge-tick', { periodInMinutes: 1 / 60 }); // Every second approximation
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'focusforge-tick') {
    if (!timerState.isRunning) return;
    
    timerState.timeRemaining--;
    
    if (timerState.timeRemaining <= 0) {
      await chrome.alarms.clear('focusforge-tick');
      
      if (timerState.mode === 'work') {
        await completeWorkSession();
      } else {
        await completeBreakSession();
      }
    } else {
      await chrome.storage.local.set({ timerState });
      broadcastState();
      
      // Update badge with minutes remaining
      const mins = Math.ceil(timerState.timeRemaining / 60);
      chrome.action.setBadgeText({ text: `${mins}m` });
    }
  }
});

// Track blocked sites in stats
chrome.declarativeNetRequest.onRuleMatchedDebug?.addListener(async (info) => {
  const data = await chrome.storage.local.get(['stats']);
  let stats = data.stats || getDefaultStats();
  const today = new Date().toISOString().split('T')[0];
  if (stats.date !== today) stats = getDefaultStats();
  stats.sitesBlocked++;
  await chrome.storage.local.set({ stats });
});

// Notification button clicks
chrome.notifications.onButtonClicked.addListener(async (notifId, buttonIndex) => {
  if (buttonIndex === 0) {
    // First button: Start Break or Start Focus
    if (timerState.mode === 'idle') {
      await startFocusSession();
    }
  }
});

// Message handling from popup/sidepanel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // async response
});

async function handleMessage(message) {
  switch (message.action) {
    case 'startFocus':
      await startFocusSession();
      return { success: true, state: timerState };
    
    case 'pause':
      await pauseTimer();
      return { success: true, state: timerState };
    
    case 'resume':
      await resumeTimer();
      return { success: true, state: timerState };
    
    case 'stop':
      await stopTimer();
      return { success: true, state: timerState };
    
    case 'skip':
      await skipSession();
      return { success: true, state: timerState };
    
    case 'getState':
      return { state: timerState };
    
    case 'getStats':
      const statsData = await chrome.storage.local.get(['stats', 'streakData']);
      return { 
        stats: statsData.stats || getDefaultStats(), 
        streakData: statsData.streakData || { currentStreak: 0, lastSessionDate: null, longestStreak: 0 }
      };
    
    case 'getSettings':
      const settingsData = await chrome.storage.local.get(['settings']);
      return { settings: settingsData.settings || DEFAULT_SETTINGS };
    
    case 'updateSettings':
      await chrome.storage.local.set({ settings: message.settings });
      await updateBlockingRules();
      return { success: true };
    
    case 'addToBlocklist':
      const added = await addToBlocklist(message.domain);
      return { success: added };
    
    case 'removeFromBlocklist':
      const rmData = await chrome.storage.local.get(['settings']);
      const rmSettings = rmData.settings || DEFAULT_SETTINGS;
      rmSettings.blocklist = rmSettings.blocklist.filter(d => d !== message.domain);
      await chrome.storage.local.set({ settings: rmSettings });
      await updateBlockingRules();
      return { success: true };
    
    case 'addToAllowlist':
      const alData = await chrome.storage.local.get(['settings']);
      const alSettings = alData.settings || DEFAULT_SETTINGS;
      if (!alSettings.allowlist.includes(message.domain)) {
        alSettings.allowlist.push(message.domain);
        await chrome.storage.local.set({ settings: alSettings });
      }
      return { success: true };
    
    case 'removeFromAllowlist':
      const rlData = await chrome.storage.local.get(['settings']);
      const rlSettings = rlData.settings || DEFAULT_SETTINGS;
      rlSettings.allowlist = rlSettings.allowlist.filter(d => d !== message.domain);
      await chrome.storage.local.set({ settings: rlSettings });
      return { success: true };
    
    case 'getQuote':
      return { quote: MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)] };
    
    case 'upgradePremium':
      // ExtPay stub - in production, this would trigger payment
      const upData = await chrome.storage.local.get(['settings']);
      const upSettings = upData.settings || DEFAULT_SETTINGS;
      upSettings.isPremium = true;
      await chrome.storage.local.set({ settings: upSettings });
      return { success: true };
    
    default:
      return { error: 'Unknown action' };
  }
}

// Broadcast state to all extension pages
function broadcastState() {
  chrome.runtime.sendMessage({ type: 'stateUpdate', state: timerState }).catch(() => {});
}

// Keyboard shortcut
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle_focus') {
    if (timerState.isRunning) {
      await pauseTimer();
    } else if (timerState.mode === 'idle') {
      await startFocusSession();
    } else {
      await resumeTimer();
    }
  }
});

function getDefaultStats() {
  return {
    date: new Date().toISOString().split('T')[0],
    sessionsCompleted: 0,
    totalFocusTime: 0,
    sitesBlocked: 0
  };
}

// ExtPay stub
class ExtPay {
  constructor(extensionId) {
    this.extensionId = extensionId;
  }
  async getUser() {
    const data = await chrome.storage.local.get(['settings']);
    return { paid: data.settings?.isPremium || false };
  }
  onPaid = { addListener: (cb) => {} };
  openPaymentPage() {
    chrome.tabs.create({ url: 'https://extensionpay.com/extension/focusforge' });
  }
}

const extpay = new ExtPay('focusforge');
