import { create } from 'zustand';
import type {
  Tone,
  Step,
  Locale,
  MoodKey,
  ErrorType,
  SpreadKey,
  SpreadChoice,
  DrawnCard,
  TarotCardData,
  ReadingHistoryItem,
  ConversationMessage,
} from '@/types';
import { shuffledDeck, rollReversed } from '@/lib/tarot';
import { getSpread, positionLabel } from '@/lib/spreads';
import { detectCrisis } from '@/lib/crisis';
import { getTodayDailyEntry, saveJournalEntry, type JournalEntry } from '@/lib/journal';

// 来源 PRD/08（牌阵升级版）。当前话题只写 sessionStorage（刷新可恢复、关标签即清除）；
// tone / locale 偏好写 localStorage。

const TONE_KEY = 'jaidee_tone';
const LOCALE_KEY = 'jaidee_locale';
const ACTIVE_SESSION_KEY = 'jaidee_active_topic';
export const MAX_SESSION_FOLLOWUPS = 5;

function loadPref<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    return (window.localStorage.getItem(key) as T) ?? fallback;
  } catch {
    return fallback;
  }
}
function savePref(key: string, value: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 隐私模式静默降级 */
  }
}

interface SessionState {
  step: Step;
  spreadKey: SpreadKey | null;
  needPick: number;
  shuffled: TarotCardData[]; // 进洗牌页时打乱的整副 78 张；用户点选的位置 → 翻开对应的牌
  isGenerating: boolean;
  ventText: string;
  topicText: string;
  readingHistory: ReadingHistoryItem[];
  conversationMessages: ConversationMessage[];
  remainingTurns: number;
  drawn: DrawnCard[];
  responseText: string;
  errorType: ErrorType | null;
  redrawNotice: boolean;
  mood: MoodKey | null;
  tone: Tone;
  locale: Locale;
}

interface SessionActions {
  hydratePrefs: () => void;
  openDaily: () => void;                  // 副路入口：今日已抽则直接呈现在案头，未抽则进洗牌
  startDaily: () => void;                 // 明确重抽一张今日运势单张
  submitVent: (text: string, choice?: SpreadChoice) => void; // 主路：home 提交倾诉 → 自动/指定牌阵 → 洗牌
  continueTopic: (text: string, choice?: SpreadChoice) => void; // 同一情景下提出相关问题并重新抽牌
  backToHome: () => void;                 // 返回：若处于连续追问重抽则回到上一轮解读，否则回 home（保留草稿）
  confirmPicks: (picks: number[]) => void; // 用户点选的位置索引（对应 shuffled 里的牌）
  appendResponse: (chunk: string) => void;
  appendConversationMessage: (message: ConversationMessage) => void;
  consumeTurn: () => void;
  enterCrisis: () => void;
  setGenerating: (v: boolean) => void;
  finishReading: () => void;
  setTone: (tone: Tone) => void;
  setMood: (mood: MoodKey | null) => void;
  switchToneAndRegenerate: () => void;
  setLocale: (locale: Locale) => void;
  setError: (e: ErrorType | null) => void;
  restoreJournalEntry: (entry: JournalEntry) => void;
  reset: () => void;
}

type RestorableSession = Pick<
  SessionState,
  | 'step'
  | 'spreadKey'
  | 'needPick'
  | 'shuffled'
  | 'ventText'
  | 'topicText'
  | 'readingHistory'
  | 'conversationMessages'
  | 'remainingTurns'
  | 'drawn'
  | 'responseText'
  | 'errorType'
>;

function loadActiveSession(): Partial<RestorableSession> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as RestorableSession;
    if (!['picking', 'reading'].includes(parsed.step) || !parsed.spreadKey || !parsed.topicText) return {};
    const migratedMessages =
      parsed.conversationMessages ??
      (parsed.readingHistory ?? []).flatMap((item) => [
        {
          id: `${item.id}-question`,
          role: 'user' as const,
          text: item.question,
          readingKey: item.id,
        },
        {
          id: `${item.id}-answer`,
          role: 'assistant' as const,
          text: item.responseText,
          readingKey: item.id,
          spreadKey: item.spreadKey,
          cards: item.drawn,
        },
      ]);
    return {
      ...parsed,
      conversationMessages: migratedMessages,
      remainingTurns: parsed.remainingTurns ?? MAX_SESSION_FOLLOWUPS,
    };
  } catch {
    return {};
  }
}

function autoSpreadFromText(text: string): Exclude<SpreadKey, 'daily'> {
  const t = text.toLowerCase();

  const hasChoice =
    /还是|二选一|选哪个|选哪边|去还是留|留还是走|选\s*a|选\s*b|两种选择|两个选择|or\b|หรือจะ|ทางเลือก|เลือกทางไหน|เอาอันไหน/.test(t);
  if (hasChoice) return 'choice';

  const hasLove =
    /感情|恋爱|暧昧|暗恋|前任|分手|复合|喜欢我|爱我|他怎么想|她怎么想|对象|伴侣|桃花|婚姻|ความรัก|แฟน|คนคุย|แฟนเก่า|เขาคิดยังไง|ความสัมพันธ์/.test(t);
  if (hasLove) return 'love';

  const hasTime =
    /过去|以前|现在|未来|接下来|之后|发展|走势|会不会变|timeline|past|present|future|อดีต|ปัจจุบัน|อนาคต|ต่อไป|จะเป็นยังไง/.test(t);
  if (hasTime) return 'arrow';

  const hasBlock =
    /怎么办|怎么做|卡住|卡在哪|障碍|阻碍|选择|决定|建议|ควร|ทำยังไง|ติด|อุปสรรค|เลือก|ตัดสินใจ/.test(t);
  if (hasBlock) return 'trinity';

  return 'free';
}

export const useSessionStore = create<SessionState & SessionActions>((set, get) => ({
  step: 'home',
  spreadKey: null,
  needPick: 1,
  shuffled: [],
  isGenerating: false,
  ventText: '',
  topicText: '',
  readingHistory: [],
  conversationMessages: [],
  remainingTurns: MAX_SESSION_FOLLOWUPS,
  drawn: [],
  responseText: '',
  errorType: null,
  redrawNotice: false,
  mood: null,
  tone: 'gentle',
  locale: 'th',

  hydratePrefs: () => {
    const activeSession = loadActiveSession();
    set({
      tone: loadPref<Tone>(TONE_KEY, 'gentle'),
      locale: loadPref<Locale>(LOCALE_KEY, 'th'),
      ...activeSession,
    });
  },

  // 副路入口：当天已抽过今日牌则直接定格还原（晨起/睡前案头仪式），否则进入洗牌
  openDaily: () => {
    const todayEntry = getTodayDailyEntry();
    if (todayEntry) {
      get().restoreJournalEntry(todayEntry);
      return;
    }
    get().startDaily();
  },

  // 副路：重新抽一张今日运势单张，不倾诉，直接进洗牌点选
  startDaily: () => {
    const spread = getSpread('daily');
    set({
      spreadKey: 'daily',
      needPick: spread.count,
      shuffled: shuffledDeck(), // 打乱整副 78 张，盖着铺开供选
      ventText: '',
      topicText: '',
      readingHistory: [],
      conversationMessages: [],
      remainingTurns: MAX_SESSION_FOLLOWUPS,
      drawn: [],
      responseText: '',
      errorType: null,
      redrawNotice: false,
      step: 'picking',
    });
  },

  // 主路：在 home 提交倾诉 → 危机检测 → 命中走关怀卡，否则自动/指定牌阵并直接进洗牌
  submitVent: (text, choice = 'auto') => {
    const trimmed = text.trim();
    if (!trimmed) return;
    // 危机用语优先短路（功能 D）：命中即不进占卜流程，且不保留危机文本（隐私/伦理）
    if (detectCrisis(trimmed)) {
      set({ ventText: '', drawn: [], responseText: '', errorType: null, redrawNotice: false, step: 'crisis' });
      return;
    }
    const spreadKey = choice === 'auto' ? autoSpreadFromText(trimmed) : choice;
    const spread = getSpread(spreadKey);
    set({
      ventText: trimmed,
      topicText: trimmed,
      readingHistory: [],
      conversationMessages: [],
      remainingTurns: MAX_SESSION_FOLLOWUPS,
      spreadKey,
      needPick: spread.count,
      shuffled: shuffledDeck(),
      drawn: [],
      responseText: '',
      errorType: null,
      redrawNotice: false,
      step: 'picking',
    });
  },

  continueTopic: (text, choice = 'auto') => {
    const trimmed = text.trim();
    const current = get();
    if (!trimmed || !current.responseText || !current.spreadKey || current.spreadKey === 'daily') return;
    if (detectCrisis(trimmed)) {
      set({ ventText: '', drawn: [], responseText: '', errorType: null, redrawNotice: false, step: 'crisis' });
      return;
    }

    const spreadKey = choice === 'auto' ? autoSpreadFromText(trimmed) : choice;
    const spread = getSpread(spreadKey);

    set({
      ventText: trimmed,
      spreadKey,
      needPick: spread.count,
      shuffled: shuffledDeck(),
      drawn: [],
      responseText: '',
      errorType: null,
      isGenerating: false,
      redrawNotice: true,
      step: 'picking',
    });
  },

  // 从抽牌/关怀卡返回：若已有上一轮完成解读（即重抽中途反悔），恢复上一轮解读；否则回 home 保留草稿
  backToHome: () =>
    set((s) => {
      const last = s.readingHistory[s.readingHistory.length - 1];
      if (s.step === 'picking' && last) {
        return {
          step: 'reading',
          spreadKey: last.spreadKey,
          ventText: last.question,
          drawn: last.drawn,
          responseText: last.responseText,
          redrawNotice: false,
          errorType: null,
        };
      }
      return { step: 'home', redrawNotice: false, errorType: null };
    }),

  // picks = 用户点选的位置索引（对应 shuffled 里的牌）。选哪张 = 翻开哪张，选择是真实的。
  confirmPicks: (picks) => {
    const { spreadKey, locale, shuffled } = get();
    if (!spreadKey || shuffled.length === 0) return;
    const spread = getSpread(spreadKey);
    // 正逆位内部恒定：牌阵 defaultReversed=true 恒启用，今日运势 false 恒正位（无用户开关）
    const drawn: DrawnCard[] = picks.slice(0, spread.count).map((deckIdx, i) => ({
      card: shuffled[deckIdx],
      reversed: spread.defaultReversed ? rollReversed() : false,
      positionLabel: positionLabel(spreadKey, i, locale),
    }));
    set({ drawn, redrawNotice: false, step: 'revealing' });
  },

  appendResponse: (chunk) => set((s) => ({ responseText: s.responseText + chunk, step: 'reading' })),
  appendConversationMessage: (message) =>
    set((s) => ({ conversationMessages: [...s.conversationMessages, message] })),
  consumeTurn: () => set((s) => ({ remainingTurns: Math.max(0, s.remainingTurns - 1) })),
  enterCrisis: () =>
    set({
      ventText: '',
      drawn: [],
      responseText: '',
      errorType: null,
      step: 'crisis',
    }),
  setGenerating: (v) => set({ isGenerating: v }),
  finishReading: () =>
    set((s) => {
      if (!s.responseText || !s.spreadKey) {
        return { isGenerating: false };
      }

      const cardsSig = s.drawn.map((d) => `${d.card.id}${d.reversed ? 'R' : ''}`).join('-');
      const journalId =
        s.spreadKey === 'daily'
          ? `daily|${new Date().toISOString().slice(0, 10)}|${cardsSig}`
          : `${s.ventText}|${cardsSig}`;

      saveJournalEntry({
        id: journalId,
        spreadKey: s.spreadKey,
        question: s.ventText,
        drawn: s.drawn,
        responseText: s.responseText,
        tone: s.tone,
        locale: s.locale,
        mood: s.mood,
      });

      if (s.spreadKey === 'daily') {
        return { isGenerating: false };
      }

      const readingKey = `${s.ventText}|${cardsSig}`;
      if (s.readingHistory.some((item) => item.id === readingKey)) {
        return { isGenerating: false };
      }

      const completed: ReadingHistoryItem = {
        id: readingKey,
        question: s.ventText,
        spreadKey: s.spreadKey,
        drawn: s.drawn,
        responseText: s.responseText,
      };
      const userMessage: ConversationMessage = {
        id: `${readingKey}-question`,
        role: 'user',
        text: s.ventText,
        readingKey,
      };
      const assistantMessage: ConversationMessage = {
        id: `${readingKey}-answer`,
        role: 'assistant',
        text: s.responseText,
        readingKey,
        spreadKey: s.spreadKey,
        cards: s.drawn,
      };
      const isAdditionalReading = s.readingHistory.length > 0;

      return {
        isGenerating: false,
        readingHistory: [...s.readingHistory, completed],
        conversationMessages: [...s.conversationMessages, userMessage, assistantMessage],
        remainingTurns: isAdditionalReading ? Math.max(0, s.remainingTurns - 1) : s.remainingTurns,
      };
    }),

  setTone: (tone) => {
    savePref(TONE_KEY, tone);
    set({ tone });
  },
  setMood: (mood) => set({ mood }),
  switchToneAndRegenerate: () =>
    set((s) => {
      const readingKey = `${s.ventText}|${s.drawn
        .map((d) => `${d.card.id}${d.reversed ? 'R' : ''}`)
        .join('-')}`;
      return {
        responseText: '',
        errorType: null,
        readingHistory: s.readingHistory.filter((item) => item.id !== readingKey),
        conversationMessages: s.conversationMessages.filter((msg) => msg.readingKey !== readingKey),
        step: 'revealing',
      };
    }),
  setLocale: (locale) => {
    savePref(LOCALE_KEY, locale);
    set({ locale });
  },
  setError: (e) => set({ errorType: e, isGenerating: false }),

  restoreJournalEntry: (entry) =>
    set({
      step: 'reading',
      spreadKey: entry.spreadKey,
      needPick: entry.drawn.length,
      shuffled: [],
      isGenerating: false,
      ventText: entry.question,
      topicText: entry.question,
      drawn: entry.drawn,
      responseText: entry.responseText,
      tone: entry.tone,
      mood: entry.mood ?? null,
      errorType: null,
      redrawNotice: false,
      readingHistory:
        entry.spreadKey === 'daily'
          ? []
          : [
              {
                id: entry.id,
                question: entry.question,
                spreadKey: entry.spreadKey,
                drawn: entry.drawn,
                responseText: entry.responseText,
              },
            ],
      conversationMessages:
        entry.spreadKey === 'daily'
          ? []
          : [
              {
                id: `${entry.id}-question`,
                role: 'user',
                text: entry.question,
                readingKey: entry.id,
              },
              {
                id: `${entry.id}-answer`,
                role: 'assistant',
                text: entry.responseText,
                readingKey: entry.id,
                spreadKey: entry.spreadKey,
                cards: entry.drawn,
              },
            ],
      remainingTurns: MAX_SESSION_FOLLOWUPS,
    }),

  reset: () =>
    set({
      step: 'home',
      spreadKey: null,
      needPick: 1,
      shuffled: [],
      isGenerating: false,
      ventText: '',
      topicText: '',
      readingHistory: [],
      conversationMessages: [],
      remainingTurns: MAX_SESSION_FOLLOWUPS,
      drawn: [],
      responseText: '',
      errorType: null,
      redrawNotice: false,
    }),
}));

if (typeof window !== 'undefined') {
  useSessionStore.subscribe((state) => {
    try {
      if (state.step === 'home' || state.step === 'crisis' || !state.topicText) {
        window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
        return;
      }

      const canRestore =
        state.step === 'picking' ||
        (state.step === 'reading' && !state.isGenerating && Boolean(state.responseText));
      if (!canRestore) return;

      const session: RestorableSession = {
        step: state.step,
        spreadKey: state.spreadKey,
        needPick: state.needPick,
        shuffled: state.shuffled,
        ventText: state.ventText,
        topicText: state.topicText,
        readingHistory: state.readingHistory,
        conversationMessages: state.conversationMessages,
        remainingTurns: state.remainingTurns,
        drawn: state.drawn,
        responseText: state.responseText,
        errorType: state.errorType,
      };
      window.sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    } catch {
      /* sessionStorage 不可用时退化为当前内存会话 */
    }
  });
}
