import type { Locale, MoodKey } from '@/types';

export interface MoodDef {
  key: MoodKey;
  glyph: string;
  label: Record<Locale, string>;
  promptCue: Record<Locale, string>;
}

export const MOODS: MoodDef[] = [
  {
    key: 'tired',
    glyph: '☾',
    label: { zh: '有点累', th: 'เหนื่อยล้า' },
    promptCue: {
      zh: '用户此刻情绪气象：身心有些疲惫、电量偏低，需要柔和接纳与减压',
      th: 'อารมณ์ตอนนี้ของผู้ใช้: เหนื่อยล้า พลังใจเหลือน้อย ต้องการความอ่อนโยนและการพักใจ',
    },
  },
  {
    key: 'lost',
    glyph: '☁',
    label: { zh: '迷茫', th: 'สับสน' },
    promptCue: {
      zh: '用户此刻情绪气象：有些迷茫看不清方向，需要清澈而温柔的梳理视角',
      th: 'อารมณ์ตอนนี้ของผู้ใช้: สับสน ไม่แน่ใจทิศทาง ต้องการมุมมองที่ชัดเจนแต่อ่อนโยน',
    },
  },
  {
    key: 'anxious',
    glyph: '〰',
    label: { zh: '焦虑', th: 'กังวลใจ' },
    promptCue: {
      zh: '用户此刻情绪气象：心里有些紧绷焦虑，先安抚呼吸与当下感，再拆解牌面',
      th: 'อารมณ์ตอนนี้ของผู้ใช้: กังวลและตึงเครียด ช่วยปลอบให้หายใจช้าลงก่อนแล้วค่อยชวนมองผ่านไพ่',
    },
  },
  {
    key: 'hopeful',
    glyph: '✦',
    label: { zh: '期待', th: 'มีหวัง' },
    promptCue: {
      zh: '用户此刻情绪气象：心里带着微光与期待，希望看见前方的行动灵感',
      th: 'อารมณ์ตอนนี้ของผู้ใช้: มีความหวังและรอคอยสิ่งดีๆ อยากเห็นแรงบันดาลใจในการก้าวต่อ',
    },
  },
  {
    key: 'calm',
    glyph: '◌',
    label: { zh: '平静', th: 'สงบใจ' },
    promptCue: {
      zh: '用户此刻情绪气象：内心相对平静澄明，适合深入沉淀与客观觉察',
      th: 'อารมณ์ตอนนี้ของผู้ใช้: ใจค่อนข้างนิ่งและสงบ เหมาะกับการไตร่ตรองอย่างลึกซึ้ง',
    },
  },
];

export const VALID_MOODS = new Set<MoodKey>(MOODS.map((m) => m.key));

export function getMoodDef(key: MoodKey | null | undefined): MoodDef | null {
  if (!key) return null;
  return MOODS.find((m) => m.key === key) ?? null;
}
