import type { Locale } from '@/types';

// 真实天文朔望月周期计算（Synodic month = 29.530588853 days）
// 基准新月：2000-01-06 18:14 UTC (JD 2451550.1)
const SYNODIC_DAYS = 29.530588853;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export type MoonPhaseKey =
  | 'new'
  | 'waxing_crescent'
  | 'first_quarter'
  | 'waxing_gibbous'
  | 'full'
  | 'waning_gibbous'
  | 'last_quarter'
  | 'waning_crescent';

export interface LunarSnapshot {
  key: MoonPhaseKey;
  /** 0 ~ 1 朔望周期进度（0=新月, 0.5=满月） */
  cycle: number;
  /** 0 ~ 1 亮面比例 */
  illumination: number;
  name: string;
  whisper: string;
}

const PHASE_COPY: Record<MoonPhaseKey, Record<Locale, { name: string; whisper: string }>> = {
  new: {
    zh: { name: '朔月 · 新月', whisper: '新月沉静如墨，适合在心里种下一颗诚实的愿望' },
    th: { name: 'จันทร์ดับ · เริ่มต้นใหม่', whisper: 'คืนเดือนมืดที่เงียบสงบ เหมาะกับการฟังเสียงลึกที่สุดในใจ' },
  },
  waxing_crescent: {
    zh: { name: '蛾眉新月', whisper: '微光初生，哪怕很小的念头也值得被温柔看见' },
    th: { name: 'จันทร์เสี้ยวข้างขึ้น', whisper: 'แสงแรกเริ่มปรากฏ ความรู้สึกเล็กๆ ของเธอก็มีความหมาย' },
  },
  first_quarter: {
    zh: { name: '上弦月', whisper: '半明半暗的夜色里，犹豫本身也是看清方向的开始' },
    th: { name: 'จันทร์ครึ่งดวงข้างขึ้น', whisper: 'ท่ามกลางความลังเล หัวใจกำลังค่อยๆ มองเห็นทางของตัวเอง' },
  },
  waxing_gibbous: {
    zh: { name: '盈凸月', whisper: '月光渐满，那些积攒在心底的情绪正等待一个出口' },
    th: { name: 'จันทร์ค่อนดวงข้างขึ้น', whisper: 'แสงจันทร์ใกล้เต็มดวง เรื่องที่เก็บไว้เล่าออกมาได้เลยนะ' },
  },
  full: {
    zh: { name: '望月 · 满月', whisper: '今夜月华圆满，允许所有真实的情绪浮出水面' },
    th: { name: 'จันทร์เพ็ญเต็มดวง', whisper: 'คืนจันทร์เต็มดวง อนุญาตให้ใจได้รู้สึกอย่างตรงไปตรงมา' },
  },
  waning_gibbous: {
    zh: { name: '亏凸月', whisper: '满月之后宜释怀，把紧绷的念头一点点交还给夜色' },
    th: { name: 'จันทร์ค่อนดวงข้างแรม', whisper: 'หลังคืนเพ็ญคือเวลาของการคลายใจ วางสิ่งที่หนักลงสักพักนะ' },
  },
  last_quarter: {
    zh: { name: '下弦月', whisper: '月影渐收，适合梳理杂绪，留下真正重要的事' },
    th: { name: 'จันทร์ครึ่งดวงข้างแรม', whisper: 'แสงจันทร์นุ่มลง เหมาะกับการทบทวนและเก็บไว้แต่สิ่งสำคัญ' },
  },
  waning_crescent: {
    zh: { name: '残月 · 晦前', whisper: '黎明前的弯月最轻柔，累了就先在这里歇一歇吧' },
    th: { name: 'จันทร์เสี้ยวข้างแรม', whisper: 'เสี้ยวสุดท้ายก่อนรุ่งสาง พักหายใจตรงนี้ก่อนก็ได้นะ' },
  },
};

export function getLunarSnapshot(locale: Locale, date: Date = new Date()): LunarSnapshot {
  const elapsedDays = (date.getTime() - KNOWN_NEW_MOON_MS) / 86_400_000;
  const cycle = ((elapsedDays % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS / SYNODIC_DAYS;
  const illumination = 0.5 * (1 - Math.cos(cycle * Math.PI * 2));

  let key: MoonPhaseKey;
  if (cycle < 0.045 || cycle >= 0.955) key = 'new';
  else if (cycle < 0.205) key = 'waxing_crescent';
  else if (cycle < 0.295) key = 'first_quarter';
  else if (cycle < 0.455) key = 'waxing_gibbous';
  else if (cycle < 0.545) key = 'full';
  else if (cycle < 0.705) key = 'waning_gibbous';
  else if (cycle < 0.795) key = 'last_quarter';
  else key = 'waning_crescent';

  const copy = PHASE_COPY[key][locale];
  return {
    key,
    cycle,
    illumination,
    name: copy.name,
    whisper: copy.whisper,
  };
}

/**
 * 生成真实月相受光面 SVG Path（半径 R，中心 0,0）
 * 北半球视角：盈月（cycle < 0.5）右侧受光，亏月（cycle > 0.5）左侧受光
 */
export function buildMoonPhasePath(cycle: number, r = 10): string {
  // 新月留极细金边，满月整圆
  if (cycle < 0.02 || cycle > 0.98) {
    return '';
  }
  if (cycle > 0.48 && cycle < 0.52) {
    return `M 0 ${-r} A ${r} ${r} 0 1 1 0 ${r} A ${r} ${r} 0 1 1 0 ${-r} Z`;
  }

  const waxing = cycle < 0.5;
  const phaseAngle = cycle * Math.PI * 2;
  // terminator rx: cos(phaseAngle) * r
  const termRx = Math.abs(Math.cos(phaseAngle)) * r;
  // outer limb sweep: waxing -> right side (sweep=1), waning -> left side (sweep=0)
  const outerSweep = waxing ? 1 : 0;
  // terminator sweep depends on crescent vs gibbous
  const isGibbous = cycle > 0.25 && cycle < 0.75;
  const innerSweep = waxing ? (isGibbous ? 1 : 0) : isGibbous ? 0 : 1;

  return `M 0 ${-r} A ${r} ${r} 0 0 ${outerSweep} 0 ${r} A ${termRx.toFixed(2)} ${r} 0 0 ${innerSweep} 0 ${-r} Z`;
}
