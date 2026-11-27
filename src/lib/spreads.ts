import type { SpreadKey, Layout, Locale } from '@/types';

// 牌阵定义（调研对齐）。对外用混合命名（人话 + 传统名），内部用 layout 决定 AI 解读逻辑。
export interface SpreadPosition {
  th: string;
  zh: string;
}

export interface SpreadDef {
  key: SpreadKey;
  layout: Layout; // 内部：决定 AI 怎么解读（不暴露给用户）
  count: number;
  defaultReversed: boolean; // 该牌阵是否默认启用正逆位
  name: { th: string; zh: string };
  desc: { th: string; zh: string };
  positions: SpreadPosition[]; // free/single 为通用占位（不作位置标签展示）
}

export const SPREADS: Record<SpreadKey, SpreadDef> = {
  // 今日运势：单张，每日指引（轻量，不带正逆位）
  daily: {
    key: 'daily',
    layout: 'single',
    count: 1,
    defaultReversed: false,
    name: { th: 'ดวงวันนี้', zh: '今日运势' },
    desc: { th: 'จับไพ่ใบเดียวดูพลังของวันนี้', zh: '抽一张牌，看今天的指引' },
    positions: [{ th: 'พลังของวันนี้', zh: '今日指引' }],
  },
  // 无牌阵：通用问题，3 张整体自由解读（无固定位置）
  free: {
    key: 'free',
    layout: 'free',
    count: 3,
    defaultReversed: true,
    name: { th: 'มีเรื่องอยากถาม', zh: '有个问题想问' },
    desc: { th: 'ถามอะไรก็ได้ จับ 3 ใบ ตีความรวม', zh: '问任意问题，抽 3 张整体解读' },
    positions: [
      { th: '', zh: '' },
      { th: '', zh: '' },
      { th: '', zh: '' },
    ],
  },
  // 圣三角（对外保留传统名）：内部交叉型 现状/障碍/建议
  trinity: {
    key: 'trinity',
    layout: 'crossed',
    count: 3,
    defaultReversed: true,
    name: { th: 'สามเหลี่ยมศักดิ์สิทธิ์', zh: '圣三角' },
    desc: { th: 'สถานการณ์ · อุปสรรค · ทางออก', zh: '现状 · 卡在哪 · 怎么办' },
    positions: [
      { th: 'สถานการณ์ตอนนี้', zh: '现状' },
      { th: 'อุปสรรค', zh: '障碍' },
      { th: 'คำแนะนำ', zh: '建议' },
    ],
  },
  // 时间之箭：线性型 过去/现在/未来
  arrow: {
    key: 'arrow',
    layout: 'linear',
    count: 3,
    defaultReversed: true,
    name: { th: 'ลูกศรแห่งกาลเวลา', zh: '时间之箭' },
    desc: { th: 'อดีต · ปัจจุบัน · อนาคต', zh: '来龙去脉 · 现在 · 接下来' },
    positions: [
      { th: 'อดีต', zh: '过去' },
      { th: 'ปัจจุบัน', zh: '现在' },
      { th: 'อนาคต', zh: '未来' },
    ],
  },
  // 感情镜像阵：高频情感关系 3 牌阵（我 / 对方 / 关系枢纽）
  love: {
    key: 'love',
    layout: 'crossed',
    count: 3,
    defaultReversed: true,
    name: { th: 'กระจกความสัมพันธ์', zh: '感情镜像' },
    desc: { th: 'ใจฉัน · มุมมองอีกฝ่าย · จุดเชื่อม', zh: '我的心境 · 对方视角 · 关系枢纽' },
    positions: [
      { th: 'ใจของฉัน', zh: '我的心境' },
      { th: 'มุมมองอีกฝ่าย', zh: '对方视角' },
      { th: 'จุดเชื่อมความสัมพันธ์', zh: '关系枢纽' },
    ],
  },
  // 岔路口二选一：高频决策 3 牌阵（当下核心 / 选择 A / 选择 B）
  choice: {
    key: 'choice',
    layout: 'crossed',
    count: 3,
    defaultReversed: true,
    name: { th: 'ทางแยกสองทาง', zh: '岔路口二选一' },
    desc: { th: 'แก่นตอนนี้ · ทางเลือก A · ทางเลือก B', zh: '当下核心 · 选择 A · 选择 B' },
    positions: [
      { th: 'แก่นของสถานการณ์', zh: '当下核心' },
      { th: 'ภาพของทางเลือก A', zh: '选择 A 的风景' },
      { th: 'ภาพของทางเลือก B', zh: '选择 B 的风景' },
    ],
  },
};

export function getSpread(key: SpreadKey): SpreadDef {
  return SPREADS[key];
}

export function positionLabel(key: SpreadKey, index: number, locale: Locale): string {
  return SPREADS[key].positions[index]?.[locale] ?? '';
}
