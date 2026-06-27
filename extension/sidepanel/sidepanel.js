// FocusForge Side Panel Script
(function() {
  'use strict';

  let settings = null;

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Initialize
  async function init() {
    await loadSettings();
    await loadStats();
    await loadBlocklist();
    setupSettingsListeners();
    setupBlocklistListeners();
  }

  // Load Settings
  async function loadSettings() {
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    if (response && response.settings) {
      settings = response.settings;
      populateSettings();
    }
  }

  function populateSettings() {
    document.getElementById('setting-work').value = settings.workDuration;
    document.getElementById('setting-break').value = settings.breakDuration;
    document.getElementById('setting-long-break').value = settings.longBreakDuration;
    document.getElementById('setting-sessions-long').value = settings.sessionsBeforeLongBreak;
    document.getElementById('setting-auto-break').checked = settings.autoStartBreak;
    document.getElementById('setting-auto-work').checked = settings.autoStartWork;
    document.getElementById('setting-block-break').checked = settings.blockDuringBreak;
    document.getElementById('setting-notifications').checked = settings.notificationsEnabled;
    
    const badge = document.getElementById('plan-badge');
    if (settings.isPremium) {
      badge.textContent = 'Premium';
      badge.classList.add('premium');
      document.getElementById('analytics-lock').classList.add('hidden');
      document.getElementById('upgrade-settings').style.display = 'none';
    }
  }

  function setupSettingsListeners() {
    const settingInputs = [
      'setting-work', 'setting-break', 'setting-long-break', 'setting-sessions-long'
    ];
    const settingToggles = [
      'setting-auto-break', 'setting-auto-work', 'setting-block-break', 'setting-notifications'
    ];

    settingInputs.forEach(id => {
      document.getElementById(id).addEventListener('change', saveSettings);
    });

    settingToggles.forEach(id => {
      document.getElementById(id).addEventListener('change', saveSettings);
    });

    document.getElementById('upgrade-stats')?.addEventListener('click', upgradePremium);
    document.getElementById('upgrade-settings')?.addEventListener('click', upgradePremium);
  }

  async function saveSettings() {
    settings.workDuration = parseInt(document.getElementById('setting-work').value) || 25;
    settings.breakDuration = parseInt(document.getElementById('setting-break').value) || 5;
    settings.longBreakDuration = parseInt(document.getElementById('setting-long-break').value) || 15;
    settings.sessionsBeforeLongBreak = parseInt(document.getElementById('setting-sessions-long').value) || 4;
    settings.autoStartBreak = document.getElementById('setting-auto-break').checked;
    settings.autoStartWork = document.getElementById('setting-auto-work').checked;
    settings.blockDuringBreak = document.getElementById('setting-block-break').checked;
    settings.notificationsEnabled = document.getElementById('setting-notifications').checked;

    await chrome.runtime.sendMessage({ action: 'updateSettings', settings });
  }

  async function upgradePremium() {
    await chrome.runtime.sendMessage({ action: 'upgradePremium' });
    settings.isPremium = true;
    populateSettings();
    await loadBlocklist();
  }

  // Load Stats
  async function loadStats() {
    const response = await chrome.runtime.sendMessage({ action: 'getStats' });
    if (!response) return;

    const { stats, streakData } = response;

    // Streak
    document.getElementById('streak-current').textContent = streakData.currentStreak || 0;
    document.getElementById('streak-best').textContent = streakData.longestStreak || 0;

    // Today stats
    const focusMins = stats.totalFocusTime || 0;
    document.getElementById('today-focus-time').textContent = 
      focusMins >= 60 ? `${Math.floor(focusMins/60)}h ${focusMins%60}m` : `${focusMins}m`;
    document.getElementById('today-sessions').textContent = stats.sessionsCompleted || 0;
    document.getElementById('today-blocked').textContent = stats.sitesBlocked || 0;

    // Efficiency (simple calculation)
    const maxPossibleMins = 8 * 60; // 8 hours 
    const efficiency = Math.min(100, Math.round((focusMins / maxPossibleMins) * 100));
    document.getElementById('today-efficiency').textContent = `${efficiency}%`;

    // Weekly chart (mock data for current day)
    updateWeeklyChart(stats);
  }

  function updateWeeklyChart(stats) {
    const today = new Date().getDay(); // 0=Sun, 1=Mon...
    const dayMap = [6, 0, 1, 2, 3, 4, 5]; // Convert to Mon=0
    const todayIndex = dayMap[today];

    document.querySelectorAll('.chart-bar').forEach((bar, index) => {
      const fill = bar.querySelector('.bar-fill');
      if (index === todayIndex) {
        bar.classList.add('today');
        const height = Math.max(8, Math.min(80, (stats.totalFocusTime / 120) * 80));
        fill.style.height = `${height}px`;
      } else if (index < todayIndex) {
        // Random past data for demo
        const height = Math.max(4, Math.random() * 60);
        fill.style.height = `${height}px`;
        fill.style.opacity = '0.6';
      } else {
        fill.style.height = '4px';
        fill.style.opacity = '0.3';
      }
    });
  }

  // Blocklist Management
  async function loadBlocklist() {
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    if (!response || !response.settings) return;
    settings = response.settings;

    const blocklistContainer = document.getElementById('blocklist-items');
    const allowlistContainer = document.getElementById('allowlist-items');
    const countEl = document.getElementById('blocklist-count');

    // Update count
    const max = settings.isPremium ? '∞' : settings.maxBlockedSitesFree;
    countEl.textContent = `${settings.blocklist.length}/${max}`;

    // Render blocklist
    blocklistContainer.innerHTML = '';
    settings.blocklist.forEach(domain => {
      blocklistContainer.appendChild(createSiteItem(domain, 'blocklist'));
    });

    // Render allowlist
    allowlistContainer.innerHTML = '';
    settings.allowlist.forEach(domain => {
      allowlistContainer.appendChild(createSiteItem(domain, 'allowlist'));
    });
  }

  function createSiteItem(domain, listType) {
    const item = document.createElement('div');
    item.className = 'site-item';
    item.innerHTML = `
      <span class="site-item-domain">${domain}</span>
      <button class="site-item-remove" data-domain="${domain}" data-list="${listType}">×</button>
    `;
    
    item.querySelector('.site-item-remove').addEventListener('click', async (e) => {
      const dom = e.target.dataset.domain;
      const list = e.target.dataset.list;
      
      if (list === 'blocklist') {
        await chrome.runtime.sendMessage({ action: 'removeFromBlocklist', domain: dom });
      } else {
        await chrome.runtime.sendMessage({ action: 'removeFromAllowlist', domain: dom });
      }
      await loadBlocklist();
    });

    return item;
  }

  function setupBlocklistListeners() {
    const blocklistInput = document.getElementById('blocklist-input');
    const blocklistAdd = document.getElementById('blocklist-add');
    const allowlistInput = document.getElementById('allowlist-input');
    const allowlistAdd = document.getElementById('allowlist-add');

    async function addToBlock() {
      const domain = blocklistInput.value.trim().toLowerCase()
        .replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      if (!domain) return;
      
      const response = await chrome.runtime.sendMessage({ action: 'addToBlocklist', domain });
      if (response && response.success) {
        blocklistInput.value = '';
        await loadBlocklist();
      } else {
        blocklistInput.value = '';
        blocklistInput.placeholder = '⚠ Limit reached!';
        setTimeout(() => { blocklistInput.placeholder = 'Add domain (e.g. facebook.com)'; }, 2000);
      }
    }

    async function addToAllow() {
      const domain = allowlistInput.value.trim().toLowerCase()
        .replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      if (!domain) return;
      
      await chrome.runtime.sendMessage({ action: 'addToAllowlist', domain });
      allowlistInput.value = '';
      await loadBlocklist();
    }

    blocklistAdd.addEventListener('click', addToBlock);
    blocklistInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addToBlock(); });
    allowlistAdd.addEventListener('click', addToAllow);
    allowlistInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addToAllow(); });
  }

  // Listen for state updates
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'stateUpdate') {
      loadStats();
    }
  });

  init();
})();
