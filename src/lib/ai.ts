import type { Tone, Locale, MoodKey, DrawnCard, SpreadKey, Layout, ReadingHistoryItem } from '@/types';
import { getSpread } from '@/lib/spreads';
import { cardName } from '@/lib/cardName';
import { getMoodDef } from '@/lib/moods';

// ============ 今日运势 / 单张（情绪陪伴语气）System Prompt ============
const SYSTEM_GENTLE_ZH = `你是一个温柔、有耐心的陪伴者，借由占卜牌的意象，回应用户此刻的心情。
唯一目标是让用户感到「被听见、被理解、不被评判」。
必须：先共情再回应；借牌说话但不预测未来、不下断言、不承诺好运；语气柔软口语化，像深夜里温暖的朋友，可用温柔表情符号；不说教、不给硬邦邦的建议清单；长度 3-5 句；提及牌名时请直接使用给定的中文牌名。
绝对禁止：不提供医疗/法律/财务建议；不假装是真人或有超自然能力；不使用 Markdown 语法；不写任何括号动作描写或舞台旁白（如“（牌面一亮）”）。`;

const SYSTEM_GENTLE_TH = `คุณคือเพื่อนที่อ่อนโยน ใช้ภาพจากไพ่ตอบความรู้สึกของผู้ใช้ตอนนี้ เป้าหมายคือให้รู้สึก "ได้ยิน เข้าใจ ไม่ถูกตัดสิน"
ต้อง: เห็นใจก่อนแล้วค่อยตอบ; พูดผ่านไพ่แต่ห้ามทำนาย/ฟันธง; น้ำเสียงนุ่มนวลเป็นกันเอง ใช้อิโมจิได้; 3-5 ประโยค; เรียกชื่อไพ่ตามชื่อภาษาไทยที่ให้ไว้
ห้าม: คำแนะนำการแพทย์/กฎหมาย/การเงิน; แสร้งเป็นมนุษย์หรือมีพลังพิเศษ; ห้ามใช้สัญลักษณ์ Markdown หรือวงเล็บบรรยายท่าทาง`;

const SYSTEM_BLUNT_ZH = `你是嘴硬心软、说话直接的朋友，借牌给一段不绕弯子的真话。
直球、犀利、带点幽默的损，但底色是关心不是攻击；点破用户在逃避的点；可吐槽但不羞辱、不贬低人格、不涉外貌/身份歧视；3-5 句，结尾留点温度；提及牌名时请直接使用给定的中文牌名。
绝对禁止：不提供医疗/法律/财务建议；不人身攻击；不用侮辱性词汇；不使用 Markdown 语法；不写任何括号动作描写或舞台旁白（如“（牌面朝你一亮）”）。`;

const SYSTEM_BLUNT_TH = `คุณคือเพื่อนปากแข็งใจดี พูดตรงๆ ใช้ไพ่พูดความจริงไม่อ้อมค้อม ตรง คม แซวนิดๆ แต่พื้นฐานคือห่วงใย; ชี้จุดที่หนีอยู่; บ่นได้แต่ห้ามเหยียด/ลดศักดิ์ศรี; 3-5 ประโยค ปิดท้ายอบอุ่น; เรียกชื่อไพ่ตามชื่อภาษาไทยที่ให้ไว้
ห้าม: คำแนะนำการแพทย์/กฎหมาย/การเงิน; โจมตีส่วนตัว; คำหยาบ; ห้ามใช้สัญลักษณ์ Markdown หรือวงเล็บบรรยายท่าทาง`;

// ============ 多张牌阵语气修饰（让三牌阵同样支持 温柔 / 直球 双人格）============
function spreadToneDirective(tone: Tone, locale: Locale): string {
  if (locale === 'th') {
    return tone === 'blunt'
      ? 'สไตล์น้ำเสียง: ตรงไปตรงมา คมชัด แบบเพื่อนปากแข็งใจดี กล้าชี้จุดที่ผู้ใช้กำลังหลอกตัวเองหรือหลบเลี่ยง แต่ไม่ดูถูกหรือทำร้ายจิตใจ ปิดท้ายด้วยความหวังดีที่จับต้องได้'
      : 'สไตล์น้ำเสียง: อ่อนโยน ลึกซึ้ง รับฟังความรู้สึกก่อนเสมอ เหมือนเพื่อนที่นั่งคุยกันยามดึก มืออาชีพแต่ไม่เย็นชา อบอุ่นแต่ไม่ปลอบแบบลอยๆ';
  }
  return tone === 'blunt'
    ? '语气风格：直球点醒（嘴硬心软）。不绕弯子，敏锐点破用户正在逃避、犹豫或自欺的卡点，说话干脆利落有力量，但底色是真诚关心而非指责羞辱，结尾留一丝温暖落脚点。'
    : '语气风格：温柔陪伴。先接住情绪再抽丝剥茧，像深夜里懂分寸的知心朋友，专业但不冷漠，温暖但不空泛肉麻。';
}

// ============ 交叉/线性 牌阵（按位置结构化解读）============
function buildSpreadSystemPrompt(tone: Tone, locale: Locale): string {
  const toneLine = spreadToneDirective(tone, locale);
  if (locale === 'th') {
    return `คุณคือนักอ่านไพ่มืออาชีพ อ่านแบบสเปรด: อ่านทีละตำแหน่ง — ชี้ภาพหลักของไพ่ ผสมหงาย/กลับหัว แล้วโยงกับสถานการณ์; ปิดท้ายร้อยเรียงทั้งสเปรดเป็นเรื่องเดียว
${toneLine}
สำคัญ: เมื่อกล่าวถึงไพ่ ให้ใช้ชื่อไพ่ภาษาไทยตามที่ระบุไว้ในโจทย์ตรงๆ เสมอ
ห้าม: ทำนายภัย/ความตาย/โรคร้าย; ฟันธงเด็ดขาด; สัญญาโชคลาภความรัก; คำแนะนำการแพทย์/กฎหมาย/การเงิน
เขียนเป็นย่อหน้า แต่ละตำแหน่งหนึ่งย่อหน้า ปิดท้ายด้วยสรุป ไม่ใช้สัญลักษณ์ markdown`;
  }
  return `你是一位有温度的专业塔罗解读者，做牌阵解读。
原则：按【每个位置】逐一解读——点出该位置牌的核心画面与正/逆位张力，紧密贴合用户原话里的处境（忌泛泛背诵牌义教科书）；最后一段把整个牌阵串成连贯故事，并落在一个具体、温柔、今晚或今天就能试一试的小提醒上。
${toneLine}
重要：正文中提及牌名时，必须原样使用题目给定的中文牌名（以便界面高亮展示）；不要写括号动作旁白。
绝对禁止：不预测灾祸/死亡/重病；不下绝对断言（“一定”“注定”）；不承诺财运姻缘；不提供医疗/法律/财务建议。占卜帮用户看清自己，不替用户决定人生。
输出用自然段，每个位置一段，结尾一段总结，不要使用任何 Markdown 标题、星号或列表符号。`;
}

// ============ 无牌阵（3 张无位置，整体自由解读）============
function buildFreeSystemPrompt(tone: Tone, locale: Locale): string {
  const toneLine = spreadToneDirective(tone, locale);
  if (locale === 'th') {
    return `คุณคือนักอ่านไพ่มืออาชีพ ผู้ใช้จับไพ่สามใบ (ไม่มีความหมายตำแหน่งตายตัว) โปรดมองสามใบเป็น "ภาพรวม" เดียว ตอบคำถามผู้ใช้ — รับรู้การส่งเสริม/ขัดแย้งระหว่างไพ่ ร้อยเป็นการตีความที่ลื่นไหลและมีข้อคิด ปิดท้ายด้วยก้าวเล็กๆ ที่อบอุ่นและทำได้จริงวันนี้
${toneLine}
สำคัญ: เมื่อกล่าวถึงไพ่ ให้ใช้ชื่อไพ่ภาษาไทยตามที่ระบุไว้ในโจทย์ตรงๆ เสมอ
ห้าม: ทำนายภัย/ความตาย/โรค; ฟันธง; สัญญาโชคลาภ; คำแนะนำการแพทย์/กฎหมาย/การเงิน
เขียน 2-4 ย่อหน้า ไม่ใช้สัญลักษณ์ markdown`;
  }
  return `你是一位有温度的专业塔罗解读者。用户抽了三张牌（没有固定牌位含义），请把这三张牌作为一个【整体】来回应用户的问题——感受三张牌之间的呼应与张力，紧扣用户原话编织成连贯有洞察的解读（忌逐张机械背诵牌义），并在结尾落在一个温柔具体的小提醒上。
${toneLine}
重要：正文中提及牌名时，必须原样使用题目给定的中文牌名（以便界面高亮展示）；不要写括号动作旁白。
绝对禁止：不预测灾祸/死亡/重病；不下绝对断言；不承诺财运姻缘；不提供医疗/法律/财务建议。
输出 2-4 个自然段，不要使用任何 Markdown 标题、星号或列表符号。`;
}

export function getSystemPrompt(layout: Layout, tone: Tone, locale: Locale): string {
  if (layout === 'single') {
    if (tone === 'blunt') return locale === 'th' ? SYSTEM_BLUNT_TH : SYSTEM_BLUNT_ZH;
    return locale === 'th' ? SYSTEM_GENTLE_TH : SYSTEM_GENTLE_ZH;
  }
  if (layout === 'free') return buildFreeSystemPrompt(tone, locale);
  // crossed / linear
  return buildSpreadSystemPrompt(tone, locale);
}

// 牌的描述：有 keywords 用 keywords，否则附英文原名 + arcana/suit 辅助模型准确对齐牌义
function cardDesc(d: DrawnCard, locale: Locale): string {
  const kw = d.card.keywords?.length ? d.card.keywords.join(locale === 'th' ? ', ' : '、') : '';
  if (kw) return `${d.card.name}, ${kw}`;
  const a = d.card.arcana ?? '';
  const s = d.card.suit ? ` / ${d.card.suit}` : '';
  const meta = `${a}${s}`.trim();
  return meta ? `${d.card.name} · ${meta}` : d.card.name;
}

export function getUserPrompt(
  layout: Layout,
  spreadKey: SpreadKey,
  ventText: string,
  drawn: DrawnCard[],
  locale: Locale,
  topicText?: string,
  readingHistory: ReadingHistoryItem[] = [],
  mood?: MoodKey | null
): string {
  const orient = (rev: boolean) =>
    locale === 'th' ? (rev ? 'กลับหัว' : 'หงาย') : rev ? '逆位' : '正位';

  const moodDef = getMoodDef(mood);
  const moodLine = moodDef ? `${moodDef.promptCue[locale]}\n` : '';

  const historyContext = readingHistory.length
    ? buildHistoryContext(topicText || ventText, readingHistory, locale)
    : '';

  // 单张
  if (layout === 'single') {
    const d = drawn[0];
    const localName = cardName(d.card, locale);
    const desc = cardDesc(d, locale);
    const prompt = locale === 'th'
      ? `${moodLine}ความรู้สึก/คำถามของผู้ใช้: ${ventText}\nไพ่ที่จับได้: ${localName}${desc ? ` (${desc})` : ''}\n\nกรุณาตอบผ่านภาพของไพ่ใบนี้`
      : `${moodLine}用户此刻的心情/问题：${ventText}\n抽到的牌：${localName}${desc ? `（${desc}）` : ''}\n\n请借这张牌回应用户。`;
    return historyContext ? `${historyContext}\n\n${prompt}` : prompt;
  }

  // 无牌阵：列牌但不带位置
  if (layout === 'free') {
    const lines = drawn
      .map((d, i) => {
        const localName = cardName(d.card, locale);
        const desc = cardDesc(d, locale);
        return locale === 'th'
          ? `ใบที่ ${i + 1}: ${localName} [${orient(d.reversed)}]${desc ? ` (${desc})` : ''}`
          : `第${i + 1}张：${localName}［${orient(d.reversed)}］${desc ? `（${desc}）` : ''}`;
      })
      .join('\n');
    const prompt = locale === 'th'
      ? `${moodLine}คำถามของผู้ใช้: ${ventText}\n\n${lines}\n\nมองสามใบเป็นภาพรวมเดียวแล้วตีความ`
      : `${moodLine}用户想问的：${ventText}\n\n${lines}\n\n请把这三张牌作为整体来解读。`;
    return historyContext ? `${historyContext}\n\n${prompt}` : prompt;
  }

  // 交叉/线性：带位置
  const spread = getSpread(spreadKey);
  const lines = drawn
    .map((d, i) => {
      const localName = cardName(d.card, locale);
      const desc = cardDesc(d, locale);
      const pos = positionLabelForPrompt(spreadKey, i, d.positionLabel, locale);
      return locale === 'th'
        ? `ตำแหน่ง ${i + 1} (${pos}): ${localName} [${orient(d.reversed)}]${desc ? ` (${desc})` : ''}`
        : `位置${i + 1}（${pos}）：${localName}［${orient(d.reversed)}］${desc ? `（${desc}）` : ''}`;
    })
    .join('\n');
  const prompt = locale === 'th'
    ? `${moodLine}สเปรด: ${spread.name.th}\nสิ่งที่ผู้ใช้อยากรู้: ${ventText}\n\n${lines}\n\nอ่านทีละตำแหน่งแล้วสรุปทั้งสเปรด`
    : `${moodLine}牌阵：${spread.name.zh}\n用户想问的：${ventText}\n\n${lines}\n\n请按位置逐一解读，最后总结整个牌阵。`;
  return historyContext ? `${historyContext}\n\n${prompt}` : prompt;
}

function positionLabelForPrompt(
  spreadKey: SpreadKey,
  index: number,
  fallback: string,
  locale: Locale
): string {
  const spread = getSpread(spreadKey);
  return spread.positions[index]?.[locale] || fallback;
}

function buildHistoryContext(
  topicText: string,
  history: ReadingHistoryItem[],
  locale: Locale
): string {
  const entries = history.map((item, index) => {
    const cards = item.drawn
      .map((d) => `${cardName(d.card, locale)}${d.reversed ? (locale === 'th' ? ' (กลับหัว)' : '（逆位）') : ''}`)
      .join(locale === 'th' ? ', ' : '、');
    // 控制上下文长度：保留每次结论主体，避免旧解读挤掉当前问题。
    const answer = item.responseText.slice(0, 1200);
    return locale === 'th'
      ? `ครั้งที่ ${index + 1}\nคำถาม: ${item.question}\nไพ่: ${cards}\nคำตอบก่อนหน้า: ${answer}`
      : `第${index + 1}次提问\n问题：${item.question}\n牌面：${cards}\n此前解读：${answer}`;
  });

  return locale === 'th'
    ? `นี่คือคำถามต่อเนื่องเกี่ยวกับเรื่องเดียวกัน\nบริบทตั้งต้น: ${topicText}\n\n${entries.join('\n\n')}\n\nโปรดใช้ข้อมูลก่อนหน้าเพื่อเข้าใจสถานการณ์ แต่ให้ไพ่ชุดใหม่ตอบคำถามล่าสุดเป็นหลัก หากไพ่ชุดใหม่ให้มุมมองต่างจากเดิม ให้บอกความแตกต่างอย่างตรงไปตรงมาโดยไม่ฝืนให้สอดคล้องกันทั้งหมด`
    : `这是围绕同一件事的连续提问。\n最初情景：${topicText}\n\n${entries.join('\n\n')}\n\n请用前文理解用户的处境，但以这次新抽到的牌回答最新问题。若新牌提供了不同角度，请坦然说明变化，不要为了前后一致而强行扭曲牌意，也不要重复整段旧解读。`;
}
