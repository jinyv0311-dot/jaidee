'use client';

import { useEffect } from 'react';
import { useSessionStore } from '@/stores/sessionStore';
import type { Locale } from '@/types';

export function LocaleSwitcher() {
  const locale = useSessionStore((s) => s.locale);
  const setLocale = useSessionStore((s) => s.setLocale);

  // 同步 <html lang>，保证字体/排版按语言走
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const options: { value: Locale; label: string }[] = [
    { value: 'th', label: 'ไทย' },
    { value: 'zh', label: '中文' },
  ];

  return (
    <div className="flex items-center gap-2 text-sm">
      {options.map((o, i) => (
        <span key={o.value} className="flex items-center gap-2">
          <button
            onClick={() => setLocale(o.value)}
            className="nav-item transition-colors"
            style={{ color: locale === o.value ? 'var(--color-text)' : 'var(--color-text-muted)' }}
            aria-pressed={locale === o.value}
          >
            {o.label}
          </button>
          {i === 0 && <span style={{ color: 'var(--color-text-faint)' }}>·</span>}
        </span>
      ))}
    </div>
  );
}
