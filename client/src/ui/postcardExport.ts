import { assessRun } from '../sim/assessment';
import type { RunState } from '../sim/types';
import { goalScore } from './goalScore';
import { seedShareUrl } from './dailyChallenge';

const TITLES: Record<NonNullable<RunState['ending']>, string> = {
  bankrupt: '风雪前，现金先见底',
  collapse: '草场需要一季休息',
  subsistence: '牧场在风雪里守住了火种',
  'well-off': '草棚里留下了余粮',
  cooperative: '风雪过去，牛羊安稳越冬',
};

const COPIES: Record<NonNullable<RunState['ending']>, string> = {
  bankrupt: '现金的余量比想象中更早成为了这局的天气。',
  collapse: '这一局提醒你，草场也需要被照料和等待。',
  subsistence: '没有完美答案，但每一次取舍都留下了痕迹。',
  'well-off': '你把现金、草场和存栏都带到了下一季的门口。',
  cooperative: '这片高原把你的耐心、取舍和照料都记了下来。',
};

/** Draw a 960x540 shareable ranch postcard onto an offscreen canvas. */
export function renderPostcardCanvas(state: RunState, pageUrl?: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const a = assessRun(state);
  const ending = state.ending ?? 'subsistence';
  const scenario = state.scenario ?? 'year';
  const modeLabel = scenario === 'winter-challenge-v1' ? '四周越冬挑战' : '十三周四季经营';
  const weeks = state.tracking?.weeks ?? [];
  const trail = weeks.length
    ? weeks.map(w => ({ spring: '🌱 春', summer: '🌿 夏', autumn: '🍂 秋', winter: '❄ 冬' }[w.season])).join(' · ')
    : '🌱 春 · 🌿 夏 · 🍂 秋 · ❄ 冬';

  // Highland pine-meadow backdrop
  const bg = ctx.createLinearGradient(0, 0, 960, 540);
  bg.addColorStop(0, '#274f3e');
  bg.addColorStop(0.7, '#183427');
  bg.addColorStop(1, '#10241b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  // Stylized highland mountain horizon silhouette
  ctx.fillStyle = 'rgba(222, 194, 133, 0.08)';
  ctx.beginPath();
  ctx.moveTo(0, 410);
  ctx.lineTo(170, 315);
  ctx.lineTo(340, 375);
  ctx.lineTo(540, 265);
  ctx.lineTo(750, 355);
  ctx.lineTo(960, 285);
  ctx.lineTo(960, 540);
  ctx.lineTo(0, 540);
  ctx.closePath();
  ctx.fill();

  // Double brass frame
  ctx.strokeStyle = 'rgba(228, 201, 140, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 920, 500);
  ctx.strokeStyle = 'rgba(228, 201, 140, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, 900, 480);

  // Watermark
  ctx.fillStyle = 'rgba(228, 201, 140, 0.09)';
  ctx.font = 'bold 104px "Fusion Pixel", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('牧云', 908, 486);
  ctx.textAlign = 'left';

  // Header row
  ctx.fillStyle = '#d9c894';
  ctx.font = '600 18px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(`牧云 · ${modeLabel}`, 54, 72);
  ctx.textAlign = 'right';
  ctx.fillText(`SEED ${state.seed} · 第 ${state.week} 周`, 906, 72);
  ctx.textAlign = 'left';

  // Headline & poetic narrative
  ctx.fillStyle = '#f1d695';
  ctx.font = 'bold 42px "Fusion Pixel", "Microsoft YaHei", sans-serif';
  ctx.fillText(TITLES[ending], 54, 136);

  ctx.fillStyle = '#d9e3d2';
  ctx.font = '20px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(COPIES[ending], 54, 174);

  // Season trail bar
  ctx.fillStyle = 'rgba(8, 29, 19, 0.45)';
  ctx.fillRect(54, 196, 852, 36);
  ctx.fillStyle = '#f1e2b4';
  ctx.font = '15px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(trail.slice(0, 74), 70, 220);

  // 3 score bars
  const bars: Array<[string, 'economy' | 'ecology' | 'health', number, number]> = [
    ['经营', 'economy', a.economy, 40],
    ['生态', 'ecology', a.ecology, 60],
    ['健康', 'health', a.health, 70],
  ];
  bars.forEach(([label, key, value, goal], index) => {
    const x = 54 + index * 292;
    const y = 266;
    const width = 268;
    ctx.fillStyle = '#d9e3d2';
    ctx.font = '600 18px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#f1d695';
    ctx.textAlign = 'right';
    ctx.fillText(goalScore(key, value), x + width, y);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(236, 240, 223, 0.22)';
    ctx.fillRect(x, y + 14, width, 12);
    ctx.fillStyle = value >= goal ? '#d8bb74' : '#f3a391';
    ctx.fillRect(x, y + 14, Math.round(width * Math.max(0, Math.min(1, value / 100))), 12);

    ctx.fillStyle = '#b9cbb2';
    ctx.font = '14px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(`达标门槛 ≥ ${goal}`, x, y + 48);
  });

  // Key facts strip
  ctx.fillStyle = 'rgba(8, 29, 19, 0.4)';
  ctx.fillRect(54, 344, 852, 74);
  const facts: Array<[string, string]> = [
    ['期末现金', `¥${Math.round(a.metrics.money).toLocaleString('zh-CN')}`],
    ['存栏牲畜', `${a.metrics.aliveCount} 头`],
    ['平均体况', a.metrics.averageBcs.toFixed(2)],
    ['草场退化', `${Math.round(a.metrics.averageDegradation * 100)}%`],
  ];
  facts.forEach(([k, v], i) => {
    const fx = 76 + i * 208;
    ctx.fillStyle = '#b9cbb2';
    ctx.font = '14px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(k, fx, 372);
    ctx.fillStyle = '#f7f0d9';
    ctx.font = 'bold 22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(v, fx, 404);
  });

  // Footer & share link
  ctx.fillStyle = '#f1e5bf';
  ctx.font = '16px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(a.eligible ? '★ 最高成果已达成 · 山野有时，放牧有度。' : '山野有时，放牧有度。换一个选择，再试同一片高原。', 54, 462);
  const link = pageUrl ? seedShareUrl(pageUrl, scenario, state.seed) : null;
  if (link) {
    ctx.fillStyle = '#b9cbb2';
    ctx.font = '13px monospace';
    ctx.fillText(link, 54, 492);
  }
  return canvas;
}

export function downloadPostcardPng(state: RunState, pageUrl?: string): boolean {
  try {
    const canvas = renderPostcardCanvas(state, pageUrl);
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `muyun-postcard-${state.scenario ?? 'year'}-${state.seed}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}
