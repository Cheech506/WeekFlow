import { useSyncExternalStore } from 'react';

import {
  APPEARANCE_KEY,
  DARK_MEDIA_QUERY,
  parseAppearance,
  type AppearancePreference,
} from '@/lib/webAppearance';
import { webAppearanceStyles } from '@/lib/webPalette';

const listeners = new Set<() => void>();
const deviceAppearance = typeof window === 'undefined'
  ? undefined : window.matchMedia?.(DARK_MEDIA_QUERY);

function readPreference(): AppearancePreference {
  if (typeof window === 'undefined') return 'system';

  try {
    return parseAppearance(window.localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return 'system';
  }
}

let selectedAppearance = readPreference();

function getPreference() {
  return selectedAppearance;
}

function getDeviceTheme() {
  return deviceAppearance?.matches ? 'dark' : 'light';
}

function updateDocument() {
  document.documentElement.dataset.weekflowAppearance = getPreference();
}

// Expo's single-page web build uses its own HTML shell.
if (typeof document !== 'undefined') {
  const styleId = 'weekflow-web-appearance';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = webAppearanceStyles;
    document.head.appendChild(style);
  }
  updateDocument();
}

function notifyListeners() {
  listeners.forEach(listener => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key !== APPEARANCE_KEY && event.key !== null) return;
  selectedAppearance = readPreference();
  updateDocument();
  notifyListeners();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage);
    deviceAppearance?.addEventListener('change', notifyListeners);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage);
      deviceAppearance?.removeEventListener('change', notifyListeners);
    }
  };
}

function getSystemPreference() {
  return 'system' as const;
}

function getLightTheme() {
  return 'light' as const;
}

export function setAppearancePreference(preference: AppearancePreference) {
  selectedAppearance = preference;
  try {
    window.localStorage.setItem(APPEARANCE_KEY, preference);
  } catch {
    // Browsers that block storage can still theme the current tab.
  }

  updateDocument();
  notifyListeners();
}

export function useAppearancePreference() {
  return useSyncExternalStore(subscribe, getPreference, getSystemPreference);
}

export function useColorScheme() {
  return useSyncExternalStore(subscribe, () => {
    const preference = getPreference();
    return preference === 'system' ? getDeviceTheme() : preference;
  }, getLightTheme);
}
