'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { ArrowUpRight, Sparkles, Flame } from 'lucide-react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import { getLunarSnapshot, buildMoonPhasePath } from '@/lib/lunar';
import { MOODS } from '@/lib/moods';
import { HomeSpreadMenu } from './HomeSpreadMenu';
import { detectCrisis } from '@/lib/crisis';
import type { SpreadChoice } from '@/types';
import '@/app/home-controls.css';

const MAX = 500;
const EXIT_MS = 350;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const noopSubscribe = () => () => {};

export function HomeEntry() {
  const ventText = useSessionStore((s) => s.ventText);
  const [text, setText] = useState(ventText);
  const [spreadChoice, setSpreadChoice] = useState<SpreadChoice>('auto');
  const submitVent = useSessionStore((s) => s.submitVent);
  const openDaily = useSessionStore((s) => s.openDaily);
  const tone = useSessionStore((s) => s.tone);
  const setTone = useSessionStore((s) => s.setTone);
  const mood = useSessionStore((s) => s.mood);
  const setMood = useSessionStore((s) => s.setMood);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);
  const [leaving, setLeaving] = useState(false);
  const departing = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef<HTMLSpanElement>(null);
  const ready = Boolean(text.trim());

  // 实时天文月相快照（useSyncExternalStore 零级联重渲染水合对齐）
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  useEffect(
    () => () => {
      if (pending.current !== null) clearTimeout(pending.current);
    },
    []
  );

  const lunar = useMemo(
    () => (mounted ? getLunarSnapshot(locale) : null),
    [locale, mounted]
  );
  const moonPath = useMemo(
    () => (lunar ? buildMoonPhasePath(lunar.cycle, 7.5) : ''),
    [lunar]
  );

  const warmth = Math.min(1, text.trim().length / 110);

  const depart = (daily = false) => {
    if (departing.current || (!daily && !ready)) return;
    departing.current = true;
    const proceed = () => (daily ? openDaily() : submitVent(text, spreadChoice));
    if ((!daily && detectCrisis(text)) || reducedMotion()) {
      proceed();
      return;
    }
    setLeaving(true);
    pending.current = setTimeout(proceed, EXIT_MS);
  };

  const insertExample = (example: string, button: HTMLButtonElement) => {
    setText(example);
    if (reducedMotion()) return;
    button
      .getAnimations()
      .filter((a) => a.id === 'home-example-bounce')
      .forEach((a) => a.cancel());
    button.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(.96)' },
        { transform: 'scale(1.045)' },
        { transform: 'scale(1)' },
      ],
      { id: 'home-example-bounce', duration: 270, easing: 'ease-out' }
    );
    pulse.current?.getAnimations().forEach((a) => a.cancel());
    pulse.current?.animate(
      [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0 }],
      { id: 'home-field-pulse', duration: 420, easing: 'ease-out' }
    );
  };

  return (
    <div className="home-panel w-full" data-leaving={leaving} inert={leaving}>
      <div className="home-stage home-lunar-crest" title={lunar?.whisper}>
        <span className="home-lunar-pill">
          <i aria-hidden="true">✧</i>
          <svg
            width="18"
            height="18"
            viewBox="-10 -10 20 20"
            className="home-lunar-disc"
            aria-hidden="true"
          >
            <circle r="7.5" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.42" />
            {moonPath && <path d={moonPath} fill="currentColor" opacity="0.9" />}
          </svg>
          {lunar && <span className="home-lunar-name">{lunar.name}</span>}
          <i aria-hidden="true">✧</i>
        </span>
        {lunar && <p className="home-lunar-whisper">{lunar.whisper}</p>}
      </div>

      <h1 className="home-stage">{t.tagline}</h1>

      <form
        id="home-reading-start"
        className="home-stage home-crystal"
        style={{ '--vent-warmth': warmth.toFixed(3) } as CSSProperties}
        onSubmit={(e) => {
          e.preventDefault();
          const source = (e.nativeEvent as SubmitEvent).submitter;
          depart(source?.getAttribute('value') === 'daily');
        }}
      >
        <textarea
          className="home-prompt"
          rows={3}
          maxLength={MAX}
          aria-label={t.inputPlaceholder}
          placeholder={t.inputPlaceholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              (e.metaKey || e.ctrlKey) &&
              e.key === 'Enter' &&
              !e.nativeEvent.isComposing &&
              e.nativeEvent.keyCode !== 229
            ) {
              e.preventDefault();
              depart();
            }
          }}
        />
        <div className="home-toolbar">
          <div className="home-toolbar-prefs">
            <HomeSpreadMenu value={spreadChoice} onChange={setSpreadChoice} locale={locale} />
            <button
              type="button"
              className="home-tone-toggle"
              data-tone={tone}
              onClick={() => setTone(tone === 'gentle' ? 'blunt' : 'gentle')}
              title={tone === 'gentle' ? t.toneGentleHint : t.toneBluntHint}
              aria-label={tone === 'gentle' ? t.toneGentleHint : t.toneBluntHint}
            >
              {tone === 'gentle' ? (
                <Sparkles size={12} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Flame size={12} strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{tone === 'gentle' ? t.toneGentle : t.toneBlunt}</span>
            </button>
          </div>
          <div className="home-toolbar-actions">
            <span className="home-count">{t.charCount(text.length, MAX)}</span>
            <button type="submit" className="home-submit" disabled={!ready}>
              <span>{t.submit}</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <span className="home-input-pulse" ref={pulse} aria-hidden="true" />
      </form>

      <div
        className="home-stage home-mood-row"
        role="group"
        aria-label={locale === 'zh' ? '此刻情绪气象（可选）' : 'ความรู้สึกตอนนี้ (ไม่บังคับ)'}
      >
        <span className="home-mood-caption">
          {locale === 'zh' ? '此刻心情' : 'ตอนนี้รู้สึก'}
        </span>
        {MOODS.map((m) => {
          const active = mood === m.key;
          return (
            <button
              key={m.key}
              type="button"
              className="home-mood-pill"
              aria-pressed={active}
              onClick={() => setMood(active ? null : m.key)}
            >
              <span aria-hidden="true">{m.glyph}</span>
              <span>{m.label[locale]}</span>
            </button>
          );
        })}
      </div>

      <div
        className="home-stage home-examples"
        role="group"
        aria-label={locale === 'zh' ? '从一句话开始' : 'เริ่มจากความรู้สึก'}
      >
        {t.examples.map((ex) => (
          <button
            key={ex}
            type="button"
            className="home-example"
            data-current={text === ex}
            onClick={(e) => insertExample(ex, e.currentTarget)}
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
