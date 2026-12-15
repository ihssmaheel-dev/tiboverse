"use client";

import type { Tibo } from "@/types/tibo";
import {
  formatTiboDate,
  formatTiboNumber,
  getGitHubAvatarUrl,
  isValidGitHubHandle,
} from "./tibos";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Append remaining words onto the last line and truncate with ellipsis if needed
        const rest = [current, ...words.slice(i + 1)].join(" ");
        let trimmed = rest;
        while (
          trimmed.length > 1 &&
          ctx.measureText(`${trimmed}...`).width > maxWidth
        ) {
          trimmed = trimmed.slice(0, -1).trimEnd();
        }
        lines.push(
          ctx.measureText(rest).width <= maxWidth ? rest : `${trimmed}...`
        );
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load portrait for card export."));
    img.src = src;
  });
}

/**
 * Render and download a share-ready Polaroid PNG card matching TiboCard styling.
 */
export async function exportPolaroidCardPng(tibo: Tibo): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const validContributor =
    tibo.contributor && isValidGitHubHandle(tibo.contributor)
      ? tibo.contributor
      : null;

  const [portrait, avatar] = await Promise.all([
    loadImage(tibo.image),
    validContributor
      ? loadImage(getGitHubAvatarUrl(validContributor, 64)).catch(() => null)
      : Promise.resolve(null),
  ]);

  const canvasW = 920;
  const canvasH = 1160;
  const cardX = 48;
  const cardY = 48;
  const cardW = canvasW - cardX * 2;
  const cardH = canvasH - cardY * 2;
  const innerPad = 32;
  const photoSize = cardW - innerPad * 2;
  const photoX = cardX + innerPad;
  const photoY = cardY + innerPad;

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  const bodyStyles = getComputedStyle(document.body);
  const displayFont =
    bodyStyles.getPropertyValue("--font-bricolage").trim() ||
    '"Bricolage Grotesque", system-ui, sans-serif';
  const sansFont =
    bodyStyles.getPropertyValue("--font-dm-sans").trim() ||
    '"DM Sans", system-ui, sans-serif';
  const monoFont =
    bodyStyles.getPropertyValue("--font-ibm-plex-mono").trim() ||
    '"IBM Plex Mono", ui-monospace, monospace';

  // Background
  ctx.fillStyle = "#F7F5F0";
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle drop shadow + Card paper (#FFFEFB, 2px radius)
  ctx.save();
  ctx.shadowColor = "rgba(23, 22, 20, 0.16)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#FFFEFB";
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(23, 22, 20, 0.12)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 2);
  ctx.stroke();

  // Square portrait with 2px clipped corners
  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 2);
  ctx.clip();
  ctx.fillStyle = "#EFECE4";
  ctx.fillRect(photoX, photoY, photoSize, photoSize);
  ctx.drawImage(portrait, photoX, photoY, photoSize, photoSize);
  ctx.restore();

  // Meta bar: #001 on left, @contributor on right
  const metaY = photoY + photoSize + 44;
  ctx.fillStyle = "#171614";
  ctx.font = `600 22px ${monoFont}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(formatTiboNumber(tibo.id), photoX, metaY);

  if (validContributor) {
    const handleText = `@${validContributor}`;
    ctx.fillStyle = "#737069";
    ctx.font = `400 21px ${monoFont}`;
    const handleW = ctx.measureText(handleText).width;
    const handleX = photoX + photoSize - handleW;
    ctx.fillText(handleText, handleX, metaY);

    if (avatar) {
      const avSize = 26;
      const avX = handleX - avSize - 10;
      const avY = metaY - 21;
      ctx.save();
      drawRoundedRect(ctx, avX, avY, avSize, avSize, 2);
      ctx.clip();
      ctx.drawImage(avatar, avX, avY, avSize, avSize);
      ctx.restore();

      ctx.strokeStyle = "rgba(23, 22, 20, 0.14)";
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, avX, avY, avSize, avSize, 2);
      ctx.stroke();
    }
  }

  // Title
  const titleY = metaY + 56;
  ctx.fillStyle = "#171614";
  ctx.font = `600 50px ${displayFont}`;
  const titleLines = wrapTextLines(ctx, tibo.name, photoSize, 1);
  ctx.fillText(titleLines[0] ?? tibo.name, photoX, titleY);

  // Description
  ctx.fillStyle = "#5F5C55";
  ctx.font = `400 26px ${sansFont}`;
  const descLines = wrapTextLines(ctx, tibo.description, photoSize, 2);
  descLines.forEach((line, i) => {
    ctx.fillText(line, photoX, titleY + 44 + i * 36);
  });

  // Footer hairline + date + brand stamp
  const footerLineY = cardY + cardH - 64;
  ctx.strokeStyle = "rgba(23, 22, 20, 0.1)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(photoX, footerLineY);
  ctx.lineTo(photoX + photoSize, footerLineY);
  ctx.stroke();

  const footerTextY = cardY + cardH - 28;
  const formattedDate = formatTiboDate(tibo.createdAt);
  ctx.fillStyle = "#737069";
  ctx.font = `400 20px ${sansFont}`;
  ctx.fillText(
    formattedDate ? `Added ${formattedDate}` : "One Tibo. Infinite possibilities.",
    photoX,
    footerTextY
  );

  const brandText = "tiboverse.";
  ctx.fillStyle = "#171614";
  ctx.font = `700 24px ${displayFont}`;
  const brandW = ctx.measureText(brandText).width;
  ctx.fillText(brandText, photoX + photoSize - brandW, footerTextY);

  await canvasToPngAndDownload(canvas, `${tibo.slug}-card.png`);
}

async function canvasToPngAndDownload(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Could not encode PNG image."));
      },
      "image/png"
    );
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Download Tibo Prime reference portrait as a universal PNG for AI generators.
 */
export async function downloadPrimeReferencePng(): Promise<void> {
  try {
    const img = await loadImage("/tibos/prime.webp");
    const size = Math.max(img.naturalWidth || 640, img.naturalHeight || 640);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(img, 0, 0, size, size);
    await canvasToPngAndDownload(canvas, "tibo-prime-reference.png");
  } catch {
    const anchor = document.createElement("a");
    anchor.href = "/tibos/prime.webp";
    anchor.download = "tibo-prime-reference.webp";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
}
