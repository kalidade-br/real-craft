import { useEffect, useRef, useState } from 'react';
import {
  drawMinecraftFacePixels,
  drawMinecraftTorsoPixels,
  getMinecraftSkinById,
  isCitySkinId,
} from '../game/minecraftSkins';
import { PlayerSkinConfig } from '../game/skins';

interface SkinPreview3DProps {
  skin: PlayerSkinConfig;
  playerName?: string;
  size?: number;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rotX(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}

function rotY(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

interface FaceDraw {
  pts: Array<{ x: number; y: number }>;
  zAvg: number;
  color: string;
  overlay?: 'face' | 'shirt';
}

export function SkinPreview3D({ skin, playerName, size = 210 }: SkinPreview3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0.55);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [hintSeen, setHintSeen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = size;
    const h = Math.round(size * 1.18);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    let customImg: HTMLImageElement | null = null;
    if (skin.imageUrl) {
      const img = new Image();
      img.src = skin.imageUrl;
      img.onload = () => {
        customImg = img;
      };
    }

    let cityFaceCanvas: HTMLCanvasElement | null = null;
    let cityTorsoCanvas: HTMLCanvasElement | null = null;
    if (!skin.imageUrl && isCitySkinId(skin.skinId)) {
      const spec = getMinecraftSkinById(skin.skinId);
      const fc = document.createElement('canvas');
      fc.width = 64;
      fc.height = 64;
      const fctx = fc.getContext('2d');
      if (fctx) {
        fctx.imageSmoothingEnabled = false;
        drawMinecraftFacePixels(fctx, spec, 64);
        cityFaceCanvas = fc;
      }
      const tc = document.createElement('canvas');
      tc.width = 64;
      tc.height = 96;
      const tctx = tc.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        drawMinecraftTorsoPixels(tctx, spec, 64);
        cityTorsoCanvas = tc;
      }
    }

    let raf = 0;
    let time = 0;
    let lastTs = performance.now();

    const drawLoop = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      time += dt;

      if (!draggingRef.current) {
        angleRef.current += dt * 0.55;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle grass pedestal shadow
      const cx = w / 2;
      const cy = h * 0.56;
      const scale = size * 0.28;

      const yaw = angleRef.current;
      const pitch = -0.18;
      const walkSwing = Math.sin(time * 2.8) * 0.22;

      const faces: FaceDraw[] = [];

      const project = (v: Vec3) => {
        const ry = rotY(v, yaw);
        const rp = rotX(ry, pitch);
        const persp = 5.4 / (5.4 + rp.z);
        return {
          x: cx + rp.x * scale * persp,
          y: cy - rp.y * scale * persp,
          z: rp.z,
        };
      };

      const addBox = (
        ox: number,
        oy: number,
        oz: number,
        bw: number,
        bh: number,
        bd: number,
        baseColor: string,
        pivot?: { y: number; rx: number },
        topColor?: string,
        frontOverlay?: 'face' | 'shirt'
      ) => {
        const hx = bw / 2;
        const hy = bh / 2;
        const hz = bd / 2;
        const rawCorners: Vec3[] = [
          { x: -hx, y: -hy, z: -hz },
          { x: hx, y: -hy, z: -hz },
          { x: hx, y: hy, z: -hz },
          { x: -hx, y: hy, z: -hz },
          { x: -hx, y: -hy, z: hz },
          { x: hx, y: -hy, z: hz },
          { x: hx, y: hy, z: hz },
          { x: -hx, y: hy, z: hz },
        ].map((v) => {
          let x = v.x + ox;
          let y = v.y + oy;
          let z = v.z + oz;
          if (pivot) {
            const shifted = rotX({ x: 0, y: y - pivot.y, z }, pivot.rx);
            y = shifted.y + pivot.y;
            z = shifted.z;
          }
          return { x, y, z };
        });

        const projected = rawCorners.map(project);
        const quadDefs: Array<{ idx: [number, number, number, number]; shade: number; col?: string; ov?: 'face' | 'shirt' }> = [
          { idx: [0, 1, 2, 3], shade: 1.0, ov: frontOverlay }, // front (-z faces viewer initially)
          { idx: [5, 4, 7, 6], shade: 0.78 }, // back
          { idx: [4, 0, 3, 7], shade: 0.88 }, // left
          { idx: [1, 5, 6, 2], shade: 0.82 }, // right
          { idx: [3, 2, 6, 7], shade: 1.12, col: topColor }, // top
          { idx: [4, 5, 1, 0], shade: 0.65 }, // bottom
        ];

        for (const q of quadDefs) {
          const pts = q.idx.map((i) => projected[i]);
          // Backface cull via 2D winding
          const ax = pts[1].x - pts[0].x;
          const ay = pts[1].y - pts[0].y;
          const bx = pts[2].x - pts[0].x;
          const by = pts[2].y - pts[0].y;
          if (ax * by - ay * bx >= 0) continue;

          const zAvg = pts.reduce((sum, p) => sum + p.z, 0) / 4;
          faces.push({
            pts: pts.map((p) => ({ x: p.x, y: p.y })),
            zAvg,
            color: shadeHex(q.col ?? baseColor, q.shade),
            overlay: q.ov,
          });
        }
      };

      const c = skin.colors;
      // Legs
      addBox(-0.125, -0.78, 0, 0.23, 0.56, 0.23, c.pants, { y: -0.45, rx: walkSwing });
      addBox(-0.125, -1.14, 0, 0.24, 0.16, 0.24, c.shoes, { y: -0.45, rx: walkSwing });
      addBox(0.125, -0.78, 0, 0.23, 0.56, 0.23, c.pants, { y: -0.45, rx: -walkSwing });
      addBox(0.125, -1.14, 0, 0.24, 0.16, 0.24, c.shoes, { y: -0.45, rx: -walkSwing });

      // Torso
      addBox(0, -0.1, 0, 0.48, 0.68, 0.24, c.shirt, undefined, c.shirt, 'shirt');

      // Arms
      addBox(-0.35, 0.08, 0, 0.2, 0.34, 0.2, c.shirt, { y: 0.22, rx: -walkSwing * 0.85 });
      addBox(-0.35, -0.25, 0, 0.2, 0.34, 0.2, c.skin, { y: 0.22, rx: -walkSwing * 0.85 });
      addBox(0.35, 0.08, 0, 0.2, 0.34, 0.2, c.shirt, { y: 0.22, rx: walkSwing * 0.85 });
      addBox(0.35, -0.25, 0, 0.2, 0.34, 0.2, c.skin, { y: 0.22, rx: walkSwing * 0.85 });

      // Head
      addBox(0, 0.5, 0, 0.48, 0.48, 0.48, c.skin, undefined, c.hair, 'face');

      // Painter's sort back-to-front
      faces.sort((a, b) => b.zAvg - a.zAvg);

      // Soft ground shadow ellipse
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + scale * 1.24, scale * 0.62, scale * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grass block pedestal line
      ctx.fillStyle = '#3b8233';
      ctx.beginPath();
      ctx.ellipse(cx, cy + scale * 1.2, scale * 0.56, scale * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      for (const f of faces) {
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        ctx.lineTo(f.pts[1].x, f.pts[1].y);
        ctx.lineTo(f.pts[2].x, f.pts[2].y);
        ctx.lineTo(f.pts[3].x, f.pts[3].y);
        ctx.closePath();
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw crisp pixel face features on front head face using bilinear mapping
        if (f.overlay === 'face') {
          const bilerp = (u: number, v: number) => {
            const topX = f.pts[3].x + (f.pts[2].x - f.pts[3].x) * u;
            const topY = f.pts[3].y + (f.pts[2].y - f.pts[3].y) * u;
            const botX = f.pts[0].x + (f.pts[1].x - f.pts[0].x) * u;
            const botY = f.pts[0].y + (f.pts[1].y - f.pts[0].y) * u;
            return { x: topX + (botX - topX) * v, y: topY + (botY - topY) * v };
          };
          const drawPxRect = (u0: number, v0: number, u1: number, v1: number, fill: string) => {
            const p0 = bilerp(u0, v0);
            const p1 = bilerp(u1, v0);
            const p2 = bilerp(u1, v1);
            const p3 = bilerp(u0, v1);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
          };

          if (customImg) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(f.pts[0].x, f.pts[0].y);
            ctx.lineTo(f.pts[1].x, f.pts[1].y);
            ctx.lineTo(f.pts[2].x, f.pts[2].y);
            ctx.lineTo(f.pts[3].x, f.pts[3].y);
            ctx.closePath();
            ctx.clip();
            const xs = f.pts.map((p) => p.x);
            const ys = f.pts.map((p) => p.y);
            ctx.drawImage(
              customImg,
              Math.min(...xs),
              Math.min(...ys),
              Math.max(...xs) - Math.min(...xs),
              Math.max(...ys) - Math.min(...ys)
            );
            ctx.restore();
          } else if (cityFaceCanvas) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.beginPath();
            ctx.moveTo(f.pts[0].x, f.pts[0].y);
            ctx.lineTo(f.pts[1].x, f.pts[1].y);
            ctx.lineTo(f.pts[2].x, f.pts[2].y);
            ctx.lineTo(f.pts[3].x, f.pts[3].y);
            ctx.closePath();
            ctx.clip();
            const xs = f.pts.map((p) => p.x);
            const ys = f.pts.map((p) => p.y);
            ctx.drawImage(
              cityFaceCanvas,
              Math.min(...xs),
              Math.min(...ys),
              Math.max(...xs) - Math.min(...xs),
              Math.max(...ys) - Math.min(...ys)
            );
            ctx.restore();
          } else {
            // Hair
            drawPxRect(0, 0, 1, 0.25, c.hair);
            drawPxRect(0, 0.25, 0.125, 0.375, c.hair);
            drawPxRect(0.875, 0.25, 1, 0.375, c.hair);
            // Eyes
            drawPxRect(0.125, 0.5, 0.375, 0.625, '#f8fafc');
            drawPxRect(0.625, 0.5, 0.875, 0.625, '#f8fafc');
            drawPxRect(0.25, 0.5, 0.375, 0.625, c.eyes);
            drawPxRect(0.625, 0.5, 0.75, 0.625, c.eyes);
            // Nose / Mouth
            drawPxRect(0.375, 0.625, 0.625, 0.75, shadeHex(c.skin, 0.84));
            drawPxRect(0.375, 0.78, 0.625, 0.89, 'rgba(60,28,16,0.55)');
          }
        } else if (f.overlay === 'shirt' && cityTorsoCanvas) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.beginPath();
          ctx.moveTo(f.pts[0].x, f.pts[0].y);
          ctx.lineTo(f.pts[1].x, f.pts[1].y);
          ctx.lineTo(f.pts[2].x, f.pts[2].y);
          ctx.lineTo(f.pts[3].x, f.pts[3].y);
          ctx.closePath();
          ctx.clip();
          const xs = f.pts.map((p) => p.x);
          const ys = f.pts.map((p) => p.y);
          ctx.drawImage(
            cityTorsoCanvas,
            Math.min(...xs),
            Math.min(...ys),
            Math.max(...xs) - Math.min(...xs),
            Math.max(...ys) - Math.min(...ys)
          );
          ctx.restore();
        }
      }

      // Nametag above character
      if (playerName) {
        const label = playerName.slice(0, 16);
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = 'rgba(0,0,0,0.62)';
        ctx.fillRect(cx - tw / 2, 6, tw, 22);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - tw / 2, 6, tw, 22);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, 17);
      }

      ctx.restore();
      raf = requestAnimationFrame(drawLoop);
    };

    raf = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(raf);
  }, [skin, playerName, size]);

  return (
    <div
      className="relative flex flex-col items-center justify-center select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
        setHintSeen(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        angleRef.current += dx * 0.015;
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
    >
      <canvas ref={canvasRef} className="block" />
      {!hintSeen && (
        <span className="text-[10px] text-slate-400 tracking-wide uppercase -mt-1">
          Arraste para girar
        </span>
      )}
    </div>
  );
}
