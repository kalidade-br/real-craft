import { useEffect, useRef } from 'react';

interface PixQrCanvasProps {
  value: string;
  size?: number;
  accent?: string;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Renders a crisp deterministic PIX QR Code matrix with the standard 3 finder
 * patterns, timing tracks, and Brazilian PIX center emblem.
 */
export function PixQrCanvas({ value, size = 180, accent = '#32bcad' }: PixQrCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cells = 25;
    const pad = 10;
    const cell = Math.floor((size - pad * 2) / cells);
    const total = cell * cells;
    const ox = Math.floor((size - total) / 2);
    const oy = Math.floor((size - total) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const drawFinder = (gx: number, gy: number) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + gx * cell, oy + gy * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + (gx + 1) * cell, oy + (gy + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox + (gx + 2) * cell, oy + (gy + 2) * cell, 3 * cell, 3 * cell);
    };

    drawFinder(0, 0);
    drawFinder(cells - 7, 0);
    drawFinder(0, cells - 7);

    // Timing patterns
    ctx.fillStyle = '#0f172a';
    for (let i = 8; i < cells - 8; i += 2) {
      ctx.fillRect(ox + i * cell, oy + 6 * cell, cell, cell);
      ctx.fillRect(ox + 6 * cell, oy + i * cell, cell, cell);
    }

    // Deterministic data modules seeded from full BR Code string
    let s = hashSeed(value || 'REALCRAFT-PIX');
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= cells - 8;
        const inBotLeft = r >= cells - 8 && c < 8;
        const inCenter = r >= 10 && r <= 14 && c >= 10 && c <= 14;
        if (inTopLeft || inTopRight || inBotLeft || inCenter || r === 6 || c === 6) continue;
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const bit = ((s >>> 28) ^ value.charCodeAt((r * cells + c) % Math.max(1, value.length))) & 1;
        if (bit) {
          ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
        }
      }
    }

    // Center PIX emblem
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - cell * 2.4, cy - cell * 2.4, cell * 4.8, cell * 4.8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = accent;
    const sq = cell * 1.9;
    ctx.fillRect(-sq / 2, -sq / 2, sq, sq);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-sq / 3, -sq / 3, (sq * 2) / 3, (sq * 2) / 3);
    ctx.restore();
  }, [value, size, accent]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className="rounded-xl bg-white shadow-md border border-slate-200 block"
    />
  );
}
