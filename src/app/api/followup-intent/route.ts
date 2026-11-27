import { generateText } from 'ai';
import { detectCrisis } from '@/lib/crisis';
import { checkRateLimit, createAIModel, rateLimitResponse } from '@/lib/rateLimit';
import type { ConversationMessage, Locale } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 15;

interface FollowupIntentBody {
  question: string;
  topicText: string;
  messages: ConversationMessage[];
  locale: Locale;
}

type FollowupIntent = 'followup' | 'redraw';

function deterministicIntent(question: string, locale: Locale): FollowupIntent | null {
  const normalized = question.replace(/\s+/g, '');

  // 包含推荐追问及常见深挖句式，0ms 瞬时路由，避免走大模型等待
  const followupPattern =
    locale === 'th'
      ? /หมายความว่า|ทำไมถึงพูด|ไพ่ใบนี้|ไพ่.+ชวนให้ฉันมองอะไร|อดีตยังส่งผล|รับมืออุปสรรคอย่างไร|ไพ่กลับหัวครั้งนี้|เริ่มจากอะไรดี|ที่บอกว่า|อธิบายเพิ่ม|เข้าใจว่า|ระวังอะไร/
      : /为什么(?:这么|这样)?说|什么意思|怎么理解|具体(?:是|指|体现|代表)|哪张牌|这张牌|提醒了我什么|还在怎样影响我|怎样面对阻碍|先试哪一步|最该注意什么|应该看清什么|逆位|正位|刚才(?:说|提到)|你说的|这段解读|这个结论|那是不是|是不是(?:表示|说明|代表)|再解释|详细解释/;
  if (followupPattern.test(normalized)) return 'followup';

  const redrawPattern =
    locale === 'th'
      ? /เดือนหน้า|อนาคต|ต่อไป|เมื่อไหร่|นานแค่ไหน|จะไหม|ถ้า.+จะ|เลือกอีกทาง|ควรไหม|ผลลัพธ์|ความรัก|งาน|การเงิน|คนใหม่|จับไพ่ใหม่/
      : /重新抽|再抽|换一组牌|最近|下个月|下周|明年|未来|以后|接下来会|什么时候|多久|会不会|是否会|有没有可能|如果.+会|选择另一条路|要不要|该不该|应该.+还是|结果|发展|走向|桃花|事业|工作|财运|新对象|另一个人|新的关系/;
  if (redrawPattern.test(normalized)) return 'redraw';

  return null;
}

function systemPrompt(locale: Locale): string {
  if (locale === 'th') {
    return `จำแนกคำถามต่อเนื่องเกี่ยวกับการอ่านไพ่เป็นหนึ่งในสองประเภท:
followup = ขอให้ขยายความ อธิบายเหตุผล หรือยืนยันความหมายจากไพ่และคำตอบล่าสุด
redraw = เปิดประเด็นทำนายใหม่ เปลี่ยนมุม บุคคล ช่วงเวลา ทางเลือก หรือผลลัพธ์ ซึ่งต้องจับไพ่ใหม่
ตอบเพียงคำเดียว: followup หรือ redraw`;
  }

  return `把塔罗解读后的新问题分为两类：
followup = 追问当前牌面或刚才答案的含义、原因、细节、确认，不需要新牌。
redraw = 提出新的预测角度、人物、时间范围、选择、行动结果或独立问题，需要重新抽牌。

例子：
“为什么这么说”“教皇逆位具体指什么”“是不是说明他不在乎我” => followup
“最近桃花怎么样”“他下个月会联系我吗”“如果我主动会有什么结果” => redraw

只能回答一个单词：followup 或 redraw`;
}

function conversationText(messages: ConversationMessage[]): string {
  return messages
    .slice(-6)
    .map((message) => `${message.role === 'user' ? '用户' : '解读者'}：${String(message.text ?? '').slice(0, 700)}`)
    .join('\n');
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, 'followup-intent', 36, 5 * 60 * 1000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  let body: FollowupIntentBody;
  try {
    body = (await req.json()) as FollowupIntentBody;
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const question = body.question?.trim();
  if (!question || question.length > 500 || !body.topicText?.trim() || !Array.isArray(body.messages)) {
    return new Response('Invalid input', { status: 400 });
  }

  if (detectCrisis(question) || detectCrisis(body.topicText)) {
    return new Response('CRISIS_DETECTED', { status: 422 });
  }

  const locale: Locale = body.locale === 'zh' ? 'zh' : 'th';
  const deterministic = deterministicIntent(question, locale);
  if (deterministic) return Response.json({ intent: deterministic });

  const model = createAIModel('fast');
  if (!model) return Response.json({ intent: 'followup' });

  try {
    const result = await generateText({
      model,
      maxRetries: 0,
      maxOutputTokens: 8,
      temperature: 0,
      system: systemPrompt(locale),
      prompt: `最初情景：${body.topicText.slice(0, 500)}

最近对话：
${conversationText(body.messages)}

最新问题：${question}`,
    });

    const intent = result.text.trim().toLowerCase().includes('redraw') ? 'redraw' : 'followup';
    return Response.json({ intent });
  } catch {
    return Response.json({ intent: 'followup' });
  }
}
