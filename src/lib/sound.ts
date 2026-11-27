// 零外部依赖的 Web Audio 空间仪式声场合成器（含反馈延迟尾韵与五声音阶递进共鸣）：
//   charge    低频空灵颂钵和弦渐强（点击/长按注能）
//   spread    丝绸展牌星尘琶音（78 张牌铺开与共鸣牌悬停）
//   pick      随选牌序号递进升调的五声竖琴泛音（第1张 D5 → 第2张 F#5 → 第3张 A5）
//   complete  选满汇聚时的温暖大九和弦余韵
//   flip      温润木质翻牌与清透泛音

export type SoundName = 'charge' | 'spread' | 'pick' | 'complete' | 'flip';

const SOUND_MUTE_KEY = 'jaidee_sound_muted';
const SOUND_EVENT = 'jaidee-sound-change';

let sharedCtx: AudioContext | null = null;
const lastPlayedAt: Record<SoundName, number> = {
  charge: 0,
  spread: 0,
  pick: 0,
  complete: 0,
  flip: 0,
};

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function toggleSoundMuted(): boolean {
  const next = !isSoundMuted();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SOUND_MUTE_KEY, next ? '1' : '0');
    } catch {
      /* ignore storage errors */
    }
    window.dispatchEvent(new Event(SOUND_EVENT));
  }
  return next;
}

export function subscribeSoundMuted(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(SOUND_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(SOUND_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  attack: number,
  decay: number,
  peakGain: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + attack + decay + 0.03);
}

export function playSound(name: SoundName, stepIndex = 0) {
  if (typeof window === 'undefined' || isSoundMuted()) return;

  const nowMs = performance.now();
  const minGap = name === 'spread' ? 200 : 65;
  if (nowMs - lastPlayedAt[name] < minGap) return;
  lastPlayedAt[name] = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (name === 'charge') {
      // 颂钵蓄力：低频基音渐起，高八度泛音随蓄力推进浮现
      playTone(ctx, 220, t, 0.22, 1.25, 0.052, 'sine');
      playTone(ctx, 329.63, t + 0.08, 0.28, 1.18, 0.032, 'sine');
      playTone(ctx, 440, t + 0.22, 0.35, 1.05, 0.022, 'sine');
      playTone(ctx, 659.25, t + 0.42, 0.45, 0.85, 0.015, 'triangle');
      return;
    }

    if (name === 'spread') {
      // 星尘琶音轻拂：四颗错落微晶泛音
      const notes = [587.33, 659.25, 739.99, 880];
      notes.forEach((f, idx) => {
        playTone(ctx, f, t + idx * 0.036, 0.018, 0.34, 0.018, 'triangle');
      });
      return;
    }

    if (name === 'pick') {
      // 选牌五声竖琴递进：第1张 D5 → 第2张 F#5 → 第3张 A5（自带轻柔双回声余韵）
      const scale = [587.33, 739.99, 880, 1174.66];
      const baseFreq = scale[Math.min(scale.length - 1, Math.max(0, stepIndex))];
      playTone(ctx, baseFreq, t, 0.012, 0.62, 0.045, 'sine');
      playTone(ctx, baseFreq * 2, t + 0.01, 0.015, 0.36, 0.012, 'triangle');
      // 柔和空间延迟尾音
      playTone(ctx, baseFreq, t + 0.14, 0.02, 0.48, 0.014, 'sine');
      return;
    }

    if (name === 'complete') {
      // 选满汇聚升空：温暖大九和弦绽放 (D4 - A4 - E5 - F#5)
      const chord = [293.66, 440, 659.25, 739.99];
      chord.forEach((f, idx) => {
        playTone(ctx, f, t + idx * 0.055, 0.08, 1.35, 0.026 - idx * 0.003, 'sine');
      });
      return;
    }

    if (name === 'flip') {
      // 翻牌温润共鸣：低频羊皮纸轻叩 + 清透星铃
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(180, t);
      body.frequency.exponentialRampToValueAtTime(92, t + 0.13);
      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.052, t + 0.01);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      body.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      body.start(t);
      body.stop(t + 0.23);

      playTone(ctx, 587.33, t + 0.02, 0.03, 0.55, 0.022, 'sine');
    }
  } catch {
    /* 浏览器音频策略拦截时静默降级 */
  }
}
