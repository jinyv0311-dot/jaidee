'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { MessageSquarePlus, Sparkles, X } from 'lucide-react';
import { cardName } from '@/lib/cardName';
import { getCardArchetype } from '@/lib/archetypes';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import { playSound } from '@/lib/sound';
import type { DrawnCard, Locale } from '@/types';

function CardInspectorModal({
  drawn,
  position,
  showOrientation,
  canPrefillFollowup,
  locale,
  onClose,
}: {
  drawn: DrawnCard;
  position: string;
  showOrientation: boolean;
  canPrefillFollowup: boolean;
  locale: Locale;
  onClose: () => void;
}) {
  const t = getMessages(locale);
  const name = cardName(drawn.card, locale);
  const archetype = getCardArchetype(drawn.card, locale);
  const imgSrc = drawn.card.name_short ? `/cards/${drawn.card.name_short}` : null;
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 14;
    const ry = (px - 0.5) * 14;
    cardRef.current.style.setProperty('--inspect-rx', `${rx.toFixed(2)}deg`);
    cardRef.current.style.setProperty('--inspect-ry', `${ry.toFixed(2)}deg`);
    cardRef.current.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    cardRef.current.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
    cardRef.current.style.setProperty('--glare-alpha', '1');
  };

  const resetTilt = () => {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty('--inspect-rx', '0deg');
    cardRef.current.style.setProperty('--inspect-ry', '0deg');
    cardRef.current.style.setProperty('--glare-alpha', '0');
  };

  const sendToFollowup = () => {
    window.dispatchEvent(
      new CustomEvent('jaidee-prefill-followup', {
        detail: archetype.mirrorQuestion,
      })
    );
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      className="backdrop-fade-in fixed inset-0 flex items-center justify-center p-4 sm:p-6"
      style={{
        zIndex: 9998,
        background: 'rgba(8, 6, 15, 0.78)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
      onClick={onClose}
    >
      <div
        className="card-inspector-modal modal-spring-in relative grid w-full max-w-[680px] gap-6 rounded-2xl p-5 sm:grid-cols-[216px_1fr] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cancel}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 transition-opacity hover:opacity-80"
          style={{
            background: 'var(--color-surface-raised)',
            color: 'var(--color-text-muted)',
            border: '1px solid var(--color-border)',
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>

        {/* 左侧高精全息金箔微倾牌面 */}
        <div className="flex flex-col items-center justify-center">
          <div
            ref={cardRef}
            onPointerMove={onPointerMove}
            onPointerLeave={resetTilt}
            className="card-inspector-art relative h-[356px] w-[206px] select-none rounded-2xl p-1.5"
          >
            {imgSrc ? (
              <div className="relative h-full w-full overflow-hidden rounded-[11px]">
                <Image
                  src={imgSrc}
                  alt={name}
                  fill
                  sizes="240px"
                  className="object-cover"
                  style={{ transform: drawn.reversed ? 'rotate(180deg) scale(1.02)' : 'scale(1.02)' }}
                />
                <span className="card-foil-glare" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-xl font-semibold" style={{ color: 'var(--color-accent)' }}>
                {name}
              </div>
            )}
          </div>
          <span className="mt-2.5 text-[11px] tracking-widest uppercase opacity-65" style={{ color: 'var(--color-text-muted)' }}>
            {drawn.card.name}
          </span>
        </div>

        {/* 右侧原型牌义与觉察之问 */}
        <div className="flex min-w-0 flex-col justify-between gap-4 text-left">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="card-inspector-pill">{archetype.elementBadge}</span>
              {position && <span className="card-inspector-pill subtle">{position}</span>}
            </div>

            <h3 className="mt-2.5 flex flex-wrap items-baseline gap-2.5 font-serif text-2xl font-semibold" style={{ color: 'var(--color-text)' }}>
              <span>{name}</span>
              {showOrientation && (
                <span className="text-sm font-normal" style={{ color: 'var(--color-accent)' }}>
                  · {drawn.reversed ? t.reversed : t.upright}
                </span>
              )}
            </h3>

            <div className="mt-4 flex flex-col gap-3">
              <div className={`card-inspector-block ${!drawn.reversed ? 'is-active' : ''}`}>
                <div className="text-xs font-medium" style={{ color: 'var(--color-accent)' }}>
                  ✦ {locale === 'zh' ? '正位光亮 · 核心能量' : 'พลังงานด้านสว่าง · ความหมายหลัก'}
                </div>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  {archetype.essence}
                </p>
              </div>

              <div className={`card-inspector-block ${drawn.reversed ? 'is-active' : ''}`}>
                <div className="text-xs font-medium" style={{ color: 'var(--color-accent-2)' }}>
                  ☽ {locale === 'zh' ? '逆位提醒 · 内在卡点' : 'มุมสะท้อนภายใน · จุดที่ติดขัด'}
                </div>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  {archetype.shadow}
                </p>
              </div>

              <div className="card-inspector-mirror">
                <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  <Sparkles size={12} aria-hidden="true" />
                  <span>{locale === 'zh' ? '借牌照心 · 觉察一问' : 'คำถามชวนสำรวจใจ'}</span>
                </div>
                <p className="mt-1.5 text-sm italic leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  “{archetype.mirrorQuestion}”
                </p>
              </div>
            </div>
          </div>

          {canPrefillFollowup && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={sendToFollowup}
                className="btn btn-primary text-xs"
                style={{
                  padding: '8px 15px',
                  minHeight: 34,
                  borderRadius: 999,
                  color: '#231b1f',
                  background: 'linear-gradient(112deg, #efd7ad, #d8b27c 88%)',
                }}
              >
                <MessageSquarePlus size={14} aria-hidden="true" />
                <span>{locale === 'zh' ? '带着这个问题继续追问' : 'นำคำถามนี้ไปถามต่อ'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// 单张牌的 3D 翻牌 + 实时金箔微倾光感 + 点击灵境端详
export function FlipCard({
  drawn,
  position,
  delay,
  size = 'md',
  showOrientation = true,
}: {
  drawn: DrawnCard;
  position: string;
  delay: number;
  size?: 'md' | 'sm';
  showOrientation?: boolean;
}) {
  const locale = useSessionStore((s) => s.locale);
  const spreadKey = useSessionStore((s) => s.spreadKey);
  const remainingTurns = useSessionStore((s) => s.remainingTurns);
  const isGenerating = useSessionStore((s) => s.isGenerating);
  const t = getMessages(locale);
  const name = cardName(drawn.card, locale);

  const [flipped, setFlipped] = useState(false);
  const [flipSettled, setFlipSettled] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const springRef = useRef({
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    gx: 50,
    gy: 35,
    tgx: 50,
    tgy: 35,
    active: false,
    raf: 0,
  });

  useEffect(() => {
    let settleId: ReturnType<typeof setTimeout> | null = null;
    const id = setTimeout(() => {
      setFlipped(true);
      playSound('flip');
      settleId = setTimeout(() => setFlipSettled(true), 860);
    }, delay);
    return () => {
      clearTimeout(id);
      if (settleId) clearTimeout(settleId);
    };
  }, [delay]);

  useEffect(() => {
    const spring = springRef.current;
    return () => {
      if (spring.raf) cancelAnimationFrame(spring.raf);
    };
  }, []);

  const dims = size === 'sm' ? { w: 110, h: 188 } : { w: 176, h: 304 };
  const imgSrc = drawn.card.name_short ? `/cards/${drawn.card.name_short}` : null;

  const ensureSpringLoop = () => {
    const s = springRef.current;
    if (s.raf) return;
    const tick = () => {
      const el = sceneRef.current;
      if (!el) {
        s.raf = 0;
        return;
      }
      const ease = s.active ? 0.16 : 0.11;
      s.rx += (s.trx - s.rx) * ease;
      s.ry += (s.try - s.ry) * ease;
      s.gx += (s.tgx - s.gx) * 0.18;
      s.gy += (s.tgy - s.gy) * 0.18;

      el.style.setProperty('--tilt-x', `${s.rx.toFixed(2)}deg`);
      el.style.setProperty('--tilt-y', `${s.ry.toFixed(2)}deg`);
      el.style.setProperty('--glare-x', `${s.gx.toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${s.gy.toFixed(1)}%`);

      const done =
        !s.active &&
        Math.abs(s.rx) < 0.04 &&
        Math.abs(s.ry) < 0.04;
      if (done) {
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
        s.rx = 0;
        s.ry = 0;
        s.raf = 0;
        return;
      }
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!flipSettled || e.pointerType !== 'mouse' || !sceneRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const s = springRef.current;
    s.active = true;
    s.trx = (0.5 - py) * 14;
    s.try = (px - 0.5) * 14;
    s.tgx = px * 100;
    s.tgy = py * 100;
    sceneRef.current.style.setProperty('--glare-alpha', '1');
    ensureSpringLoop();
  };

  const resetPointerTilt = () => {
    const s = springRef.current;
    s.active = false;
    s.trx = 0;
    s.try = 0;
    sceneRef.current?.style.setProperty('--glare-alpha', '0');
    ensureSpringLoop();
  };

  const inspectHint =
    locale === 'zh' ? `点击端详「${name}」牌义` : `แตะเพื่อดูความหมายไพ่ ${name}`;

  return (
    <>
      <div className="result-card flex flex-col items-center">
        {position && (
          <span
            className="result-card-position mb-2 text-xs font-medium"
            style={{ color: 'var(--card-position-color, var(--color-text-muted))' }}
          >
            {position}
          </span>
        )}
        <div
          ref={sceneRef}
          role={flipped ? 'button' : undefined}
          tabIndex={flipped ? 0 : -1}
          aria-label={flipped ? inspectHint : undefined}
          title={flipped ? inspectHint : undefined}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetPointerTilt}
          onClick={() => {
            if (flipped) {
              playSound('spread');
              setInspecting(true);
            }
          }}
          onKeyDown={(e) => {
            if (flipped && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setInspecting(true);
            }
          }}
          className={`flip-scene ${flipped ? 'is-interactive' : ''} ${flipSettled ? 'is-settled' : ''}`}
          style={{
            width: `var(--result-art-width, ${dims.w}px)`,
            height: `var(--result-art-height, ${dims.h}px)`,
          }}
        >
          <div className={`flip-inner ${flipped ? 'flipped' : ''} ${flipped && !flipSettled ? 'flip-airborne' : ''}`}>
            {/* 牌背 */}
            <div className="flip-face back card-back" />
            {/* 牌面 + 揭晓流金扫光 + 实时流光金箔层 */}
            <div
              className="flip-face front card card-glow flex items-center justify-center overflow-hidden"
              style={{
                background: 'var(--result-mat, #241f2d)',
                borderColor: 'var(--result-frame, rgba(224, 168, 106, 0.65))',
                padding: 4,
              }}
            >
              {imgSrc && !imgFailed ? (
                <div className="relative h-full w-full overflow-hidden rounded-[9px]">
                  <Image
                    src={imgSrc}
                    alt={name}
                    fill
                    sizes={size === 'sm' ? '120px' : '200px'}
                    className="object-cover"
                    style={{ transform: drawn.reversed ? 'rotate(180deg) scale(1.02)' : 'scale(1.02)' }}
                    onError={() => setImgFailed(true)}
                  />
                  {flipped && <span className="card-reveal-sweep" aria-hidden="true" />}
                  <span className="card-foil-glare" aria-hidden="true" />
                </div>
              ) : (
                <div className={`flex flex-col items-center px-3 text-center ${drawn.reversed ? 'reversed' : ''}`}>
                  <span
                    className={`font-semibold ${size === 'sm' ? 'text-lg' : 'text-2xl'}`}
                    style={{ color: 'var(--color-accent)' }}
                  >
                    {name}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        {/* 牌名与正逆位标记 */}
        {(flipped || size === 'sm') && (
          <button
            type="button"
            disabled={!flipped}
            onClick={() => flipped && setInspecting(true)}
            className={`result-card-caption mt-2.5 text-xs transition-opacity hover:opacity-80 ${flipped ? 'token-fade cursor-pointer' : 'invisible'}`}
            style={{
              color: 'var(--card-caption-color, var(--color-text))',
              maxWidth: dims.w + 36,
              textAlign: 'center',
            }}
          >
            {showOrientation ? `${name} · ${drawn.reversed ? t.reversed : t.upright}` : `✦ ${name} ✦`}
          </button>
        )}
      </div>

      {inspecting && (
        <CardInspectorModal
          drawn={drawn}
          position={position}
          showOrientation={showOrientation}
          canPrefillFollowup={spreadKey !== 'daily' && remainingTurns > 0 && !isGenerating}
          locale={locale}
          onClose={() => setInspecting(false)}
        />
      )}
    </>
  );
}
