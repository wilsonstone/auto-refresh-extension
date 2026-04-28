/*
 * Auto Refresh - Chrome Extension
 * Copyright (C) 2026 sh@SH
 * Licensed under GPL-3.0: https://www.gnu.org/licenses/gpl-3.0.txt
 */

// Track next refresh timestamps for badge countdown
const nextRefreshTime = {};

// Badge countdown ticker
let badgeTicker = null;

function formatCountdown(seconds) {
  if (seconds < 60) return `${seconds}`;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  if (min >= 100) return `${min}m`;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function startBadgeTicker() {
  if (badgeTicker) return;
  badgeTicker = setInterval(updateAllBadges, 1000);
}

function updateAllBadges() {
  const now = Date.now();
  const tabs = Object.keys(nextRefreshTime);
  if (tabs.length === 0) {
    clearInterval(badgeTicker);
    badgeTicker = null;
    return;
  }
  for (const tabIdStr of tabs) {
    const tabId = parseInt(tabIdStr);
    const remaining = Math.max(0, Math.ceil((nextRefreshTime[tabId] - now) / 1000));
    if (remaining <= 0) continue;
    chrome.action.setBadgeText({ tabId, text: formatCountdown(remaining) });
  }
}

chrome.action.setBadgeBackgroundColor({ color: '#4285f4' });

function getTabKeys(tabId) {
  return [`active_${tabId}`, `interval_${tabId}`, `isCustom_${tabId}`, `customSeconds_${tabId}`];
}

// Restore badge state after service worker restart.
// chrome.alarms persist across restarts so we only restore badge countdown,
// not recreate alarms (that would reset the timer).
async function restoreTimers() {
  const allData = await chrome.storage.local.get(null);
  for (const [key, value] of Object.entries(allData)) {
    if (key.startsWith('active_') && value === true) {
      const tabId = parseInt(key.split('_')[1]);
      const interval = allData[`interval_${tabId}`];
      if (interval) {
        try {
          await chrome.tabs.get(tabId);
          nextRefreshTime[tabId] = Date.now() + interval * 1000;
          startBadgeTicker();
        } catch {
          clearRefresh(tabId);
          chrome.storage.local.remove(getTabKeys(tabId));
        }
      }
    }
  }
}

restoreTimers();

// Periodic orphan cleanup — remove storage entries for closed tabs
chrome.alarms.create('cleanup', { periodInMinutes: 5 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'cleanup') {
    await cleanupOrphans();
    return;
  }

  if (alarm.name.startsWith('refresh_')) {
    const tabId = parseInt(alarm.name.split('_')[1]);
    const result = await chrome.storage.local.get(getTabKeys(tabId));

    if (result[`active_${tabId}`]) {
      const interval = result[`interval_${tabId}`];
      nextRefreshTime[tabId] = Date.now() + interval * 1000;
      startBadgeTicker();
      try {
        await chrome.tabs.reload(tabId);
      } catch {
        clearRefresh(tabId);
        chrome.storage.local.remove(getTabKeys(tabId));
      }
    }
  }
});

async function cleanupOrphans() {
  const allData = await chrome.storage.local.get(null);
  for (const [key, value] of Object.entries(allData)) {
    if (key.startsWith('active_') && value === true) {
      const tabId = parseInt(key.split('_')[1]);
      try {
        await chrome.tabs.get(tabId);
      } catch {
        clearRefresh(tabId);
        chrome.storage.local.remove(getTabKeys(tabId));
      }
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action, tabId, intervalSeconds, isCustom, customSecondsValue } = message;

  if (action === 'start') {
    chrome.storage.local.set({
      [`active_${tabId}`]: true,
      [`interval_${tabId}`]: intervalSeconds,
      [`isCustom_${tabId}`]: isCustom,
      [`customSeconds_${tabId}`]: customSecondsValue
    });
    clearRefresh(tabId);
    chrome.tabs.reload(tabId);
    setupRefresh(tabId, intervalSeconds);

  } else if (action === 'stop') {
    chrome.storage.local.set({ [`active_${tabId}`]: false });
    clearRefresh(tabId);

  } else if (action === 'update') {
    chrome.storage.local.set({
      [`interval_${tabId}`]: intervalSeconds,
      [`isCustom_${tabId}`]: isCustom,
      [`customSeconds_${tabId}`]: customSecondsValue
    });
    clearRefresh(tabId);
    setupRefresh(tabId, intervalSeconds);
  }
});

function setupRefresh(tabId, intervalSeconds) {
  nextRefreshTime[tabId] = Date.now() + intervalSeconds * 1000;
  startBadgeTicker();
  chrome.alarms.create(`refresh_${tabId}`, {
    delayInMinutes: intervalSeconds / 60,
    periodInMinutes: intervalSeconds / 60
  });
}

function clearRefresh(tabId) {
  chrome.alarms.clear(`refresh_${tabId}`);
  chrome.action.setBadgeText({ tabId, text: '' });
  delete nextRefreshTime[tabId];
}

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  clearRefresh(tabId);
  chrome.storage.local.remove(getTabKeys(tabId));
});
