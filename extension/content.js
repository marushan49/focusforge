// FocusForge Content Script
// Injected into all pages to show block page when needed
// This works alongside declarativeNetRequest for a beautiful block experience

(function() {
  'use strict';
  
  // Check if this page should be blocked
  async function checkIfBlocked() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getState' });
      if (!response || !response.state) return;
      
      const state = response.state;
      if (!state.isRunning || state.mode !== 'work') return;
      
      const settingsResponse = await chrome.runtime.sendMessage({ action: 'getSettings' });
      if (!settingsResponse || !settingsResponse.settings) return;
      
      const settings = settingsResponse.settings;
      const hostname = window.location.hostname.replace('www.', '');
      
      let activeBlocklist = settings.blocklist;
      if (!settings.isPremium) {
        activeBlocklist = activeBlocklist.slice(0, settings.maxBlockedSitesFree);
      }
      
      if (activeBlocklist.some(domain => hostname.includes(domain) || domain.includes(hostname))) {
        showBlockPage(hostname, state);
      }
    } catch (e) {
      // Extension context invalidated, ignore
    }
  }
  
  function showBlockPage(domain, state) {
    // Replace entire page content
    document.documentElement.innerHTML = '';
    document.head.innerHTML = `
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Blocked by FocusForge 🔥</title>
      <style>${getBlockPageStyles()}</style>
    `;
    document.body.innerHTML = getBlockPageHTML(domain, state);
    startBlockPageTimer(state);
  }
  
  function getBlockPageStyles() {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
        color: #e0e0e0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .block-container {
        text-align: center;
        padding: 3rem;
        max-width: 600px;
        animation: fadeIn 0.6s ease-out;
      }
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .shield-icon {
        width: 120px;
        height: 120px;
        margin: 0 auto 2rem;
        background: linear-gradient(135deg, #e74c3c, #c0392b);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 3rem;
        box-shadow: 0 10px 40px rgba(231, 76, 60, 0.3);
        animation: pulse 2s infinite;
      }
      @keyframes pulse {
        0%, 100% { box-shadow: 0 10px 40px rgba(231, 76, 60, 0.3); }
        50% { box-shadow: 0 10px 60px rgba(231, 76, 60, 0.5); }
      }
      h1 {
        font-size: 2rem;
        margin-bottom: 0.5rem;
        color: #fff;
        font-weight: 700;
      }
      .domain-name {
        color: #e74c3c;
        font-size: 1.1rem;
        margin-bottom: 1.5rem;
        font-weight: 500;
      }
      .timer-display {
        font-size: 3.5rem;
        font-weight: 700;
        color: #4CAF50;
        margin: 1.5rem 0;
        font-variant-numeric: tabular-nums;
        text-shadow: 0 0 20px rgba(76, 175, 80, 0.3);
      }
      .timer-label {
        color: #888;
        font-size: 0.9rem;
        margin-bottom: 2rem;
        text-transform: uppercase;
        letter-spacing: 2px;
      }
      .quote-box {
        background: rgba(255,255,255,0.05);
        border-left: 3px solid #4CAF50;
        padding: 1.5rem;
        margin: 2rem 0;
        border-radius: 0 8px 8px 0;
        text-align: left;
      }
      .quote-text {
        font-style: italic;
        color: #bbb;
        line-height: 1.6;
        font-size: 1rem;
      }
      .progress-bar {
        width: 100%;
        height: 6px;
        background: rgba(255,255,255,0.1);
        border-radius: 3px;
        margin: 2rem 0;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #4CAF50, #81C784);
        border-radius: 3px;
        transition: width 1s linear;
      }
      .message {
        color: #888;
        font-size: 0.85rem;
        margin-top: 1rem;
      }
      .particles {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: hidden;
        z-index: -1;
      }
      .particle {
        position: absolute;
        width: 4px;
        height: 4px;
        background: rgba(76, 175, 80, 0.3);
        border-radius: 50%;
        animation: float 15s infinite;
      }
      @keyframes float {
        0%, 100% { transform: translateY(100vh) rotate(0deg); opacity: 0; }
        10% { opacity: 1; }
        90% { opacity: 1; }
        100% { transform: translateY(-100px) rotate(720deg); opacity: 0; }
      }
    `;
  }
  
  function getBlockPageHTML(domain, state) {
    const quotes = [
      "The secret of getting ahead is getting started. — Mark Twain",
      "Focus on being productive instead of busy. — Tim Ferriss",
      "It's not that I'm so smart, it's just that I stay with problems longer. — Einstein",
      "The successful warrior is the average man, with laser-like focus. — Bruce Lee",
      "Your focus determines your reality. — George Lucas",
      "Deep work is the superpower of the 21st century. — Cal Newport",
      "Energy flows where attention goes.",
      "Small daily improvements lead to staggering long-term results."
    ];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    
    const particles = Array.from({length: 20}, (_, i) => 
      `<div class="particle" style="left:${Math.random()*100}%;animation-delay:${Math.random()*15}s;animation-duration:${10+Math.random()*10}s"></div>`
    ).join('');
    
    return `
      <div class="particles">${particles}</div>
      <div class="block-container">
        <div class="shield-icon">🛡️</div>
        <h1>Stay Focused!</h1>
        <div class="domain-name">${domain} is blocked during your focus session</div>
        <div class="timer-display" id="timer">--:--</div>
        <div class="timer-label">Time remaining in session</div>
        <div class="progress-bar">
          <div class="progress-fill" id="progress" style="width: 0%"></div>
        </div>
        <div class="quote-box">
          <div class="quote-text">"${quote}"</div>
        </div>
        <div class="message">Close this tab and get back to what matters. You've got this! 💪</div>
      </div>
    `;
  }
  
  function startBlockPageTimer(state) {
    const timerEl = document.getElementById('timer');
    const progressEl = document.getElementById('progress');
    if (!timerEl) return;
    
    let remaining = state.timeRemaining;
    const total = remaining; // approximate
    
    function updateDisplay() {
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      timerEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      
      const progress = ((total - remaining) / total) * 100;
      if (progressEl) progressEl.style.width = `${progress}%`;
      
      if (remaining > 0) {
        remaining--;
        setTimeout(updateDisplay, 1000);
      } else {
        timerEl.textContent = '00:00';
        timerEl.style.color = '#4CAF50';
        document.querySelector('h1').textContent = '🎉 Session Complete!';
      }
    }
    
    updateDisplay();
  }
  
  // Listen for state updates
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'stateUpdate') {
      if (!message.state.isRunning || message.state.mode !== 'work') {
        // Unblock - reload page
        window.location.reload();
      }
    }
  });
  
  // Run check
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkIfBlocked);
  } else {
    checkIfBlocked();
  }
})();
