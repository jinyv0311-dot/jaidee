import type { Locale } from '@/types';

// 轻量客户端 i18n —— 决策点：用简单字典 + Zustand 切换替代 next-intl 中间件，
// 满足 PRD「泰/中双语切换」且在 Next 16 上更稳。泰语为主语言。
export interface Messages {
  appName: string;
  tagline: string;
  inputPlaceholder: string;
  examples: string[];
  submit: string;
  charCount: (n: number, max: number) => string;
  toneGentle: string;
  toneBlunt: string;
  toneGentleHint: string;
  toneBluntHint: string;
  thinking: string;
  backHome: string;
  drawAgain: string;
  switchTone: string;
  errorTimeout: string;
  errorUnavailable: string;
  errorRateLimit: string;
  errorGeneric: string;
  retry: string;
  continueTopic: string;
  continueTopicHint: string;
  followupPlaceholder: string;
  followupSuggestions: string[];
  continueDraw: string;
  newTopic: string;
  cancel: string;
  sameTopicRound: (n: number) => string;
  previousQuestions: string;
  conversationTitle: string;
  conversationHint: string;
  followupInputLabel: string;
  sendFollowup: string;
  decidingRoute: string;
  redrawForQuestion: string;
  redrawNotice: string;
  remainingTurns: (n: number) => string;
  turnsExhausted: string;
  // 分享签文与音效
  shareCard: string;
  savePoster: string;
  copyReading: string;
  copied: string;
  soundOn: string;
  soundOff: string;
  // 牌阵升级
  chooseSpread: string;
  chargeClickHint: string; // 鼠标/键盘端单击提示
  chargeHint: string; // 长按注能提示
  dragHint: string;   // 牌轮交互提示
  gathering: string;  // 选满后飞拢定格提示
  shuffleHint: (n: number) => string;
  pickProgress: (picked: number, total: number) => string;
  reversed: string;
  upright: string;
  back: string;
  // 对话先行新架构
  dailyEntry: string;    // 今日运势小入口标签
  dailyEntryHint: string;// 今日运势小入口副标题
  spreadChoiceLabel: string;
  spreadAuto: string;
  spreadAutoHint: string;
  // 危机关怀卡（功能 D，非 AI 生成的静态文案）
  crisisTitle: string;
  crisisBody: string;
  crisisResourceLabel: string; // "求助资源"小标题
  crisisDisclaimer: string;    // 不替代专业帮助的边界声明
}

const messages: Record<Locale, Messages> = {
  th: {
    appName: 'Jaidee',
    tagline: 'คืนนี้เป็นยังไงบ้าง? เล่าให้ฟังหน่อยสิ',
    inputPlaceholder: 'พิมพ์สิ่งที่อยู่ในใจตอนนี้... ที่นี่ปลอดภัย ไม่มีใครตัดสินเธอ',
    examples: ['เหนื่อยจัง', 'เรื่องความรักมันสับสน', 'ไม่รู้จะไปต่อยังไง'],
    submit: 'เริ่มจับไพ่',
    charCount: (n: number, max: number) => `${n}/${max}`,
    toneGentle: 'อ่อนโยน',
    toneBlunt: 'ตรงๆ',
    toneGentleHint: 'โหมดอ่อนโยน: รับฟังและค่อยๆ ชวนมอง',
    toneBluntHint: 'โหมดตรงๆ: ปากแข็งใจดี ชี้จุดตรงไปตรงมา',
    thinking: 'กำลังตั้งใจฟังเธออยู่นะ...',
    backHome: 'กลับหน้าหลัก',
    drawAgain: 'จับใหม่อีกใบ',
    switchTone: 'เปลี่ยนน้ำเสียง',
    errorTimeout: 'มันเผลอใจลอยไปนิดนึง... ลองอีกทีไหม?',
    errorUnavailable: 'ตอนนี้ยังเชื่อมต่อคำอ่านไม่ได้ รอสักครู่แล้วลองใหม่นะ',
    errorRateLimit: 'วันนี้ถามถี่ไปนิด พักหายใจสักครู่แล้วลองใหม่นะ',
    errorGeneric: 'ตอนนี้มันพูดไม่ออกสักหน่อย เดี๋ยวลองใหม่นะ',
    retry: 'ลองอีกครั้ง',
    continueTopic: 'ถามต่อเรื่องนี้',
    continueTopicHint: 'เราจะจำเรื่องเดิม ไพ่ และคำตอบก่อนหน้า แล้วจับไพ่ใหม่สำหรับคำถามนี้',
    followupPlaceholder: 'เกี่ยวกับเรื่องนี้ ยังอยากรู้อะไรอีก?',
    followupSuggestions: ['ตอนนี้ควรระวังอะไร?', 'ถ้าเลือกอีกทางจะเป็นอย่างไร?', 'ขั้นต่อไปควรมองอะไร?'],
    continueDraw: 'จับไพ่ต่อ',
    newTopic: 'เริ่มเรื่องใหม่',
    cancel: 'ยกเลิก',
    sameTopicRound: (n) => `เรื่องเดิม · คำถามที่ ${n}`,
    previousQuestions: 'คำถามก่อนหน้าในเรื่องนี้',
    conversationTitle: 'คำอ่านไพ่โดยรวม',
    conversationHint: 'ถามต่อได้เลย เราจะดูว่าควรอ่านไพ่เดิมหรือจับไพ่ใหม่',
    followupInputLabel: 'คำถามต่อเนื่อง',
    sendFollowup: 'ส่งคำถาม',
    decidingRoute: 'กำลังดูคำถาม...',
    redrawForQuestion: 'จับไพ่ใหม่',
    redrawNotice: 'คำถามนี้เหมาะกับการเปิดมุมมองใหม่ ลองตั้งจิตเลือกไพ่ชุดใหม่นะ',
    remainingTurns: (n) => `เหลือ ${n} ครั้ง`,
    turnsExhausted: 'ใช้สิทธิ์ถามต่อครบแล้ว',
    shareCard: 'การ์ดข้อความ',
    savePoster: 'บันทึกรูปไพ่',
    copyReading: 'คัดลอกคำอ่าน',
    copied: 'คัดลอกแล้ว',
    soundOn: 'เปิดเสียงพิธีการ',
    soundOff: 'ปิดเสียง',
    chooseSpread: 'วันนี้อยากให้ไพ่ช่วยแบบไหน?',
    chargeClickHint: 'คลิกกองไพ่ เพื่อส่งความรู้สึกในใจลงไป',
    chargeHint: 'กดค้างที่กองไพ่ ส่งความรู้สึกในใจลงไป',
    dragHint: 'ไพ่จะไหลไปเรื่อยๆ วางเมาส์บนไพ่เพื่อหยุด แล้วคลิกเลือก',
    gathering: 'ไพ่ของเธอกำลังมารวมกัน...',
    shuffleHint: (n) => `แตะเลือกไพ่ ${n} ใบที่สะดุดใจ`,
    pickProgress: (p, t) => `เลือกแล้ว ${p}/${t}`,
    reversed: 'กลับหัว',
    upright: 'หงาย',
    back: 'ย้อนกลับ',
    dailyEntry: 'จับไพ่วันนี้',
    dailyEntryHint: 'ยังไม่มีเรื่องอะไร แค่อยากดูดวงวันนี้',
    spreadChoiceLabel: 'ให้ไพ่ช่วยเลือกวิธีอ่าน',
    spreadAuto: 'อัตโนมัติ',
    spreadAutoHint: 'เดี๋ยวเราเลือกจากสิ่งที่เธอเล่า',
    crisisTitle: 'ฟังดูเหมือนตอนนี้เธอกำลังเจ็บปวดมากๆ',
    crisisBody:
      'เธอไม่ได้อยู่คนเดียวนะ และสิ่งที่เธอรู้สึกอยู่มันสำคัญ ตอนนี้ขอแค่หายใจช้าๆ ไปด้วยกันก่อน ถ้าอยากคุยกับใครสักคนที่พร้อมรับฟังจริงๆ ลองติดต่อช่องทางด้านล่างนะ',
    crisisResourceLabel: 'ช่องทางขอความช่วยเหลือ',
    crisisDisclaimer:
      'เราไม่ใช่บริการช่วยเหลือทางจิตเวช เราแค่อยากพาเธอไปหาคนที่ช่วยได้จริงๆ',
  },
  zh: {
    appName: 'Jaidee',
    tagline: '今天过得怎么样？把心里的话说给我听听吧',
    inputPlaceholder: '把此刻心里的话打出来吧……这里很安全，没人会评判你',
    examples: ['我好累', '感情上有点迷茫', '不知道该怎么走下去'],
    submit: '开始抽牌',
    charCount: (n: number, max: number) => `${n}/${max}`,
    toneGentle: '温柔',
    toneBlunt: '直球',
    toneGentleHint: '温柔陪伴：先共情接住情绪，再温柔拆解',
    toneBluntHint: '直球点醒：嘴硬心软，不绕弯子点破卡点',
    thinking: '正在认真听你说……',
    backHome: '回到主页',
    drawAgain: '再抽一张',
    switchTone: '换个语气',
    errorTimeout: '它好像走神了一下……要不再试一次？',
    errorUnavailable: '解读服务暂时连接不上，请稍等片刻再试',
    errorRateLimit: '提问稍微太密集啦，深呼吸等一小会儿再试吧',
    errorGeneric: '它现在有点说不出话，等一下再来好吗？',
    retry: '重试',
    continueTopic: '继续问这件事',
    continueTopicHint: '会记住原来的情景、牌面和解读，再为这个相关问题重新抽牌',
    followupPlaceholder: '关于这件事，你还想知道什么？',
    followupSuggestions: ['我现在最该注意什么？', '如果选择另一条路呢？', '接下来我应该看清什么？'],
    continueDraw: '继续抽牌',
    newTopic: '开始新话题',
    cancel: '取消',
    sameTopicRound: (n) => `同一件事 · 第 ${n} 次提问`,
    previousQuestions: '这件事的前文',
    conversationTitle: '整体解读',
    conversationHint: '写下追问，我们会判断沿用这组牌还是重新抽牌。',
    followupInputLabel: '追问内容',
    sendFollowup: '发送',
    decidingRoute: '正在判断…',
    redrawForQuestion: '再次抽牌',
    redrawNotice: '这个问题开启了新的角度，来为它重新选一组牌吧',
    remainingTurns: (n) => `剩余 ${n} 次`,
    turnsExhausted: '本次追问次数已用完',
    shareCard: '生成签文卡',
    savePoster: '保存图片',
    copyReading: '复制解读',
    copied: '已复制',
    soundOn: '开启仪式音效',
    soundOff: '静音',
    chooseSpread: '今天想让牌怎么陪你？',
    chargeClickHint: '点击牌堆，把心里的意念注入进去',
    chargeHint: '长按牌堆，把心里的意念注入进去',
    dragHint: '牌会自动流动，鼠标移到牌上会停下，点击选中',
    gathering: '属于你的牌，正在汇聚……',
    shuffleHint: (n) => `凭直觉，点选 ${n} 张属于你的牌`,
    pickProgress: (p, t) => `已选 ${p}/${t}`,
    reversed: '逆位',
    upright: '正位',
    back: '返回',
    dailyEntry: '抽张今日牌',
    dailyEntryHint: '没什么具体的事，只想看看今天',
    spreadChoiceLabel: '让牌自己判断怎么陪你',
    spreadAuto: '自动判断',
    spreadAutoHint: '会根据你写的话选择牌阵',
    crisisTitle: '听起来你现在真的很难熬',
    crisisBody:
      '你不是一个人，你此刻的感受很重要。先慢慢呼吸，我陪着你。如果愿意找一个真正会认真听你说话的人，下面这些方式可以联系。',
    crisisResourceLabel: '求助方式',
    crisisDisclaimer: '我们不是心理危机干预服务，只是想把你带到真正能帮上忙的人那里。',
  },
};

export function getMessages(locale: Locale): Messages {
  return messages[locale];
}
