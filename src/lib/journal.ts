import type { DrawnCard, Locale, MoodKey, SpreadKey, Tone } from '@/types';

export interface JournalEntry {
  id: string;
  createdAt: string;
  spreadKey: SpreadKey;
  question: string;
  drawn: DrawnCard[];
  responseText: string;
  tone: Tone;
  locale: Locale;
  mood?: MoodKey | null;
}

const JOURNAL_KEY = 'jaidee_journal_v1';
const JOURNAL_EVENT = 'jaidee-journal-change';
const MAX_ENTRIES = 24;

let cachedRaw: string | null = null;
let cachedList: JournalEntry[] = [];
const EMPTY_LIST: JournalEntry[] = [];

export function getJournalEntries(): JournalEntry[] {
  if (typeof window === 'undefined') return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(JOURNAL_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_LIST;
      return cachedList;
    }
    const parsed = JSON.parse(raw) as unknown;
    cachedList = Array.isArray(parsed) ? (parsed as JournalEntry[]) : EMPTY_LIST;
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

export function getServerJournalSnapshot(): JournalEntry[] {
  return EMPTY_LIST;
}

function writeEntries(entries: JournalEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.stringify(entries.slice(0, MAX_ENTRIES));
    window.localStorage.setItem(JOURNAL_KEY, raw);
    cachedRaw = raw;
    cachedList = entries.slice(0, MAX_ENTRIES);
    window.dispatchEvent(new Event(JOURNAL_EVENT));
  } catch {
    /* 隐私无痕模式空间受限时静默降级 */
  }
}

export function saveJournalEntry(entry: Omit<JournalEntry, 'createdAt'> & { createdAt?: string }) {
  if (typeof window === 'undefined') return;
  const current = getJournalEntries();
  const full: JournalEntry = {
    ...entry,
    createdAt: entry.createdAt ?? new Date().toISOString(),
  };
  // 同 id 覆盖更新（例如同牌切换语气重生成后更新最新解读并置顶）
  const filtered = current.filter((item) => item.id !== full.id);
  writeEntries([full, ...filtered]);
}

export function deleteJournalEntry(id: string) {
  const current = getJournalEntries();
  writeEntries(current.filter((item) => item.id !== id));
}

export function clearJournalEntries() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(JOURNAL_KEY);
    cachedRaw = null;
    cachedList = EMPTY_LIST;
    window.dispatchEvent(new Event(JOURNAL_EVENT));
  } catch {
    /* ignore */
  }
}

export function getTodayDailyEntry(): JournalEntry | null {
  const today = new Date().toISOString().slice(0, 10);
  return (
    getJournalEntries().find(
      (entry) => entry.spreadKey === 'daily' && entry.createdAt.slice(0, 10) === today
    ) ?? null
  );
}

export function subscribeJournal(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(JOURNAL_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(JOURNAL_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
