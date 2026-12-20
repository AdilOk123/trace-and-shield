import type { EvalResult, Rank, TxStep } from "@/lib/types";

/**
 * A spoiler-free line for chats, Wordle-style: the shape of your route, no amounts.
 * 🌊 sink · ⏳ one tick · 🚪 a surface he couldn't tie to you · 🔴 one he could · 🔑 a viewing key
 */
export function resultLine(levelName: string, steps: TxStep[], result: EvalResult): string {
  const tied = new Set(result.triggeredRules.flatMap((r) => r.links.map((l) => l.to)));
  const route = steps
    .map((s) => (s.kind === "shield" ? "🌊" : s.kind === "wait" ? "⏳".repeat(s.ticks) : s.kind === "disclose" ? "🔑" : tied.has(s.id) ? "🔴" : "🚪"))
    .join("");
  const b = result.battle;
  const how = result.outcome === "victory" ? `kept ${b.kept}` : "caught";
  return [`Trace & Shield · ${levelName}`, `${b.rank} · ${how} · his case ${result.riskScore}/${result.maxRisk}`, route].join("\n");
}

/** A 1200×630 PNG of one night, drawn with Canvas 2D so it needs no library and no server. */
export interface CardData {
  level: string;
  rank: Rank;
  title: string;
  headline: string;
  kept: number;
  case: number;
  limit: number;
  threads: number;
}

const COLORS: Record<Rank, string> = { S: "#f4b728", A: "#9fd3ff", B: "#c9cfe0", F: "#e5484d" };

/** The page's own fonts, resolved from next/font's CSS variables. */
function fontStack(varName: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || getComputedStyle(document.body).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderCard(d: CardData): Promise<Blob> {
  await document.fonts?.ready;
  const display = fontStack("--font-display", "system-ui, sans-serif");
  const ui = fontStack("--font-ui", "system-ui, sans-serif");
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  const tone = COLORS[d.rank];

  // night sky, stars, the river
  const sky = ctx.createLinearGradient(0, 0, 0, 630);
  sky.addColorStop(0, "#05070f");
  sky.addColorStop(0.7, "#0f1630");
  sky.addColorStop(1, "#0b2236");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1200, 630);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.2 + rnd() * 0.5;
    ctx.fillStyle = "#dfe6ff";
    ctx.beginPath();
    ctx.arc(rnd() * 1200, rnd() * 360, 0.6 + rnd() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#0b2236";
  ctx.fillRect(0, 560, 1200, 70);
  ctx.strokeStyle = "#2c5a7d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x < 1200; x += 40) ctx.quadraticCurveTo(x + 20, (x / 40) % 2 ? 555 : 565, x + 40, 560);
  ctx.stroke();

  // his eye, top right: shut if he never saw you, red if he caught you
  const ex = 1010;
  const ey = 120;
  ctx.fillStyle = "#0c1122";
  ctx.strokeStyle = "#2a3354";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(ex - 110, ey - 58, 220, 116, 26);
  ctx.fill();
  ctx.stroke();
  if (d.rank === "S") {
    ctx.strokeStyle = "#5a6488";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 62, ey);
    ctx.quadraticCurveTo(ex, ey + 26, ex + 62, ey);
    ctx.stroke();
    // lashes, so it reads as a shut eye and not a smile
    for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const x = ex - 62 + 124 * t;
      const y = ey + 2 * (1 - t) * t * 26;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (t - 0.5) * 14, y + 12);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#ebe5d2";
    ctx.beginPath();
    ctx.ellipse(ex, ey, 62, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.rank === "F" ? "#e5484d" : "#d99a14";
    ctx.beginPath();
    ctx.arc(ex, ey + 2, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#05070d";
    ctx.beginPath();
    ctx.arc(ex, ey + 2, d.rank === "F" ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // the stamp
  ctx.save();
  ctx.translate(200, 330);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(-130, -130, 260, 260, 30);
  ctx.stroke();
  ctx.fillStyle = tone;
  ctx.textAlign = "center";
  ctx.font = `800 170px ${display}`;
  ctx.fillText(d.rank, 0, 50);
  ctx.font = `700 30px ${display}`;
  ctx.fillText(d.title, 0, 102);
  ctx.restore();

  // the words
  ctx.textAlign = "left";
  ctx.fillStyle = "#a9afc2";
  ctx.font = `600 24px ${ui}`;
  ctx.fillText(d.level.toUpperCase(), 400, 240);
  ctx.fillStyle = "#eef0f5";
  ctx.font = `700 44px ${display}`;
  const lines = wrap(ctx, d.headline, 720).slice(0, 3);
  lines.forEach((l, i) => ctx.fillText(l, 400, 296 + i * 52));

  const statsY = 296 + lines.length * 52 + 36;
  const stats = [
    { k: "Kept", v: String(d.kept), c: "#ffd479" },
    { k: "His case", v: `${d.case} / ${d.limit}`, c: d.case > d.limit ? "#e5484d" : "#eef0f5" },
    { k: "Threads", v: String(d.threads), c: d.threads ? "#ff8a8d" : "#4cc38a" },
  ];
  stats.forEach((s, i) => {
    const x = 400 + i * 230;
    ctx.fillStyle = "#7a8296";
    ctx.font = `600 20px ${ui}`;
    ctx.fillText(s.k, x, statsY);
    ctx.fillStyle = s.c;
    ctx.font = `800 46px ${display}`;
    ctx.fillText(s.v, x, statsY + 50);
  });

  ctx.fillStyle = "#eef0f5";
  ctx.font = `800 28px ${display}`;
  ctx.fillText("Trace", 60, 604);
  const w = ctx.measureText("Trace ").width;
  ctx.fillStyle = "#f4b728";
  ctx.fillText("&", 60 + w, 604);
  ctx.fillStyle = "#eef0f5";
  ctx.fillText("Shield", 60 + w + ctx.measureText("& ").width, 604);
  ctx.fillStyle = "#a9afc2";
  ctx.font = `500 20px ${ui}`;
  ctx.textAlign = "right";
  ctx.fillText("A stealth game about Zcash's shielded pool", 1140, 604);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not render the card"))), "image/png"));
}

/** Phones get the share sheet; everything else downloads the PNG. */
export async function shareCard(d: CardData, filename: string) {
  const blob = await renderCard(d);
  const file = new File([blob], filename, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Trace & Shield", text: `${d.title} on ${d.level}: kept ${d.kept}.` });
      return;
    } catch {
      // cancelled or refused: fall back to a download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
