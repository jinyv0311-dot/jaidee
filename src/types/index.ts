// 全局类型 —— 来源 PRD/04, PRD/05, PRD/08（牌阵升级 + 调研对齐版）

export type Tone = 'gentle' | 'blunt';
export type Locale = 'th' | 'zh';
export type MoodKey = 'tired' | 'lost' | 'anxious' | 'hopeful' | 'calm';

// 模式（= 对外的牌阵选项）：今日运势 / 无牌阵 / 圣三角 / 时间之箭 / 感情镜像 / 岔路口二选一
export type SpreadKey = 'daily' | 'free' | 'trinity' | 'arrow' | 'love' | 'choice';
export type SpreadChoice = 'auto' | Exclude<SpreadKey, 'daily'>;

// 内部布局类型（不暴露给用户，仅用于 AI 解读逻辑）—— 来源调研
// single=单张; free=多张无固定位置整体解读; crossed=交叉(处境/障碍/建议); linear=线性(过去/现在/未来)
export type Layout = 'single' | 'free' | 'crossed' | 'linear';

// 流程步骤（状态机，对话先行）：
// home=首页对话框+今日运势小入口+轻量牌阵选择; crisis=危机关怀卡;
// picking=洗牌点选; revealing=翻牌; reading=解读
export type Step = 'home' | 'crisis' | 'picking' | 'revealing' | 'reading';

export type ErrorType =
  | 'ai_timeout'
  | 'ai_unavailable'
  | 'ai_error'
  | 'network'
  | 'rate_limit'
  | 'input_too_long';

// 塔罗牌（对齐 metabismuth/tarot-json）
export interface TarotCardData {
  id: string;
  name: string;
  name_short?: string | null;
  arcana?: string;
  suit?: string | null;
  number?: string;
  keywords: string[]; // 真实牌库留空；AI 按牌名+位置解读
}

// 抽中的牌：含位置含义 + 正逆位
export interface DrawnCard {
  card: TarotCardData;
  reversed: boolean;
  positionLabel: string; // 位置含义（free/single 无位置时为空串）
}

// 同一件事中的一次完整抽牌。后续相关提问会携带这些前文，
// 但每次的新牌只负责回答当次问题。
export interface ReadingHistoryItem {
  id: string;
  question: string;
  spreadKey: SpreadKey;
  drawn: DrawnCard[];
  responseText: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  readingKey?: string;
  spreadKey?: SpreadKey;
  cards?: DrawnCard[];
}
