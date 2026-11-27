'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Flame, LoaderCircle, RotateCcw, Send, Sparkles } from 'lucide-react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import { getSpread } from '@/lib/spreads';
import { detectCrisis } from '@/lib/crisis';
import { cardName } from '@/lib/cardName';
import '@/app/reading-dialog.css';
import { ResponseActions } from './ResponseActions';
import { ShareReadingActions } from './ShareReadingButton';
import type { ConversationMessage, ErrorType } from '@/types';

function messageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cleanModelText(text: string): string {
  return text
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\*{1,3}/g, '')
    .replace(/_{2,3}/g, '')
    .replace(/`{1,3}/g, '');
}

// Emphasise only card names that are actually present in the reading.
function readingParagraph(text: string, names: string[]) {
  if (!names.length) return text;
  const escaped = names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, i) =>
    names.includes(part) ? <strong key={i}>{part}</strong> : part
  );
}

function syncReadingEdges(node: HTMLDivElement) {
  const fade = (distance: number) => `${distance <= 1 ? 0 : Math.min(18, Math.round(distance))}px`;
  const top = fade(node.scrollTop);
  const bottom = fade(node.scrollHeight - node.clientHeight - node.scrollTop);
  if (node.style.getPropertyValue('--fade-top') !== top) node.style.setProperty('--fade-top', top);
  if (node.style.getPropertyValue('--fade-bottom') !== bottom) node.style.setProperty('--fade-bottom', bottom);
}

export function ReadingResponse() {
  const step = useSessionStore((s) => s.step);
  const drawn = useSessionStore((s) => s.drawn);
  const drawnKey = drawn.map((d) => `${d.card.id}${d.reversed ? 'R' : ''}`).join('-');
  const tone = useSessionStore((s) => s.tone);
  const spreadKey = useSessionStore((s) => s.spreadKey);
  const ventText = useSessionStore((s) => s.ventText);
  const responseText = useSessionStore((s) => s.responseText);
  const errorType = useSessionStore((s) => s.errorType);
  const isGenerating = useSessionStore((s) => s.isGenerating);
  const locale = useSessionStore((s) => s.locale);
  const messages = useSessionStore((s) => s.conversationMessages);
  const remainingTurns = useSessionStore((s) => s.remainingTurns);
  const t = getMessages(locale);

  const [draft, setDraft] = useState('');
  const [chatStream, setChatStream] = useState('');
  const [chatError, setChatError] = useState<ErrorType | null>(null);
  const [failedQuestion, setFailedQuestion] = useState('');
  const [isChatGenerating, setIsChatGenerating] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const ranKey = useRef('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const followLatest = useRef(false);
  const chatting = useRef(false);

  const isDaily = spreadKey ? getSpread(spreadKey).layout === 'single' : false;
  const currentReadingKey = `${ventText}|${drawnKey}`;
  const currentRecorded = messages.some(
    (message) => message.role === 'assistant' && message.readingKey === currentReadingKey
  );

  useEffect(() => {
    if (step !== 'revealing' || drawn.length === 0) return;
    const key = `${drawnKey}|${tone}`;
    if (ranKey.current === key) return;
    ranKey.current = key;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    useSessionStore.getState().setGenerating(true);

    (async () => {
      try {
        const s = useSessionStore.getState();
        const res = await fetch('/api/reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spreadKey: s.spreadKey,
            ventText: s.ventText,
            drawn: s.drawn,
            tone: s.tone,
            locale: s.locale,
            mood: s.mood,
            topicText: s.topicText,
            readingHistory: s.readingHistory.slice(-4),
          }),
          signal: controller.signal,
        });
        if (res.status === 422) {
          useSessionStore.getState().enterCrisis();
          return;
        }
        if (!res.ok || !res.body) {
          useSessionStore.getState().setError(res.status === 429 ? 'rate_limit' : 'ai_error');
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) useSessionStore.getState().appendResponse(cleanModelText(chunk));
        }

        if (useSessionStore.getState().responseText.trim()) {
          useSessionStore.getState().finishReading();
        } else {
          useSessionStore.getState().setError('ai_unavailable');
        }
      } catch (error) {
        if ((error as Error).name === 'AbortError') useSessionStore.getState().setError('ai_timeout');
        else useSessionStore.getState().setError('network');
      } finally {
        clearTimeout(timeout);
      }
    })();
  }, [step, drawnKey, drawn.length, tone, locale]);

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const start = node.querySelector<HTMLElement>('[data-reading-start="true"]');
    if (start) node.scrollTop += start.getBoundingClientRect().top - node.getBoundingClientRect().top -
      parseFloat(getComputedStyle(node).paddingTop);
    followLatest.current = false;
    chatting.current = false;
  }, [currentReadingKey]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node && followLatest.current) node.scrollTop = node.scrollHeight;
  }, [messages, chatStream, chatError]);

  // Fade only where more text lies beyond the edge. Also update when a
  // streamed paragraph grows without the reader scrolling.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (node) syncReadingEdges(node);
  }, [responseText, messages, chatStream, chatError, errorType, isGenerating, locale]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() => syncReadingEdges(node));
    observer.observe(node);
    return () => observer.disconnect();
  }, [isDaily]);

  // 接收来自「牌面灵境端详」弹窗的“带着觉察之问继续追问”联动事件
  useEffect(() => {
    const onPrefill = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === 'string' && detail.trim()) {
        setDraft(detail);
        requestAnimationFrame(() => draftRef.current?.focus());
      }
    };
    window.addEventListener('jaidee-prefill-followup', onPrefill);
    return () => window.removeEventListener('jaidee-prefill-followup', onPrefill);
  }, []);

  const retry = () => {
    ranKey.current = '';
    useSessionStore.getState().switchToneAndRegenerate();
  };

  const submitDirectFollowup = async (overrideQuestion?: string) => {
    const isRetry = Boolean(overrideQuestion);
    const question = (overrideQuestion ?? draft).trim();
    if (!question || remainingTurns <= 0 || isChatGenerating || isGenerating) return;
    if (detectCrisis(question)) {
      useSessionStore.getState().enterCrisis();
      return;
    }

    chatting.current = true;
    followLatest.current = true;
    if (!isRetry) {
      const userMessage: ConversationMessage = {
        id: messageId('user'),
        role: 'user',
        text: question,
      };
      useSessionStore.getState().appendConversationMessage(userMessage);
      setDraft('');
    }
    setChatStream('');
    setChatError(null);
    setFailedQuestion('');
    setIsChatGenerating(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    try {
      const s = useSessionStore.getState();
      const res = await fetch('/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          topicText: s.topicText,
          messages: s.conversationMessages.slice(-12),
          currentCards: s.drawn,
          tone: s.tone,
          locale: s.locale,
        }),
        signal: controller.signal,
      });
      if (res.status === 422) {
        useSessionStore.getState().enterCrisis();
        return;
      }
      if (!res.ok || !res.body) {
        setChatError(res.status === 429 ? 'rate_limit' : 'ai_unavailable');
        setFailedQuestion(question);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let completedText = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (chunk) {
          completedText += chunk;
          setChatStream(cleanModelText(completedText));
        }
      }
      if (!completedText.trim()) throw new Error('empty followup');

      useSessionStore.getState().appendConversationMessage({
        id: messageId('assistant'),
        role: 'assistant',
        text: cleanModelText(completedText),
      });
      useSessionStore.getState().consumeTurn();
      setChatStream('');
    } catch (err) {
      setChatError((err as Error).name === 'AbortError' ? 'ai_timeout' : 'ai_unavailable');
      setFailedQuestion(question);
    } finally {
      clearTimeout(timeout);
      setIsChatGenerating(false);
    }
  };

  const submitAutoRouted = async () => {
    const question = draft.trim();
    if (!question || remainingTurns <= 0 || isChatGenerating || isGenerating || isRouting) return;
    if (detectCrisis(question)) {
      useSessionStore.getState().enterCrisis();
      return;
    }

    setIsRouting(true);
    let intent: 'followup' | 'redraw' = 'followup';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const s = useSessionStore.getState();
      const res = await fetch('/api/followup-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          topicText: s.topicText,
          messages: s.conversationMessages.slice(-8),
          locale: s.locale,
        }),
        signal: controller.signal,
      });
      if (res.status === 422) {
        useSessionStore.getState().enterCrisis();
        return;
      }
      if (res.ok) {
        const result = (await res.json()) as { intent?: 'followup' | 'redraw' };
        if (result.intent === 'redraw') intent = 'redraw';
      }
    } catch {
      intent = 'followup';
    } finally {
      clearTimeout(timeout);
      setIsRouting(false);
    }

    if (intent === 'redraw') {
      useSessionStore.getState().continueTopic(question);
      return;
    }
    await submitDirectFollowup();
  };

  const displayMessages = messages.filter(message =>
    !(message.role === 'user' && message.readingKey === currentReadingKey && message.text === ventText)
  );
  const names = useMemo(() => drawn.map(({card}) => cardName(card, locale)), [drawn, locale]);
  const spreadPrompt =
    spreadKey === 'love'
      ? locale === 'zh'
        ? '对方此刻真正在意的是什么？'
        : 'ตอนนี้อีกฝ่ายกำลังรู้สึกหรือกังวลเรื่องอะไรอยู่?'
      : spreadKey === 'choice'
        ? locale === 'zh'
          ? '这两个选择各自最容易忽略的代价是什么？'
          : 'แต่ละทางเลือกมีสิ่งที่ฉันอาจมองข้ามอะไรอยู่บ้าง?'
        : spreadKey === 'arrow'
          ? locale === 'zh'
            ? '过去还在怎样影响我？'
            : 'อดีตยังส่งผลต่อฉันอย่างไร?'
          : spreadKey === 'trinity'
            ? locale === 'zh'
              ? '我该怎样面对阻碍？'
              : 'ฉันจะรับมืออุปสรรคอย่างไร?'
            : drawn.some((item) => item.reversed)
              ? locale === 'zh'
                ? '怎么理解这次的逆位？'
                : 'ไพ่กลับหัวครั้งนี้หมายถึงอะไร?'
              : t.followupSuggestions[0];
  const prompts = [
    spreadPrompt,
    names[0] ? (locale === 'zh' ? `${names[0]}提醒了我什么？` : `ไพ่${names[0]}ชวนให้ฉันมองอะไร?`) : t.followupSuggestions[1],
    locale === 'zh' ? '我可以先试哪一步？' : 'ฉันจะเริ่มจากอะไรดี?',
  ];
  const composerDisabled = remainingTurns <= 0 || isChatGenerating || isGenerating || isRouting;
  const paragraphs = cleanModelText(responseText).split(/\n+/).map((text) => text.trim()).filter(Boolean);

  const errorMessageFor = (type: ErrorType | null) => {
    if (type === 'ai_timeout') return t.errorTimeout;
    if (type === 'rate_limit') return t.errorRateLimit;
    if (type === 'ai_unavailable') return t.errorUnavailable;
    return t.errorGeneric;
  };

  const hasExtraChat = messages.some((m) => !m.readingKey);
  const toggleConversationTone = () => {
    const next = tone === 'gentle' ? 'blunt' : 'gentle';
    useSessionStore.getState().setTone(next);
    // 若尚未展开多轮追问且不在生成中，直接以新语气重新解读当前这组牌
    if (!hasExtraChat && !isGenerating && !isChatGenerating) {
      ranKey.current = '';
      useSessionStore.getState().switchToneAndRegenerate();
    }
  };

  if (isDaily) {
    return (
      <div className="daily-response-wrap w-full">
        {(responseText || errorType || isGenerating) && (
          <div className="daily-reading-card text-left">
            {responseText ? (
              <div className="token-fade flex flex-col gap-3.5">
                {paragraphs.map((paragraph, index) => (
                  <p key={index} className="daily-reading-paragraph">
                    {readingParagraph(paragraph, names)}
                    {isGenerating && index === paragraphs.length - 1 && (
                      <span className="streaming-star-cursor" aria-hidden="true">✦</span>
                    )}
                  </p>
                ))}
              </div>
            ) : errorType ? null : (
              <p className="text-center py-2" style={{ color: 'var(--daily-muted, var(--color-text-muted))' }}>{t.thinking}</p>
            )}
            {errorType && (
              <div className="text-center py-1">
                <p style={{ color: 'var(--daily-muted, var(--color-text-muted))' }}>
                  {errorMessageFor(errorType)}
                </p>
                <button type="button" className="btn btn-ghost mt-3" onClick={retry}>{t.retry}</button>
              </div>
            )}
          </div>
        )}
        {!isGenerating && responseText && !errorType && (
          <ResponseActions
            onSwitchTone={() => (ranKey.current = '')}
            extraAction={
              <ShareReadingActions
                drawn={drawn}
                spreadKey={spreadKey}
                responseText={responseText}
                locale={locale}
              />
            }
          />
        )}
      </div>
    );
  }

  return (
    <section className="conversation-panel" aria-label={t.conversationTitle}>
      <header className="conversation-header">
        <h2>{t.conversationTitle}</h2>
        <div className="flex items-center gap-2">
          {!isGenerating && responseText && !errorType && (
            <ShareReadingActions
              drawn={drawn}
              spreadKey={spreadKey}
              responseText={responseText}
              locale={locale}
              compact
            />
          )}
          <button
            type="button"
            className="conversation-tone-chip"
            data-tone={tone}
            disabled={isGenerating || isChatGenerating}
            onClick={toggleConversationTone}
            title={tone === 'gentle' ? t.toneGentleHint : t.toneBluntHint}
          >
            {tone === 'gentle' ? <Sparkles size={13} aria-hidden="true" /> : <Flame size={13} aria-hidden="true" />}
            <span>{tone === 'gentle' ? t.toneGentle : t.toneBlunt}</span>
          </button>
          <button
            type="button"
            className="conversation-new-topic"
            onClick={() => useSessionStore.getState().reset()}
            title={t.newTopic}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>{t.newTopic}</span>
          </button>
        </div>
      </header>

      <div className="conversation-scroll" ref={scrollRef} tabIndex={0}
        role="region" aria-label={locale === 'zh' ? '解读与对话记录' : 'คำอ่านไพ่และบทสนทนา'}
        onScroll={event => {
          const node = event.currentTarget;
          syncReadingEdges(node);
          followLatest.current = chatting.current && node.scrollHeight - node.scrollTop - node.clientHeight < 32;
        }}>
        {displayMessages.map((message) => (
          <article key={message.id} className={`conversation-message ${message.role}`}
            data-reading-start={message.role === 'assistant' && message.readingKey === currentReadingKey}>
            {cleanModelText(message.text).split(/\n+/).filter(Boolean).map((paragraph, index) => (
              <p key={index}>{message.role === 'assistant' ? readingParagraph(paragraph, message.cards
                ? message.cards.map(({ card }) => cardName(card, locale)) : names) : paragraph}</p>
            ))}
          </article>
        ))}

        {!currentRecorded && (
            <article className="conversation-message assistant current" data-reading-start="true">
              {responseText
                ? paragraphs.map((paragraph, index) => (
                    <p key={index}>
                      {readingParagraph(paragraph, names)}
                      {isGenerating && index === paragraphs.length - 1 && (
                        <span className="streaming-star-cursor" aria-hidden="true">✦</span>
                      )}
                    </p>
                  ))
                : errorType
                  ? (
                    <div>
                      <p>{errorMessageFor(errorType)}</p>
                      <button type="button" className="btn btn-ghost mt-3" onClick={retry}>{t.retry}</button>
                    </div>
                  )
                  : <p className="conversation-thinking">{t.thinking}</p>}
            </article>
        )}

        {chatStream && (
          <article className="conversation-message assistant current">
            {chatStream.split(/\n+/).filter(Boolean).map((paragraph, index, arr) => (
              <p key={index}>
                {readingParagraph(paragraph, names)}
                {isChatGenerating && index === arr.length - 1 && (
                  <span className="streaming-star-cursor" aria-hidden="true">✦</span>
                )}
              </p>
            ))}
          </article>
        )}
        {chatError && (
          <article className="conversation-message assistant error">
            <p>{errorMessageFor(chatError)}</p>
            {failedQuestion && (
              <button
                type="button"
                className="btn btn-ghost mt-2.5 text-xs"
                style={{ padding: '5px 12px', minHeight: 30 }}
                onClick={() => void submitDirectFollowup(failedQuestion)}
              >
                {t.retry}
              </button>
            )}
          </article>
        )}
      </div>

      <footer className="conversation-composer">
        <div className="conversation-star-rule" aria-hidden="true">✦</div>
        {remainingTurns > 0 && (
          <div className="reading-prompts" role="group" aria-label={locale === 'zh' ? '推荐追问' : 'คำถามแนะนำ'}>
            {prompts.map(prompt => <button key={prompt} type="button" disabled={composerDisabled}
              onClick={() => { setDraft(prompt); draftRef.current?.focus(); }}>{prompt}</button>)}
          </div>
        )}
        <textarea
          ref={draftRef}
          aria-label={t.followupInputLabel}
          value={draft}
          maxLength={500}
          rows={2}
          disabled={composerDisabled}
          placeholder={remainingTurns > 0 ? t.conversationHint : t.turnsExhausted}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
              event.preventDefault();
              void submitAutoRouted();
            }
          }}
        />
        <div className="conversation-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!draft.trim() || remainingTurns <= 0 || isChatGenerating || isGenerating || isRouting}
            onClick={() => void submitAutoRouted()}
          >
            {isRouting ? (
              <LoaderCircle className="conversation-routing-icon" size={16} aria-hidden="true" />
            ) : (
              <Send size={16} aria-hidden="true" />
            )}
            {isRouting ? t.decidingRoute : t.sendFollowup}
          </button>
        </div>
        <p className={`conversation-remaining ${remainingTurns === 0 ? 'empty' : ''}`}>
          {remainingTurns > 0 ? t.remainingTurns(remainingTurns) : t.turnsExhausted}
        </p>
      </footer>
    </section>
  );
}
