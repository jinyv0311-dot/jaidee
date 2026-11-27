'use client';

import { useEffect, useState } from 'react';
import { useSessionStore } from '@/stores/sessionStore';
import { FlipCard } from './FlipCard';
import { getSpread, positionLabel } from '@/lib/spreads';
import { getTodayLuckyColor } from '@/lib/luckyColor';
import { ReadingResponse } from './ReadingResponse';
import { getMessages } from '@/lib/i18n';
import type { DrawnCard } from '@/types';
import '@/app/reading-cards.css';

// 第4步 背景染色：按抽到的牌花色给整屏泛一层氛围光（非从图取色，按花色映射，零依赖）。
// 大阿尔卡那走主强调色；四花色各一色调。
function tintFor(drawn: DrawnCard[]): string {
  const suit = drawn[0]?.card.suit?.toLowerCase() ?? null;
  switch (suit) {
    case 'cups':
      return 'rgba(120, 150, 220, 0.45)'; // 杯·水·情感 暖蓝
    case 'swords':
      return 'rgba(150, 200, 230, 0.40)'; // 剑·风·思绪 冷蓝
    case 'wands':
      return 'rgba(224, 140, 90, 0.42)'; // 杖·火·行动 橙红
    case 'pentacles':
      return 'rgba(150, 190, 130, 0.40)'; // 币·土·现实 绿金
    default:
      return 'rgba(155, 139, 212, 0.42)'; // 大阿尔卡那 紫金
  }
}

// 展示抽中的牌（单张大牌 / 多张一排小牌，错位翻开）+ 解读
export function SpreadResult() {
  const drawn = useSessionStore((s) => s.drawn);
  const multi = drawn.length > 1;
  const spreadKey = useSessionStore((s) => s.spreadKey);
  const ventText = useSessionStore((s) => s.ventText);
  const readingHistory = useSessionStore((s) => s.readingHistory);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);
  const [tintOn, setTintOn] = useState(false);
  const currentReadingKey = `${ventText}|${drawn
    .map((item) => `${item.card.id}${item.reversed ? 'R' : ''}`)
    .join('-')}`;
  const currentHistoryIndex = readingHistory.findIndex((item) => item.id === currentReadingKey);
  const activeRound = currentHistoryIndex >= 0 ? currentHistoryIndex + 1 : readingHistory.length + 1;
  const previousReadings = readingHistory.filter((item) => item.id !== currentReadingKey);

  // 翻牌动画铺完后再点亮背景染色（最后一张约 300 + (n-1)*550 + 700 翻转）
  useEffect(() => {
    const last = 300 + Math.max(0, drawn.length - 1) * 550 + 700;
    const id = setTimeout(() => setTintOn(true), last);
    return () => clearTimeout(id);
  }, [drawn.length]);

  const isDaily = spreadKey === 'daily';
  const todayLabel = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const lucky = isDaily ? getTodayLuckyColor(locale) : null;

  return (
    <div
      className={`spread-result w-full fade-in-up ${multi ? 'is-multi' : 'is-single'} ${
        isDaily ? 'is-daily' : 'is-conversation'
      }`}
    >
      <aside className="reading-visual">
        {!isDaily ? (
          <>
            <div className="topic-context">
              <span>{t.sameTopicRound(activeRound)}</span>
              <h1 className="reading-question">{ventText}</h1>
              {previousReadings.length > 0 && (
                <details>
                  <summary>{t.previousQuestions}</summary>
                  <ol>
                    {previousReadings.map((item) => (
                      <li key={item.id}>{item.question}</li>
                    ))}
                  </ol>
                </details>
              )}
              <div className="reading-constellation-rule" aria-hidden="true"><i /></div>
            </div>
            {spreadKey && <h2 className="text-center text-sm font-medium">{spreadKey === 'free'
              ? (locale === 'zh' ? '自由三牌 · 整体解读' : 'ไพ่สามใบ · อ่านภาพรวม')
              : getSpread(spreadKey).name[locale]}</h2>}
          </>
        ) : (
          <div className="daily-header">
            <span className="daily-kicker">{todayLabel}</span>
            <h1 className="daily-title">{getSpread('daily').name[locale]}</h1>
            {lucky && (
              <span className="daily-lucky-pill" title={lucky.blessing}>
                <i className="daily-lucky-dot" style={{ background: lucky.hex }} aria-hidden="true" />
                <span>
                  {locale === 'zh'
                    ? `今日幸运色 · ${lucky.colorName}`
                    : `สีมงคล${lucky.dayName} · ${lucky.colorName}`}
                </span>
              </span>
            )}
            <div className="reading-constellation-rule" aria-hidden="true"><i /></div>
          </div>
        )}
        <div className={`spread-result-cards flex flex-wrap items-start justify-center ${multi ? 'gap-4 sm:gap-6' : ''}`}>
          <div
            className={`bg-tint ${tintOn ? 'on' : ''}`}
            style={{ ['--tint' as string]: tintFor(drawn) } as React.CSSProperties}
          />
          {drawn.map((d, i) => (
            <FlipCard
              key={currentReadingKey + i}
              drawn={d}
              position={
                isDaily
                  ? ''
                  : (spreadKey && positionLabel(spreadKey, i, locale)) ||
                    (locale === 'zh' ? `第 ${i + 1} 张` : `ใบที่ ${i + 1}`)
              }
              delay={300 + i * 550}
              size={multi ? 'sm' : 'md'}
              showOrientation={!isDaily}
            />
          ))}
        </div>
      </aside>
      <ReadingResponse />
    </div>
  );
}
