import { FurnitureSaveData } from './furniture';
import { PersistedEntities } from './interactions';
import { WorldSaveData } from './world';

export interface MapBackupPayload {
  format: 'blococraft-map-backup';
  version: 1;
  mapName: string;
  exportedAt: string;
  modifiedCount: number;
  furnitureCount: number;
  playerPos: { x: number; y: number; z: number };
  previewImage: string;
  world: WorldSaveData;
  furniture: FurnitureSaveData;
  entities: PersistedEntities;
}

const BACKUP_SCRIPT_ID = 'blococraft-backup-data';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsonForScript(json: string): string {
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function sanitizeImageDataUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  if (
    value.startsWith('data:image/jpeg;base64,') ||
    value.startsWith('data:image/png;base64,') ||
    value.startsWith('data:image/webp;base64,')
  ) {
    return value;
  }
  return '';
}

export function formatBackupDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function buildBackupHtml(payload: MapBackupPayload): string {
  const safeName = escapeHtml(payload.mapName || 'Meu Mapa BlocoCraft');
  const safeDate = escapeHtml(formatBackupDate(payload.exportedAt));
  const safePreview = sanitizeImageDataUrl(payload.previewImage);
  const safeCoords = `${Math.floor(payload.playerPos.x)}, ${Math.floor(payload.playerPos.y)}, ${Math.floor(payload.playerPos.z)}`;
  const serialized = escapeJsonForScript(JSON.stringify(payload));

  const previewSection = safePreview
    ? `<img src="${escapeHtml(safePreview)}" alt="Foto do mapa ${safeName}" class="hero-img" />`
    : `<div class="hero-empty">Sem foto capturada</div>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Backup BlocoCraft 3D — ${safeName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b1120;
      color: #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 720px;
      background: #111a2e;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 24px 64px rgba(0,0,0,0.55);
    }
    .hero-wrap {
      position: relative;
      background: #0a101d;
      aspect-ratio: 16 / 9;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .hero-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .hero-empty {
      color: #64748b;
      font-size: 14px;
    }
    .badge {
      position: absolute;
      top: 14px;
      left: 14px;
      background: rgba(15,23,42,0.82);
      color: #34d399;
      border: 1px solid rgba(52,211,153,0.4);
      border-radius: 8px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .content { padding: 24px; }
    h1 { font-size: 22px; font-weight: 700; color: #ffffff; margin-bottom: 6px; }
    .subtitle { font-size: 13px; color: #94a3b8; margin-bottom: 20px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 10px;
      margin-bottom: 20px;
    }
    .stat {
      background: rgba(15,23,42,0.75);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 12px;
      padding: 12px;
    }
    .stat-label { font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
    .stat-value { font-size: 15px; font-weight: 600; color: #f8fafc; font-variant-numeric: tabular-nums; }
    .howto {
      background: rgba(16,185,129,0.09);
      border: 1px solid rgba(52,211,153,0.28);
      border-radius: 12px;
      padding: 14px 16px;
      font-size: 13px;
      line-height: 1.5;
      color: #d1fae5;
    }
    .howto strong { color: #6ee7b7; }
    .footer {
      margin-top: 16px;
      font-size: 11px;
      color: #64748b;
      text-align: center;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="hero-wrap">
      ${previewSection}
      <span class="badge">Backup BlocoCraft 3D</span>
    </div>
    <div class="content">
      <h1>${safeName}</h1>
      <p class="subtitle">Salvo em ${safeDate}</p>
      <div class="stats">
        <div class="stat">
          <div class="stat-label">Data do Backup</div>
          <div class="stat-value">${safeDate}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Edições no Mapa</div>
          <div class="stat-value">${payload.modifiedCount}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Móveis</div>
          <div class="stat-value">${payload.furnitureCount}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Posição (X, Y, Z)</div>
          <div class="stat-value">${escapeHtml(safeCoords)}</div>
        </div>
      </div>
      <div class="howto">
        <strong>Como usar este mapa:</strong> abra o <strong>BlocoCraft 3D</strong>, vá em <strong>Configurações</strong>, toque em <strong>Carregar Backup (.html)</strong> e selecione este arquivo. Os dados completos do mapa (blocos, pintura, reboco, cerâmicas, móveis e baús) estão guardados aqui dentro!
      </div>
      <p class="footer">Não edite o código interno deste arquivo para manter o mapa intacto.</p>
    </div>
  </main>
  <script type="application/json" id="${BACKUP_SCRIPT_ID}">${serialized}</script>
</body>
</html>`;
}

export function parseBackupHtml(htmlText: string): MapBackupPayload {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText, 'text/html');
  const scriptEl = doc.getElementById(BACKUP_SCRIPT_ID);
  if (!scriptEl || !scriptEl.textContent) {
    throw new Error('Arquivo .html inválido: dados do mapa não encontrados.');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(scriptEl.textContent);
  } catch {
    throw new Error('Arquivo corrompido: não foi possível ler o código do mapa.');
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('Formato de backup inválido.');
  }

  const obj = raw as Partial<MapBackupPayload>;
  if (obj.format !== 'blococraft-map-backup' || !obj.world || typeof obj.world !== 'object') {
    throw new Error('Este arquivo não é um backup válido do BlocoCraft 3D.');
  }

  const rawFurniture = obj.furniture && typeof obj.furniture === 'object' ? obj.furniture : { placed: [], removedDefaults: [] };
  const rawEntities = obj.entities && typeof obj.entities === 'object' ? obj.entities : { chests: {}, furnaces: {}, notePitches: {} };

  return {
    format: 'blococraft-map-backup',
    version: 1,
    mapName: typeof obj.mapName === 'string' && obj.mapName.trim() ? obj.mapName.trim().slice(0, 60) : 'Mapa Importado',
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    modifiedCount: typeof obj.modifiedCount === 'number' && Number.isFinite(obj.modifiedCount) ? obj.modifiedCount : 0,
    furnitureCount: typeof obj.furnitureCount === 'number' && Number.isFinite(obj.furnitureCount) ? obj.furnitureCount : 0,
    playerPos:
      obj.playerPos &&
      typeof obj.playerPos.x === 'number' &&
      typeof obj.playerPos.y === 'number' &&
      typeof obj.playerPos.z === 'number'
        ? obj.playerPos
        : { x: 0, y: 8, z: 0 },
    previewImage: sanitizeImageDataUrl(obj.previewImage),
    world: obj.world,
    furniture: {
      placed: Array.isArray(rawFurniture.placed) ? rawFurniture.placed : [],
      removedDefaults: Array.isArray(rawFurniture.removedDefaults) ? rawFurniture.removedDefaults : [],
    },
    entities: {
      chests: rawEntities.chests && typeof rawEntities.chests === 'object' ? rawEntities.chests : {},
      furnaces: rawEntities.furnaces && typeof rawEntities.furnaces === 'object' ? rawEntities.furnaces : {},
      notePitches: rawEntities.notePitches && typeof rawEntities.notePitches === 'object' ? rawEntities.notePitches : {},
    },
  };
}

export function downloadBackupHtml(html: string, date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}`;
  const fileName = `blococraft-backup-${stamp}.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}
