import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// 若本地 node_modules 是指向外部目录的软链接，自动计算公共父目录供 Turbopack 解析；普通部署环境保持默认
function resolveTurbopackRoot(): string | undefined {
  try {
    const projectDir = process.cwd();
    const nmReal = fs.realpathSync(path.join(projectDir, "node_modules"));
    if (nmReal.startsWith(projectDir)) return undefined;
    const partsA = projectDir.split(path.sep);
    const partsB = nmReal.split(path.sep);
    const common: string[] = [];
    for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
      if (partsA[i] === partsB[i]) common.push(partsA[i]);
      else break;
    }
    return common.length > 1 ? common.join(path.sep) : undefined;
  } catch {
    return undefined;
  }
}

const turbopackRoot = resolveTurbopackRoot();

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
  },
  poweredByHeader: false,
  ...(turbopackRoot ? { turbopack: { root: turbopackRoot } } : {}),
};

export default nextConfig;
