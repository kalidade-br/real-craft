import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  VertexData,
} from '@babylonjs/core';
import { TV_CHANNELS, TvLedMode } from './furniture';
import type { CrimeSceneReport } from './crimeScene3D';

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

/**
 * Lightweight merged box builder producing a single vertex-colored mesh
 * with clean outward normals and sRGB vertex colors (matching FurnitureManager's shared material).
 */
class BoxBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    hex: string
  ): void {
    const [r, g, b] = hexToRgb01(hex);
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;

    const faces: {
      n: [number, number, number];
      v: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
      shade: number;
    }[] = [
      // +Z front
      {
        n: [0, 0, 1],
        v: [
          [cx - hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy + hy, cz + hz],
          [cx - hx, cy + hy, cz + hz],
        ],
        shade: 1.0,
      },
      // -Z back
      {
        n: [0, 0, -1],
        v: [
          [cx + hx, cy - hy, cz - hz],
          [cx - hx, cy - hy, cz - hz],
          [cx - hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
        ],
        shade: 0.78,
      },
      // +X right
      {
        n: [1, 0, 0],
        v: [
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz + hz],
        ],
        shade: 0.9,
      },
      // -X left
      {
        n: [-1, 0, 0],
        v: [
          [cx - hx, cy - hy, cz - hz],
          [cx - hx, cy - hy, cz + hz],
          [cx - hx, cy + hy, cz + hz],
          [cx - hx, cy + hy, cz - hz],
        ],
        shade: 0.86,
      },
      // +Y top
      {
        n: [0, 1, 0],
        v: [
          [cx - hx, cy + hy, cz + hz],
          [cx + hx, cy + hy, cz + hz],
          [cx + hx, cy + hy, cz - hz],
          [cx - hx, cy + hy, cz - hz],
        ],
        shade: 1.05,
      },
      // -Y bottom
      {
        n: [0, -1, 0],
        v: [
          [cx - hx, cy - hy, cz - hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy - hy, cz + hz],
          [cx - hx, cy - hy, cz + hz],
        ],
        shade: 0.72,
      },
    ];

    for (const f of faces) {
      const base = this.positions.length / 3;
      const cr = Math.min(1, r * f.shade);
      const cg = Math.min(1, g * f.shade);
      const cb = Math.min(1, b * f.shade);
      for (const vert of f.v) {
        this.positions.push(vert[0], vert[1], vert[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(cr, cg, cb, 1);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  public build(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.indices = this.indices;
    vd.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.refreshBoundingInfo();
    return mesh;
  }
}

export interface MediaMaterials {
  screenOffMat: StandardMaterial;
  channelMats: StandardMaterial[];
  ledMats: Record<Exclude<TvLedMode, 'off'>, StandardMaterial>;
  updateCrimeReport: (report: CrimeSceneReport | null) => void;
  dispose: () => void;
}

function drawSmartHomeChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.5, '#1e293b');
  bg.addColorStop(1, '#0c192c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle top bar
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SMART TV  •  4K HDR', 18, 22);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('20:45', w - 18, 22);
  ctx.textAlign = 'left';

  // Featured hero banner
  const hero = ctx.createLinearGradient(20, 48, w - 20, 146);
  hero.addColorStop(0, '#2563eb');
  hero.addColorStop(0.6, '#7c3aed');
  hero.addColorStop(1, '#db2777');
  ctx.fillStyle = hero;
  ctx.beginPath();
  ctx.roundRect(20, 48, w - 40, 100, 12);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('EM DESTAQUE', 38, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Horizonte Infinito', 38, 108);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Filme 4K • Ultra HD • Som Dolby', 38, 130);

  // App tiles row
  const apps = [
    { name: 'StreamFlix', c1: '#e11d48', c2: '#9f1239' },
    { name: 'YouCine', c1: '#ef4444', c2: '#b91c1c' },
    { name: 'Música', c1: '#10b981', c2: '#047857' },
    { name: 'Futebol', c1: '#16a34a', c2: '#14532d' },
    { name: 'Jogos', c1: '#6366f1', c2: '#3730a3' },
  ];
  const gap = 10;
  const tileW = (w - 40 - gap * (apps.length - 1)) / apps.length;
  apps.forEach((app, i) => {
    const tx = 20 + i * (tileW + gap);
    const ty = 168;
    const g = ctx.createLinearGradient(tx, ty, tx + tileW, ty + 88);
    g.addColorStop(0, app.c1);
    g.addColorStop(1, app.c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, 88, 10);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(tx + tileW * 0.5, ty + 34, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = app.c1;
    ctx.beginPath();
    ctx.moveTo(tx + tileW * 0.5 - 5, ty + 27);
    ctx.lineTo(tx + tileW * 0.5 - 5, ty + 41);
    ctx.lineTo(tx + tileW * 0.5 + 8, ty + 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(app.name, tx + tileW * 0.5, ty + 72);
    ctx.textAlign = 'left';
  });
}

function drawFootballChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Crowd background
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, 78);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#60a5fa' : '#e2e8f0';
    ctx.globalAlpha = 0.25 + (i % 5) * 0.1;
    ctx.fillRect((i * 37) % w, 12 + ((i * 19) % 58), 4, 4);
  }
  ctx.globalAlpha = 1;

  // Stadium lights
  ctx.fillStyle = 'rgba(255,255,240,0.85)';
  ctx.fillRect(60, 4, 52, 8);
  ctx.fillRect(w - 112, 4, 52, 8);

  // Pitch stripes
  for (let s = 0; s < 10; s++) {
    ctx.fillStyle = s % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(s * (w / 10), 76, w / 10 + 1, h - 76);
  }

  // White pitch markings
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2, 76);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, 182, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(18, 122, 86, 118);
  ctx.strokeRect(w - 104, 122, 86, 118);

  // Players & ball
  const drawPlayer = (x: number, y: number, color: string) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPlayer(180, 165, '#facc15');
  drawPlayer(248, 198, '#facc15');
  drawPlayer(295, 145, '#facc15');
  drawPlayer(270, 178, '#38bdf8');
  drawPlayer(345, 185, '#38bdf8');
  drawPlayer(140, 130, '#38bdf8');

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(260, 182, 5, 0, Math.PI * 2);
  ctx.fill();

  // Scoreboard
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  ctx.beginPath();
  ctx.roundRect(18, 16, 224, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(34, 33, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('BRA  2  ×  1  ARG', 48, 38);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText("78'", 202, 38);
}

function drawMovieChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Sunset cinema gradient
  const sky = ctx.createLinearGradient(0, 26, 0, h - 26);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.42, '#9d174d');
  sky.addColorStop(0.7, '#ea580c');
  sky.addColorStop(1, '#fbbf24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 26, w, h - 52);

  // Giant sunset sun
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(w * 0.5, 166, 46, 0, Math.PI * 2);
  ctx.fill();

  // Ocean & reflection
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 178, w, h - 204);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#fde047';
    ctx.globalAlpha = 0.7 - i * 0.06;
    const rw = 88 - i * 7;
    ctx.fillRect(w * 0.5 - rw / 2, 184 + i * 7, rw, 3);
  }
  ctx.globalAlpha = 1;

  // Mountains silhouette
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(0, 182);
  ctx.lineTo(80, 134);
  ctx.lineTo(155, 168);
  ctx.lineTo(220, 146);
  ctx.lineTo(310, 182);
  ctx.lineTo(420, 138);
  ctx.lineTo(w, 170);
  ctx.lineTo(w, 182);
  ctx.closePath();
  ctx.fill();

  // Title card
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ÚLTIMO HORIZONTE', w * 0.5, 102);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('FILME 4K  •  CINEMA EM CASA', w * 0.5, 124);
  ctx.textAlign = 'left';

  // Letterbox bars
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillRect(0, h - 28, w, 28);
}

function drawMusicChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1e1b4b');
  bg.addColorStop(0.5, '#581c87');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Equalizer bars
  const barCount = 24;
  const barW = (w - 80) / barCount;
  for (let i = 0; i < barCount; i++) {
    const wave = Math.sin(i * 0.55) * 0.4 + Math.cos(i * 0.25) * 0.35 + 0.6;
    const bh = Math.max(18, Math.min(130, wave * 96));
    const bx = 40 + i * barW;
    const g = ctx.createLinearGradient(0, h - 60, 0, h - 60 - bh);
    g.addColorStop(0, '#22d3ee');
    g.addColorStop(0.5, '#a855f7');
    g.addColorStop(1, '#f472b6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(bx + 2, h - 60 - bh, barW - 5, bh, 4);
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('♪  NOITE NEON', 40, 68);
  ctx.fillStyle = '#c4b5fd';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Clipe Musical HD  •  Hits Brasil', 40, 92);

  // Progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(40, h - 34, w - 80, 5);
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(40, h - 34, (w - 80) * 0.58, 5);
}

function drawGameChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0284c7');
  sky.addColorStop(0.6, '#38bdf8');
  sky.addColorStop(1, '#bae6fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Clouds
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(60, 38, 70, 22);
  ctx.fillRect(76, 26, 38, 16);
  ctx.fillRect(w - 150, 50, 86, 22);

  // Voxel hills & track
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 178, w, 110);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(40, 146, 120, 32);
  ctx.fillRect(w - 180, 130, 150, 48);

  // Road
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, 178);
  ctx.lineTo(w * 0.62, 178);
  ctx.lineTo(w * 0.92, h);
  ctx.lineTo(w * 0.08, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.fillRect(w * 0.5 - 4, 194, 8, 22);
  ctx.fillRect(w * 0.5 - 6, 232, 12, 34);

  // Car
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 32, 226, 64, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(w * 0.5 - 20, 214, 40, 16);

  // HUD
  ctx.fillStyle = 'rgba(15,23,42,0.8)';
  ctx.beginPath();
  ctx.roundRect(16, 14, 140, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('★ 14.850 PTS', 28, 37);

  ctx.fillStyle = 'rgba(15,23,42,0.8)';
  ctx.beginPath();
  ctx.roundRect(w - 118, 14, 102, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('214 km/h', w - 104, 37);
}

function drawNewsChannel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0c4a6e');
  bg.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // World map grid accent
  ctx.strokeStyle = 'rgba(125,211,252,0.18)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < w; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Live badge
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(22, 22, 92, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('● AO VIVO', 32, 41);

  // Studio graphic globe
  ctx.fillStyle = 'rgba(56,189,248,0.22)';
  ctx.beginPath();
  ctx.arc(w - 112, 118, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('JORNAL 24H', 24, 116);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Sol e tempo firme em toda a cidade • 26°C', 24, 146);

  // Lower-third ticker
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, h - 68, w, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ÚLTIMA HORA: Novos painéis e Smart TVs 4K chegam ao REAL CRAFT!', 18, h - 46);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('PREVISÃO: 26°C   •   TRÂNSITO: LIVRE   •   HD 4K 60FPS', 18, h - 12);
}

function drawCanal14Channel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  report: CrimeSceneReport | null = null
): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, report?.active ? '#450a0a' : '#0f172a');
  bg.addColorStop(0.55, '#18181b');
  bg.addColorStop(1, '#09090b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle street/tape illustration
  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, 128, w, 92);
  if (report?.active) {
    // Blood pool & yellow tape stripes
    ctx.fillStyle = 'rgba(153, 27, 27, 0.9)';
    ctx.beginPath();
    ctx.ellipse(256, 178, 66, 22, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 152, w, 14);
    ctx.fillStyle = '#111827';
    for (let x = -20; x < w + 20; x += 28) {
      ctx.fillRect(x, 152, 10, 14);
    }
  }

  // Top broadcast bar
  ctx.fillStyle = report?.active ? (report.type === 'procurado' ? '#ca8a04' : '#dc2626') : '#1d4ed8';
  ctx.fillRect(0, 0, w, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const topLabel = report?.active
    ? report.phase === 'iml_bagging' || report.phase === 'iml_arriving'
      ? '● AO VIVO  •  IML NO LOCAL'
      : report.type === 'procurado'
        ? '● URGENTE  •  PROCURADO 190'
        : '● AO VIVO  •  PLANTÃO CANAL 14'
    : 'CANAL 14  •  INTERVALO & NOTÍCIAS';
  ctx.fillText(topLabel, 16, 27);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const headline = report?.active
    ? report.headline.slice(0, 34)
    : 'POLÍCIA & COMERCIAIS EM TEMPO REAL';
  ctx.fillText(headline, 18, 86);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(
    report?.active
      ? (report.reporterLine || report.detail).slice(0, 62)
      : report
        ? `Último caso: ${report.streetName} (${report.type.toUpperCase()})`
        : 'Intervalo comercial ativo • Programação 24 horas.',
    18,
    114
  );

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, h - 66, w, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(
    report?.active
      ? report.type === 'procurado'
        ? `PROCURADO: ${(report.wantedClothes ?? '').toUpperCase().slice(0, 42)}`
        : `OCORRÊNCIA: ${report.streetName.toUpperCase()} • ${report.type.toUpperCase()} (${report.timeLabel})`
      : 'CANAL 14 HD • COBERTURA POLICIAL 24 HORAS',
    18,
    h - 44
  );
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, h - 32, w, 32);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(
    report?.active
      ? `URGENTE: ${report.streetName.toUpperCase()} • NÃO ULTRAPASSE A FITA POLICIAL`
      : 'DISK 190 EM CASO DE EMERGÊNCIA • CANAL 14',
    18,
    h - 12
  );
}

export function createMediaMaterials(scene: Scene): MediaMaterials {
  const disposables: { dispose: () => void }[] = [];

  // Glossy dark standby OFF screen
  const offTex = new DynamicTexture('tv-screen-off-tex', { width: 256, height: 144 }, scene, false);
  const offCtx = offTex.getContext() as CanvasRenderingContext2D;
  const offGrad = offCtx.createLinearGradient(0, 0, 256, 144);
  offGrad.addColorStop(0, '#090d14');
  offGrad.addColorStop(0.45, '#131b26');
  offGrad.addColorStop(1, '#05070b');
  offCtx.fillStyle = offGrad;
  offCtx.fillRect(0, 0, 256, 144);
  // Subtle diagonal glass sheen
  offCtx.fillStyle = 'rgba(255,255,255,0.05)';
  offCtx.beginPath();
  offCtx.moveTo(40, 0);
  offCtx.lineTo(96, 0);
  offCtx.lineTo(28, 144);
  offCtx.lineTo(-10, 144);
  offCtx.closePath();
  offCtx.fill();
  // Standby red LED dot in corner
  offCtx.fillStyle = '#ef4444';
  offCtx.beginPath();
  offCtx.arc(240, 134, 3, 0, Math.PI * 2);
  offCtx.fill();
  offTex.update();

  const screenOffMat = new StandardMaterial('tv-screen-off-mat', scene);
  screenOffMat.diffuseTexture = offTex;
  screenOffMat.emissiveTexture = offTex;
  screenOffMat.emissiveColor = new Color3(0.45, 0.45, 0.48);
  screenOffMat.specularColor = new Color3(0.35, 0.38, 0.42);
  screenOffMat.roughness = 0.25;
  disposables.push(offTex, screenOffMat);

  const drawers = [
    drawSmartHomeChannel,
    drawFootballChannel,
    drawMovieChannel,
    drawMusicChannel,
    drawGameChannel,
    drawNewsChannel,
    (ctx: CanvasRenderingContext2D, w: number, h: number) => drawCanal14Channel(ctx, w, h, null),
  ];

  let canal14Tex: DynamicTexture | null = null;

  const channelMats: StandardMaterial[] = TV_CHANNELS.map((ch, idx) => {
    const tex = new DynamicTexture(`tv-ch-${ch.id}-tex`, { width: 512, height: 288 }, scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    drawers[idx](ctx, 512, 288);
    tex.update();
    if (ch.id === 6) canal14Tex = tex;

    const mat = new StandardMaterial(`tv-ch-${ch.id}-mat`, scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.95, 0.95, 0.95);
    mat.specularColor = new Color3(0.12, 0.12, 0.12);
    mat.disableLighting = true;
    disposables.push(tex, mat);
    return mat;
  });

  const makeLedMat = (name: string, hex: string): StandardMaterial => {
    const c = Color3.FromHexString(hex);
    const mat = new StandardMaterial(`panel-led-${name}`, scene);
    mat.diffuseColor = c;
    mat.emissiveColor = c.scale(1.15);
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.alpha = 0.92;
    disposables.push(mat);
    return mat;
  };

  const ledMats: Record<Exclude<TvLedMode, 'off'>, StandardMaterial> = {
    warm: makeLedMat('warm', '#fbbf24'),
    cool: makeLedMat('cool', '#7dd3fc'),
    purple: makeLedMat('purple', '#c084fc'),
  };

  return {
    screenOffMat,
    channelMats,
    ledMats,
    updateCrimeReport: (report: CrimeSceneReport | null) => {
      if (!canal14Tex) return;
      const ctx = canal14Tex.getContext() as CanvasRenderingContext2D;
      drawCanal14Channel(ctx, 512, 288, report);
      canal14Tex.update();
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Adds a procedural Smart TV screen plane facing +Z and/or an LED backlight border behind a panel.
 */
export function attachMediaChildren(
  parentMesh: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string,
  screenLocal?: { w: number; h: number; y: number; z: number },
  ledLocal?: { w: number; h: number; yCenter: number; z: number },
  mats?: MediaMaterials
): { screenMesh?: Mesh; ledMesh?: Mesh } {
  const result: { screenMesh?: Mesh; ledMesh?: Mesh } = {};
  if (screenLocal && mats) {
    const plane = MeshBuilder.CreatePlane(
      `furn_screen_${uid}`,
      { width: screenLocal.w, height: screenLocal.h },
      scene
    );
    plane.position.set(0, screenLocal.y, screenLocal.z);
    plane.rotation.y = Math.PI; // face +Z so text reads left-to-right from the sofa
    plane.material = mats.screenOffMat;
    plane.isPickable = true;
    plane.metadata = { furnitureUid: uid, furnitureId };
    plane.parent = parentMesh;
    result.screenMesh = plane;
  }
  if (ledLocal && mats) {
    const led = MeshBuilder.CreateBox(
      `furn_led_${uid}`,
      { width: ledLocal.w, height: ledLocal.h, depth: 0.028 },
      scene
    );
    led.position.set(0, ledLocal.yCenter, ledLocal.z);
    led.material = mats.ledMats.warm;
    led.isPickable = false;
    led.setEnabled(false);
    led.parent = parentMesh;
    result.ledMesh = led;
  }
  return result;
}

/**
 * Builds the baked vertex-colored mesh for each procedural Smart TV, panel, rack, soundbar, and console.
 * All pieces are centered on X, rest cleanly on Y = 0, and face +Z.
 */
export function buildMediaMesh(id: string, scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();

  const addWoodSlats = (
    xStart: number,
    xEnd: number,
    yCenter: number,
    height: number,
    zCenter: number,
    slatW: number,
    gap: number,
    depth: number,
    hexA: string,
    hexB: string
  ) => {
    let idx = 0;
    for (let x = xStart; x <= xEnd - slatW * 0.5; x += slatW + gap) {
      b.addBox(x + slatW * 0.5, yCenter, zCenter, slatW, height, depth, idx % 2 === 0 ? hexA : hexB);
      idx++;
    }
  };

  if (id === 'smart_tv_75' || id === 'smart_tv_55') {
    const is75 = id === 'smart_tv_75';
    const w = is75 ? 1.72 : 1.46;
    const h = is75 ? 0.98 : 0.86;
    // Ultra-slim wall mount bracket behind TV
    b.addBox(0, h * 0.5, -0.024, w * 0.52, h * 0.42, 0.036, '#1e293b');
    // Main chassis body (dark graphite anodized)
    b.addBox(0, h * 0.5, 0.014, w, h, 0.052, '#0f172a');
    // Outer metallic frame trim
    b.addBox(0, h - 0.014, 0.04, w, 0.028, 0.01, '#334155');
    b.addBox(0, 0.02, 0.041, w, 0.04, 0.012, '#334155');
    b.addBox(-w * 0.5 + 0.015, h * 0.5, 0.04, 0.03, h, 0.01, '#334155');
    b.addBox(w * 0.5 - 0.015, h * 0.5, 0.04, 0.03, h, 0.01, '#334155');
    // Subtle silver brand chin badge
    b.addBox(0, 0.018, 0.048, 0.13, 0.011, 0.004, '#94a3b8');
  } else if (id === 'smart_tv_stand_50') {
    const w = 1.3;
    const h = 0.76;
    const screenY = 0.48;
    // Dual V-style sleek pedestal legs
    b.addBox(-0.42, 0.015, 0.01, 0.06, 0.03, 0.26, '#334155');
    b.addBox(0.42, 0.015, 0.01, 0.06, 0.03, 0.26, '#334155');
    b.addBox(-0.42, 0.075, -0.02, 0.045, 0.1, 0.06, '#1e293b');
    b.addBox(0.42, 0.075, -0.02, 0.045, 0.1, 0.06, '#1e293b');
    // Screen housing
    b.addBox(0, screenY, 0.0, w, h, 0.058, '#0f172a');
    b.addBox(0, screenY - h * 0.5 + 0.018, 0.031, w, 0.036, 0.01, '#334155');
    b.addBox(0, screenY - h * 0.5 + 0.016, 0.038, 0.1, 0.01, 0.004, '#94a3b8');
  } else if (id === 'tv_panel_ripado' || id === 'tv_home_theater') {
    const w = id === 'tv_home_theater' ? 2.24 : 2.22;
    // Dark recessed backing shadow board (wall-mounted clean panel, no lower cabinet!)
    b.addBox(0, 1.11, -0.145, w - 0.08, 1.24, 0.036, '#29201a');
    // Vertical Brazilian Freijó wood slats framing both sides
    addWoodSlats(-w * 0.5 + 0.035, w * 0.5 - 0.035, 1.11, 1.28, -0.108, 0.068, 0.026, 0.048, '#b67c4b', '#a86e3e');
    // Clean smooth off-white / light-grey center backing panel behind TV (matching photo!)
    b.addBox(0, 1.11, -0.068, 1.66, 1.22, 0.032, '#d5d7da');
    // Sleek floating top shelf right above the TV for placing decor items!
    b.addBox(0, 1.665, 0.015, 1.66, 0.044, 0.23, '#d7d9dc');
    b.addBox(0, 1.683, 0.128, 1.66, 0.012, 0.012, '#eef0f2');
    b.addBox(0, 1.640, 0.005, 1.64, 0.008, 0.2, '#94a3b8');

    // If complete Home Theater, include mounted Smart TV 75" directly below the top shelf!
    if (id === 'tv_home_theater') {
      b.addBox(0, 1.15, -0.002, 1.61, 0.92, 0.076, '#0f172a');
      b.addBox(0, 1.15, 0.038, 1.62, 0.93, 0.008, '#334155');
    }
  } else if (id === 'tv_panel_marmore') {
    const w = 2.24;
    // Left vertical walnut slat wing
    b.addBox(-0.88, 1.11, -0.135, 0.46, 1.28, 0.046, '#2d1f16');
    addWoodSlats(-1.09, -0.66, 1.11, 1.28, -0.102, 0.056, 0.022, 0.048, '#8c5a32', '#754927');
    // Main white Calacatta marble slab panel
    b.addBox(0.24, 1.11, -0.108, 1.75, 1.28, 0.068, '#f1f5f9');
    // Subtle diagonal gray/gold marble veins
    b.addBox(0.05, 1.38, -0.072, 0.52, 0.026, 0.006, '#cbd5e1');
    b.addBox(0.36, 1.0, -0.072, 0.66, 0.022, 0.006, '#cbd5e1');
    b.addBox(-0.18, 0.84, -0.072, 0.36, 0.02, 0.006, '#d6c7b2');
    // Top showcase wood shelf (y = 1.75)
    b.addBox(0.24, 1.74, -0.02, 1.72, 0.042, 0.22, '#754927');
    // Grounded plinth + floating white/walnut console rack
    b.addBox(0, 0.075, -0.07, w - 0.32, 0.15, 0.22, '#cbd5e1');
    b.addBox(0, 0.29, -0.01, w, 0.28, 0.36, '#f8fafc');
    b.addBox(-0.72, 0.29, 0.175, 0.68, 0.21, 0.018, '#e2e8f0');
    b.addBox(0.72, 0.29, 0.175, 0.68, 0.21, 0.018, '#e2e8f0');
    b.addBox(0, 0.28, 0.155, 0.65, 0.16, 0.055, '#1e293b');
    // Walnut top surface + gold handles
    b.addBox(0, 0.445, 0.0, w + 0.01, 0.032, 0.38, '#8c5a32');
    b.addBox(-0.72, 0.355, 0.188, 0.22, 0.016, 0.016, '#d97706');
    b.addBox(0.72, 0.355, 0.188, 0.22, 0.016, 0.016, '#d97706');
  } else if (id === 'tv_panel_suspenso') {
    const w = 1.94;
    // Matte white floating back panel (compact height)
    b.addBox(0, 0.71, -0.095, w, 1.04, 0.054, '#f8fafc');
    // Top & bottom oak accent border strips
    b.addBox(0, 1.22, -0.06, w, 0.05, 0.018, '#b67c4b');
    b.addBox(0, 0.16, 0.02, w, 0.16, 0.24, '#9a683e');
    // Front minimalist drawer line
    b.addBox(-0.48, 0.16, 0.142, 0.85, 0.105, 0.014, '#b67c4b');
    b.addBox(0.48, 0.16, 0.142, 0.85, 0.105, 0.014, '#b67c4b');
    b.addBox(-0.48, 0.195, 0.152, 0.18, 0.011, 0.008, '#e2e8f0');
    b.addBox(0.48, 0.195, 0.152, 0.18, 0.011, 0.008, '#e2e8f0');
  } else if (id === 'tv_rack_moderno') {
    const w = 1.92;
    // 4 tapered Scandinavian dark legs
    const legs: [number, number][] = [
      [-0.86, -0.13],
      [-0.86, 0.13],
      [0.86, -0.13],
      [0.86, 0.13],
    ];
    for (const [lx, lz] of legs) {
      b.addBox(lx, 0.075, lz, 0.05, 0.15, 0.05, '#1e293b');
    }
    // Walnut cabinet body
    b.addBox(0, 0.305, 0.0, w, 0.31, 0.38, '#8c5a32');
    // Slatted left & right doors
    addWoodSlats(-0.92, -0.37, 0.305, 0.265, 0.196, 0.044, 0.018, 0.018, '#a86e3e', '#6f4524');
    addWoodSlats(0.37, 0.92, 0.305, 0.265, 0.196, 0.044, 0.018, 0.018, '#a86e3e', '#6f4524');
    // Open central media bay with horizontal shelf
    b.addBox(0, 0.305, 0.162, 0.68, 0.24, 0.065, '#0f172a');
    b.addBox(0, 0.298, 0.02, 0.68, 0.022, 0.34, '#a86e3e');
    // Crisp top slab (top at y = 0.48)
    b.addBox(0, 0.466, 0.0, w + 0.015, 0.028, 0.4, '#b67c4b');
  } else if (id === 'soundbar_pro') {
    // Sleek soundbar body
    b.addBox(-0.14, 0.055, 0.02, 0.88, 0.11, 0.13, '#0f172a');
    b.addBox(-0.14, 0.055, 0.088, 0.82, 0.072, 0.008, '#475569');
    b.addBox(-0.14, 0.112, 0.02, 0.84, 0.008, 0.11, '#334155');
    // Wireless subwoofer cube beside it
    b.addBox(0.45, 0.175, -0.02, 0.24, 0.35, 0.24, '#111827');
    b.addBox(0.45, 0.15, 0.103, 0.16, 0.16, 0.008, '#374151');
  } else if (id === 'game_console') {
    // Black rounded-core vertical tower
    b.addBox(-0.07, 0.16, 0.0, 0.095, 0.31, 0.21, '#0f172a');
    // Curved-look white side wings
    b.addBox(-0.125, 0.165, 0.0, 0.022, 0.32, 0.22, '#f8fafc');
    b.addBox(-0.015, 0.165, 0.0, 0.022, 0.32, 0.22, '#f8fafc');
    // Blue LED glow accent strips
    b.addBox(-0.11, 0.25, 0.108, 0.01, 0.12, 0.006, '#38bdf8');
    b.addBox(-0.03, 0.25, 0.108, 0.01, 0.12, 0.006, '#38bdf8');
    // Horizontal base stand
    b.addBox(-0.07, 0.01, 0.0, 0.16, 0.02, 0.18, '#1e293b');
    // Mini wireless controller resting right beside it
    b.addBox(0.11, 0.028, 0.04, 0.14, 0.04, 0.09, '#f8fafc');
    b.addBox(0.11, 0.045, 0.03, 0.07, 0.014, 0.045, '#0f172a');
    b.addBox(0.065, 0.052, 0.05, 0.02, 0.014, 0.02, '#334155');
    b.addBox(0.155, 0.052, 0.05, 0.02, 0.014, 0.02, '#334155');
  }

  return b.build(`furniture_tpl_${id}`, scene, material);
}

/**
 * Generates crisp, recognizable 96×96 catalog icons for each Smart TV & panel piece.
 */
export function renderMediaPreviewDataUrl(id: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const drawTvScreen = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 3);
    ctx.fill();
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#2563eb');
    g.addColorStop(0.55, '#7c3aed');
    g.addColorStop(1, '#ec4899');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 4, y + h - 8, 10, 5);
    ctx.fillRect(x + 16, y + h - 8, 10, 5);
    ctx.fillRect(x + 28, y + h - 8, 10, 5);
  };

  if (id === 'smart_tv_75' || id === 'smart_tv_55') {
    const w = id === 'smart_tv_75' ? 76 : 62;
    const h = id === 'smart_tv_75' ? 44 : 36;
    drawTvScreen((96 - w) / 2, (96 - h) / 2, w, h);
  } else if (id === 'smart_tv_stand_50') {
    drawTvScreen(18, 22, 60, 36);
    ctx.fillStyle = '#475569';
    ctx.fillRect(28, 60, 4, 10);
    ctx.fillRect(64, 60, 4, 10);
    ctx.fillRect(23, 69, 14, 3);
    ctx.fillRect(59, 69, 14, 3);
  } else if (id === 'tv_panel_ripado' || id === 'tv_home_theater') {
    // LED halo glow
    ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.fillRect(8, 16, 80, 56);
    // Vertical wood slats on left & right wings
    for (let x = 12; x < 84; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? '#b67c4b' : '#9a6539';
      ctx.fillRect(x, 20, 4.5, 50);
    }
    // Smooth off-white center backing board
    ctx.fillStyle = '#d5d7da';
    ctx.fillRect(22, 22, 52, 46);
    // Floating top decor shelf right above the TV
    ctx.fillStyle = '#eef0f2';
    ctx.fillRect(20, 22, 56, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(20, 26, 56, 1.5);
    if (id === 'tv_home_theater') {
      drawTvScreen(24, 30, 48, 28);
    }
  } else if (id === 'tv_panel_marmore') {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.fillRect(8, 12, 80, 52);
    // Left wood slats wing
    for (let x = 11; x < 29; x += 5) {
      ctx.fillStyle = '#8c5a32';
      ctx.fillRect(x, 16, 3.5, 46);
    }
    // White marble slab
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(29, 16, 56, 46);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, 28);
    ctx.lineTo(78, 42);
    ctx.moveTo(42, 54);
    ctx.lineTo(72, 24);
    ctx.stroke();
    // Console
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(10, 62, 76, 15);
    ctx.fillStyle = '#8c5a32';
    ctx.fillRect(9, 60, 78, 3);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(36, 66, 24, 8);
  } else if (id === 'tv_panel_suspenso') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.fillRect(12, 20, 72, 46);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(15, 22, 66, 40);
    ctx.fillStyle = '#b67c4b';
    ctx.fillRect(15, 22, 66, 4);
    ctx.fillRect(15, 58, 66, 11);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(24, 62, 16, 2);
    ctx.fillRect(56, 62, 16, 2);
  } else if (id === 'tv_rack_moderno') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(16, 62, 4, 12);
    ctx.fillRect(76, 62, 4, 12);
    ctx.fillStyle = '#8c5a32';
    ctx.fillRect(10, 38, 76, 26);
    ctx.fillStyle = '#b67c4b';
    ctx.fillRect(9, 36, 78, 3.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(35, 42, 26, 17);
    ctx.fillStyle = '#a86e3e';
    ctx.fillRect(35, 50, 26, 2);
    for (let x = 13; x < 32; x += 4) {
      ctx.fillStyle = '#6f4524';
      ctx.fillRect(x, 42, 2.5, 17);
    }
    for (let x = 64; x < 83; x += 4) {
      ctx.fillStyle = '#6f4524';
      ctx.fillRect(x, 42, 2.5, 17);
    }
  } else if (id === 'soundbar_pro') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(10, 52, 54, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(14, 55, 46, 6);
    ctx.fillStyle = '#111827';
    ctx.fillRect(68, 34, 20, 30);
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.arc(78, 50, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'game_console') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(22, 16, 28, 60, 5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(28, 18, 16, 56);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(26, 24, 2, 26);
    ctx.fillRect(44, 24, 2, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(56, 60, 26, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(62, 62, 14, 5);
  }

  return canvas.toDataURL('image/png');
}
