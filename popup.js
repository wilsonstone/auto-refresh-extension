/*
 * Auto Refresh - Chrome Extension
 * Copyright (C) 2026 sh@SH
 * Licensed under GPL-3.0: https://www.gnu.org/licenses/gpl-3.0.txt
 */

document.addEventListener('DOMContentLoaded', async () => {
  const toggleBtn = document.getElementById('toggleBtn');
  const statusDiv = document.getElementById('status');
  const radios = document.querySelectorAll('input[name="interval"]');
  const customRadio = document.getElementById('customRadio');
  const customSeconds = document.getElementById('customSeconds');
  const saveCustomBtn = document.getElementById('saveCustomBtn');

  // Get current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tab.id;

  // Load saved state
  const result = await chrome.storage.local.get([`interval_${tabId}`, `active_${tabId}`, `isCustom_${tabId}`, `customSeconds_${tabId}`]);

  if (result[`active_${tabId}`]) {
    const interval = result[`interval_${tabId}`];
    const isCustom = result[`isCustom_${tabId}`];
    updateUI(true, interval, isCustom);
  }

  // Restore saved interval
  if (result[`isCustom_${tabId}`] && result[`customSeconds_${tabId}`]) {
    customRadio.checked = true;
    customSeconds.value = result[`customSeconds_${tabId}`];
  } else if (result[`interval_${tabId}`]) {
    const radio = document.querySelector(`input[value="${result[`interval_${tabId}`]}"]`);
    if (radio && radio !== customRadio) radio.checked = true;
  }

  // Get current interval (in seconds)
  function getCurrentInterval() {
    const selected = document.querySelector('input[name="interval"]:checked');
    if (!selected || selected.value === 'custom') {
      const val = parseInt(customSeconds.value);
      if (isNaN(val) || val < 1) return 1;
      if (val > 3600) return 3600;
      return val;
    }
    return parseInt(selected.value) * 60;
  }

  // Check if custom is selected
  function isCustomSelected() {
    const selected = document.querySelector('input[name="interval"]:checked');
    return !selected || selected.value === 'custom';
  }

  toggleBtn.addEventListener('click', async () => {
    const intervalSeconds = getCurrentInterval();
    const isCustom = isCustomSelected();

    const result = await chrome.storage.local.get(`active_${tabId}`);
    const isActive = result[`active_${tabId}`];

    if (isActive) {
      await chrome.runtime.sendMessage({ action: 'stop', tabId });
    } else {
      await chrome.runtime.sendMessage({
        action: 'start',
        tabId,
        intervalSeconds,
        isCustom,
        customSecondsValue: isCustom ? parseInt(customSeconds.value) : null
      });
    }
  });

  // Handle radio change
  radios.forEach(radio => {
    radio.addEventListener('change', async () => {
      const result = await chrome.storage.local.get(`active_${tabId}`);
      if (result[`active_${tabId}`]) {
        const intervalSeconds = getCurrentInterval();
        const isCustom = isCustomSelected();
        await chrome.runtime.sendMessage({
          action: 'update',
          tabId,
          intervalSeconds,
          isCustom,
          customSecondsValue: isCustom ? parseInt(customSeconds.value) : null
        });
      }
    });
  });

  // Handle custom seconds input - only select custom radio
  customSeconds.addEventListener('focus', () => {
    customRadio.checked = true;
  });

  // Handle save button click
  saveCustomBtn.addEventListener('click', async () => {
    customRadio.checked = true;
    const intervalSeconds = getCurrentInterval();

    const result = await chrome.storage.local.get(`active_${tabId}`);
    if (result[`active_${tabId}`]) {
      await chrome.runtime.sendMessage({
        action: 'update',
        tabId,
        intervalSeconds,
        isCustom: true,
        customSecondsValue: parseInt(customSeconds.value)
      });
    }
  });

  // Listen for storage changes to update UI
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (changes[`active_${tabId}`] || changes[`interval_${tabId}`]) {
      chrome.storage.local.get([`active_${tabId}`, `interval_${tabId}`, `isCustom_${tabId}`], (result) => {
        updateUI(result[`active_${tabId}`], result[`interval_${tabId}`], result[`isCustom_${tabId}`]);
      });
    }
  });

  function updateUI(isActive, intervalSeconds, isCustom) {
    if (isActive) {
      let timeText;
      if (isCustom || intervalSeconds < 60) {
        timeText = `${intervalSeconds} sec`;
      } else {
        timeText = `${intervalSeconds / 60} min`;
      }
      statusDiv.textContent = `Active: ${timeText}`;
      statusDiv.classList.add('active');
      toggleBtn.textContent = 'Stop';
      toggleBtn.classList.add('stop');
    } else {
      statusDiv.textContent = 'Not active';
      statusDiv.classList.remove('active');
      toggleBtn.textContent = 'Start';
      toggleBtn.classList.remove('stop');
    }
  }
});
