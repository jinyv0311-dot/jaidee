'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { BookHeart, Flame, Lock, Trash2, X } from 'lucide-react';
import {
  clearJournalEntries,
  deleteJournalEntry,
  getJournalEntries,
  getServerJournalSnapshot,
  subscribeJournal,
  type JournalEntry,
} from '@/lib/journal';
import { buildMoonPhasePath, getLunarSnapshot } from '@/lib/lunar';
import { getMoodDef } from '@/lib/moods';
import { cardName } from '@/lib/cardName';
import { getSpread } from '@/lib/spreads';
import { useSessionStore } from '@/stores/sessionStore';
import type { Locale } from '@/types';

type ElementKey = 'major' | 'cups' | 'wands' | 'swords' | 'pentacles';

const ELEMENT_META: Record<
  ElementKey,
  { color: string; label: Record<Locale, string>; insight: Record<Locale, string> }
> = {
  major: {
    color: '#B598DF',
    label: { zh: '大牌', th: 'เมเจอร์' },
    insight: {
      zh: '近期大阿尔卡那频繁出现，你正处在一场重要的内在成长转折期。',
      th: 'ช่วงนี้ไพ่เมเจอร์ออกบ่อย คุณกำลังอยู่ในช่วงจุดเปลี่ยนสำคัญของการเติบโตภายใน',
    },
  },
  cups: {
    color: '#79A5D8',
    label: { zh: '水·圣杯', th: 'น้ำ·ถ้วย' },
    insight: {
      zh: '水元素占比最高，你的情感天线近期格外敏锐，记得温柔照顾内心感受。',
      th: 'ธาตุน้ำโดดเด่นที่สุด หัวใจและความรู้สึกของคุณช่วงนี้ละเอียดอ่อนเป็นพิเศษ',
    },
  },
  wands: {
    color: '#DF9568',
    label: { zh: '火·权杖', th: 'ไฟ·ไม้เท้า' },
    insight: {
      zh: '火元素能量充沛，心里藏着一股渴望破局与行动的热忱。',
      th: 'พลังธาตุไฟชัดเจน ข้างในของคุณกำลังมีแรงผลักดันอยากเริ่มลงมือทำสิ่งใหม่',
    },
  },
  swords: {
    color: '#88BFD2',
    label: { zh: '风·宝剑', th: 'ลม·ดาบ' },
    insight: {
      zh: '风元素偏多，最近思绪运转很快，适合慢下来给大脑留一点留白。',
      th: 'ธาตุลมเด่น ช่วงนี้ความคิดวิ่งค่อนข้างเร็ว ลองพักหายใจให้หัวโล่งขึ้นอีกนิดนะ',
    },
  },
  pentacles: {
    color: '#82B590',
    label: { zh: '土·星币', th: 'ดิน·เหรียญ' },
    insight: {
      zh: '土元素稳稳扎根，你正在一步步把生活、工作与安全感落到实处。',
      th: 'ธาตุดินมั่นคง คุณกำลังค่อยๆ วางรากฐานชีวิตและการงานให้จับต้องได้จริง',
    },
  },
};

function computeStats(entries: JournalEntry[]) {
  const uniqueDays = Array.from(new Set(entries.map((e) => e.createdAt.slice(0, 10)))).sort(
    (a, b) => (a < b ? 1 : -1)
  );
  // 计算从最近活跃日起算的连续陪伴天数
  let streak = uniqueDays.length > 0 ? 1 : 0;
  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${uniqueDays[i]}T00:00:00Z`).getTime();
    if (prev - curr <= 86_400_000 * 1.5) streak += 1;
    else break;
  }

  const counts: Record<ElementKey, number> = {
    major: 0,
    cups: 0,
    wands: 0,
    swords: 0,
    pentacles: 0,
  };
  let totalCards = 0;

  entries.slice(0, 12).forEach((entry) => {
    entry.drawn.forEach(({ card }) => {
      totalCards += 1;
      const prefix = card.id[0];
      if (prefix === 'm') counts.major += 1;
      else if (prefix === 'c') counts.cups += 1;
      else if (prefix === 'w') counts.wands += 1;
      else if (prefix === 's') counts.swords += 1;
      else if (prefix === 'p') counts.pentacles += 1;
    });
  });

  const sorted = (Object.keys(counts) as ElementKey[])
    .filter((k) => counts[k] > 0)
    .sort((a, b) => counts[b] - counts[a]);

  return {
    totalDays: uniqueDays.length,
    streak,
    totalCards,
    counts,
    dominant: sorted[0] ?? null,
    activeElements: sorted,
  };
}

function formatTimestamp(iso: string, locale: Locale): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(locale === 'th' ? 'th-TH' : 'zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function JournalTrigger() {
  const entries = useSyncExternalStore(
    subscribeJournal,
    getJournalEntries,
    getServerJournalSnapshot
  );
  const locale = useSessionStore((s) => s.locale);
  const restoreJournalEntry = useSessionStore((s) => s.restoreJournalEntry);
  const [open, setOpen] = useState(false);

  const stats = useMemo(() => computeStats(entries), [entries]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const titleText = locale === 'zh' ? '心绪星图手账' : 'บันทึกไพ่ของฉัน';
  const privacyText =
    locale === 'zh'
      ? '仅保存在你的本机浏览器中，绝不上传服务器'
      : 'บันทึกไว้ในเบราว์เซอร์ของคุณเท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์';

  const onSelect = (entry: JournalEntry) => {
    restoreJournalEntry(entry);
    setOpen(false);
  };

  const drawer =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={titleText}
            className="backdrop-fade-in fixed inset-0 flex justify-end"
            style={{
              zIndex: 9997,
              background: 'rgba(8, 6, 15, 0.68)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
            onClick={() => setOpen(false)}
          >
            <aside
              className="drawer-slide-in flex h-full w-full max-w-[410px] flex-col"
              style={{
                background: 'color-mix(in srgb, var(--color-surface) 96%, #13101d)',
                borderLeft: '1px solid rgba(224, 168, 106, 0.30)',
                boxShadow: '-20px 0 60px rgba(0, 0, 0, 0.45)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 抽屉顶栏 */}
              <header
                className="flex items-center justify-between px-5 py-4"
                style={{ borderBottom: '1px solid var(--color-border)' }}
              >
                <div className="flex items-center gap-2">
                  <BookHeart size={18} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
                  <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--color-text)' }}>
                    {titleText}
                  </h2>
                  {entries.length > 0 && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px]"
                      style={{
                        background: 'var(--color-accent-soft)',
                        color: 'var(--color-accent)',
                      }}
                    >
                      {entries.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => clearJournalEntries()}
                      className="rounded-full px-2.5 py-1 text-xs transition-opacity hover:opacity-80"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {locale === 'zh' ? '清空' : 'ล้างทั้งหมด'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={locale === 'zh' ? '关闭' : 'ปิด'}
                    className="rounded-full p-1.5 transition-opacity hover:opacity-80"
                    style={{
                      background: 'var(--color-surface-raised)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* 隐私承诺横幅 */}
              <div
                className="flex items-center gap-2 px-5 py-2.5 text-xs"
                style={{
                  background: 'color-mix(in srgb, var(--color-accent) 7%, transparent)',
                  borderBottom: '1px solid var(--color-border)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <Lock size={12} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
                <span>{privacyText}</span>
              </div>

              {/* 手账内容区 */}
              <div className="flex-1 overflow-y-auto px-4 py-4">
                {entries.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <span className="text-2xl opacity-55" style={{ color: 'var(--color-accent)' }}>
                      ✦
                    </span>
                    <p className="mt-3 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                      {locale === 'zh'
                        ? '还没有留下手账记录。每次抽完牌后的回应都会安静保存在这里。'
                        : 'ยังไม่มีบันทึก ทุกครั้งที่เปิดไพ่เสร็จ คำอ่านจะถูกเก็บไว้อย่างปลอดภัยที่นี่'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {/* 个人能量星图与陪伴天数仪表盘 */}
                    {stats.totalCards > 0 && stats.dominant && (
                      <section
                        className="rounded-xl p-3.5 text-left"
                        style={{
                          background:
                            'linear-gradient(145deg, color-mix(in srgb, var(--color-accent) 10%, var(--color-surface-raised)), color-mix(in srgb, var(--color-surface-raised) 86%, transparent))',
                          border: '1px solid color-mix(in srgb, var(--color-accent) 30%, var(--color-border))',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium" style={{ color: 'var(--color-text)' }}>
                            {locale === 'zh' ? '✦ 近期元素能量星图' : '✦ พลังงานธาตุช่วงนี้'}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]"
                            style={{
                              background: 'var(--color-accent-soft)',
                              color: 'var(--color-accent)',
                            }}
                          >
                            <Flame size={11} aria-hidden="true" />
                            <span>
                              {locale === 'zh'
                                ? `已陪伴 ${stats.totalDays} 天`
                                : `อยู่ด้วยกัน ${stats.totalDays} วัน`}
                            </span>
                          </span>
                        </div>

                        {/* 五元素堆叠进度条 */}
                        <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-black/20">
                          {stats.activeElements.map((key) => {
                            const pct = (stats.counts[key] / stats.totalCards) * 100;
                            return (
                              <div
                                key={key}
                                style={{
                                  width: `${pct}%`,
                                  background: ELEMENT_META[key].color,
                                }}
                                title={`${ELEMENT_META[key].label[locale]} ${Math.round(pct)}%`}
                              />
                            );
                          })}
                        </div>

                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                          {stats.activeElements.map((key) => (
                            <span key={key} className="inline-flex items-center gap-1">
                              <i
                                className="inline-block h-1.5 w-1.5 rounded-full"
                                style={{ background: ELEMENT_META[key].color }}
                              />
                              <span>
                                {ELEMENT_META[key].label[locale]} {Math.round((stats.counts[key] / stats.totalCards) * 100)}%
                              </span>
                            </span>
                          ))}
                        </div>

                        <p
                          className="mt-2.5 text-xs leading-relaxed"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {ELEMENT_META[stats.dominant].insight[locale]}
                        </p>
                      </section>
                    )}

                    <ul className="flex flex-col gap-3">
                      {entries.map((entry) => {
                        const entryDate = new Date(entry.createdAt);
                        const lunar = getLunarSnapshot(locale, entryDate);
                        const moonPath = buildMoonPhasePath(lunar.cycle, 6);
                        const spreadLabel = getSpread(entry.spreadKey).name[locale];
                        const moodDef = getMoodDef(entry.mood);

                        return (
                          <li
                            key={entry.id}
                            className="group relative rounded-xl p-3.5 text-left transition-colors"
                            style={{
                              background: 'color-mix(in srgb, var(--color-surface-raised) 72%, transparent)',
                              border: '1px solid var(--color-border)',
                            }}
                          >
                            <div
                              className="flex items-center justify-between gap-2 text-[11px]"
                              style={{ color: 'var(--color-text-muted)' }}
                            >
                              <span className="inline-flex flex-wrap items-center gap-1.5">
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="-8 -8 16 16"
                                  style={{ color: 'var(--color-accent)' }}
                                  aria-hidden="true"
                                >
                                  <circle
                                    r="6"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="0.9"
                                    opacity="0.45"
                                  />
                                  {moonPath && <path d={moonPath} fill="currentColor" />}
                                </svg>
                                <span>{formatTimestamp(entry.createdAt, locale)}</span>
                                <span>·</span>
                                <span style={{ color: 'var(--color-accent)' }}>{spreadLabel}</span>
                                {moodDef && (
                                  <span
                                    className="rounded-full px-1.5 py-0.2 text-[10px]"
                                    style={{
                                      border: '1px solid var(--color-border-strong)',
                                      color: 'var(--color-text-muted)',
                                    }}
                                  >
                                    {moodDef.glyph} {moodDef.label[locale]}
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteJournalEntry(entry.id)}
                                aria-label={locale === 'zh' ? '删除此条' : 'ลบรายการนี้'}
                                className="rounded p-1 opacity-55 transition-opacity hover:opacity-100"
                                style={{ color: 'var(--color-text-muted)' }}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            </div>

                            {entry.question && (
                              <p
                                className="mt-1.5 line-clamp-1 text-sm font-medium"
                                style={{ color: 'var(--color-text)' }}
                              >
                                {entry.question}
                              </p>
                            )}

                            {/* 缩略牌面胶片条 */}
                            <div className="mt-2.5 flex items-center gap-2.5">
                              <div className="flex shrink-0 items-center gap-1.5">
                                {entry.drawn.map((d, i) => (
                                  <div
                                    key={i}
                                    className="relative h-12 w-7 overflow-hidden rounded-[4px]"
                                    style={{
                                      border: '1px solid rgba(224, 168, 106, 0.55)',
                                      background: '#1c1826',
                                    }}
                                    title={cardName(d.card, locale)}
                                  >
                                    {d.card.name_short && (
                                      <Image
                                        src={`/cards/${d.card.name_short}`}
                                        alt={cardName(d.card, locale)}
                                        fill
                                        sizes="32px"
                                        className="object-cover"
                                        style={{ transform: d.reversed ? 'rotate(180deg)' : 'none' }}
                                      />
                                    )}
                                  </div>
                                ))}
                              </div>
                              <p
                                className="line-clamp-2 min-w-0 flex-1 text-xs leading-relaxed"
                                style={{ color: 'var(--color-text-muted)' }}
                              >
                                {entry.responseText}
                              </p>
                            </div>

                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="truncate text-[11px]" style={{ color: 'var(--color-text-faint)' }}>
                                {entry.drawn.map((d) => cardName(d.card, locale)).join(' · ')}
                              </span>
                              <button
                                type="button"
                                onClick={() => onSelect(entry)}
                                className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-90"
                                style={{
                                  color: 'var(--color-accent)',
                                  background: 'color-mix(in srgb, var(--color-accent) 12%, transparent)',
                                  border: '1px solid color-mix(in srgb, var(--color-accent) 30%, transparent)',
                                }}
                              >
                                {locale === 'zh' ? '重温牌面' : 'เปิดดู'}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="nav-item relative inline-flex items-center gap-1 transition-colors"
        aria-label={titleText}
        title={titleText}
        style={{ color: 'var(--color-text-muted)' }}
      >
        <BookHeart size={17} aria-hidden="true" />
        {entries.length > 0 && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: 'var(--color-accent)' }}
          />
        )}
      </button>
      {drawer}
    </>
  );
}
