'use client';

import { useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isSoundMuted, subscribeSoundMuted, toggleSoundMuted } from '@/lib/sound';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';

export function SoundToggle() {
  const muted = useSyncExternalStore(subscribeSoundMuted, isSoundMuted, () => false);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);
  const label = muted ? t.soundOn : t.soundOff;

  return (
    <button
      type="button"
      onClick={() => toggleSoundMuted()}
      className="nav-item transition-colors"
      aria-label={label}
      title={label}
      aria-pressed={!muted}
      style={{ color: 'var(--color-text-muted)' }}
    >
      {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
    </button>
  );
}
