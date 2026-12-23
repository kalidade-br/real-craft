/**
 * Crisp 2D canvas icon previews for weapons and contraband items in the block picker.
 * Avoids expanding the 2048x2048 WebGL texture atlas so weak phones keep low VRAM usage.
 */
import { BlockId, BlockIdType } from './blocks';

const cache = new Map<BlockIdType, string>();

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawBadgeBg(ctx: CanvasRenderingContext2D, from: string, to: string, border: string): void {
  const g = ctx.createLinearGradient(0, 0, 96, 96);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 92, 92);
}

export function renderContrabandPreviewDataUrl(id: BlockIdType): string | null {
  const hit = cache.get(id);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;

  const [c, ctx] = makeCanvas();

  switch (id) {
    case BlockId.PISTOL_9MM: {
      drawBadgeBg(ctx, '#1e293b', '#0f172a', '#64748b');
      // Slide
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(18, 30, 56, 15);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(20, 32, 52, 4);
      // Slide serrations
      ctx.fillStyle = '#475569';
      for (let i = 0; i < 4; i++) ctx.fillRect(24 + i * 5, 33, 2, 10);
      // Barrel tip
      ctx.fillStyle = '#334155';
      ctx.fillRect(74, 33, 8, 8);
      // Frame & grip
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.moveTo(22, 45);
      ctx.lineTo(54, 45);
      ctx.lineTo(48, 56);
      ctx.lineTo(36, 56);
      ctx.lineTo(30, 78);
      ctx.lineTo(18, 76);
      ctx.closePath();
      ctx.fill();
      // Trigger guard
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 45, 12, 11);
      // Red laser dot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(82, 37, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case BlockId.REVOLVER_38: {
      drawBadgeBg(ctx, '#292524', '#1c1917', '#a8a29e');
      // Barrel
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(42, 32, 40, 10);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(42, 38, 38, 4);
      // Front sight
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(77, 27, 4, 6);
      // Cylinder
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(30, 32, 16, 17);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(33, 35, 10, 4);
      ctx.fillRect(33, 42, 10, 4);
      // Hammer
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(26, 32);
      ctx.lineTo(22, 24);
      ctx.lineTo(30, 30);
      ctx.fill();
      // Wooden grip
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(20, 46);
      ctx.lineTo(34, 46);
      ctx.lineTo(26, 78);
      ctx.lineTo(14, 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(19, 50, 7, 18);
      break;
    }
    case BlockId.RIFLE_AR15: {
      drawBadgeBg(ctx, '#18181b', '#09090b', '#f59e0b');
      ctx.save();
      ctx.translate(48, 48);
      ctx.rotate(-0.42);
      // Stock
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-44, -6, 16, 14);
      // Receiver
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-26, -8, 32, 13);
      // Rail / optic
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-22, -14, 18, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -12, 3, 2);
      // Handguard & barrel
      ctx.fillStyle = '#52525b';
      ctx.fillRect(6, -6, 20, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(26, -3, 19, 4);
      // Magazine
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.moveTo(-4, 5);
      ctx.lineTo(5, 5);
      ctx.lineTo(9, 24);
      ctx.lineTo(0, 24);
      ctx.closePath();
      ctx.fill();
      // Grip
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-22, 5, 7, 15);
      ctx.restore();
      break;
    }
    case BlockId.SHOTGUN_12: {
      drawBadgeBg(ctx, '#271a0e', '#111827', '#d97706');
      ctx.save();
      ctx.translate(48, 50);
      ctx.rotate(-0.38);
      // Wood stock
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(-42, 8);
      ctx.lineTo(-16, -6);
      ctx.lineTo(-14, 6);
      ctx.lineTo(-38, 16);
      ctx.closePath();
      ctx.fill();
      // Receiver
      ctx.fillStyle = '#475569';
      ctx.fillRect(-16, -7, 22, 11);
      // Double barrel
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(6, -7, 36, 5);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(6, -1, 24, 5);
      // Pump wood
      ctx.fillStyle = '#b45309';
      ctx.fillRect(10, -2, 16, 8);
      ctx.restore();
      // Red 12ga shell
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(64, 64, 14, 20);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(64, 78, 14, 6);
      break;
    }
    case BlockId.DRUG_COCAINE: {
      drawBadgeBg(ctx, '#3f1d2e', '#1f1019', '#f472b6');
      // Pressed white brick
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(20, 34, 56, 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 30, 56, 12);
      // Wrapping tape cross
      ctx.fillStyle = '#d97706';
      ctx.fillRect(42, 30, 12, 40);
      ctx.fillRect(20, 48, 56, 8);
      // Little zip baggie in front
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(58, 56, 22, 24);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(58, 60);
      ctx.lineTo(80, 60);
      ctx.stroke();
      break;
    }
    case BlockId.DRUG_WEED: {
      drawBadgeBg(ctx, '#052e16', '#14532d', '#4ade80');
      // Sealed green brick
      ctx.fillStyle = '#166534';
      ctx.fillRect(20, 38, 56, 34);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(22, 40, 52, 10);
      // Brown tape wrap
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(34, 38, 8, 34);
      ctx.fillRect(58, 38, 8, 34);
      // Leaf emblem
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.ellipse(48, 26, 6, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(38, 29, 5, 11, -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(58, 29, 5, 11, 0.55, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case BlockId.DRUG_CRACK: {
      drawBadgeBg(ctx, '#451a03', '#1c1917', '#fbbf24');
      // Small yellow-beige rocks
      const rocks = [
        [34, 58, 12],
        [52, 60, 14],
        [44, 42, 11],
        [66, 48, 9],
        [28, 44, 8],
      ];
      for (const [x, y, r] of rocks) {
        ctx.fillStyle = '#d6c18f';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Foil corner
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(16, 66, 64, 14);
      break;
    }
    case BlockId.SCALE_PRECISION: {
      drawBadgeBg(ctx, '#1e293b', '#0f172a', '#38bdf8');
      ctx.fillStyle = '#334155';
      ctx.fillRect(18, 20, 60, 58);
      // Metal tray
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(24, 24, 48, 28);
      // LCD readout
      ctx.fillStyle = '#065f46';
      ctx.fillRect(24, 58, 48, 14);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('250.4g', 48, 69);
      break;
    }
    case BlockId.CASH_BUNDLE: {
      drawBadgeBg(ctx, '#064e3b', '#022c22', '#34d399');
      // Stack of bills
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 2 ? '#86efac' : i === 1 ? '#22c55e' : '#15803d';
        ctx.fillRect(18 - i * 2, 32 + i * 6, 62, 30);
      }
      // Paper band
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(41, 44, 16, 30);
      // R$ mark
      ctx.fillStyle = '#14532d';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('R$', 49, 64);
      break;
    }
    default:
      return null;
  }

  const url = c.toDataURL('image/png');
  cache.set(id, url);
  return url;
}
