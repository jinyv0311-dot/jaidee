// 危机用语检测（PRD/07 功能 D，伦理硬条件）。
// 纯本地关键词匹配，不调 AI，保证即时、可控、可审计。
// 命中即短路到关怀卡，不抽牌、不调 AI、不记录用户文本（仅可选计数）。
//
// 词典覆盖泰语 + 中文的危机表达（数据中此类表达约 25 条）。
// ⚠️ 这是召回优先（宁可误报不可漏报）的安全闸，不是诊断工具。词典需持续维护。

const CRISIS_TERMS: string[] = [
  // —— 泰语 ——
  'อยากตาย', // 想死
  'ไม่อยากอยู่', // 不想活
  'ไม่อยากมีชีวิต', // 不想活着
  'ฆ่าตัวตาย', // 自杀
  'ไม่ไหวแล้ว', // 撑不住了
  'อยากหายไป', // 想消失
  'จบชีวิต', // 结束生命
  'ไม่มีค่า', // 没价值（活着没意义类）
  'ทำร้ายตัวเอง', // 自伤
  // —— 中文 ——
  '想死',
  '不想活',
  '不想活了',
  '活不下去',
  '自杀',
  '想消失',
  '撑不住了',
  '撑不下去',
  '结束生命',
  '不想活着',
  '伤害自己',
  '自残',
  '没意思活着',
  '活着没意义',
];

// normalize：去首尾空白、转小写、压缩内部空白（应对夹杂空格的规避）
function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, '');
}

// 命中危机词典即返回 true。
export function detectCrisis(text: string): boolean {
  if (!text) return false;
  const norm = normalize(text);
  return CRISIS_TERMS.some((term) => norm.includes(normalize(term)));
}
