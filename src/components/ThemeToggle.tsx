'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const key = 'jaidee_theme';
const themeChange = 'jaidee-theme-change';

function preferredTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Private browsing may disallow storage. */ }
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function subscribe(listener: () => void) {
  window.addEventListener(themeChange, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(themeChange, listener);
    window.removeEventListener('storage', listener);
  };
}

export function ThemeToggle() {
  // Use the same icon as the server until hydration finishes, then restore
  // the saved theme without replacing the page or losing the reading.
  const theme = useSyncExternalStore(subscribe, preferredTheme, () => 'dark' as const);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(key, next);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(themeChange));
  };

  return (
    <button
      onClick={toggle}
      className="nav-item transition-colors"
      aria-label={theme === 'dark' ? 'switch to light' : 'switch to dark'}
      style={{ color: 'var(--color-text-muted)' }}
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
