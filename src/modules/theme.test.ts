import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

type ChangeListener = () => void;

// jsdom has no matchMedia, so provide a controllable stand-in for prefers-color-scheme.
function mockSystemTheme(initiallyDark: boolean) {
  const listeners: ChangeListener[] = [];
  const query = {
    matches: initiallyDark,
    addEventListener: (_: string, listener: ChangeListener) => listeners.push(listener),
  };
  window.matchMedia = vi.fn().mockReturnValue(query);

  return (dark: boolean) => {
    query.matches = dark;
    listeners.forEach(listener => listener());
  };
}

// theme.ts keeps module-level state, so load a fresh copy for each test.
async function loadTheme() {
  vi.resetModules();
  return import('./theme');
}

const isDark = () => document.documentElement.classList.contains('dark-mode');

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follows the OS preference when nothing is stored', async () => {
    mockSystemTheme(true);
    const theme = await loadTheme();

    theme.initTheme();

    expect(theme.getTheme()).toBe('dark');
    expect(isDark()).toBe(true);
  });

  it('prefers a stored choice over the OS preference', async () => {
    mockSystemTheme(true);
    localStorage.setItem('muncoordinated-theme', 'light');
    const theme = await loadTheme();

    theme.initTheme();

    expect(theme.getTheme()).toBe('light');
    expect(isDark()).toBe(false);
  });

  it('ignores invalid stored values', async () => {
    mockSystemTheme(false);
    localStorage.setItem('muncoordinated-theme', 'purple');
    const theme = await loadTheme();

    theme.initTheme();

    expect(theme.getTheme()).toBe('light');
  });

  it('toggles, applies and persists the theme', async () => {
    mockSystemTheme(false);
    const theme = await loadTheme();
    theme.initTheme();

    theme.toggleTheme();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem('muncoordinated-theme')).toBe('dark');

    theme.toggleTheme();
    expect(isDark()).toBe(false);
    expect(localStorage.getItem('muncoordinated-theme')).toBe('light');
  });

  it('tracks OS changes only until the user picks a theme', async () => {
    const setSystemDark = mockSystemTheme(false);
    const theme = await loadTheme();
    theme.initTheme();

    setSystemDark(true);
    expect(isDark()).toBe(true);

    theme.setTheme('light');
    setSystemDark(false);
    setSystemDark(true);
    expect(isDark()).toBe(false);
  });
});
