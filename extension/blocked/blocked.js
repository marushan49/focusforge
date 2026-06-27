// FocusForge Blocked Page Script
(function() {
  'use strict';

  const QUOTES = [
    "The secret of getting ahead is getting started. — Mark Twain",
    "Focus on being productive instead of busy. — Tim Ferriss",
    "It's not that I'm so smart, it's just that I stay with problems longer. — Einstein",
    "The successful warrior is the average man, with laser-like focus. — Bruce Lee",
    "Concentrate all your thoughts upon the work at hand. — Alexander Graham Bell",
    "Do what you can, with what you have, where you are. — Theodore Roosevelt",
    "Small daily improvements are the key to staggering long-term results.",
    "Your focus determines your reality. — George Lucas",
    "Energy flows where attention goes.",
    "Deep work is the superpower of the 21st century. — Cal Newport",
    "The only way to do great work is to love what you do. — Steve Jobs",
    "Don't watch the clock; do what it does. Keep going. — Sam Levenson",
    "Starve your distractions, feed your focus.",
    "You will never reach your destination if you stop and throw stones at every dog that barks.",
    "Discipline is choosing between what you want now and what you want most."
  ];

  // Get domain from URL params
  const params = new URLSearchParams(window.location.search);
  const domain = params.get('domain') || 'this site';

  // Update domain display
  document.getElementById('domain-name').textContent = 
    `${domain} is blocked during your focus session`;

  // Show random quote
  const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  document.getElementById('quote').textContent = `"${quote}"`;

  // Create particles
  const particlesContainer = document.getElementById('particles');
  for (let i = 0; i < 25; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.animationDelay = `${Math.random() * 15}s`;
    particle.style.animationDuration = `${10 + Math.random() * 10}s`;
    particle.style.width = `${2 + Math.random() * 4}px`;
    particle.style.height = particle.style.width;
    particlesContainer.appendChild(particle);
  }

  // Get timer state and start countdown
  async function initTimer() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getState' });
      if (response && response.state) {
        const state = response.state;
        if (state.isRunning && state.mode === 'work') {
          startCountdown(state.timeRemaining);
          updateSessionInfo(state);
        } else {
          document.getElementById('timer').textContent = 'Not in session';
          document.getElementById('timer').style.fontSize = '2rem';
        }
      }
    } catch (e) {
      document.getElementById('timer').textContent = '--:--';
    }
  }

  function startCountdown(seconds) {
    let remaining = seconds;
    const totalDuration = remaining;

    function update() {
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      document.getElementById('timer').textContent = 
        `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

      const progress = ((totalDuration - remaining) / totalDuration) * 100;
      document.getElementById('progress').style.width = `${progress}%`;

      if (remaining <= 0) {
        document.getElementById('timer').textContent = '00:00';
        document.querySelector('h1').textContent = '🎉 Session Complete!';
        document.querySelector('.shield-icon').textContent = '✅';
        document.querySelector('.shield-icon').style.background = 
          'linear-gradient(135deg, #4CAF50, #388E3C)';
        return;
      }

      remaining--;
      setTimeout(update, 1000);
    }

    update();
  }

  function updateSessionInfo(state) {
    const info = document.getElementById('session-info');
    info.textContent = `Session ${state.sessionsCompleted + 1} • Focus mode active`;
  }

  // Go back button
  document.getElementById('go-back').addEventListener('click', () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  });

  // Listen for state changes
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'stateUpdate') {
      if (!message.state.isRunning || message.state.mode !== 'work') {
        // Session ended, show unblocked message
        document.querySelector('h1').textContent = '🎉 You\'re Free!';
        document.querySelector('.shield-icon').textContent = '✅';
        document.querySelector('.shield-icon').style.background = 
          'linear-gradient(135deg, #4CAF50, #388E3C)';
        document.querySelector('.message').textContent = 
          'Your session has ended. You can now browse freely!';
        
        // Auto-redirect after 2 seconds
        setTimeout(() => {
          window.location.href = `https://${domain}`;
        }, 2000);
      }
    }
  });

  initTimer();
})();
