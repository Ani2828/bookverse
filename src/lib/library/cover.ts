// Procedural book cover, used when a first-page thumbnail is not available.

const PALETTES: [string, string][] = [
  ["#7c2d12", "#431407"],
  ["#14532d", "#052e16"],
  ["#1e3a8a", "#172554"],
  ["#581c87", "#3b0764"],
  ["#134e4a", "#042f2e"],
  ["#78350f", "#451a03"],
  ["#831843", "#500724"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, "…");
  }
  return lines;
}

export function generateCoverDataUrl(title: string, author: string): string {
  const W = 360;
  const H = 480;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const [c1, c2] = PALETTES[hash(title) % PALETTES.length];
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
  ctx.strokeRect(30, 30, W - 60, H - 60);

  ctx.fillStyle = "#fef3c7";
  ctx.textAlign = "center";
  ctx.font = "bold 30px Georgia, serif";
  const lines = wrap(ctx, title, W - 100, 5);
  const startY = H / 2 - (lines.length * 38) / 2;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * 38));

  if (author) {
    ctx.font = "italic 18px Georgia, serif";
    ctx.fillStyle = "rgba(254, 243, 199, 0.8)";
    ctx.fillText(author.slice(0, 32), W / 2, H - 60);
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}
