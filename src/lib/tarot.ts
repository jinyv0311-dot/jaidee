import deck from '@/data/tarot.json';
import type { TarotCardData } from '@/types';

// 牌库来源：metabismuth/tarot-json（用户自行放入 src/data/tarot.json）
// 当前为占位牌库，结构兼容；替换为完整 78 张 JSON 后无需改本文件。
const cards: TarotCardData[] = (deck.cards ?? []) as TarotCardData[];

/** 抽一张（兼容旧调用） */
export function drawRandomCard(): TarotCardData {
  return cards[Math.floor(Math.random() * cards.length)];
}

/** 不重复抽 n 张牌（牌阵用）。若牌库不足 n 张，则允许重复以保证够数。 */
export function drawCards(n: number): TarotCardData[] {
  const pool = [...cards];
  const out: TarotCardData[] = [];
  for (let i = 0; i < n; i++) {
    if (pool.length === 0) {
      out.push(cards[Math.floor(Math.random() * cards.length)]);
    } else {
      const idx = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
  }
  return out;
}

/** 随机正逆位：true=逆位 */
export function rollReversed(): boolean {
  return Math.random() < 0.5;
}

/**
 * 返回打乱顺序的整副牌副本（78 张）。
 * 用于"从一整副里凭直觉选"——进洗牌页时生成一次，用户点选的位置对应的就是这里的牌。
 * 这样用户的选择是真实的（点哪张 = 翻开哪张），不是后台随机硬塞。
 */
export function shuffledDeck(): TarotCardData[] {
  const out = [...cards];
  // Fisher–Yates 洗牌
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function deckSize(): number {
  return cards.length;
}
