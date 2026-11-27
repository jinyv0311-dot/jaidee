import type { CSSProperties } from 'react';
import { positionLabel } from '@/lib/spreads';
import type { Locale, SpreadKey } from '@/types';
import { AscentTrail } from './AscentTrail';
import { GatheringSeal } from './GatheringSeal';
import '@/app/pick-slots.css';

interface PickSlotsProps {
  spreadKey: SpreadKey | null;
  needPick: number;
  picked: number[];
  locale: Locale;
  onRemove: (deckIndex: number) => void;
  locked: boolean;
  gathering: boolean;
}

export function PickSlots({ spreadKey, needPick, picked, locale, onRemove, locked, gathering }: PickSlotsProps) {
  return (
    <div className="pick-tableau-stage" data-gathering={gathering} style={{ '--seat-count': needPick } as CSSProperties}>
      <ol className="pick-tableau" data-gathering={gathering} aria-label={locale === 'zh' ? '牌阵位置' : 'ตำแหน่งไพ่'}>
        {Array.from({ length: needPick }, (_, index) => {
          const deckIndex = picked[index];
          const filled = deckIndex !== undefined;
          const ordinal = locale === 'zh' ? `第 ${index + 1} 张` : `ใบที่ ${index + 1}`;
          const position = spreadKey && positionLabel(spreadKey, index, locale);
          const label = position || ordinal;
          const removeLabel = locale === 'zh' ? `撤回「${label}」的牌` : `ยกเลิกไพ่ตำแหน่ง${label}`;
          const seat = index - (needPick - 1) / 2;

          return (
            <li
              key={index}
              className="pick-tableau-slot"
              data-filled={filled}
              style={
                {
                  '--seat': seat,
                  '--seat-abs': Math.abs(seat),
                  '--flight-delay': `${index * 70}ms`,
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="pick-tableau-target"
                disabled={!filled || locked}
                onClick={() => {
                  if (filled) onRemove(deckIndex);
                }}
                aria-label={filled && !locked ? removeLabel : label}
                title={filled && !locked ? removeLabel : undefined}
              >
                <span className="pick-tableau-bed" aria-hidden="true" />
                {filled && (
                  <span key={deckIndex} className="pick-tableau-card" aria-hidden="true">
                    <span className="pick-tableau-seal">{index + 1}</span>
                    {position && <span className="pick-tableau-card-role">{position}</span>}
                  </span>
                )}
              </button>
              <span className="pick-tableau-label">{label}</span>
            </li>
          );
        })}
      </ol>
      {gathering && (
        <div className="gathering-field" aria-hidden="true">
          <GatheringSeal />
          <AscentTrail count={needPick} />
        </div>
      )}
    </div>
  );
}
