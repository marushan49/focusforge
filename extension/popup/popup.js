// FocusForge Popup Script
(function() {
  'use strict';

  // DOM Elements
  const timerDisplay = document.getElementById('timer-display');
  const timerProgress = document.getElementById('timer-progress');
  const sessionCount = document.getElementById('session-count');
  const modeIndicator = document.getElementById('mode-indicator');
  const modeText = modeIndicator.querySelector('.mode-text');
  
  const btnStart = document.getElementById('btn-start');
  const btnStop = document.getElementById('btn-stop');
  const btnSkip = document.getElementById('btn-skip');
  
  const statSessions = document.getElementById('stat-sessions');
  const statFocusTime = document.getElementById('stat-focus-time');
  const statStreak = document.getElementById('stat-streak');
  
  const quickAddInput = document.getElementById('quick-add-input');
  const quickAddBtn = document.getElementById('quick-add-btn');
  const premiumBanner = document.getElementById('premium-banner');
  const openSidepanel = document.getElementById('open-sidepanel');

  const CIRCUMFERENCE = 2 * Math.PI * 88; // matches SVG circle r=88
  let currentState = null;
  let settings = null;
  let tickInterval = null;

  // Initialize
  async function init() {
    await loadState();
    await loadStats();
    await loadSettings();
    setupEventListeners();
    startTicking();
  }

  async function loadState() {
    const response = await chrome.runtime.sendMessage({ action: 'getState' });
    if (response && response.state) {
      currentState = response.state;
      updateUI();
    }
  }

  async function loadStats() {
    const response = await chrome.runtime.sendMessage({ action: 'getStats' });
    if (response) {
      const { stats, streakData } = response;
      statSessions.textContent = stats.sessionsCompleted || 0;
      const mins = stats.totalFocusTime || 0;
      statFocusTime.textContent = mins >= 60 ? `${Math.floor(mins/60)}h ${mins%60}m` : `${mins}m`;
      statStreak.textContent = streakData.currentStreak || 0;
    }
  }

  async function loadSettings() {
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    if (response && response.settings) {
      settings = response.settings;
      if (settings.isPremium) {
        premiumBanner.classList.add('hidden');
      }
      // Update initial timer display if idle
      if (!currentState || currentState.mode === 'idle') {
        timerDisplay.textContent = formatTime(settings.workDuration * 60);
      }
    }
  }

  function setupEventListeners() {
    btnStart.addEventListener('click', async () => {
      if (!currentState || currentState.mode === 'idle') {
        await chrome.runtime.sendMessage({ action: 'startFocus' });
      } else if (currentState.isRunning) {
        await chrome.runtime.sendMessage({ action: 'pause' });
      } else {
        await chrome.runtime.sendMessage({ action: 'resume' });
      }
      await loadState();
    });

    btnStop.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ action: 'stop' });
      await loadState();
    });

    btnSkip.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ action: 'skip' });
      await loadState();
      await loadStats();
    });

    quickAddBtn.addEventListener('click', addSite);
    quickAddInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') addSite();
    });

    premiumBanner.addEventListener('click', () => {
      chrome.runtime.sendMessage({ action: 'upgradePremium' });
      premiumBanner.classList.add('hidden');
    });

    openSidepanel.addEventListener('click', () => {
      // Open side panel
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.sidePanel.open({ tabId: tabs[0].id });
        }
      });
    });
  }

  async function addSite() {
    const domain = quickAddInput.value.trim().toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '');
    
    if (!domain) return;
    
    const response = await chrome.runtime.sendMessage({ action: 'addToBlocklist', domain });
    if (response && response.success) {
      quickAddInput.value = '';
      quickAddInput.placeholder = '✓ Added!';
      setTimeout(() => {
        quickAddInput.placeholder = 'Block a website (e.g. twitter.com)';
      }, 2000);
    } else {
      quickAddInput.placeholder = '⚠ Limit reached (upgrade!)';
      setTimeout(() => {
        quickAddInput.placeholder = 'Block a website (e.g. twitter.com)';
      }, 2000);
    }
  }

  function updateUI() {
    if (!currentState) return;

    const { isRunning, mode, timeRemaining, sessionsCompleted } = currentState;

    // Update timer display
    timerDisplay.textContent = formatTime(timeRemaining || (settings ? settings.workDuration * 60 : 1500));

    // Update progress ring
    if (mode !== 'idle' && settings) {
      let totalTime;
      if (mode === 'work') totalTime = settings.workDuration * 60;
      else if (mode === 'longBreak') totalTime = settings.longBreakDuration * 60;
      else totalTime = settings.breakDuration * 60;
      
      const progress = 1 - (timeRemaining / totalTime);
      const offset = CIRCUMFERENCE * (1 - progress);
      timerProgress.style.strokeDashoffset = offset;
      timerProgress.style.strokeDasharray = CIRCUMFERENCE;
    } else {
      timerProgress.style.strokeDashoffset = CIRCUMFERENCE;
      timerProgress.style.strokeDasharray = CIRCUMFERENCE;
    }

    // Update mode indicator
    modeIndicator.className = 'mode-indicator ' + mode;
    if (mode === 'work') {
      modeText.textContent = isRunning ? 'Focusing' : 'Paused';
      timerProgress.classList.remove('break');
    } else if (mode === 'break' || mode === 'longBreak') {
      modeText.textContent = isRunning ? 'On Break' : 'Break Paused';
      timerProgress.classList.add('break');
    } else {
      modeText.textContent = 'Ready to Focus';
      timerProgress.classList.remove('break');
    }

    // Update session count
    sessionCount.textContent = `Session ${sessionsCompleted + 1}`;

    // Update buttons
    if (mode === 'idle') {
      btnStart.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>';
      btnStart.classList.remove('running');
      btnStop.disabled = true;
      btnSkip.disabled = true;
    } else {
      if (isRunning) {
        btnStart.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
        btnStart.classList.add('running');
      } else {
        btnStart.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>';
        btnStart.classList.remove('running');
      }
      btnStop.disabled = false;
      btnSkip.disabled = false;
    }
  }

  function startTicking() {
    tickInterval = setInterval(async () => {
      await loadState();
    }, 1000);
  }

  function formatTime(seconds) {
    if (!seconds || seconds < 0) seconds = 0;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  // Listen for state updates from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'stateUpdate') {
      currentState = message.state;
      updateUI();
    }
  });

  // Cleanup on popup close
  window.addEventListener('unload', () => {
    if (tickInterval) clearInterval(tickInterval);
  });

  init();
})();
