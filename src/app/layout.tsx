import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

// 字体 —— 泰语走 next/font 按需加载；中文直接使用各平台高质量系统无衬线栈，避免错误拉取 latin 子集或数 MB 全量字库
const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-thai",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Jaidee · พื้นที่ปลอดภัยสำหรับไพ่ทาโรต์และใจของเธอ",
    template: "%s | Jaidee",
  },
  description:
    "พื้นที่ปลอดภัยสำหรับการดูไพ่ทาโรต์และรับฟังความรู้สึก · 一个会温柔回应你的情绪陪伴塔罗占卜",
  openGraph: {
    title: "Jaidee · 情绪陪伴塔罗",
    description:
      "คืนนี้เป็นยังไงบ้าง? เล่าให้ฟังหน่อยสิ · 把此刻心里的话说给我听听吧",
    type: "website",
    locale: "th_TH",
    alternateLocale: ["zh_CN"],
    images: [
      {
        url: "/og-cover.jpg",
        width: 1200,
        height: 630,
        alt: "Jaidee Tarot Companion",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Jaidee · 情绪陪伴塔罗",
    description:
      "พื้นที่ปลอดภัยสำหรับไพ่ทาโรต์และใจของเธอ · 一个会温柔回应你的情绪陪伴占卜",
    images: ["/og-cover.jpg"],
  },
  appleWebApp: {
    capable: true,
    title: "Jaidee",
    statusBarStyle: "black-translucent",
  },
};

const PREF_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('jaidee_theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}var l=localStorage.getItem('jaidee_locale');if(l==='zh'||l==='th'){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="dark"
      suppressHydrationWarning
      className={`${notoThai.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREF_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
