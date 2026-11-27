'use client';

import { useEffect } from 'react';
import { ChevronLeft, House, SunMoon } from 'lucide-react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import { LocaleSwitcher } from './LocaleSwitcher';
import { ThemeToggle } from './ThemeToggle';
import { SoundToggle } from './SoundToggle';
import { JournalTrigger } from './JournalDrawer';
import { HomeEntry } from './HomeEntry';
import { CrisisCard } from './CrisisCard';
import { ShuffleDeck } from './ShuffleDeck';
import { SpreadResult } from './SpreadResult';
import { GalaxyBackground } from './GalaxyBackground';
import { DrawSky } from './DrawSky';
import '@/app/reading-room.css';
import '@/app/home-layout.css';

// 单页全流程编排（对话先行）：home → (crisis | picking) → revealing/reading
// home：对话框主体 + 今日运势小入口；主路倾诉→picking，副路今日运势→直接 picking
export function HomeView() {
  const step = useSessionStore((s) => s.step);
  const spreadKey = useSessionStore((s) => s.spreadKey);
  const locale = useSessionStore((s) => s.locale);
  const hydratePrefs = useSessionStore((s) => s.hydratePrefs);
  const backToHome = useSessionStore((s) => s.backToHome);
  const reset = useSessionStore((s) => s.reset);
  const t = getMessages(locale);
  const isResultStep = step === 'revealing' || step === 'reading';
  const inReadingRoom = isResultStep && spreadKey !== 'daily';
  const inDailyRoom = isResultStep && spreadKey === 'daily';
  // Keep the celestial sky mounted seamlessly across home, deck draw, daily card, and reading room.
  const sky = step === 'home' ? 'home' : step === 'picking' ? 'draw' : isResultStep ? 'reading' : null;

  useEffect(() => {
    hydratePrefs();
  }, [hydratePrefs]);

  return (
    <>
      {sky ? <DrawSky variant={sky} /> : <GalaxyBackground showDial={false} />}
      <main
        data-step={step}
        className={`app-shell ${inReadingRoom ? 'reading-room' : ''} ${inDailyRoom ? 'daily-room' : ''} mx-auto flex w-full flex-1 flex-col px-5 py-5 sm:px-6 sm:py-6 ${
          inReadingRoom ? 'max-w-[1220px]' : 'max-w-[720px]'
        }`}
      >
        <nav className="nav mb-8">
          <div className="flex items-center gap-2">
            {step === 'picking' ? (
              <button
                type="button"
                onClick={backToHome}
                className="nav-item inline-flex items-center gap-1 text-sm transition-colors"
                aria-label={t.back}
                title={t.back}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                <span>{t.back}</span>
              </button>
            ) : step !== 'home' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={reset}
                  className="brand-mark text-lg font-semibold transition-opacity hover:opacity-85"
                  title={t.backHome}
                >
                  {t.appName}
                </button>
                <span aria-hidden="true" style={{ color: 'var(--color-text-faint)' }}>·</span>
                <button
                  type="button"
                  onClick={reset}
                  className="nav-item inline-flex items-center gap-1.5 text-xs sm:text-sm transition-colors"
                  style={{ color: 'var(--color-text-muted)' }}
                  aria-label={t.backHome}
                >
                  <House size={14} aria-hidden="true" />
                  <span>{t.backHome}</span>
                </button>
              </div>
            ) : (
              <span className="brand-mark text-lg font-semibold">
                {t.appName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            {step === 'home' && (
              <button type="submit" form="home-reading-start" name="action" value="daily"
                className="home-nav-daily" aria-label={t.dailyEntry} title={t.dailyEntryHint}>
                <SunMoon size={15} aria-hidden="true" /><span>{t.dailyEntry}</span>
              </button>
            )}
            <JournalTrigger />
            <SoundToggle />
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
        </nav>

        <section
          className={`flex flex-1 flex-col items-center gap-6 text-center ${
            step === 'revealing' || step === 'reading' ? 'justify-start' : 'justify-center'
          }`}
        >
          {step === 'home' && <HomeEntry />}
          {step === 'crisis' && <CrisisCard />}
          {step === 'picking' && <ShuffleDeck />}
          {(step === 'revealing' || step === 'reading') && <SpreadResult />}
        </section>
      </main>
    </>
  );
}
