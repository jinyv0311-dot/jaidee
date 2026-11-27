'use client';

import { Heart, ChevronLeft, Phone, ExternalLink } from 'lucide-react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import type { Locale } from '@/types';

// 危机关怀卡（PRD/07 功能 D）：命中危机用语时替代占卜流程。
// 静态文案（非 AI 生成）+ 按当前语言匹配官方公开援助热线，支持一键拨号与全球目录查询。
interface CrisisResource {
  name: string;
  note: string;
  phone: string;
  tel: string;
}

const RESOURCES_BY_LOCALE: Record<Locale, CrisisResource[]> = {
  th: [
    {
      name: 'สายด่วนสุขภาพจิต กรมสุขภาพจิต',
      note: 'ตลอด 24 ชั่วโมง · ฟรี',
      phone: '1323',
      tel: '1323',
    },
    {
      name: 'สมาคมสะมาริตันส์แห่งประเทศไทย (Samaritans Thailand)',
      note: 'รับฟังโดยไม่ตัดสิน · 12:00–22:00',
      phone: '02-113-6789',
      tel: '021136789',
    },
    {
      name: 'ศูนย์ช่วยเหลือสังคม (สายด่วน พม.)',
      note: 'ตลอด 24 ชั่วโมง',
      phone: '1300',
      tel: '1300',
    },
  ],
  zh: [
    {
      name: '全国统一心理援助热线',
      note: '24 小时公益心理支持',
      phone: '12356',
      tel: '12356',
    },
    {
      name: '希望 24 热线（生命危机干预）',
      note: '24 小时免费危机倾听',
      phone: '400-161-9995',
      tel: '4001619995',
    },
    {
      name: '泰国心理健康热线（在泰求助）',
      note: '24 小时 · 泰语 / 英语支持',
      phone: '1323',
      tel: '1323',
    },
  ],
};

export function CrisisCard() {
  const backToHome = useSessionStore((s) => s.backToHome);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);
  const resources = RESOURCES_BY_LOCALE[locale];

  return (
    <div className="w-full max-w-[600px] fade-in-up text-left">
      <div
        className="card"
        style={{
          padding: '28px 30px',
          background: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
          backdropFilter: 'blur(18px)',
        }}
      >
        <div className="mb-3 flex items-center gap-2.5" style={{ color: 'var(--color-accent)' }}>
          <Heart size={20} aria-hidden="true" />
          <h1 className="text-xl font-semibold">{t.crisisTitle}</h1>
        </div>

        <p className="mb-5" style={{ fontSize: 16, lineHeight: 1.9, color: 'var(--color-text)' }}>
          {t.crisisBody}
        </p>

        <div
          className="mb-4 rounded-xl p-4"
          style={{
            background: 'color-mix(in srgb, var(--color-surface-raised) 78%, transparent)',
            border: '1px solid var(--color-border)',
          }}
        >
          <p className="mb-3 text-sm font-medium" style={{ color: 'var(--color-text-muted)' }}>
            {t.crisisResourceLabel}
          </p>
          <ul className="flex flex-col gap-2.5">
            {resources.map((r) => (
              <li
                key={r.name}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2.5"
                style={{
                  background: 'color-mix(in srgb, var(--color-bg) 45%, transparent)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    {r.name}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                    {r.note}
                  </div>
                </div>
                <a
                  href={`tel:${r.tel}`}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-opacity hover:opacity-90"
                  style={{
                    background: 'var(--color-accent-soft)',
                    color: 'var(--color-accent)',
                    border: '1px solid rgba(var(--color-accent-rgb), 0.35)',
                  }}
                >
                  <Phone size={14} aria-hidden="true" />
                  <span>{r.phone}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-3 pt-2.5" style={{ borderTop: '1px solid var(--color-border)' }}>
            <a
              href="https://findahelpline.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs transition-colors hover:underline"
              style={{ color: 'var(--color-accent)' }}
            >
              <span>
                {locale === 'zh'
                  ? '身处其他国家或地区？查找当地免费危机热线 (Find A Helpline)'
                  : 'อยู่ต่างประเทศ? ค้นหาสายด่วนช่วยเหลือใกล้คุณ (Find A Helpline)'}
              </span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </div>

        <p className="text-xs" style={{ color: 'var(--color-text-faint)', lineHeight: 1.7 }}>
          {t.crisisDisclaimer}
        </p>
      </div>

      <button
        type="button"
        className="mt-5 inline-flex items-center gap-1 text-sm transition-colors hover:opacity-85"
        style={{ color: 'var(--color-text-muted)' }}
        onClick={backToHome}
      >
        <ChevronLeft size={16} aria-hidden="true" /> {t.back}
      </button>
    </div>
  );
}
