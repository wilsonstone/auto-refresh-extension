/*
 * Auto Refresh - Chrome Extension
 * Copyright (C) 2026 sh@SH
 * Licensed under GPL-3.0: https://www.gnu.org/licenses/gpl-3.0.txt
 */

// Store timers for each tab (for sub-minute intervals)
const timers = {};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action, tabId, intervalSeconds, isCustom, customSecondsValue } = message;

  if (action === 'start') {
    // Save state
    chrome.storage.local.set({
      [`active_${tabId}`]: true,
      [`interval_${tabId}`]: intervalSeconds,
      [`isCustom_${tabId}`]: isCustom,
      [`customSeconds_${tabId}`]: customSecondsValue
    });

    // Clear any existing timer/alarm
    clearRefresh(tabId);

    // Refresh immediately
    chrome.tabs.reload(tabId);

    // Set up refresh timer
    setupRefresh(tabId, intervalSeconds);

  } else if (action === 'stop') {
    // Clear state
    chrome.storage.local.set({
      [`active_${tabId}`]: false
    });

    // Clear timer/alarm
    clearRefresh(tabId);

  } else if (action === 'update') {
    // Update interval while running
    chrome.storage.local.set({
      [`interval_${tabId}`]: intervalSeconds,
      [`isCustom_${tabId}`]: isCustom,
      [`customSeconds_${tabId}`]: customSecondsValue
    });

    // Clear existing timer/alarm and set new one
    clearRefresh(tabId);
    setupRefresh(tabId, intervalSeconds);
  }
});

function setupRefresh(tabId, intervalSeconds) {
  // Use setTimeout for sub-minute intervals, alarm for longer
  if (intervalSeconds < 60) {
    // Use setTimeout chain for sub-minute intervals
    const timer = setTimeout(() => {
      refreshTab(tabId, intervalSeconds);
    }, intervalSeconds * 1000);
    timers[tabId] = timer;
  } else {
    // Use chrome.alarms for minute+ intervals
    chrome.alarms.create(`refresh_${tabId}`, {
      delayInMinutes: intervalSeconds / 60,
      periodInMinutes: intervalSeconds / 60
    });
  }
}

function refreshTab(tabId, intervalSeconds) {
  chrome.storage.local.get(`active_${tabId}`, (result) => {
    if (result[`active_${tabId}`]) {
      chrome.tabs.reload(tabId).then(() => {
        // Set up next refresh
        setupRefresh(tabId, intervalSeconds);
      }).catch(() => {
        // Tab might be closed
        clearRefresh(tabId);
        chrome.storage.local.remove([`active_${tabId}`, `interval_${tabId}`, `isCustom_${tabId}`, `customSeconds_${tabId}`]);
      });
    }
  });
}

function clearRefresh(tabId) {
  // Clear setTimeout timer if exists
  if (timers[tabId]) {
    clearTimeout(timers[tabId]);
    delete timers[tabId];
  }
  // Clear alarm if exists
  chrome.alarms.clear(`refresh_${tabId}`);
}

// Handle alarm (for minute+ intervals)
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith('refresh_')) {
    const tabId = parseInt(alarm.name.split('_')[1]);

    chrome.storage.local.get([`active_${tabId}`, `interval_${tabId}`], (result) => {
      if (result[`active_${tabId}`]) {
        chrome.tabs.reload(tabId).catch(() => {
          clearRefresh(tabId);
          chrome.storage.local.remove([`active_${tabId}`, `interval_${tabId}`, `isCustom_${tabId}`, `customSeconds_${tabId}`]);
        });
      }
    });
  }
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  clearRefresh(tabId);
  chrome.storage.local.remove([`active_${tabId}`, `interval_${tabId}`, `isCustom_${tabId}`, `customSeconds_${tabId}`]);
});
