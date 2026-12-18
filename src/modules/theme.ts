import * as React from 'react';

/**
 * Light/dark theme handling.
 *
 * The active theme is expressed as a `dark-mode` class on <html>, which
 * `dark-mode.css` keys off. Until the user picks a theme explicitly we follow
 * the OS `prefers-color-scheme` setting; an explicit choice is persisted to
 * localStorage and synced across tabs.
 *
 * `index.html` contains a tiny inline copy of `resolveTheme` so the class is
 * applied before first paint (no white flash). Keep the two in sync.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'muncoordinated-theme';
export const DARK_MODE_CLASS = 'dark-mode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

type Listener = () => void;
const listeners = new Set<Listener>();

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

export function getStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : null;
  } catch {
    return null;
  }
}

function darkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
}

export function getSystemTheme(): Theme {
  return darkQuery()?.matches ? 'dark' : 'light';
}

export function resolveTheme(): Theme {
  return getStoredTheme() ?? getSystemTheme();
}

let currentTheme: Theme = 'light';

function applyTheme(theme: Theme) {
  currentTheme = theme;
  const root = document.documentElement;
  root.classList.toggle(DARK_MODE_CLASS, theme === 'dark');
  root.style.colorScheme = theme;
  listeners.forEach(listener => listener());
}

export function getTheme(): Theme {
  return currentTheme;
}

export function setTheme(theme: Theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage may be unavailable (e.g. private mode); the choice still applies for this session.
  }
  applyTheme(theme);
}

export function toggleTheme() {
  setTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let initialised = false;

/** Apply the resolved theme and start tracking OS and cross-tab changes. Call once at startup. */
export function initTheme() {
  applyTheme(resolveTheme());

  if (initialised) {
    return;
  }
  initialised = true;

  // Follow the OS setting for as long as the user hasn't made an explicit choice.
  const query = darkQuery();
  const onSystemChange = () => {
    if (!getStoredTheme()) {
      applyTheme(getSystemTheme());
    }
  };
  if (query?.addEventListener) {
    query.addEventListener('change', onSystemChange);
  } else if (query?.addListener) {
    query.addListener(onSystemChange);
  }

  // Keep other open tabs (e.g. a projector display) in sync.
  window.addEventListener('storage', event => {
    if (event.key === THEME_STORAGE_KEY) {
      applyTheme(resolveTheme());
    }
  });
}

export function useTheme(): Theme {
  return React.useSyncExternalStore(subscribe, getTheme, getTheme);
}
