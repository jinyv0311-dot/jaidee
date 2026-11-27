import type { Locale } from '@/types';

export interface LuckyColorInfo {
  hex: string;
  secondaryHex: string;
  dayName: string;
  colorName: string;
  blessing: string;
}

// 泰国传统星期幸运色（สีมงคลประจำวัน）高级低饱和矿物色调版
const THAI_DAILY_COLORS: Array<{
  hex: string;
  secondaryHex: string;
  zh: { dayName: string; colorName: string; blessing: string };
  th: { dayName: string; colorName: string; blessing: string };
}> = [
  // 0: Sunday วันอาทิตย์
  {
    hex: '#4F8F72',
    secondaryHex: '#C98A7A',
    zh: { dayName: '周日', colorName: '翡翠森绿', blessing: '丰盛与舒展' },
    th: { dayName: 'วันอาทิตย์', colorName: 'เขียวมรกต', blessing: 'เสริมทรัพย์และความสบายใจ' },
  },
  // 1: Monday วันจันทร์
  {
    hex: '#D9AE6C',
    secondaryHex: '#9483BA',
    zh: { dayName: '周一', colorName: '鎏金暖杏', blessing: '柔和贵人缘' },
    th: { dayName: 'วันจันทร์', colorName: 'ทองนวลและม่วงหม่น', blessing: 'เมตตามหานิยมและใจสงบ' },
  },
  // 2: Tuesday วันอังคาร
  {
    hex: '#CA8E9C',
    secondaryHex: '#D6996A',
    zh: { dayName: '周二', colorName: '玫瑰石英粉', blessing: '温柔亲和力' },
    th: { dayName: 'วันอังคาร', colorName: 'ชมพูโรสควอตซ์', blessing: 'เสริมเสน่ห์และความอ่อนโยน' },
  },
  // 3: Wednesday วันพุธ
  {
    hex: '#6B9E86',
    secondaryHex: '#6385B0',
    zh: { dayName: '周三', colorName: '鼠尾草青', blessing: '清澈与平衡' },
    th: { dayName: 'วันพุธ', colorName: 'เขียวเสจ', blessing: 'เสริมความราบรื่นและสติ' },
  },
  // 4: Thursday วันพฤหัสบดี
  {
    hex: '#D4925E',
    secondaryHex: '#E0C9A4',
    zh: { dayName: '周四', colorName: '琥珀暖橘', blessing: '灵感与底气' },
    th: { dayName: 'วันพฤหัสบดี', colorName: 'ส้มอำพัน', blessing: 'เสริมปัญญาและพลังบวก' },
  },
  // 5: Friday วันศุกร์
  {
    hex: '#6898B8',
    secondaryHex: '#CF98A4',
    zh: { dayName: '周五', colorName: '天水雾蓝', blessing: '轻盈好人缘' },
    th: { dayName: 'วันศุกร์', colorName: 'ฟ้าหม่นและชมพูอ่อน', blessing: 'เสริมเสน่ห์และความสุขใจ' },
  },
  // 6: Saturday วันเสาร์
  {
    hex: '#8F77B8',
    secondaryHex: '#C9A46B',
    zh: { dayName: '周六', colorName: '星夜紫晶', blessing: '守护与转运' },
    th: { dayName: 'วันเสาร์', colorName: 'ม่วงอเมทิสต์', blessing: 'เสริมโชคลาภและความมั่นคง' },
  },
];

export function getTodayLuckyColor(locale: Locale, date: Date = new Date()): LuckyColorInfo {
  const item = THAI_DAILY_COLORS[date.getDay()] ?? THAI_DAILY_COLORS[0];
  return {
    hex: item.hex,
    secondaryHex: item.secondaryHex,
    ...item[locale],
  };
}
