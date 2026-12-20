import type { MarketProduct } from './marketCatalog';

const IMAGE_CACHE = new Map<string, string>();

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function pickFruitArtwork(name: string, bg: string, accent: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('banana')) {
    return `
      <g transform="translate(8,8)">
        <path d="M40 120 C58 148, 122 146, 148 106 C158 90, 152 62, 138 56 C132 82, 114 114, 72 116 C56 117, 46 112, 40 120 Z" fill="#facc15" stroke="#854d0e" stroke-width="3"/>
        <path d="M36 106 C58 134, 118 128, 136 88 C144 70, 140 46, 128 42 C122 68, 102 98, 62 102 C48 103, 40 100, 36 106 Z" fill="#fde047" stroke="#a16207" stroke-width="3"/>
        <path d="M126 42 L134 28 L142 32 L136 46 Z" fill="#713f12"/>
        <path d="M32 108 C36 102, 46 100, 52 104" stroke="#713f12" stroke-width="4" stroke-linecap="round"/>
      </g>`;
  }
  if (lower.includes('uva')) {
    const berries = [
      [82, 74], [100, 72], [118, 76],
      [74, 90], [92, 88], [110, 90], [126, 92],
      [82, 106], [100, 106], [118, 106],
      [91, 122], [109, 122], [100, 137],
    ];
    return `
      <path d="M100 66 C100 48, 112 38, 124 34" stroke="#5c4033" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M100 54 C84 42, 68 44, 62 56 C76 62, 92 60, 100 54 Z" fill="#16a34a"/>
      ${berries.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${bg}" stroke="${shadeHex(bg, 0.72)}" stroke-width="2"/><circle cx="${x - 3}" cy="${y - 3}" r="3" fill="rgba(255,255,255,0.45)"/>`).join('')}`;
  }
  if (lower.includes('cenoura')) {
    return `
      <path d="M98 62 C88 42, 72 34, 66 42 M100 62 C98 38, 98 26, 102 26 M102 62 C114 42, 128 34, 134 44" stroke="#16a34a" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M74 66 Q100 54 126 66 L106 148 Q100 158 94 148 Z" fill="#f97316" stroke="#c2410c" stroke-width="3"/>
      <path d="M84 86 L98 86 M104 106 L116 106 M90 124 L100 124" stroke="#9a3412" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (lower.includes('alface') || lower.includes('brócolis') || lower.includes('brocolis') || lower.includes('couve') || lower.includes('cheiro')) {
    return `
      <circle cx="80" cy="96" r="28" fill="#22c55e" stroke="#15803d" stroke-width="3"/>
      <circle cx="120" cy="96" r="28" fill="#16a34a" stroke="#14532d" stroke-width="3"/>
      <circle cx="100" cy="76" r="30" fill="#4ade80" stroke="#15803d" stroke-width="3"/>
      <circle cx="100" cy="112" r="26" fill="#22c55e" stroke="#15803d" stroke-width="3"/>
      <circle cx="92" cy="68" r="7" fill="rgba(255,255,255,0.28)"/>`;
  }
  if (lower.includes('tomate') || lower.includes('maçã') || lower.includes('maca') || lower.includes('morango') || lower.includes('caqui')) {
    return `
      <path d="M100 56 C100 42, 108 32, 114 30" stroke="#5c4033" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M100 52 C110 38, 128 38, 134 48 C122 56, 108 56, 100 52 Z" fill="#16a34a"/>
      <circle cx="84" cy="98" r="34" fill="${bg}" stroke="${shadeHex(bg, 0.72)}" stroke-width="2.5"/>
      <circle cx="116" cy="98" r="34" fill="${bg}" stroke="${shadeHex(bg, 0.72)}" stroke-width="2.5"/>
      <ellipse cx="100" cy="102" rx="44" ry="38" fill="${bg}"/>
      <ellipse cx="78" cy="84" rx="9" ry="16" transform="rotate(-24 78 84)" fill="rgba(255,255,255,0.34)"/>`;
  }
  // Citrus / melon / potato / general fruit
  return `
    <path d="M100 54 C102 40, 110 34, 116 32" stroke="#5c4033" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M100 50 C86 38, 72 40, 68 50 C80 56, 94 56, 100 50 Z" fill="${accent === '#16a34a' ? '#16a34a' : '#22c55e'}"/>
    <ellipse cx="100" cy="98" rx="46" ry="44" fill="${bg}" stroke="${shadeHex(bg, 0.72)}" stroke-width="3"/>
    <ellipse cx="82" cy="80" rx="10" ry="16" transform="rotate(-28 82 80)" fill="rgba(255,255,255,0.32)"/>
    <circle cx="118" cy="108" r="2.2" fill="rgba(0,0,0,0.18)"/>
    <circle cx="108" cy="122" r="2.2" fill="rgba(0,0,0,0.18)"/>
    <circle cx="122" cy="88" r="2" fill="rgba(0,0,0,0.14)"/>`;
}

function getShortLabel(product: MarketProduct): string {
  const cleaned = product.name
    .replace(new RegExp(product.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
    .trim();
  return (cleaned || product.name).slice(0, 18);
}

function buildProductSvg(product: MarketProduct): string {
  const bg = product.bgColor;
  const bgDark = shadeHex(bg, 0.74);
  const bgLight = shadeHex(bg, 1.18);
  const accent = product.accentColor;
  const brand = escXml(product.brand.slice(0, 12));
  const subtitle = escXml(getShortLabel(product));
  const badge = escXml((product.badgeText || product.weight).slice(0, 10));
  const weight = escXml(product.weight.slice(0, 10));
  const shape = product.shape;
  const idHash = Math.abs(
    product.id.split('').reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
  );
  const gradId = `g${idHash}`;
  const isLightAccent =
    ['#facc15', '#fef3c7', '#fef08a', '#ffffff', '#e0f2fe', '#fde047', '#f8fafc', '#fff7ed'].includes(
      accent.toLowerCase()
    );
  const badgeTextColor = isLightAccent ? '#0f172a' : '#ffffff';

  let body = '';
  switch (shape) {
    case 'bottle':
      body = `
        <rect x="82" y="18" width="36" height="16" rx="4" fill="${accent}" stroke="${shadeHex(accent, 0.7)}" stroke-width="2"/>
        <rect x="84" y="34" width="32" height="16" fill="${bgLight}"/>
        <path d="M84 50 C84 64, 58 72, 58 94 L58 164 Q58 178 72 178 L128 178 Q142 178 142 164 L142 94 C142 72, 116 64, 116 50 Z" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="59" y="96" width="82" height="54" fill="rgba(255,255,255,0.95)"/>
        <rect x="59" y="96" width="82" height="8" fill="${accent}"/>
        <rect x="59" y="142" width="82" height="8" fill="${accent}"/>
        <text x="100" y="119" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${brand.length > 8 ? 11 : 13}" fill="${bgDark}">${brand}</text>
        <text x="100" y="135" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8.5" fill="#1e293b">${subtitle}</text>
        <path d="M68 78 L68 166" stroke="rgba(255,255,255,0.36)" stroke-width="6" stroke-linecap="round"/>
        <rect x="74" y="156" width="52" height="13" rx="6" fill="${accent}"/>
        <text x="100" y="165.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="7.5" fill="${badgeTextColor}">${weight}</text>`;
      break;

    case 'can':
      body = `
        <ellipse cx="100" cy="40" rx="40" ry="10" fill="#cbd5e1" stroke="#64748b" stroke-width="2"/>
        <ellipse cx="100" cy="39" rx="28" ry="5.5" fill="#e2e8f0"/>
        <rect x="60" y="40" width="80" height="122" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2"/>
        <ellipse cx="100" cy="162" rx="40" ry="10" fill="${bgDark}" stroke="#475569" stroke-width="2"/>
        <rect x="60" y="68" width="80" height="62" fill="rgba(255,255,255,0.94)"/>
        <rect x="60" y="68" width="80" height="8" fill="${accent}"/>
        <text x="100" y="96" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${brand.length > 8 ? 11 : 14}" fill="${bgDark}">${brand}</text>
        <text x="100" y="114" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8.5" fill="#1e293b">${subtitle}</text>
        <rect x="72" y="136" width="56" height="14" rx="7" fill="${accent}"/>
        <text x="100" y="146" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="8" fill="${badgeTextColor}">${badge}</text>
        <rect x="68" y="44" width="10" height="112" rx="4" fill="rgba(255,255,255,0.28)"/>`;
      break;

    case 'carton':
      body = `
        <polygon points="58,52 100,26 142,52" fill="${bgLight}" stroke="${bgDark}" stroke-width="2"/>
        <polygon points="142,52 156,60 156,166 142,174" fill="${bgDark}"/>
        <rect x="58" y="52" width="84" height="122" rx="2" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2"/>
        <ellipse cx="116" cy="40" rx="10" ry="6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
        <rect x="65" y="72" width="70" height="62" rx="6" fill="rgba(255,255,255,0.95)"/>
        <rect x="58" y="52" width="84" height="10" fill="${accent}"/>
        <text x="100" y="98" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${brand.length > 8 ? 10.5 : 13}" fill="${bgDark}">${brand}</text>
        <text x="100" y="116" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#1e293b">${subtitle}</text>
        <rect x="72" y="143" width="56" height="16" rx="8" fill="${accent}"/>
        <text x="100" y="154" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="8.5" fill="${badgeTextColor}">${weight}</text>
        <rect x="64" y="64" width="8" height="100" fill="rgba(255,255,255,0.22)"/>`;
      break;

    case 'bag':
      body = `
        <path d="M52 28 L148 28 L144 40 L152 162 L146 174 L54 174 L48 162 L56 40 Z" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="50" y="26" width="100" height="13" rx="3" fill="${accent}"/>
        <rect x="52" y="160" width="96" height="13" rx="3" fill="${accent}"/>
        <rect x="60" y="60" width="80" height="66" rx="8" fill="rgba(255,255,255,0.96)" stroke="${accent}" stroke-width="2.5"/>
        <text x="100" y="88" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${brand.length > 8 ? 11 : 14}" fill="${bgDark}">${brand}</text>
        <text x="100" y="107" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8.5" fill="#0f172a">${subtitle}</text>
        <rect x="70" y="135" width="60" height="16" rx="8" fill="${accent}"/>
        <text x="100" y="146" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="8.5" fill="${badgeTextColor}">${badge}</text>
        <path d="M62 42 L58 152" stroke="rgba(255,255,255,0.28)" stroke-width="7" stroke-linecap="round"/>`;
      break;

    case 'box':
      body = `
        <polygon points="44,50 62,36 156,36 138,50" fill="${bgLight}" stroke="${bgDark}" stroke-width="2"/>
        <polygon points="138,50 156,36 156,154 138,168" fill="${bgDark}"/>
        <rect x="44" y="50" width="94" height="118" rx="3" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2"/>
        <rect x="44" y="50" width="94" height="12" fill="${accent}"/>
        <rect x="52" y="72" width="78" height="62" rx="6" fill="rgba(255,255,255,0.96)"/>
        <text x="91" y="99" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${brand.length > 8 ? 10.5 : 13.5}" fill="${bgDark}">${brand}</text>
        <text x="91" y="116" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#1e293b">${subtitle}</text>
        <rect x="61" y="143" width="60" height="15" rx="7" fill="${accent}"/>
        <text x="91" y="153.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="8" fill="${badgeTextColor}">${weight}</text>
        <rect x="50" y="64" width="7" height="98" fill="rgba(255,255,255,0.2)"/>`;
      break;

    case 'loaf':
      body = `
        <path d="M40 94 C40 58, 160 58, 160 94 L156 152 Q156 164 142 164 L58 164 Q44 164 44 152 Z" fill="#f59e0b" stroke="#b45309" stroke-width="3"/>
        <path d="M52 94 C52 70, 148 70, 148 94" stroke="#fef3c7" stroke-width="5" fill="none" opacity="0.6"/>
        <rect x="44" y="102" width="112" height="44" fill="${bg}" opacity="0.96"/>
        <rect x="54" y="108" width="92" height="32" rx="6" fill="#ffffff"/>
        <text x="100" y="123" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11.5" fill="${bgDark}">${brand}</text>
        <text x="100" y="135" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="7.5" fill="#1e293b">${subtitle}</text>
        <rect x="138" y="88" width="22" height="8" rx="4" fill="${accent}"/>`;
      break;

    case 'fruit':
      body = `
        ${pickFruitArtwork(product.name, bg, accent)}
        <rect x="46" y="146" width="108" height="24" rx="12" fill="rgba(255,255,255,0.95)" stroke="${accent}" stroke-width="2"/>
        <text x="100" y="161" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="9" fill="#0f172a">${subtitle.slice(0, 16)} · ${weight}</text>`;
      break;

    case 'tray':
      body = `
        <rect x="28" y="76" width="144" height="72" rx="14" fill="#f1f5f9" stroke="#94a3b8" stroke-width="3"/>
        <rect x="38" y="86" width="124" height="52" rx="8" fill="${bg}"/>
        <ellipse cx="78" cy="112" rx="28" ry="18" fill="${bgLight}" opacity="0.72"/>
        <ellipse cx="122" cy="112" rx="28" ry="18" fill="${bgDark}" opacity="0.5"/>
        <rect x="50" y="92" width="100" height="40" rx="6" fill="rgba(255,255,255,0.94)"/>
        <rect x="50" y="92" width="100" height="7" fill="${accent}"/>
        <text x="100" y="112" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11.5" fill="${bgDark}">${brand}</text>
        <text x="100" y="125" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="7.5" fill="#0f172a">${subtitle}</text>
        <path d="M36 82 L164 142" stroke="rgba(255,255,255,0.42)" stroke-width="10"/>`;
      break;

    case 'spray':
      body = `
        <path d="M74 36 L124 36 L132 48 L112 52 L112 68 L84 68 L84 48 L66 56 L62 46 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>
        <path d="M84 68 C74 82, 58 90, 58 112 L58 164 Q58 176 72 176 L128 176 Q142 176 142 164 L142 110 C142 88, 122 82, 112 68 Z" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="64" y="102" width="72" height="54" rx="6" fill="rgba(255,255,255,0.95)"/>
        <rect x="64" y="102" width="72" height="8" fill="${accent}"/>
        <text x="100" y="126" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11.5" fill="${bgDark}">${brand}</text>
        <text x="100" y="141" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#1e293b">${subtitle}</text>
        <path d="M68 94 L68 164" stroke="rgba(255,255,255,0.34)" stroke-width="6" stroke-linecap="round"/>`;
      break;

    case 'jar':
      body = `
        <rect x="68" y="34" width="64" height="18" rx="5" fill="${accent}" stroke="${shadeHex(accent, 0.7)}" stroke-width="2"/>
        <rect x="54" y="54" width="92" height="114" rx="22" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="56" y="82" width="88" height="58" fill="rgba(255,255,255,0.96)"/>
        <rect x="56" y="82" width="88" height="8" fill="${accent}"/>
        <text x="100" y="108" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="12" fill="${bgDark}">${brand}</text>
        <text x="100" y="124" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#0f172a">${subtitle}</text>
        <rect x="64" y="60" width="9" height="96" rx="4" fill="rgba(255,255,255,0.34)"/>`;
      break;

    case 'tub':
      body = `
        <rect x="44" y="58" width="112" height="18" rx="6" fill="${accent}" stroke="${shadeHex(accent, 0.7)}" stroke-width="2"/>
        <path d="M48 76 L152 76 L142 158 Q140 168 128 168 L72 168 Q60 168 58 158 Z" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="58" y="92" width="84" height="52" rx="8" fill="rgba(255,255,255,0.95)"/>
        <text x="100" y="114" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="12" fill="${bgDark}">${brand}</text>
        <text x="100" y="130" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#0f172a">${subtitle}</text>
        <path d="M62 82 L68 158" stroke="rgba(255,255,255,0.28)" stroke-width="6" stroke-linecap="round"/>`;
      break;

    case 'pouch':
    default:
      body = `
        <rect x="88" y="22" width="24" height="14" rx="3" fill="${accent}"/>
        <path d="M58 40 L142 40 L152 166 Q152 174 142 174 L58 174 Q48 174 48 166 Z" fill="url(#${gradId})" stroke="${bgDark}" stroke-width="2.5"/>
        <rect x="58" y="70" width="84" height="62" rx="10" fill="rgba(255,255,255,0.96)"/>
        <rect x="58" y="70" width="84" height="8" rx="4" fill="${accent}"/>
        <text x="100" y="98" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11.5" fill="${bgDark}">${brand}</text>
        <text x="100" y="115" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#0f172a">${subtitle}</text>
        <rect x="70" y="142" width="60" height="16" rx="8" fill="${accent}"/>
        <text x="100" y="153" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="8" fill="${badgeTextColor}">${weight}</text>`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgLight}"/>
        <stop offset="55%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="${bgDark}"/>
      </linearGradient>
      <radialGradient id="s${gradId}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(15,23,42,0.22)"/>
        <stop offset="100%" stop-color="rgba(15,23,42,0)"/>
      </radialGradient>
    </defs>
    <rect width="200" height="200" rx="18" fill="#f8fafc"/>
    <circle cx="100" cy="96" r="76" fill="${bg}" opacity="0.09"/>
    <ellipse cx="100" cy="178" rx="56" ry="9" fill="url(#s${gradId})"/>
    ${body}
  </svg>`;
}

export function getProductImageDataUrl(product: MarketProduct): string {
  const cached = IMAGE_CACHE.get(product.id);
  if (cached) return cached;
  const svg = buildProductSvg(product);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  IMAGE_CACHE.set(product.id, url);
  return url;
}
