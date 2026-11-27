'use client';

import { House, RotateCcw } from 'lucide-react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';

// 今日运势单张回应后动作：回到主页 / 再抽一张 / 换个语气（同牌重生成）
export function ResponseActions({
  onSwitchTone,
  extraAction,
}: {
  onSwitchTone: () => void;
  extraAction?: React.ReactNode;
}) {
  const reset = useSessionStore((s) => s.reset);
  const startDaily = useSessionStore((s) => s.startDaily);
  const setTone = useSessionStore((s) => s.setTone);
  const tone = useSessionStore((s) => s.tone);
  const switchToneAndRegenerate = useSessionStore((s) => s.switchToneAndRegenerate);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);

  const switchTone = () => {
    onSwitchTone();
    setTone(tone === 'gentle' ? 'blunt' : 'gentle');
    switchToneAndRegenerate();
  };

  return (
    <div className="mt-5 flex flex-wrap justify-center gap-2.5 fade-in-up">
      <button type="button" className="btn btn-ghost" onClick={reset}>
        <House size={15} aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>
      <button type="button" className="btn btn-ghost" onClick={startDaily}>
        <RotateCcw size={15} aria-hidden="true" />
        <span>{t.drawAgain}</span>
      </button>
      <button type="button" className="btn btn-ghost" onClick={switchTone}>
        <span>{t.switchTone} ({tone === 'gentle' ? t.toneBlunt : t.toneGentle})</span>
      </button>
      {extraAction}
    </div>
  );
}
