import type { Locale, TarotCardData } from '@/types';

const major = {
  zh: '愚者 魔术师 女祭司 皇后 皇帝 教皇 恋人 战车 力量 隐士 命运之轮 正义 倒吊人 死神 节制 恶魔 高塔 星星 月亮 太阳 审判 世界'.split(' '),
  th: 'คนโง่ นักมายากล มหาปุโรหิตหญิง จักรพรรดินี จักรพรรดิ มหาสังฆราช คู่รัก รถศึก พละกำลัง ฤๅษี กงล้อแห่งโชคชะตา ความยุติธรรม คนห้อยหัว ความตาย การปรับสมดุล ปีศาจ หอคอย ดวงดาว ดวงจันทร์ ดวงอาทิตย์ การพิพากษา โลก'.split(' '),
};
const suits: Record<string, Record<Locale, string>> = {
  c: { zh: '圣杯', th: 'ถ้วย' }, s: { zh: '宝剑', th: 'ดาบ' },
  w: { zh: '权杖', th: 'ไม้เท้า' }, p: { zh: '星币', th: 'เหรียญ' },
};
const ranks = {
  zh: '一 二 三 四 五 六 七 八 九 十 侍从 骑士 王后 国王'.split(' '),
  th: 'หนึ่ง สอง สาม สี่ ห้า หก เจ็ด แปด เก้า สิบ มหาดเล็ก อัศวิน ราชินี ราชา'.split(' '),
};
export function cardName(card: TarotCardData, locale: Locale) {
  const index = Number(card.id.slice(1));
  if (card.id.startsWith('m')) return major[locale][index] ?? card.name;
  const suit = suits[card.id[0]]?.[locale];
  const rank = ranks[locale][index - 1];
  if (!suit || !rank) return card.name;
  return locale === 'zh' ? suit + rank : rank + suit;
}
