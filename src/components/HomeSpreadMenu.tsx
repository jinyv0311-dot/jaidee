'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { getMessages } from '@/lib/i18n';
import { SPREADS } from '@/lib/spreads';
import type { Locale, SpreadChoice } from '@/types';
import '@/app/home-spread-menu.css';

const choices: SpreadChoice[] = ['auto', 'free', 'love', 'choice', 'trinity', 'arrow'];

export function HomeSpreadMenu({ value, onChange, locale }: {
  value: SpreadChoice; onChange: (value: SpreadChoice) => void; locale: Locale;
}) {
  const t = getMessages(locale);
  const label = (choice: SpreadChoice) => choice === 'auto' ? t.spreadAuto : SPREADS[choice].name[locale];
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const initial = useRef(0);

  const show = (index = choices.indexOf(value)) => { initial.current = index; setOpen(true); };
  const closeToTrigger = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };

  useLayoutEffect(() => {
    if (!open || !trigger.current || !list.current) return;
    const button = trigger.current;
    const popup = list.current;
    const place = () => {
      const rect = button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const height = viewport?.height ?? window.innerHeight;
      const below = top + height - rect.bottom - 16;
      const above = rect.top - top - 16;
      const up = below < popup.scrollHeight && above > below;
      popup.dataset.side = up ? 'top' : 'bottom';
      popup.style.maxHeight = `${Math.max(44, up ? above : below)}px`;
    };
    place();
    items.current[initial.current]?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const navigate = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key === 'Tab') { closeToTrigger(); return; } // Keep normal forward / reverse tab order.
    if (e.key === 'Escape') { e.preventDefault(); closeToTrigger(); return; }
    const n = choices.length;
    const next = { ArrowDown: (index + 1) % n, ArrowUp: (index + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next !== undefined) { e.preventDefault(); items.current[next]?.focus(); }
  };

  return (
    <div className="home-spread-menu" ref={root}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" className="home-spread-trigger" ref={trigger}
        aria-haspopup="menu" aria-controls={open ? id : undefined} aria-expanded={open}
        onClick={() => { if (open) setOpen(false); else show(); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); show(e.key === 'ArrowDown' ? 0 : choices.length - 1);
          }
        }}>
        <span className="home-spread-star" aria-hidden="true">✦</span>
        <span className="home-spread-current">{label(value)}</span>
        <ChevronDown size={12} strokeWidth={1.6} aria-hidden="true" />
      </button>
      {open && <div id={id} ref={list} className="home-spread-options" role="menu" aria-label={t.chooseSpread}>
        {choices.map((choice, i) => (
          <button key={choice} ref={node => { items.current[i] = node; }} type="button"
            role="menuitemradio" tabIndex={-1} aria-checked={choice === value}
            onKeyDown={e => navigate(e, i)}
            onClick={() => { onChange(choice); closeToTrigger(); }}>
            <span>{label(choice)}</span>
            {choice === value && <Check size={14} strokeWidth={1.7} aria-hidden="true" />}
          </button>
        ))}
      </div>}
    </div>
  );
}
