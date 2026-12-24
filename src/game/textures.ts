import { DynamicTexture, Scene, Texture } from '@babylonjs/core';
import { BLOCKS, BlockId, BlockIdType, TileIndex } from './blocks';

const ATLAS_GRID = 8;
const CELL_SIZE = 256;
const INNER_OFFSET = 32;
const INNER_SIZE = 192; // 16x16 pixels at 12x scale, or 192x192 HD procedural tiles
const PIXEL_SCALE = INNER_SIZE / 16; // 12
const ATLAS_SIZE = ATLAS_GRID * CELL_SIZE; // 2048

type PixelGrid = string[][]; // 16x16 array of CSS color strings (rgba or hex)

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeGrid(fill = '#000000'): PixelGrid {
  return Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => fill));
}

function generateTilePixels(tileIndex: number): PixelGrid {
  const g = makeGrid('#ff00ff');
  const rand = seededRand(1000 + tileIndex * 97);

  switch (tileIndex) {
    case TileIndex.BEDROCK: {
      // Dark interlocking obsidian/basalt shards
      const base = ['#181c23', '#232934', '#2e3644', '#111419', '#3b4454'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const cluster = ((Math.floor(x / 2) * 3 + Math.floor(y / 2) * 5) % 4 === 0) ? 1 : 0;
          const r = rand();
          if (r < 0.14) g[y][x] = base[3];
          else if (r < 0.32 && cluster) g[y][x] = base[4];
          else if (r < 0.62) g[y][x] = base[0];
          else if (r < 0.86) g[y][x] = base[1];
          else g[y][x] = base[2];
        }
      }
      break;
    }

    case TileIndex.GRASS_TOP: {
      // Lush emerald grass with clustered blade wisps and warm sun speckles
      const shades = ['#53a434', '#5db33c', '#69c245', '#48932b', '#76cf50'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const bladeWave = ((x * 5 + y * 3) % 7 === 0) || ((x * 2 + y * 7) % 11 === 0);
          const r = rand();
          if (bladeWave && r < 0.72) g[y][x] = shades[2];
          else if (r < 0.08) g[y][x] = shades[4];
          else if (r < 0.38) g[y][x] = shades[0];
          else if (r < 0.75) g[y][x] = shades[1];
          else g[y][x] = shades[3];
        }
      }
      break;
    }

    case TileIndex.DIRT: {
      // Rich earthy soil with organic clods and occasional small stone flecks
      const dirtPalette = ['#7d5333', '#6e472a', '#8c5f3c', '#613d22', '#976944'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const clod = (x + y * 2) % 6 === 0 && rand() < 0.55;
          const r = rand();
          if (r < 0.045) g[y][x] = '#75787d';
          else if (r < 0.07) g[y][x] = '#585b60';
          else if (clod) g[y][x] = dirtPalette[4];
          else if (r < 0.34) g[y][x] = dirtPalette[0];
          else if (r < 0.66) g[y][x] = dirtPalette[1];
          else if (r < 0.88) g[y][x] = dirtPalette[2];
          else g[y][x] = dirtPalette[3];
        }
      }
      break;
    }

    case TileIndex.GRASS_SIDE: {
      const dirt = generateTilePixels(TileIndex.DIRT);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = dirt[y][x];
        }
      }
      // Sculpted grass overhang with sunlit top crest and shaded blade tips
      const overhangs = [3, 4, 3, 2, 4, 5, 4, 3, 4, 2, 3, 5, 4, 3, 2, 3];
      for (let x = 0; x < 16; x++) {
        const depth = overhangs[x];
        for (let y = 0; y < depth; y++) {
          if (y === 0) {
            g[y][x] = rand() > 0.35 ? '#72cc4d' : '#65bf42';
          } else if (y === depth - 1) {
            g[y][x] = rand() > 0.4 ? '#448929' : '#4d982f';
          } else {
            g[y][x] = rand() > 0.45 ? '#5cb23b' : '#52a333';
          }
        }
        // Subtle ambient occlusion shadow on dirt directly under grass blades
        if (depth < 16) {
          g[depth][x] = '#4e311c';
        }
      }
      break;
    }

    case TileIndex.STONE: {
      // Layered sedimentary rock with horizontal micro-strata and crisp highlights
      const palette = ['#888f98', '#7d848d', '#949ba4', '#727881', '#a0a7b0'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const isStrata = (y === 3 || y === 8 || y === 13) && ((x + y) % 5 < 3);
          const isHighlight = (y === 2 || y === 7 || y === 12) && ((x + y) % 6 === 1);
          if (isStrata) {
            g[y][x] = palette[3];
          } else if (isHighlight) {
            g[y][x] = palette[4];
          } else {
            const r = rand();
            if (r < 0.35) g[y][x] = palette[0];
            else if (r < 0.68) g[y][x] = palette[1];
            else if (r < 0.9) g[y][x] = palette[2];
            else g[y][x] = palette[3];
          }
        }
      }
      break;
    }

    case TileIndex.COBBLESTONE: {
      // Sculpted stone cobbles with dark mortar, bright upper-left bevels, and bottom-right shade
      const stoneGrid = [
        '################',
        '#++++..#+++++..#',
        '#+....-#+.....-#',
        '#......#......-#',
        '#------#-------#',
        '####..######..##',
        '#+++.-#+++++..-#',
        '#+...-#+......-#',
        '#-----#--------#',
        '##..#####..#####',
        '#++++..#+++++..#',
        '#+....-#+.....-#',
        '#......#......-#',
        '#------#-------#',
        '#+++..-#++++..-#',
        '################',
      ];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const ch = stoneGrid[y][x];
          if (ch === '#') {
            g[y][x] = rand() > 0.3 ? '#464b52' : '#3c4047';
          } else if (ch === '+') {
            g[y][x] = rand() > 0.35 ? '#a8aeb8' : '#9ca2ac';
          } else if (ch === '-') {
            g[y][x] = rand() > 0.4 ? '#636972' : '#6c727c';
          } else {
            g[y][x] = rand() > 0.5 ? '#848a94' : '#7b818b';
          }
        }
      }
      break;
    }

    case TileIndex.LOG_SIDE: {
      // Furrowed oak bark with vertical highlights, deep crevices, and subtle horizontal knots
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const colMod = x % 4;
          const knot = (x >= 5 && x <= 7 && y >= 6 && y <= 8) || (x >= 12 && x <= 14 && y >= 11 && y <= 13);
          if (knot) {
            g[y][x] = (x === 6 && y === 7) || (x === 13 && y === 12) ? '#382411' : '#4a3119';
          } else if (colMod === 0) {
            g[y][x] = rand() > 0.35 ? '#3f2a15' : '#4b321a';
          } else if (colMod === 1) {
            g[y][x] = rand() > 0.4 ? '#755331' : '#684829';
          } else if (colMod === 2) {
            g[y][x] = rand() > 0.5 ? '#5e4124' : '#654628';
          } else {
            g[y][x] = rand() > 0.5 ? '#51371d' : '#473019';
          }
        }
      }
      break;
    }

    case TileIndex.LOG_TOP: {
      // Concentric heartwood growth rings with natural bark rim and radial checks
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const dx = Math.abs(x - 7.5);
          const dy = Math.abs(y - 7.5);
          const dist = Math.max(dx, dy);
          const radialCrack = (x === 7 && y > 9 && y < 14) || (y === 7 && x > 2 && x < 6);
          if (dist > 6.6) {
            g[y][x] = (x + y) % 3 === 0 ? '#422c16' : '#573b1f';
          } else if (dist > 5.8) {
            g[y][x] = '#7b5832';
          } else if (radialCrack) {
            g[y][x] = '#8d663a';
          } else if (Math.floor(dist * 1.4) % 2 === 0) {
            g[y][x] = rand() > 0.4 ? '#d1a86d' : '#c69d63';
          } else {
            g[y][x] = rand() > 0.4 ? '#b3894f' : '#a77d45';
          }
        }
      }
      break;
    }

    case TileIndex.PLANKS: {
      // Warm beveled oak planks with grain streaks, top highlight, and staggered joints
      for (let y = 0; y < 16; y++) {
        const localY = y % 4;
        const plankRow = Math.floor(y / 4);
        const vertSeamX = (plankRow * 7 + 5) % 16;
        for (let x = 0; x < 16; x++) {
          if (localY === 0 || x === vertSeamX) {
            g[y][x] = '#714e24';
          } else if (localY === 1 || x === (vertSeamX + 1) % 16) {
            g[y][x] = rand() > 0.25 ? '#d4a668' : '#c8985a';
          } else if (localY === 3) {
            g[y][x] = rand() > 0.35 ? '#9e7239' : '#aa7d42';
          } else {
            g[y][x] = (x + plankRow * 3) % 5 === 0 ? '#b18346' : '#c19253';
          }
        }
      }
      break;
    }

    case TileIndex.LEAVES: {
      // Rich layered leafy clusters with sunlit highlights and crisp alpha=0 cutout pockets
      const greens = ['#3f912d', '#4ea73a', '#5eb846', '#2e7020', '#235917'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const cluster = ((x * 3 + y * 5) % 7 === 0) || ((x + y * 3) % 8 === 0);
          const isGap = ((x * 5 + y * 7) % 11 === 0) && !cluster;
          const r = rand();
          if (isGap || (r < 0.08 && !cluster)) {
            g[y][x] = 'rgba(0, 0, 0, 0)'; // crisp alpha=0 cutout for MATERIAL_ALPHATEST
          } else if (cluster) {
            g[y][x] = r > 0.45 ? greens[2] : greens[1];
          } else if (r < 0.36) {
            g[y][x] = greens[0];
          } else if (r < 0.74) {
            g[y][x] = greens[3];
          } else {
            g[y][x] = greens[4];
          }
        }
      }
      break;
    }

    case TileIndex.BRICKS: {
      // Terracotta clay bricks with sunlit top edges and textured lime mortar
      for (let y = 0; y < 16; y++) {
        const localY = y % 4;
        const row = Math.floor(y / 4);
        const offset = row % 2 === 0 ? 0 : 4;
        for (let x = 0; x < 16; x++) {
          const localX = (x + offset) % 8;
          if (localY === 3 || localX === 0) {
            g[y][x] = (x + y) % 3 === 0 ? '#bcb5aa' : '#d2cbc0';
          } else if (localY === 0 || localX === 1) {
            g[y][x] = rand() > 0.3 ? '#c6624d' : '#b85642';
          } else if (localY === 2) {
            g[y][x] = rand() > 0.4 ? '#923d2d' : '#9f4534';
          } else {
            g[y][x] = rand() > 0.5 ? '#ae4e3b' : '#a44735';
          }
        }
      }
      break;
    }

    case TileIndex.GLASS: {
      // Sleek beveled cyan frame with diagonal specular pixel streaks
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const isOuter = x === 0 || y === 0 || x === 15 || y === 15;
          const isInnerRim = x === 1 || y === 1 || x === 14 || y === 14;
          const glint =
            (x + y === 5 && x >= 2 && x <= 4) ||
            (x + y === 6 && x >= 3 && x <= 4) ||
            (x + y === 21 && x >= 10 && x <= 12) ||
            (x === 12 && y === 11);
          if (isOuter) {
            g[y][x] = (x < 2 || y < 2) ? '#e0f2fe' : '#7dd3fc';
          } else if (isInnerRim && (x === 1 || y === 1)) {
            g[y][x] = 'rgba(224, 242, 254, 0.72)';
          } else if (glint) {
            g[y][x] = 'rgba(255, 255, 255, 0.88)';
          } else {
            g[y][x] = 'rgba(186, 230, 253, 0.16)';
          }
        }
      }
      break;
    }

    case TileIndex.SAND: {
      // Warm desert sand with smooth diagonal wind-ripple waves
      const sands = ['#e8d8a2', '#decd93', '#f1e3b2', '#d3c083'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const ripple = (x + y * 2) % 6;
          if (ripple === 0) g[y][x] = sands[2];
          else if (ripple === 3) g[y][x] = sands[3];
          else g[y][x] = rand() > 0.45 ? sands[0] : sands[1];
        }
      }
      break;
    }

    case TileIndex.GLOWSTONE: {
      // Warm crystalline amber lantern with bright incandescent cores
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const distEdge = Math.min(x, y, 15 - x, 15 - y);
          const crystalCore =
            (x >= 4 && x <= 6 && y >= 4 && y <= 6) ||
            (x >= 9 && x <= 11 && y >= 9 && y <= 11) ||
            (x >= 9 && x <= 11 && y >= 3 && y <= 5) ||
            (x >= 3 && x <= 5 && y >= 10 && y <= 12);
          if (distEdge === 0) {
            g[y][x] = '#854d0e';
          } else if (crystalCore) {
            g[y][x] = rand() > 0.35 ? '#fef9c3' : '#fde047';
          } else if ((x + y) % 3 === 0) {
            g[y][x] = '#b45309';
          } else {
            g[y][x] = rand() > 0.45 ? '#fbbf24' : '#f59e0b';
          }
        }
      }
      break;
    }

    case TileIndex.GOLD: {
      // Polished metallic gold block with crisp bevels and diagonal sheen
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          const innerBevelTL = (x === 1 && y >= 1 && y <= 14) || (y === 1 && x >= 1 && x <= 14);
          const innerBevelBR = (x === 14 && y >= 2 && y <= 14) || (y === 14 && x >= 2 && x <= 14);
          const sheen = Math.abs(x + y - 9) <= 1 || Math.abs(x + y - 20) <= 1;
          if (border) {
            g[y][x] = (x === 0 || y === 0) ? '#ca8a04' : '#854d0e';
          } else if (innerBevelTL) {
            g[y][x] = '#fef9c3';
          } else if (innerBevelBR) {
            g[y][x] = '#ca8a04';
          } else if (sheen) {
            g[y][x] = rand() > 0.3 ? '#fef08a' : '#fde047';
          } else {
            g[y][x] = rand() > 0.4 ? '#facc15' : '#eab308';
          }
        }
      }
      break;
    }

    case TileIndex.DIAMOND: {
      // Luminous faceted cyan crystal block with inner sparkle bevel
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          const innerTL = (x === 1 && y >= 1 && y <= 14) || (y === 1 && x >= 1 && x <= 14);
          const innerBR = (x === 14 && y >= 2 && y <= 14) || (y === 14 && x >= 2 && x <= 14);
          const gleam = Math.abs(x + y - 8) <= 1 || (x >= 9 && x <= 11 && y >= 9 && y <= 11);
          if (border) {
            g[y][x] = (x === 0 || y === 0) ? '#0284c7' : '#075985';
          } else if (innerTL) {
            g[y][x] = '#e0f2fe';
          } else if (innerBR) {
            g[y][x] = '#0284c7';
          } else if (gleam) {
            g[y][x] = rand() > 0.3 ? '#bae6fd' : '#7dd3fc';
          } else {
            g[y][x] = rand() > 0.4 ? '#38bdf8' : '#0ea5e9';
          }
        }
      }
      break;
    }

    case TileIndex.SNOW: {
      // Soft crisp alpine snow with subtle glacial blue drift shadows
      const palette = ['#ffffff', '#f8fafc', '#f1f5f9', '#e0f2fe'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const drift = (x + y * 2) % 7 === 0;
          if (drift) g[y][x] = palette[3];
          else if (rand() < 0.45) g[y][x] = palette[0];
          else if (rand() < 0.8) g[y][x] = palette[1];
          else g[y][x] = palette[2];
        }
      }
      break;
    }

    case TileIndex.WOOL_RED: {
      // Soft woven crimson textile with subtle 2x2 knit pattern
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const knit = (x % 2) ^ (y % 2);
          const r = rand();
          if (knit === 0) {
            g[y][x] = r > 0.35 ? '#ef4444' : '#dc2626';
          } else {
            g[y][x] = r > 0.4 ? '#b91c1c' : '#991b1b';
          }
        }
      }
      break;
    }

    case TileIndex.CHEST_TOP: {
      // Oak chest lid with dark iron-rimmed framing
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const innerTrim = x === 1 || y === 1 || x === 14 || y === 14;
          if (rim) g[y][x] = '#442b13';
          else if (innerTrim) g[y][x] = '#754d23';
          else if (y % 4 === 0) g[y][x] = '#8d5f2f';
          else g[y][x] = rand() > 0.45 ? '#b98548' : '#a87439';
        }
      }
      break;
    }

    case TileIndex.CHEST_SIDE: {
      // Oak chest side with lid seam at y=5 and corner brackets
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const lidSeam = y === 5;
          if (rim || lidSeam) g[y][x] = '#3b240f';
          else if (y === 6) g[y][x] = '#7a5125';
          else if (x === 1 || x === 14) g[y][x] = '#855829';
          else g[y][x] = rand() > 0.45 ? '#b98548' : '#a87439';
        }
      }
      break;
    }

    case TileIndex.CHEST_FRONT: {
      // Oak chest front with dark lid seam and metallic silver-gold clasp latch
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const lidSeam = y === 5;
          const latchOuter = x >= 6 && x <= 9 && y >= 4 && y <= 7;
          const latchInner = x >= 7 && x <= 8 && y >= 5 && y <= 6;
          if (latchInner) g[y][x] = '#fef08a';
          else if (latchOuter) g[y][x] = (y === 4 || x === 6) ? '#e2e8f0' : '#94a3b8';
          else if (rim || lidSeam) g[y][x] = '#3b240f';
          else if (y === 6) g[y][x] = '#7a5125';
          else g[y][x] = rand() > 0.45 ? '#b98548' : '#a87439';
        }
      }
      break;
    }

    case TileIndex.FURNACE_TOP: {
      // Smooth slate-stone furnace top with bevel rim
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const inner = x === 1 || y === 1 || x === 14 || y === 14;
          if (rim) g[y][x] = '#474c54';
          else if (inner) g[y][x] = '#8d949e';
          else g[y][x] = rand() > 0.5 ? '#757b85' : '#6b717a';
        }
      }
      break;
    }

    case TileIndex.FURNACE_SIDE: {
      // Stone-masonry furnace side
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const mortar = y === 0 || y === 5 || y === 10 || y === 15 || (y < 5 && x === 8) || (y >= 5 && y < 10 && (x === 4 || x === 12)) || (y >= 10 && x === 7);
          if (mortar) g[y][x] = '#484d55';
          else if (y === 1 || y === 6 || y === 11) g[y][x] = '#9aa1ab';
          else g[y][x] = rand() > 0.45 ? '#7b818b' : '#707680';
        }
      }
      break;
    }

    case TileIndex.FURNACE_FRONT: {
      // Classic cobblestone furnace front with arched mouth and glowing ember hearth
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const topMouth = x >= 4 && x <= 11 && y >= 2 && y <= 5;
          const firebox = x >= 4 && x <= 11 && y >= 9 && y <= 14;
          const ember = x >= 5 && x <= 10 && y >= 11 && y <= 13;
          const rim = x === 0 || y === 0 || x === 15 || y === 15 || y === 7;
          if (ember) {
            g[y][x] = (x + y) % 2 === 0 ? '#f97316' : '#fbbf24';
          } else if (topMouth || firebox) {
            g[y][x] = (y === 2 || y === 9) ? '#1f2329' : '#2b3038';
          } else if (rim) {
            g[y][x] = '#464b53';
          } else if (y === 1 || y === 8) {
            g[y][x] = '#9da4ae';
          } else {
            g[y][x] = rand() > 0.45 ? '#7e848e' : '#717780';
          }
        }
      }
      break;
    }

    case TileIndex.CRAFTING_TOP: {
      // Classic 3x3 crafting grid etched onto dark-framed oak top
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x <= 1 || y <= 1 || x >= 14 || y >= 14;
          const gridLine = x === 5 || x === 10 || y === 5 || y === 10;
          if (border) {
            g[y][x] = (x === 0 || y === 0 || x === 15 || y === 15) ? '#4b3118' : '#704a24';
          } else if (gridLine) {
            g[y][x] = '#5d3d1d';
          } else {
            g[y][x] = rand() > 0.4 ? '#c79658' : '#b78548';
          }
        }
      }
      break;
    }

    case TileIndex.CRAFTING_SIDE: {
      // Oak workbench side with hanging metal saw & hammer silhouettes
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const topCap = y <= 2;
          const frame = x === 0 || x === 15 || y === 15;
          const toolBlade = (x >= 3 && x <= 5 && y >= 5 && y <= 10) || (x >= 10 && x <= 12 && y >= 5 && y <= 7);
          const toolHandle = (x === 4 && y >= 4 && y <= 5) || (x === 11 && y >= 7 && y <= 12);
          if (topCap) g[y][x] = y === 2 ? '#5d3d1d' : '#b8864a';
          else if (frame) g[y][x] = '#4d3218';
          else if (toolBlade) g[y][x] = '#cbd5e1';
          else if (toolHandle) g[y][x] = '#6b421f';
          else g[y][x] = rand() > 0.45 ? '#a97940' : '#9b6d37';
        }
      }
      break;
    }

    case TileIndex.TNT_TOP: {
      // Bundled red TNT sticks top with white fuse cord
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const fuse = x >= 7 && x <= 8 && y >= 7 && y <= 8;
          const ring = x === 0 || y === 0 || x === 15 || y === 15;
          const sticks = x % 4 === 0 || y % 4 === 0;
          if (fuse) g[y][x] = '#f8fafc';
          else if (ring) g[y][x] = '#7f1d1d';
          else if (sticks) g[y][x] = '#991b1b';
          else g[y][x] = rand() > 0.4 ? '#dc2626' : '#ef4444';
        }
      }
      break;
    }

    case TileIndex.TNT_SIDE: {
      // Classic red TNT with crisp white center band & pixel "TNT" letters
      const tntLabel = [
        '................',
        '................',
        '................',
        '................',
        '................',
        '################',
        '#TT#N##N#TTTTTT#',
        '#T##NN#N###TT###',
        '#T##N#NN###TT###',
        '#T##N##N###TT###',
        '################',
        '................',
        '................',
        '................',
        '................',
        '................',
      ];
      // Explicit pixel mask for crisp readable "TNT" on white band
      const letters = [
        '..TTT.N..N.TTT..',
        '...T..NN.N..T...',
        '...T..N.NN..T...',
        '...T..N..N..T...',
      ];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (y >= 6 && y <= 9) {
            const ch = letters[y - 6][x];
            g[y][x] = ch !== '.' ? '#111827' : '#f8fafc';
          } else if (y === 5 || y === 10) {
            g[y][x] = '#cbd5e1';
          } else if (x % 4 === 0) {
            g[y][x] = '#991b1b';
          } else if (tntLabel[y][x] === '.' && (y === 0 || y === 15)) {
            g[y][x] = '#7f1d1d';
          } else {
            g[y][x] = rand() > 0.45 ? '#dc2626' : '#ef4444';
          }
        }
      }
      break;
    }

    case TileIndex.NOTE_BLOCK: {
      // Carved walnut wood speaker box with golden-violet music note emblem
      const note = [
        '........##......',
        '........###.....',
        '........#.#.....',
        '........#.......',
        '......###.......',
        '.....####.......',
        '.....###........',
      ];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const inner = x === 1 || y === 1 || x === 14 || y === 14;
          const isNote = y >= 4 && y <= 10 && note[y - 4][x] === '#';
          if (isNote) g[y][x] = '#c4b5fd';
          else if (rim) g[y][x] = '#2e1a12';
          else if (inner) g[y][x] = '#4a2c1e';
          else if ((x + y) % 4 === 0) g[y][x] = '#5e3927';
          else g[y][x] = rand() > 0.45 ? '#71442f' : '#653c29';
        }
      }
      break;
    }

    case TileIndex.LAMP_OFF: {
      // Unlit copper-bronze redstone lamp frame with dark amber glass lattice
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const grid = x === 7 || x === 8 || y === 7 || y === 8 || Math.abs(x - y) === 0 || x + y === 15;
          if (rim) g[y][x] = '#291c14';
          else if (grid) g[y][x] = '#4a3222';
          else g[y][x] = rand() > 0.5 ? '#6d4b33' : '#5e3f2a';
        }
      }
      break;
    }

    case TileIndex.LAMP_ON: {
      // Lit warm golden lamp with bright cream center glow and bronze lattice
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rim = x === 0 || y === 0 || x === 15 || y === 15;
          const dist = Math.hypot(x - 7.5, y - 7.5);
          const lattice = (x === 1 || x === 14 || y === 1 || y === 14);
          if (rim) g[y][x] = '#78350f';
          else if (lattice) g[y][x] = '#d97706';
          else if (dist < 3.6) g[y][x] = '#fef9c3';
          else if (dist < 6.0) g[y][x] = '#fde047';
          else g[y][x] = '#f59e0b';
        }
      }
      break;
    }

    case TileIndex.CHISEL_ICON: {
      // Diagonal architectural steel chisel with oak handle
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = 'rgba(0, 0, 0, 0)';
        }
      }
      for (let i = 2; i <= 13; i++) {
        const px = i;
        const py = 15 - i;
        if (i <= 7) {
          g[py][px] = '#9a6232';
          if (py > 0) g[py - 1][px] = '#c08448';
          if (px < 15) g[py][px + 1] = '#6e421c';
        } else if (i === 8) {
          g[py][px] = '#d97706';
          if (py > 0) g[py - 1][px] = '#fbbf24';
        } else {
          g[py][px] = '#cbd5e1';
          if (py > 0) g[py - 1][px] = '#f8fafc';
          if (px < 15) g[py][px + 1] = '#64748b';
        }
      }
      break;
    }

    case TileIndex.DOOR_WOOD_PANEL: {
      // Rich sculpted walnut/oak timber panel with subtle vertical grain & bevel
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          const inset = x === 2 || y === 2 || x === 13 || y === 13;
          if (border) g[y][x] = '#472a12';
          else if (inset) g[y][x] = '#633c1b';
          else if (x % 3 === 0) g[y][x] = rand() > 0.4 ? '#7c4c24' : '#8b572b';
          else g[y][x] = rand() > 0.5 ? '#966031' : '#895529';
        }
      }
      break;
    }

    case TileIndex.DOOR_MODERN_PANEL: {
      // Sleek matte charcoal-slate architectural door frame with brushed vertical lines
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          if (border) g[y][x] = '#1e293b';
          else if (x === 1 || y === 1) g[y][x] = '#475569';
          else if (x % 4 === 0) g[y][x] = '#293548';
          else g[y][x] = rand() > 0.5 ? '#334155' : '#3b495e';
        }
      }
      break;
    }

    case TileIndex.WINDOW_SASH: {
      // Warm painted timber/espresso architectural window frame
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const outer = x === 0 || y === 0 || x === 15 || y === 15;
          if (outer) g[y][x] = '#3b281c';
          else if (x === 1 || y === 1) g[y][x] = '#78553b';
          else g[y][x] = rand() > 0.4 ? '#5c3f2a' : '#664730';
        }
      }
      break;
    }

    case TileIndex.CONCRETE_WHITE: {
      // Smooth modern architectural stucco / white plaster with subtle micro-grain
      const shades = ['#f1f5f9', '#e8edf3', '#f8fafc', '#e2e8f0'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0;
          const r = rand();
          if (border && (x + y) % 3 === 0) g[y][x] = shades[3];
          else if (r < 0.4) g[y][x] = shades[0];
          else if (r < 0.75) g[y][x] = shades[1];
          else if (r < 0.92) g[y][x] = shades[2];
          else g[y][x] = shades[3];
        }
      }
      break;
    }

    case TileIndex.ROOF_TILES: {
      // Scalloped Spanish/terracotta clay roof shingles with ridge shadows
      for (let y = 0; y < 16; y++) {
        const localY = y % 4;
        const row = Math.floor(y / 4);
        const shift = (row % 2) * 2;
        for (let x = 0; x < 16; x++) {
          const colSeam = (x + shift) % 4 === 0;
          if (localY === 3) {
            g[y][x] = '#6c2418'; // deep course shadow
          } else if (colSeam) {
            g[y][x] = '#8a3222';
          } else if (localY === 0) {
            g[y][x] = rand() > 0.35 ? '#d96b4e' : '#cc5c40';
          } else {
            g[y][x] = rand() > 0.45 ? '#b94b32' : '#ad422a';
          }
        }
      }
      break;
    }

    case TileIndex.ROOF_TIMBER_DARK: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const streak = (y * 3 + x) % 5 === 0 ? '#5c4d41' : '#6c5c4e';
          g[y][x] = rand() > 0.72 ? '#4d4036' : streak;
        }
      }
      break;
    }

    case TileIndex.ROOF_TIMBER_END: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d = Math.hypot(x - 7.5, y - 7.5);
          g[y][x] = Math.floor(d) % 2 === 0 ? '#544438' : '#40342b';
        }
      }
      break;
    }

    case TileIndex.ROOF_TILE_UNDER: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const wave = Math.sin((x / 16) * Math.PI * 4);
          g[y][x] = wave > 0.35 ? '#96776c' : wave < -0.35 ? '#5e433c' : '#7c5d53';
        }
      }
      break;
    }

    case TileIndex.ROOF_TILE_TOP: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const wave = Math.sin((x / 16) * Math.PI * 4);
          if (y % 8 === 7) g[y][x] = '#6e2e1d';
          else g[y][x] = wave > 0.3 ? '#d2734e' : wave < -0.3 ? '#8e3d28' : '#b75839';
        }
      }
      break;
    }

    case TileIndex.ROOF_RIDGE_CAP: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = y === 0 || y === 15 ? '#a8a29e' : rand() > 0.4 ? '#c46242' : '#ad5033';
        }
      }
      break;
    }

    case TileIndex.SWITCH_PLATE: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 2 || x === 13 || y === 1 || y === 14;
          const inside = x >= 2 && x <= 13 && y >= 1 && y <= 14;
          if (!inside) {
            g[y][x] = '#d6d3d1';
          } else if (border) {
            g[y][x] = '#e2e8f0';
          } else if (x >= 5 && x <= 10 && y >= 3 && y <= 6) {
            g[y][x] = y === 3 ? '#cbd5e1' : '#f8fafc';
          } else if (x >= 5 && x <= 10 && y >= 9 && y <= 12) {
            const hole = (y === 10 && (x === 6 || x === 9)) || (y === 11 && x === 8);
            g[y][x] = hole ? '#1e293b' : '#cbd5e1';
          } else {
            g[y][x] = '#f8fafc';
          }
        }
      }
      break;
    }

    case TileIndex.BULB_GLASS: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d = Math.hypot(x - 7.5, y - 7.5);
          g[y][x] = d < 3.5 ? '#fffbeb' : d < 6 ? '#fef3c7' : '#e5e7eb';
        }
      }
      break;
    }

    case TileIndex.BRASS_METAL: {
      // Polished brushed brass / steel hardware for handles and hinges
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 0 || y === 0) g[y][x] = '#fef08a';
          else if (x === 15 || y === 15) g[y][x] = '#854d0e';
          else g[y][x] = (x + y) % 3 === 0 ? '#facc15' : '#eab308';
        }
      }
      break;
    }

    case TileIndex.TROWEL_ICON: {
      // Mason's trowel (colher de pedreiro): oak handle + brass collar + steel diamond blade
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = 'rgba(0, 0, 0, 0)';
        }
      }
      // Handle (bottom-left)
      for (let i = 1; i <= 4; i++) {
        g[15 - i][i] = '#8b5226';
        g[14 - i][i] = '#b7743a';
        g[15 - i][i + 1] = '#5c3314';
      }
      // Neck & ferrule
      g[10][5] = '#fbbf24';
      g[9][6] = '#cbd5e1';
      g[8][7] = '#94a3b8';
      // Diamond/triangular steel trowel blade
      const bladeCoords: [number, number, string][] = [
        [8, 6, '#94a3b8'], [9, 6, '#e2e8f0'],
        [7, 7, '#cbd5e1'], [8, 7, '#f8fafc'], [9, 7, '#cbd5e1'], [10, 7, '#64748b'],
        [7, 8, '#e2e8f0'], [8, 8, '#f8fafc'], [9, 8, '#e2e8f0'], [10, 8, '#94a3b8'], [11, 8, '#64748b'],
        [8, 9, '#f1f5f9'], [9, 9, '#f8fafc'], [10, 9, '#cbd5e1'], [11, 9, '#94a3b8'], [12, 9, '#64748b'],
        [9, 10, '#e2e8f0'], [10, 10, '#f1f5f9'], [11, 10, '#cbd5e1'], [12, 10, '#94a3b8'], [13, 10, '#64748b'],
        [10, 11, '#cbd5e1'], [11, 11, '#e2e8f0'], [12, 11, '#cbd5e1'], [13, 11, '#94a3b8'],
        [12, 12, '#cbd5e1'], [13, 12, '#f8fafc'], [14, 12, '#94a3b8'],
        [13, 13, '#e2e8f0'], [14, 13, '#cbd5e1'],
      ];
      for (const [bx, by, col] of bladeCoords) {
        g[15 - by][bx] = col;
      }
      break;
    }

    case TileIndex.PAINT_ROLLER_ICON: {
      // Paint roller (rolo de pintura): wooden handle + steel arm + white/plush roller cylinder
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = 'rgba(0, 0, 0, 0)';
        }
      }
      // Handle (bottom-left)
      for (let i = 1; i <= 5; i++) {
        g[15 - i][i] = '#1d4ed8';
        g[14 - i][i] = '#3b82f6';
        g[15 - i][i + 1] = '#1e3a8a';
      }
      // Steel arm
      g[9][6] = '#94a3b8';
      g[8][7] = '#cbd5e1';
      g[7][8] = '#cbd5e1';
      g[6][8] = '#94a3b8';
      g[5][9] = '#94a3b8';
      // Roller cylinder (diagonal top-right)
      for (let k = -2; k <= 3; k++) {
        const cx = 10 + k;
        const cy = 5 - k;
        if (cx >= 1 && cx < 15 && cy >= 1 && cy < 15) {
          g[cy][cx] = '#f8fafc';
          g[cy - 1][cx] = '#ffffff';
          g[cy][cx - 1] = '#e2e8f0';
          g[cy + 1][cx] = '#cbd5e1';
          g[cy][cx + 1] = '#94a3b8';
        }
      }
      break;
    }

    case TileIndex.ASPHALT: {
      const shades = ['#252930', '#2b3038', '#1f2329', '#343a44'];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = rand();
          g[y][x] = r < 0.14 ? shades[3] : r < 0.45 ? shades[0] : r < 0.8 ? shades[1] : shades[2];
        }
      }
      break;
    }

    case TileIndex.ROAD_LINE_WHITE: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = rand() < 0.18 ? '#dce3ec' : '#f4f7fb';
        }
      }
      break;
    }

    case TileIndex.ROAD_LINE_YELLOW: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          g[y][x] = rand() < 0.2 ? '#e89d0c' : '#f6b91f';
        }
      }
      break;
    }

    case TileIndex.IRON_METAL: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 1 || y === 1) g[y][x] = '#475569';
          else if (x === 14 || y === 14) g[y][x] = '#181e26';
          else g[y][x] = rand() < 0.25 ? '#333c48' : '#252c35';
        }
      }
      break;
    }

    case TileIndex.DOOR_WHITE_PANEL: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 0 || x === 15) g[y][x] = '#a1bac5';
          else g[y][x] = rand() < 0.2 ? '#a9c3cf' : '#b4cdd8';
        }
      }
      break;
    }

    case TileIndex.DOOR_WHITE_FRAME: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 0 || y === 0) g[y][x] = '#bfd6e0';
          else if (x === 15 || y === 15) g[y][x] = '#9bb5c1';
          else g[y][x] = rand() < 0.25 ? '#a9c3cf' : '#b4cdd8';
        }
      }
      break;
    }

    case TileIndex.DOOR_VENEZIANA_WHITE: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 0 || y === 0) g[y][x] = '#c2d8e1';
          else if (x === 15 || y === 15) g[y][x] = '#9bb5c1';
          else g[y][x] = rand() < 0.2 ? '#a9c3cf' : '#b2cdd8';
        }
      }
      break;
    }

    case TileIndex.DOOR_VENEZIANA_LOUVER: {
      for (let y = 0; y < 16; y++) {
        const slat = y % 2;
        for (let x = 0; x < 16; x++) {
          if (x === 0 || x === 15) g[y][x] = '#96b1bd';
          else g[y][x] = slat === 0 ? '#b7d1dc' : '#6f8994';
        }
      }
      break;
    }

    case TileIndex.DOOR_VENEZIANA_METAL: {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x === 1 || y === 1) g[y][x] = '#d8dde2';
          else if (x === 14 || y === 14) g[y][x] = '#7b8289';
          else g[y][x] = rand() < 0.25 ? '#aeb4ba' : '#c0c5ca';
        }
      }
      break;
    }
  }

  return g;
}

const tileCache = new Map<number, PixelGrid>();
let realisticBricksCanvas: HTMLCanvasElement | null = null;
let realisticPlasterCanvas: HTMLCanvasElement | null = null;
let realisticPlasterPaintCanvas: HTMLCanvasElement | null = null;
let realisticGrassTopCanvas: HTMLCanvasElement | null = null;
let realisticDirtCanvas: HTMLCanvasElement | null = null;
let realisticGrassSideCanvas: HTMLCanvasElement | null = null;
let realisticStoneCanvas: HTMLCanvasElement | null = null;
let realisticCobbleCanvas: HTMLCanvasElement | null = null;
let realisticSandCanvas: HTMLCanvasElement | null = null;
let realisticPlanksCanvas: HTMLCanvasElement | null = null;
let realisticLogSideCanvas: HTMLCanvasElement | null = null;
let realisticLogTopCanvas: HTMLCanvasElement | null = null;
let realisticRoofTilesCanvas: HTMLCanvasElement | null = null;
let realisticCeramicWhiteCanvas: HTMLCanvasElement | null = null;
let realisticCeramicGroutCanvas: HTMLCanvasElement | null = null;
let realisticCeramicMarbleCanvas: HTMLCanvasElement | null = null;
let realisticCeramicGroutDarkCanvas: HTMLCanvasElement | null = null;
let realisticAsphaltCanvas: HTMLCanvasElement | null = null;
let realisticRoadWhiteCanvas: HTMLCanvasElement | null = null;
let realisticRoadYellowCanvas: HTMLCanvasElement | null = null;
let realisticIronMetalCanvas: HTMLCanvasElement | null = null;
let realisticDoorWhitePanelCanvas: HTMLCanvasElement | null = null;
let realisticDoorWhiteFrameCanvas: HTMLCanvasElement | null = null;
let realisticDoorVenezianaWhiteCanvas: HTMLCanvasElement | null = null;
let realisticDoorVenezianaLouverCanvas: HTMLCanvasElement | null = null;
let realisticDoorVenezianaMetalCanvas: HTMLCanvasElement | null = null;
let realisticRoofTimberDarkCanvas: HTMLCanvasElement | null = null;
let realisticRoofTimberEndCanvas: HTMLCanvasElement | null = null;
let realisticRoofTileUnderCanvas: HTMLCanvasElement | null = null;
let realisticRoofTileTopCanvas: HTMLCanvasElement | null = null;
let realisticRoofRidgeCapCanvas: HTMLCanvasElement | null = null;
let realisticSwitchPlateCanvas: HTMLCanvasElement | null = null;
let realisticBulbGlassCanvas: HTMLCanvasElement | null = null;

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function pHash(ix: number, iy: number, px: number, py: number, seed: number): number {
  const wx = ((ix % px) + px) % px;
  const wy = ((iy % py) + py) % py;
  let h = (wx * 374761393 + wy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function pSmoothNoise(x: number, y: number, freqX: number, freqY: number, size: number, seed: number): number {
  const gx = (x / size) * freqX;
  const gy = (y / size) * freqY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const tx = gx - ix;
  const ty = gy - iy;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);

  const v00 = pHash(ix, iy, freqX, freqY, seed);
  const v10 = pHash(ix + 1, iy, freqX, freqY, seed);
  const v01 = pHash(ix, iy + 1, freqX, freqY, seed);
  const v11 = pHash(ix + 1, iy + 1, freqX, freqY, seed);

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uy;
}

function pFbm(x: number, y: number, baseX: number, baseY: number, size: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseX;
  let fy = baseY;
  for (let o = 0; o < octaves; o++) {
    sum += pSmoothNoise(x, y, fx, fy, size, seed + o * 53) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

/**
 * Generates a seamless 192x192 photorealistic extruded terracotta ceramic brick tile
 * using a 2-pass heightfield + 3D slope lighting for craggy rough sand-cement mortar,
 * squeezed-out mortar overhangs, kiln firing variation, and horizontal clay striations.
 */
function getRealisticBricksCanvas(): HTMLCanvasElement | null {
  if (realisticBricksCanvas) return realisticBricksCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const total = size * size;
  const isMortarArr = new Uint8Array(total);
  const heightArr = new Float32Array(total);
  const colArr = new Uint8Array(total);
  const rowArr = new Uint8Array(total);
  const inCourseYArr = new Float32Array(total);
  const inBrickXArr = new Float32Array(total);
  const dBrickXArr = new Float32Array(total);
  const dBrickYArr = new Float32Array(total);
  const bevelArr = new Float32Array(total);
  const grooveArr = new Float32Array(total);

  const rows = 4;
  const cols = 2;
  const courseH = size / rows; // 48px per brick course
  const brickW = size / cols;  // 96px per brick width

  // Pass 1: Compute periodic brick/mortar geometry and 3D micro-relief heightfield
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pIdx = y * size + x;

      const warpY = (pFbm(x, y, 8, 8, size, 2, 11) - 0.5) * 3.0;
      const warpX = (pFbm(x, y, 8, 12, size, 2, 29) - 0.5) * 3.2;

      const wy = (((y + warpY) % size) + size) % size;
      const row = Math.floor(wy / courseH) % rows;
      const inCourseY = wy - Math.floor(wy / courseH) * courseH;
      const distY = Math.min(inCourseY, courseH - inCourseY);

      const rowOffset = (row % 2) * (brickW * 0.5);
      const wx = (((x + rowOffset + warpX) % size) + size) % size;
      const col = Math.floor(wx / brickW) % cols;
      const inBrickX = wx - Math.floor(wx / brickW) * brickW;
      const distX = Math.min(inBrickX, brickW - inBrickX);

      // Ragged uneven mortar joints + squished excess mortar blobs ("rebarbas")
      const lumpFbm = pFbm(x, y, 16, 16, size, 3, 47);
      const crumbFbm = pFbm(x, y, 32, 32, size, 3, 61);
      const splashFbm = pFbm(x, y, 12, 12, size, 2, 79);
      const squeezeY = splashFbm > 0.62 ? (splashFbm - 0.62) * 10.5 : 0;
      const squeezeX = splashFbm > 0.60 ? (splashFbm - 0.60) * 12.0 : 0;

      const halfMortarY = 4.2 + (lumpFbm - 0.5) * 4.0 + (crumbFbm - 0.5) * 2.8 + squeezeY;
      const halfMortarX = 4.8 + (lumpFbm - 0.5) * 4.4 + (crumbFbm - 0.5) * 3.2 + squeezeX;

      const dBrickX = distX - halfMortarX;
      const dBrickY = distY - halfMortarY;
      const cornerR = 2.5;

      let inMortar = dBrickX <= 0 || dBrickY <= 0;
      let bevelDist = Math.min(dBrickX, dBrickY);
      if (!inMortar && dBrickX < cornerR && dBrickY < cornerR) {
        const cornerDist = Math.hypot(cornerR - dBrickX, cornerR - dBrickY);
        if (cornerDist > cornerR) {
          inMortar = true;
          bevelDist = cornerR - cornerDist;
        } else {
          bevelDist = Math.min(bevelDist, cornerR - cornerDist);
        }
      }

      colArr[pIdx] = col;
      rowArr[pIdx] = row;
      inCourseYArr[pIdx] = inCourseY;
      inBrickXArr[pIdx] = inBrickX;
      dBrickXArr[pIdx] = dBrickX;
      dBrickYArr[pIdx] = dBrickY;
      bevelArr[pIdx] = bevelDist;

      if (inMortar) {
        isMortarArr[pIdx] = 1;
        const clumps = pFbm(x, y, 24, 24, size, 3, 73);
        const aggregate = pFbm(x, y, 48, 48, size, 2, 97);
        const sandGrain = pHash(x, y, size, size, 109) - 0.5;
        const crackNoise = pFbm(x, y, 24, 24, size, 3, 127);

        let mh = 0.38 + (clumps - 0.5) * 0.34 + (aggregate - 0.5) * 0.24 + sandGrain * 0.17;
        // Deep hollow cracks & undercuts in rough mortar
        if (crackNoise < 0.33) {
          mh -= (0.33 - crackNoise) * 1.15;
        }
        // Squeezed-out mortar lips overlapping brick joints stand proud in 3D
        if (splashFbm > 0.60 && Math.max(dBrickX, dBrickY) > -3.5) {
          mh += (splashFbm - 0.60) * 0.85;
        }
        heightArr[pIdx] = Math.max(0.05, Math.min(0.88, mh));
      } else {
        isMortarArr[pIdx] = 0;
        const bHash1 = pHash(col, row, cols, rows, 131);
        const grooveJitter = (pSmoothNoise(x, y, 6, 24, size, 211) - 0.5) * 1.5;
        const gy = y + grooveJitter;
        const ridgeA = Math.sin(gy * 1.95 + bHash1 * 12);
        const ridgeB = Math.cos(gy * 3.85 + pSmoothNoise(x, y, 12, 32, size, 223) * 2.5);
        const streak = pSmoothNoise(x, y, 8, 96, size, 241);
        const fineScratch = pSmoothNoise(x, y, 16, 96, size, 257);

        let gVal = ridgeA * 0.34 + ridgeB * 0.26 + (streak - 0.5) * 0.9;
        if (streak < 0.27 || fineScratch < 0.18) {
          gVal -= 0.95;
        } else if (streak > 0.78) {
          gVal += 0.45;
        }
        grooveArr[pIdx] = gVal;

        const chamfer = bevelDist < 2.2 ? (1 - bevelDist / 2.2) * 0.14 : 0;
        heightArr[pIdx] = 0.78 - chamfer + gVal * 0.065;
      }
    }
  }

  // Pass 2: Bake 3D normal-map slope lighting + natural pigment albedo
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const hL = heightArr[y * size + xm];
      const hR = heightArr[y * size + xp];
      const hU = heightArr[ym * size + x];
      const hD = heightArr[yp * size + x];

      const isMortar = isMortarArr[pIdx] === 1;
      const slopeScale = isMortar ? 2.6 : 1.75;
      const nx = (hL - hR) * slopeScale;
      const ny = (hU - hD) * slopeScale;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.36, Math.min(1.46, ndotl / lz));

      if (isMortar) {
        const mh = heightArr[pIdx];
        const toneVar = pFbm(x, y, 16, 16, size, 2, 149);
        const grit = pHash(x, y, size, size, 401);

        // Warm dusty cement-beige/ash gray palette matching natural masonry mortar
        let r = 152 + (toneVar - 0.5) * 26;
        let g = 143 + (toneVar - 0.5) * 24;
        let b = 129 + (toneVar - 0.5) * 21;

        // Crisp 1px quartz & dark mineral sand particles
        if (grit > 0.86) {
          r += 22;
          g += 20;
          b += 17;
        } else if (grit < 0.11) {
          r -= 26;
          g -= 24;
          b -= 22;
        } else {
          r += (grit - 0.5) * 16;
          g += (grit - 0.5) * 15;
          b += (grit - 0.5) * 13;
        }

        // Apply 3D normal-map bump shading & deepen deep mortar cavities
        const creviceAO = mh < 0.22 ? 0.58 + (mh / 0.22) * 0.42 : 1.0;
        const shade = relief * creviceAO;
        r *= shade;
        g *= shade;
        b *= shade;

        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
        data[idx + 3] = 255;
        continue;
      }

      // Inside terracotta extruded clay brick face
      const col = colArr[pIdx];
      const row = rowArr[pIdx];
      const inCourseY = inCourseYArr[pIdx];
      const inBrickX = inBrickXArr[pIdx];
      const dBrickX = dBrickXArr[pIdx];
      const dBrickY = dBrickYArr[pIdx];
      const bevelDist = bevelArr[pIdx];
      const gVal = grooveArr[pIdx];

      const bHash1 = pHash(col, row, cols, rows, 131);
      const bHash2 = pHash(col, row, cols, rows, 197);

      let r = 204 + (bHash1 - 0.5) * 32;
      let g = 93 + (bHash1 - 0.5) * 22;
      let b = 42 + (bHash1 - 0.5) * 14;

      const clayVar = pFbm(x, y, 8, 12, size, 3, 163);
      r += (clayVar - 0.5) * 26;
      g += (clayVar - 0.5) * 16;
      b += (clayVar - 0.5) * 10;

      if (bHash2 > 0.68) {
        const scorchMask = Math.max(0, pFbm(x, y, 6, 8, size, 2, 181) - 0.42) * 1.9;
        const scorch = Math.min(0.68, scorchMask);
        r = r * (1 - scorch) + 86 * scorch;
        g = g * (1 - scorch) + 42 * scorch;
        b = b * (1 - scorch) + 27 * scorch;
      }

      const grooveDelta = gVal * 32;
      r += grooveDelta * 1.05;
      g += grooveDelta * 0.72;
      b += grooveDelta * 0.46;

      // Subtle 3D normal-map relief on clay ridges + perimeter bevels
      const clayRelief = 0.8 + (relief - 0.8) * 0.55;
      r *= clayRelief;
      g *= clayRelief;
      b *= clayRelief;

      const isTopEdge = inCourseY < courseH * 0.5;
      const isLeftEdge = inBrickX < brickW * 0.5;
      if (dBrickY < 2.2 && isTopEdge) {
        const topRim = (1 - dBrickY / 2.2) * 20;
        r += topRim;
        g += topRim * 0.85;
        b += topRim * 0.6;
      } else if (dBrickY < 2.6 && !isTopEdge) {
        const botShade = (1 - dBrickY / 2.6) * 28;
        r -= botShade;
        g -= botShade * 0.75;
        b -= botShade * 0.55;
      }
      if (dBrickX < 2.0) {
        const sideDelta = (1 - dBrickX / 2.0) * (isLeftEdge ? 8 : -20);
        r += sideDelta;
        g += sideDelta * 0.8;
        b += sideDelta * 0.6;
      }

      // Gritty dried cement/mortar smudges near brick edges
      if (bevelDist < 7.5) {
        const smudge = pFbm(x, y, 24, 24, size, 3, 307);
        const grit = pHash(x, y, size, size, 409);
        if (smudge > 0.62) {
          const dust = Math.min(0.75, (smudge - 0.62) * 2.6 * (1 - bevelDist / 8.5));
          const dustLum = 158 + (grit - 0.5) * 34;
          r = r * (1 - dust) + dustLum * dust;
          g = g * (1 - dust) + (dustLum - 8) * dust;
          b = b * (1 - dust) + (dustLum - 18) * dust;
        }
      }

      const pore = pHash(x, y, size, size, 331);
      if (pore < 0.014) {
        r -= 42;
        g -= 30;
        b -= 22;
      }

      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticBricksCanvas = canvas;
  return canvas;
}

/**
 * Generates a seamless 192x192 smooth mineral trowel-finished plaster ("reboco") texture,
 * or a normalized bright white version (`paintBase = true`) for arbitrary vertex-color painting.
 */
function getRealisticPlasterCanvas(paintBase = false): HTMLCanvasElement | null {
  if (paintBase && realisticPlasterPaintCanvas) return realisticPlasterPaintCanvas;
  if (!paintBase && realisticPlasterCanvas) return realisticPlasterCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Soft cloudy mineral trowel variation + medium smoothing + fine sand grain
      const broadCloud = pFbm(x, y, 4, 4, size, 3, 511);
      const trowelSweep = pFbm(x * 0.8 + y * 0.25, y * 0.9, 6, 8, size, 2, 617);
      const fineSand = pFbm(x, y, 32, 32, size, 2, 709);
      const microGrit = pHash(x, y, size, size, 823) - 0.5;

      const toneDelta =
        (broadCloud - 0.5) * 20 +
        (trowelSweep - 0.5) * 14 +
        (fineSand - 0.5) * 9 +
        microGrit * 7;

      if (paintBase) {
        // High neutral albedo so RGB vertex tint produces true custom paint colors with plaster grain
        const lum = clampByte(242 + toneDelta * 0.65);
        data[idx] = lum;
        data[idx + 1] = lum;
        data[idx + 2] = lum;
        data[idx + 3] = 255;
      } else {
        // Warm natural gray-beige cement/lime plaster matching real reboco
        data[idx] = clampByte(178 + toneDelta);
        data[idx + 1] = clampByte(173 + toneDelta * 0.97);
        data[idx + 2] = clampByte(163 + toneDelta * 0.92);
        data[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  if (paintBase) {
    realisticPlasterPaintCanvas = canvas;
  } else {
    realisticPlasterCanvas = canvas;
  }
  return canvas;
}

function drawHdTileToAtlas(
  ctx: CanvasRenderingContext2D,
  tileCanvas: HTMLCanvasElement,
  cellX: number,
  cellY: number
): void {
  const ix = cellX + INNER_OFFSET;
  const iy = cellY + INNER_OFFSET;
  ctx.drawImage(tileCanvas, ix, iy, INNER_SIZE, INNER_SIZE);

  // Top & bottom edge strips
  ctx.drawImage(tileCanvas, 0, 0, INNER_SIZE, 1, ix, cellY, INNER_SIZE, INNER_OFFSET);
  ctx.drawImage(tileCanvas, 0, INNER_SIZE - 1, INNER_SIZE, 1, ix, iy + INNER_SIZE, INNER_SIZE, INNER_OFFSET);
  // Left & right edge strips
  ctx.drawImage(tileCanvas, 0, 0, 1, INNER_SIZE, cellX, iy, INNER_OFFSET, INNER_SIZE);
  ctx.drawImage(tileCanvas, INNER_SIZE - 1, 0, 1, INNER_SIZE, ix + INNER_SIZE, iy, INNER_OFFSET, INNER_SIZE);
  // 4 corners
  ctx.drawImage(tileCanvas, 0, 0, 1, 1, cellX, cellY, INNER_OFFSET, INNER_OFFSET);
  ctx.drawImage(tileCanvas, INNER_SIZE - 1, 0, 1, 1, ix + INNER_SIZE, cellY, INNER_OFFSET, INNER_OFFSET);
  ctx.drawImage(tileCanvas, 0, INNER_SIZE - 1, 1, 1, cellX, iy + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
  ctx.drawImage(tileCanvas, INNER_SIZE - 1, INNER_SIZE - 1, 1, 1, ix + INNER_SIZE, iy + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
}

export function getTilePixels(tileIndex: number): PixelGrid {
  let cached = tileCache.get(tileIndex);
  if (!cached) {
    cached = generateTilePixels(tileIndex);
    tileCache.set(tileIndex, cached);
  }
  return cached;
}

/**
 * Returns Babylon UV bounds [u0, v0, u1, v1] for a given tile index in our padded 8x8 atlas.
 * Accounts for canvas top-down vs Babylon bottom-up V coordinates.
 */
export function getTileUVBounds(tileIndex: number): [number, number, number, number] {
  const col = tileIndex % ATLAS_GRID;
  const row = Math.floor(tileIndex / ATLAS_GRID);

  const pxLeft = col * CELL_SIZE + INNER_OFFSET;
  const pxRight = pxLeft + INNER_SIZE;
  const pxTop = row * CELL_SIZE + INNER_OFFSET;
  const pxBottom = pxTop + INNER_SIZE;

  const u0 = pxLeft / ATLAS_SIZE;
  const u1 = pxRight / ATLAS_SIZE;
  // Canvas y=0 corresponds to v=1 in Babylon DynamicTexture
  const v1 = 1 - pxTop / ATLAS_SIZE;
  const v0 = 1 - pxBottom / ATLAS_SIZE;

  return [u0, v0, u1, v1];
}

/**
 * Bright, lush, 100% seamless 192x192 meadow grass top with toroidally wrapped
 * curved grass blades, sunlit blade tips, and tiny clover sprigs.
 */
function getRealisticGrassTopCanvas(): HTMLCanvasElement | null {
  if (realisticGrassTopCanvas) return realisticGrassTopCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Bright natural turf bed underlayer
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const patch = pFbm(x, y, 4, 4, size, 3, 211);
      const micro = pHash(x, y, size, size, 313) - 0.5;
      const sunPatch = (patch - 0.5) * 34 + micro * 16;
      data[idx] = clampByte(82 + sunPatch * 0.75);
      data[idx + 1] = clampByte(168 + sunPatch);
      data[idx + 2] = clampByte(48 + sunPatch * 0.5);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle warm soil/thatch flecks deep under the blades
  const rand = seededRand(9317);
  for (let i = 0; i < 90; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const r = 0.8 + rand() * 1.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(138, 114, 62, 0.32)' : 'rgba(64, 128, 34, 0.45)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (sx + ox < -4 || sx + ox > size + 4 || sy + oy < -4 || sy + oy > size + 4) continue;
        ctx.beginPath();
        ctx.arc(sx + ox, sy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 460 toroidally wrapped curved grass blades for crisp, bright, zero-seam turf
  for (let i = 0; i < 460; i++) {
    const bx = rand() * size;
    const by = rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = 13 + rand() * 18;
    const width = 1.9 + rand() * 1.6;
    const curve = (rand() - 0.5) * 9;

    const tx = bx + Math.cos(angle) * len;
    const ty = by + Math.sin(angle) * len;
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const cx = (bx + tx) * 0.5 + perpX * curve;
    const cy = (by + ty) * 0.5 + perpY * curve;

    const bright = rand();
    const baseCol = bright > 0.65 ? '#48a62a' : bright > 0.25 ? '#3d9423' : '#33821c';
    const midCol = bright > 0.65 ? '#72d442' : bright > 0.25 ? '#5ec234' : '#4eae2b';
    const tipCol = bright > 0.65 ? '#a5f068' : bright > 0.25 ? '#8ce352' : '#76cf44';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x0 = bx + ox;
        const y0 = by + oy;
        const x1 = tx + ox;
        const y1 = ty + oy;
        if (
          Math.max(x0, x1) < -6 ||
          Math.min(x0, x1) > size + 6 ||
          Math.max(y0, y1) < -6 ||
          Math.min(y0, y1) > size + 6
        ) {
          continue;
        }
        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, baseCol);
        grad.addColorStop(0.55, midCol);
        grad.addColorStop(1, tipCol);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x0 - perpX * width, y0 - perpY * width);
        ctx.quadraticCurveTo(cx + ox - perpX * (width * 0.45), cy + oy - perpY * (width * 0.45), x1, y1);
        ctx.quadraticCurveTo(cx + ox + perpX * (width * 0.45), cy + oy + perpY * (width * 0.45), x0 + perpX * width, y0 + perpY * width);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Tiny bright 3-leaf clovers for organic lawn richness
  for (let c = 0; c < 6; c++) {
    const clx = rand() * size;
    const cly = rand() * size;
    const rot = rand() * Math.PI * 2;
    const sc = 0.85 + rand() * 0.4;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = clx + ox;
        const py = cly + oy;
        if (px < -10 || px > size + 10 || py < -10 || py > size + 10) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(sc, sc);
        for (let l = 0; l < 3; l++) {
          const a = (l * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 2.7, 2.0, a, 0, Math.PI * 2);
          ctx.fillStyle = l === 0 ? '#8ae354' : '#6fd142';
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  realisticGrassTopCanvas = canvas;
  return canvas;
}

/**
 * Bright, natural 3D slope-lit 192x192 soil/dirt texture with organic clods,
 * smooth embedded pebbles, fine mineral sand grains, and pale dry rootlets.
 */
function getRealisticDirtCanvas(): HTMLCanvasElement | null {
  if (realisticDirtCanvas) return realisticDirtCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const total = size * size;
  const hArr = new Float32Array(total);
  const pebbleMask = new Float32Array(total);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pIdx = y * size + x;
      const clod = pFbm(x, y, 8, 8, size, 3, 401);
      const crumb = pFbm(x, y, 24, 24, size, 3, 433);
      const grit = pHash(x, y, size, size, 457) - 0.5;
      const pebNoise = pFbm(x, y, 14, 14, size, 2, 491);
      const isPeb = pebNoise > 0.72 ? (pebNoise - 0.72) * 3.5 : 0;
      pebbleMask[pIdx] = Math.min(1, isPeb);
      hArr[pIdx] = 0.45 + (clod - 0.5) * 0.35 + (crumb - 0.5) * 0.24 + grit * 0.1 + pebbleMask[pIdx] * 0.32;
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 1.9;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 1.9;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.72, Math.min(1.28, ndotl / lz));

      const tone = pFbm(x, y, 6, 6, size, 2, 503);
      const grit = pHash(x, y, size, size, 521);

      // Warm, bright earthy chestnut soil (never muddy black)
      let r = 166 + (tone - 0.5) * 28;
      let g = 118 + (tone - 0.5) * 22;
      let b = 78 + (tone - 0.5) * 16;

      if (grit > 0.88) {
        r += 24;
        g += 19;
        b += 14;
      } else if (grit < 0.1) {
        r -= 20;
        g -= 15;
        b -= 11;
      } else {
        r += (grit - 0.5) * 14;
        g += (grit - 0.5) * 11;
        b += (grit - 0.5) * 8;
      }

      // Smooth warm-gray pebbles embedded in soil
      const peb = pebbleMask[pIdx];
      if (peb > 0.05) {
        const pMix = Math.min(0.88, peb * 0.95);
        const pLum = 164 + (grit - 0.5) * 18;
        r = r * (1 - pMix) + pLum * pMix;
        g = g * (1 - pMix) + (pLum - 4) * pMix;
        b = b * (1 - pMix) + (pLum - 12) * pMix;
      }

      data[idx] = clampByte(r * relief);
      data[idx + 1] = clampByte(g * relief);
      data[idx + 2] = clampByte(b * relief);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle dry grass fibers / fine roots wrapped across dirt
  const rand = seededRand(5507);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 24; i++) {
    const rx = rand() * size;
    const ry = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 7 + rand() * 11;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(202, 168, 114, 0.55)' : 'rgba(128, 164, 72, 0.42)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x0 = rx + ox;
        const y0 = ry + oy;
        if (x0 < -14 || x0 > size + 14 || y0 < -14 || y0 > size + 14) continue;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(
          x0 + Math.cos(ang + 0.3) * len * 0.5,
          y0 + Math.sin(ang + 0.3) * len * 0.5,
          x0 + Math.cos(ang) * len,
          y0 + Math.sin(ang) * len
        );
        ctx.stroke();
      }
    }
  }

  realisticDirtCanvas = canvas;
  return canvas;
}

/**
 * Bright, seamless 192x192 grass block side combining the HD dirt soil with
 * a lush top turf cap and crisp hanging 3D grass blades along the rim.
 */
function getRealisticGrassSideCanvas(): HTMLCanvasElement | null {
  if (realisticGrassSideCanvas) return realisticGrassSideCanvas;
  if (typeof document === 'undefined') return null;

  const dirt = getRealisticDirtCanvas();
  const grass = getRealisticGrassTopCanvas();
  if (!dirt || !grass) return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(dirt, 0, 0, size, size);

  const gData = grass.getContext('2d')!.getImageData(0, 0, size, size).data;
  const outImg = ctx.getImageData(0, 0, size, size);
  const out = outImg.data;

  // Base undulating turf overhang + gentle AO shadow underneath
  for (let x = 0; x < size; x++) {
    const wave =
      Math.sin((x / size) * Math.PI * 6) * 6 +
      Math.cos((x / size) * Math.PI * 14 + 0.9) * 4 +
      (pHash(x, 7, size, 16, 613) - 0.5) * 6;
    const depth = Math.max(26, Math.min(54, Math.round(38 + wave)));

    for (let y = 0; y < Math.min(size, depth + 7); y++) {
      const idx = (y * size + x) * 4;
      if (y < depth) {
        const crest = y < 6 ? 1.07 - (y / 6) * 0.07 : 1.0;
        const rimShade = y > depth - 4 ? 0.86 + ((depth - y) / 4) * 0.14 : 1.0;
        const mul = crest * rimShade;
        out[idx] = clampByte(gData[idx] * mul);
        out[idx + 1] = clampByte(gData[idx + 1] * mul);
        out[idx + 2] = clampByte(gData[idx + 2] * mul);
        out[idx + 3] = 255;
      } else {
        const shadowT = 1 - (y - depth) / 7;
        const ao = 1 - shadowT * 0.25;
        out[idx] = clampByte(out[idx] * ao);
        out[idx + 1] = clampByte(out[idx + 1] * ao);
        out[idx + 2] = clampByte(out[idx + 2] * ao);
      }
    }
  }
  ctx.putImageData(outImg, 0, 0);

  // Draw crisp overhanging grass blades draping over the dirt edge (toroidal in X)
  const rand = seededRand(6419);
  for (let i = 0; i < 74; i++) {
    const bx = rand() * size;
    const startY = 18 + rand() * 14;
    const dropLen = 14 + rand() * 20;
    const lean = (rand() - 0.5) * 6;
    const halfW = 1.6 + rand() * 1.4;
    const tipX = bx + lean;
    const tipY = startY + dropLen;

    for (const ox of [-size, 0, size]) {
      const x0 = bx + ox;
      const x1 = tipX + ox;
      if (Math.max(x0, x1) < -6 || Math.min(x0, x1) > size + 6) continue;
      const grad = ctx.createLinearGradient(x0, startY, x1, tipY);
      grad.addColorStop(0, '#62c837');
      grad.addColorStop(0.6, '#7ee04b');
      grad.addColorStop(1, '#52b02c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x0 - halfW, startY);
      ctx.quadraticCurveTo(x0 + lean * 0.4 - halfW * 0.4, startY + dropLen * 0.55, x1, tipY);
      ctx.quadraticCurveTo(x0 + lean * 0.4 + halfW * 0.4, startY + dropLen * 0.55, x0 + halfW, startY);
      ctx.closePath();
      ctx.fill();
    }
  }

  realisticGrassSideCanvas = canvas;
  return canvas;
}

/**
 * Bright, natural 3D-lit 192x192 limestone/granite block texture.
 */
function getRealisticStoneCanvas(): HTMLCanvasElement | null {
  if (realisticStoneCanvas) return realisticStoneCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const hArr = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const strata = pFbm(x * 0.6, y * 1.8, 6, 14, size, 3, 701);
      const grain = pFbm(x, y, 28, 28, size, 2, 719);
      const crack = pFbm(x, y, 10, 18, size, 3, 733);
      let h = 0.55 + (strata - 0.5) * 0.25 + (grain - 0.5) * 0.14;
      if (crack < 0.26) h -= (0.26 - crack) * 0.55;
      hArr[y * size + x] = h;
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 1.55;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 1.55;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.78, Math.min(1.22, ndotl / lz));

      const tone = pFbm(x, y, 8, 8, size, 2, 743);
      const fleck = pHash(x, y, size, size, 757);

      let lum = 174 + (tone - 0.5) * 24 + (fleck - 0.5) * 14;
      if (fleck > 0.92) lum += 18;
      else if (fleck < 0.06) lum -= 18;

      data[idx] = clampByte(lum * relief);
      data[idx + 1] = clampByte((lum + 2) * relief);
      data[idx + 2] = clampByte((lum + 6) * relief);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticStoneCanvas = canvas;
  return canvas;
}

/**
 * Bright, sculpted 192x192 3D cobblestone texture.
 */
function getRealisticCobbleCanvas(): HTMLCanvasElement | null {
  if (realisticCobbleCanvas) return realisticCobbleCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rows = 4;
  const cols = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  const hArr = new Float32Array(size * size);
  const stoneIdArr = new Uint8Array(size * size);
  const isMortarArr = new Uint8Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pIdx = y * size + x;
      const wy = (((y + (pFbm(x, y, 8, 8, size, 2, 809) - 0.5) * 5) % size) + size) % size;
      const row = Math.floor(wy / cellH) % rows;
      const inY = wy - row * cellH;
      const rowOff = (row % 2) * (cellW * 0.5);
      const wx = (((x + rowOff + (pFbm(x, y, 10, 10, size, 2, 811) - 0.5) * 6) % size) + size) % size;
      const col = Math.floor(wx / cellW) % cols;
      const inX = wx - col * cellW;

      const distX = Math.min(inX, cellW - inX);
      const distY = Math.min(inY, cellH - inY);
      const seamNoise = pFbm(x, y, 20, 20, size, 2, 823) * 2.5;
      const edge = Math.min(distX, distY) - (3.0 + seamNoise);
      const cornerDist = Math.hypot(Math.max(0, 6 - distX), Math.max(0, 6 - distY));
      const inMortar = edge <= 0 || cornerDist > 6.5;

      stoneIdArr[pIdx] = row * cols + col;
      if (inMortar) {
        isMortarArr[pIdx] = 1;
        hArr[pIdx] = 0.28 + (pHash(x, y, size, size, 829) - 0.5) * 0.1;
      } else {
        isMortarArr[pIdx] = 0;
        const bevel = Math.min(1, edge / 8);
        const surf = pFbm(x, y, 18, 18, size, 2, 839);
        hArr[pIdx] = 0.52 + bevel * 0.34 + (surf - 0.5) * 0.12;
      }
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 1.9;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 1.9;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.7, Math.min(1.28, ndotl / lz));

      const grit = pHash(x, y, size, size, 853) - 0.5;
      if (isMortarArr[pIdx]) {
        const mLum = 136 + grit * 16;
        data[idx] = clampByte(mLum * relief);
        data[idx + 1] = clampByte((mLum - 2) * relief);
        data[idx + 2] = clampByte((mLum - 6) * relief);
      } else {
        const sid = stoneIdArr[pIdx];
        const sTone = pHash(sid, 3, 16, 4, 859);
        const lum = 166 + (sTone - 0.5) * 30 + grit * 14;
        data[idx] = clampByte(lum * relief);
        data[idx + 1] = clampByte((lum + 2) * relief);
        data[idx + 2] = clampByte((lum + 6) * relief);
      }
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticCobbleCanvas = canvas;
  return canvas;
}

/**
 * Bright, golden wind-rippled 192x192 desert/beach sand texture.
 */
function getRealisticSandCanvas(): HTMLCanvasElement | null {
  if (realisticSandCanvas) return realisticSandCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const hArr = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = (pFbm(x, y, 6, 6, size, 2, 877) - 0.5) * 8;
      const phase = ((x + y * 2 + warp) / size) * Math.PI * 10;
      const ripple = Math.sin(phase) * 0.16;
      const grain = (pHash(x, y, size, size, 883) - 0.5) * 0.08;
      hArr[y * size + x] = 0.5 + ripple + grain;
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 1.4;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 1.4;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.86, Math.min(1.14, ndotl / lz));

      const sparkle = pHash(x, y, size, size, 887);
      let r = 240;
      let g = 223;
      let b = 171;
      if (sparkle > 0.94) {
        r += 14;
        g += 14;
        b += 16;
      } else {
        const d = (sparkle - 0.5) * 14;
        r += d;
        g += d * 0.9;
        b += d * 0.7;
      }

      data[idx] = clampByte(r * relief);
      data[idx + 1] = clampByte(g * relief);
      data[idx + 2] = clampByte(b * relief);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticSandCanvas = canvas;
  return canvas;
}

/**
 * Warm, bright natural oak planks 192x192 texture with wood grain & beveled seams.
 */
function getRealisticPlanksCanvas(): HTMLCanvasElement | null {
  if (realisticPlanksCanvas) return realisticPlanksCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const plankH = size / 4;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / plankH);
    const inY = y - row * plankH;
    const jointX = (row * 68 + 44) % size;

    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const distJoint = Math.min(Math.abs(x - jointX), size - Math.abs(x - jointX));
      const isHorizSeam = inY < 2 || inY >= plankH - 1;
      const isVertSeam = distJoint < 2;

      const plankIndex = row * 2 + (x >= jointX ? 1 : 0);
      const pVar = pHash(plankIndex, row, 16, 4, 907) - 0.5;
      const grainWave = Math.sin((inY * 0.55 + pFbm(x, y, 4, 16, size, 2, 919) * 14) + pVar * 8);
      const fiber = pSmoothNoise(x, y, 6, 48, size, 929) - 0.5;

      let r = 208 + pVar * 22 + grainWave * 10 + fiber * 16;
      let g = 161 + pVar * 18 + grainWave * 8 + fiber * 13;
      let b = 98 + pVar * 12 + grainWave * 5 + fiber * 9;

      if (isHorizSeam || isVertSeam) {
        r *= 0.62;
        g *= 0.62;
        b *= 0.62;
      } else if (inY === 2 || inY === 3 || distJoint === 2) {
        r += 16;
        g += 14;
        b += 10;
      }

      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticPlanksCanvas = canvas;
  return canvas;
}

/**
 * Bright, natural 3D-lit oak tree bark 192x192 texture.
 */
function getRealisticLogSideCanvas(): HTMLCanvasElement | null {
  if (realisticLogSideCanvas) return realisticLogSideCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const hArr = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warpX = x + (pFbm(x, y, 6, 6, size, 2, 941) - 0.5) * 9;
      const ridge = Math.sin((warpX / size) * Math.PI * 16) * 0.28;
      const detail = (pFbm(x, y, 28, 10, size, 3, 953) - 0.5) * 0.34;
      hArr[y * size + x] = 0.5 + ridge + detail;
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 2.0;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 2.0;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.72, Math.min(1.28, ndotl / lz));

      const tone = pFbm(x, y, 12, 8, size, 2, 967) - 0.5;
      const r = 128 + tone * 26;
      const g = 93 + tone * 20;
      const b = 56 + tone * 14;

      data[idx] = clampByte(r * relief);
      data[idx + 1] = clampByte(g * relief);
      data[idx + 2] = clampByte(b * relief);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticLogSideCanvas = canvas;
  return canvas;
}

/**
 * Natural concentric wood rings 192x192 texture for tree trunk cut ends.
 */
function getRealisticLogTopCanvas(): HTMLCanvasElement | null {
  if (realisticLogTopCanvas) return realisticLogTopCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size * 0.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - half;
      const dy = y - half;
      const dist = Math.hypot(dx, dy) + (pFbm(x, y, 8, 8, size, 2, 977) - 0.5) * 6;
      const barkRim = half - 14 + (pFbm(x, y, 16, 16, size, 2, 983) - 0.5) * 4;

      if (dist > barkRim) {
        const bNoise = pFbm(x, y, 20, 20, size, 2, 991) - 0.5;
        data[idx] = clampByte(112 + bNoise * 32);
        data[idx + 1] = clampByte(78 + bNoise * 24);
        data[idx + 2] = clampByte(45 + bNoise * 16);
      } else {
        const ring = Math.sin(dist * 0.52);
        const grain = (pHash(x, y, size, size, 997) - 0.5) * 10;
        data[idx] = clampByte(214 + ring * 16 + grain);
        data[idx + 1] = clampByte(174 + ring * 14 + grain * 0.8);
        data[idx + 2] = clampByte(116 + ring * 10 + grain * 0.6);
      }
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticLogTopCanvas = canvas;
  return canvas;
}

/**
 * Bright 3D curved Spanish clay roof tiles 192x192 texture.
 */
function getRealisticRoofTilesCanvas(): HTMLCanvasElement | null {
  if (realisticRoofTilesCanvas) return realisticRoofTilesCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rows = 4;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  const hArr = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const inY = (y - row * rowH) / rowH;
    const shift = (row % 2) * (colW * 0.5);
    for (let x = 0; x < size; x++) {
      const wx = (x + shift) % size;
      const col = Math.floor(wx / colW);
      const inX = (wx - col * colW) / colW;
      const arch = Math.sin(inX * Math.PI) * 0.42;
      const overlap = (1 - inY) * 0.25;
      const lipDrop = inY > 0.88 ? -0.35 : 0;
      const clayGrain = (pFbm(x, y, 24, 24, size, 2, 1009) - 0.5) * 0.08;
      hArr[y * size + x] = 0.4 + arch + overlap + lipDrop + clayGrain;
    }
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const lx = -0.35;
  const ly = -0.68;
  const lz = 0.64;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 1.8;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 1.8;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * lx + ny * ly + lz) * invLen;
      const relief = Math.max(0.68, Math.min(1.28, ndotl / lz));

      const row = Math.floor(y / rowH);
      const col = Math.floor(((x + (row % 2) * (colW * 0.5)) % size) / colW);
      const tileVar = (pHash(col, row, cols, rows, 1021) - 0.5) * 24;

      const r = 208 + tileVar;
      const g = 98 + tileVar * 0.6;
      const b = 64 + tileVar * 0.4;

      data[idx] = clampByte(r * relief);
      data[idx + 1] = clampByte(g * relief);
      data[idx + 2] = clampByte(b * relief);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticRoofTilesCanvas = canvas;
  return canvas;
}

/**
 * Crisp satin-gloss white porcelain ceramic tile surface with soft mineral sheen
 * and subtle beveled edge highlights.
 */
function getRealisticCeramicWhiteCanvas(): HTMLCanvasElement | null {
  if (realisticCeramicWhiteCanvas) return realisticCeramicWhiteCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / (size - 1);
      const v = y / (size - 1);

      // Soft satin porcelain glaze & subtle mineral clouding
      const sheen = Math.sin((u * 0.8 + v * 0.6) * Math.PI) * 5;
      const cloud = (pFbm(x, y, 4, 4, size, 3, 1103) - 0.5) * 8;
      const vein = Math.max(0, 1 - Math.abs(pFbm(x * 1.1 + y * 0.4, y * 0.9, 5, 5, size, 3, 1117) - 0.5) * 16) * -7;
      const micro = (pHash(x, y, size, size, 1129) - 0.5) * 2.5;

      // Crisp 3D-lit beveled porcelain rim around each ceramic plaque
      const dTop = y;
      const dLeft = x;
      const dBottom = size - 1 - y;
      const dRight = size - 1 - x;
      let bevel = 0;
      if (dTop < 4 || dLeft < 4) bevel += 8;
      if (dBottom < 4 || dRight < 4) bevel -= 14;
      if (dTop < 2 || dLeft < 2) bevel += 4;
      if (dBottom < 2 || dRight < 2) bevel -= 8;

      const base = 242 + sheen + cloud + vein + micro + bevel;
      data[idx] = clampByte(base);
      data[idx + 1] = clampByte(base + 1.5);
      data[idx + 2] = clampByte(base + 3);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticCeramicWhiteCanvas = canvas;
  return canvas;
}

/**
 * Fine cementitious tile grout / mortar joint ("massa de divisão / rejunte").
 */
function getRealisticCeramicGroutCanvas(): HTMLCanvasElement | null {
  if (realisticCeramicGroutCanvas) return realisticCeramicGroutCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const patch = (pFbm(x, y, 8, 8, size, 3, 1201) - 0.5) * 16;
      const sand = (pHash(x, y, size, size, 1217) - 0.5) * 18;
      const base = 166 + patch + sand;
      data[idx] = clampByte(base);
      data[idx + 1] = clampByte(base + 2);
      data[idx + 2] = clampByte(base + 4);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticCeramicGroutCanvas = canvas;
  return canvas;
}

/**
 * White marbled porcelain ceramic tile with realistic smoky-gray mineral veins
 * and subtle satin bevel highlights.
 */
function getRealisticCeramicMarbleCanvas(): HTMLCanvasElement | null {
  if (realisticCeramicMarbleCanvas) return realisticCeramicMarbleCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / (size - 1);
      const v = y / (size - 1);

      const warpX = x + (pFbm(x, y, 4, 4, size, 3, 1301) - 0.5) * 44;
      const warpY = y + (pFbm(x, y, 4, 4, size, 3, 1319) - 0.5) * 44;

      // Primary and secondary organic marble veins
      const ridge1 = Math.abs(pFbm(warpX, warpY, 3, 3, size, 3, 1337) - 0.5) * 2.0;
      const vein1 = Math.pow(Math.max(0, 1 - ridge1 * 6.5), 2.2);

      const ridge2 = Math.abs(pFbm(warpX * 1.4, warpY * 1.4, 5, 5, size, 3, 1361) - 0.5) * 2.0;
      const vein2 = Math.pow(Math.max(0, 1 - ridge2 * 9.0), 2.4);

      const cloud = (pFbm(x, y, 3, 3, size, 3, 1381) - 0.5) * 14;
      const sheen = Math.sin((u * 0.7 + v * 0.7) * Math.PI) * 5;
      const micro = (pHash(x, y, size, size, 1399) - 0.5) * 3;

      // Crisp 3D-lit beveled edge
      const edgeDist = Math.min(x, y, size - 1 - x, size - 1 - y);
      let bevel = 0;
      if (edgeDist < 4) {
        if (x < 4 || y < 4) bevel += 6;
        if (size - 1 - x < 4 || size - 1 - y < 4) bevel -= 14;
      }

      const darken = vein1 * 56 + vein2 * 34;
      const base = 243 + sheen + cloud + micro + bevel - darken;
      data[idx] = clampByte(base);
      data[idx + 1] = clampByte(base + 1);
      data[idx + 2] = clampByte(base + 2);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticCeramicMarbleCanvas = canvas;
  return canvas;
}

/**
 * Medium-dark slate cementitious grout / mortar joint ("massa de divisão").
 */
function getRealisticCeramicGroutDarkCanvas(): HTMLCanvasElement | null {
  if (realisticCeramicGroutDarkCanvas) return realisticCeramicGroutDarkCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const patch = (pFbm(x, y, 8, 8, size, 3, 1423) - 0.5) * 18;
      const sand = (pHash(x, y, size, size, 1439) - 0.5) * 20;
      const base = 112 + patch + sand;
      data[idx] = clampByte(base);
      data[idx + 1] = clampByte(base + 2);
      data[idx + 2] = clampByte(base + 5);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  realisticCeramicGroutDarkCanvas = canvas;
  return canvas;
}

function drawGrassTuftCanvas(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.clearRect(0, 0, size, size);

  const rand = seededRand(8421);
  const bladeCount = 28;

  interface BladeSpec {
    baseX: number;
    tipX: number;
    tipY: number;
    ctrlX: number;
    ctrlY: number;
    baseHalfW: number;
    depthShade: number;
  }

  const blades: BladeSpec[] = [];
  for (let i = 0; i < bladeCount; i++) {
    const t = i / (bladeCount - 1);
    const baseX = size * (0.14 + t * 0.72 + (rand() - 0.5) * 0.04);
    const lean = (t - 0.5) * 1.15 + (rand() - 0.5) * 0.55;
    const h = size * (0.44 + rand() * 0.50);
    const tipX = Math.max(8, Math.min(size - 8, baseX + lean * size * 0.24));
    const tipY = Math.max(6, size - h);
    const ctrlX = (baseX + tipX) * 0.5 + lean * size * 0.05;
    const ctrlY = size - h * 0.55;
    const baseHalfW = 4.2 + rand() * 3.6;
    const depthShade = 0.74 + rand() * 0.34;
    blades.push({ baseX, tipX, tipY, ctrlX, ctrlY, baseHalfW, depthShade });
  }

  blades.sort((a, b) => a.depthShade - b.depthShade);

  for (const b of blades) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(b.baseX - b.baseHalfW, size);
    ctx.quadraticCurveTo(b.ctrlX - b.baseHalfW * 0.45, b.ctrlY, b.tipX, b.tipY);
    ctx.quadraticCurveTo(b.ctrlX + b.baseHalfW * 0.45, b.ctrlY, b.baseX + b.baseHalfW, size);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, size, 0, b.tipY);
    grad.addColorStop(0, b.depthShade > 0.9 ? '#449e27' : '#37891f');
    grad.addColorStop(0.5, b.depthShade > 0.9 ? '#6ed341' : '#59be34');
    grad.addColorStop(1, b.depthShade > 0.9 ? '#a6f266' : '#8ce352');
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle sunlit midrib highlight along center of blade
    ctx.strokeStyle = 'rgba(210, 255, 145, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(b.baseX, size);
    ctx.quadraticCurveTo(b.ctrlX, b.ctrlY, b.tipX, b.tipY);
    ctx.stroke();
    ctx.restore();
  }

  // Two bright 3-leaf clover accents
  const clovers = [
    { cx: size * 0.34, cy: size * 0.64, scale: 0.9, rot: -0.2 },
    { cx: size * 0.68, cy: size * 0.58, scale: 0.8, rot: 0.25 },
  ];
  for (const cl of clovers) {
    ctx.save();
    ctx.translate(cl.cx, cl.cy);
    ctx.rotate(cl.rot);
    ctx.scale(cl.scale, cl.scale);
    ctx.strokeStyle = '#4eb02a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, size * 0.38);
    ctx.stroke();

    for (let l = 0; l < 3; l++) {
      const ang = -Math.PI * 0.5 + (l - 1) * 1.15;
      const lx = Math.cos(ang) * 9;
      const ly = Math.sin(ang) * 8;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7.5, 5.5, ang, 0, Math.PI * 2);
      ctx.fillStyle = l === 1 ? '#87e354' : '#6acc3c';
      ctx.fill();
    }
    ctx.restore();
  }
}

export function createGrassTuftTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(
    'grass-tuft-tex',
    { width: size, height: size },
    scene,
    true,
    Texture.TRILINEAR_SAMPLINGMODE
  );
  tex.hasAlpha = true;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;

  const ctx = tex.getContext() as CanvasRenderingContext2D;
  drawGrassTuftCanvas(ctx, size);
  tex.update(true);
  return tex;
}

function getRealisticAsphaltCanvas(): HTMLCanvasElement | null {
  if (realisticAsphaltCanvas) return realisticAsphaltCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const macro = pFbm(x, y, 5, 5, size, 3, 7101);
      const speck = pHash(x, y, size, size, 7109);
      const pebble = pHash(Math.floor(x / 2), Math.floor(y / 2), size / 2, size / 2, 7121);
      let lum = 38 + (macro - 0.5) * 14;
      if (speck > 0.87) lum += 18;
      else if (speck < 0.12) lum -= 9;
      if (pebble > 0.93) lum += 15;
      d[idx] = clampByte(lum);
      d[idx + 1] = clampByte(lum + 2);
      d[idx + 2] = clampByte(lum + 6);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticAsphaltCanvas = canvas;
  return canvas;
}

function getRealisticRoadPaintCanvas(yellow: boolean): HTMLCanvasElement | null {
  if (yellow && realisticRoadYellowCanvas) return realisticRoadYellowCanvas;
  if (!yellow && realisticRoadWhiteCanvas) return realisticRoadWhiteCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const grain = pFbm(x, y, 6, 6, size, 2, yellow ? 7201 : 7301);
      const wear = pHash(x, y, size, size, yellow ? 7211 : 7311);
      const shade = (grain - 0.5) * 12 - (wear < 0.07 ? 16 : 0);
      if (yellow) {
        d[idx] = clampByte(246 + shade);
        d[idx + 1] = clampByte(188 + shade * 0.9);
        d[idx + 2] = clampByte(32 + shade * 0.4);
      } else {
        d[idx] = clampByte(242 + shade);
        d[idx + 1] = clampByte(245 + shade);
        d[idx + 2] = clampByte(249 + shade);
      }
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (yellow) realisticRoadYellowCanvas = canvas;
  else realisticRoadWhiteCanvas = canvas;
  return canvas;
}

function getRealisticIronMetalCanvas(): HTMLCanvasElement | null {
  if (realisticIronMetalCanvas) return realisticIronMetalCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const forge = pFbm(x, y, 6, 12, size, 3, 7401);
      const brushed = pSmoothNoise(x, y, 2, 24, size, 7411);
      const edgeHighlight = x < 14 || y < 14 ? 14 : x > size - 14 || y > size - 14 ? -10 : 0;
      const base = 36 + (forge - 0.5) * 14 + (brushed - 0.5) * 10 + edgeHighlight;
      d[idx] = clampByte(base);
      d[idx + 1] = clampByte(base + 5);
      d[idx + 2] = clampByte(base + 12);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticIronMetalCanvas = canvas;
  return canvas;
}

function getRealisticDoorWhitePanelCanvas(): HTMLCanvasElement | null {
  if (realisticDoorWhitePanelCanvas) return realisticDoorWhitePanelCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Smooth satin-matte painted door leaf with barely-perceptible roller sheen & vertical micro-grain
      const sheen = pFbm(x, y, 2, 2, size, 2, 8101);
      const micro = pSmoothNoise(x, y, 3, 28, size, 8117);
      const grain = pHash(x, y, size, size, 8129);
      const edgeBevel =
        x < 4 || x >= size - 4 ? -7 : y < 4 || y >= size - 4 ? -4 : 0;
      const tone = (sheen - 0.5) * 7 + (micro - 0.5) * 2.6 + (grain - 0.5) * 1.4 + edgeBevel;
      d[idx] = clampByte(178 + tone);
      d[idx + 1] = clampByte(205 + tone);
      d[idx + 2] = clampByte(216 + tone);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticDoorWhitePanelCanvas = canvas;
  return canvas;
}

function getRealisticDoorWhiteFrameCanvas(): HTMLCanvasElement | null {
  if (realisticDoorWhiteFrameCanvas) return realisticDoorWhiteFrameCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Smooth satin casing (batente) in the exact same pale ice-blue color as the door leaf
      const coat = pFbm(x, y, 3, 6, size, 2, 8209);
      const brush = pSmoothNoise(x, y, 2, 22, size, 8221);
      const edgeHighlight = x < 8 || y < 8 ? 6 : x > size - 8 || y > size - 8 ? -6 : 0;
      const tone = (coat - 0.5) * 6 + (brush - 0.5) * 2.5 + edgeHighlight;
      d[idx] = clampByte(178 + tone);
      d[idx + 1] = clampByte(205 + tone);
      d[idx + 2] = clampByte(216 + tone);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticDoorWhiteFrameCanvas = canvas;
  return canvas;
}

function getRealisticDoorVenezianaWhiteCanvas(): HTMLCanvasElement | null {
  if (realisticDoorVenezianaWhiteCanvas) return realisticDoorVenezianaWhiteCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Satin painted door wood in the exact same pale greenish-blue tone as the other door
      const sheen = pFbm(x, y, 3, 4, size, 2, 8311);
      const micro = pSmoothNoise(x, y, 3, 28, size, 8329);
      const grain = pHash(x, y, size, size, 8353);
      const edgeBevel = x < 5 || y < 5 ? 6 : x >= size - 5 || y >= size - 5 ? -9 : 0;
      const tone = (sheen - 0.5) * 6 + (micro - 0.5) * 2.5 + (grain - 0.5) * 1.4 + edgeBevel;
      d[idx] = clampByte(178 + tone);
      d[idx + 1] = clampByte(205 + tone);
      d[idx + 2] = clampByte(216 + tone);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticDoorVenezianaWhiteCanvas = canvas;
  return canvas;
}

function getRealisticDoorVenezianaLouverCanvas(): HTMLCanvasElement | null {
  if (realisticDoorVenezianaLouverCanvas) return realisticDoorVenezianaLouverCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const slatPeriod = 12; // 16 crisp horizontal veneziana slats across the panel
  for (let y = 0; y < size; y++) {
    const sy = y % slatPeriod;
    const u = sy / slatPeriod; // 0..1 across one louver blade
    // Slatted 3D shading matching the pale greenish-blue door tone
    let slatFactor = 1.0;
    if (u < 0.18) slatFactor = 1.06;
    else if (u < 0.52) slatFactor = 0.98 - (u - 0.18) * 0.58;
    else if (u < 0.72) slatFactor = 0.74 - (u - 0.52) * 0.72;
    else slatFactor = 0.56 + (u - 0.72) * 0.25;

    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const sideEdge = x < 6 || x >= size - 6 ? -18 : 0;
      const micro = (pSmoothNoise(x, y, 4, 8, size, 8419) - 0.5) * 6;
      d[idx] = clampByte(178 * slatFactor + sideEdge + micro);
      d[idx + 1] = clampByte(205 * slatFactor + sideEdge + micro);
      d[idx + 2] = clampByte(216 * slatFactor + sideEdge + micro);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticDoorVenezianaLouverCanvas = canvas;
  return canvas;
}

function getRealisticDoorVenezianaMetalCanvas(): HTMLCanvasElement | null {
  if (realisticDoorVenezianaMetalCanvas) return realisticDoorVenezianaMetalCanvas;
  if (typeof document === 'undefined') return null;

  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Brushed silver/satin chrome hardware
      const brush = pSmoothNoise(x, y, 3, 28, size, 8501);
      const sheen = pFbm(x, y, 4, 4, size, 2, 8513);
      const edgeHighlight = x < 10 || y < 10 ? 18 : x > size - 10 || y > size - 10 ? -18 : 0;
      const base = 186 + (brush - 0.5) * 14 + (sheen - 0.5) * 16 + edgeHighlight;
      d[idx] = clampByte(base);
      d[idx + 1] = clampByte(base + 2);
      d[idx + 2] = clampByte(base + 5);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticDoorVenezianaMetalCanvas = canvas;
  return canvas;
}

/**
 * Weathered seasoned dark grayish-brown hardwood for exposed roof framing
 * (terças, caibros e ripas) matching classic Brazilian colonial madeiramento.
 */
function getRealisticRoofTimberDarkCanvas(): HTMLCanvasElement | null {
  if (realisticRoofTimberDarkCanvas) return realisticRoofTimberDarkCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const fiber = pFbm(x * 0.45, y * 3.8, 12, 32, size, 3, 1801);
      const streak = Math.sin((y * 0.42 + fiber * 5.2)) * 0.5 + 0.5;
      const grain = (pFbm(x * 1.1, y * 6.0, 20, 48, size, 2, 1811) - 0.5) * 20;
      const dust = (pFbm(x * 0.5, y * 0.5, 6, 6, size, 2, 1823) - 0.5) * 14;
      // Subtle sawn edge bevel highlight/shadow
      const edgeY = y < 6 ? 12 - y * 2 : y > size - 7 ? -(6 - (size - 1 - y)) * 2.5 : 0;

      // Muted warm dark umber-taupe matching natural indoor seasoned hardwood
      const r = 104 + (streak - 0.5) * 26 + grain * 0.9 + dust + edgeY;
      const g = 90 + (streak - 0.5) * 22 + grain * 0.8 + dust * 0.95 + edgeY;
      const b = 78 + (streak - 0.5) * 18 + grain * 0.7 + dust * 0.9 + edgeY;
      d[idx] = clampByte(r);
      d[idx + 1] = clampByte(g);
      d[idx + 2] = clampByte(b);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticRoofTimberDarkCanvas = canvas;
  return canvas;
}

/**
 * Cut hardwood end-grain for rafter/beam ends.
 */
function getRealisticRoofTimberEndCanvas(): HTMLCanvasElement | null {
  if (realisticRoofTimberEndCanvas) return realisticRoofTimberEndCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const c = size * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x - c, y - c);
      const warp = (pFbm(x, y, 8, 8, size, 2, 1847) - 0.5) * 8;
      const ring = Math.sin((dist + warp) * 0.42) * 0.5 + 0.5;
      const rough = (pHash(x, y, size, size, 1861) - 0.5) * 14;
      d[idx] = clampByte(78 + ring * 24 + rough);
      d[idx + 1] = clampByte(66 + ring * 20 + rough * 0.9);
      d[idx + 2] = clampByte(56 + ring * 16 + rough * 0.8);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticRoofTimberEndCanvas = canvas;
  return canvas;
}

/**
 * Dusty terracotta underside of curved Brazilian colonial clay tiles,
 * featuring soft concave barrel relief and weathered taupe-clay patina.
 */
function getRealisticRoofTileUnderCanvas(): HTMLCanvasElement | null {
  if (realisticRoofTileUnderCanvas) return realisticRoofTileUnderCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cols = 4;
  const rows = 3;
  const colW = size / cols;
  const rowH = size / rows;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const inY = (y - row * rowH) / rowH;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const col = Math.floor(x / colW);
      const inX = (x - col * colW) / colW;

      // Strong concave/convex curved clay channel profile
      const curve = Math.sin(inX * Math.PI);
      const lipShadow = inY < 0.14 ? 0.62 + (inY / 0.14) * 0.38 : 1.0;
      const seamShadow = inX < 0.08 || inX > 0.92 ? 0.72 : 1.0;
      const shade = (0.70 + curve * 0.44) * lipShadow * seamShadow;

      const tileVar = (pHash(col, row, cols, rows, 1877) - 0.5) * 24;
      const dust = (pFbm(x, y, 10, 10, size, 3, 1889) - 0.5) * 26;
      const dustStreak = Math.max(0, pFbm(x * 1.4, y * 0.5, 14, 6, size, 2, 1901) - 0.48) * 58;

      // Warm dusty terracotta blended with subtle gray-taupe underside patina
      const r = (138 + tileVar + dust * 0.7 + dustStreak * 0.85) * shade;
      const g = (98 + tileVar * 0.65 + dust * 0.65 + dustStreak * 0.92) * shade;
      const b = (86 + tileVar * 0.55 + dust * 0.62 + dustStreak * 1.0) * shade;

      d[idx] = clampByte(r);
      d[idx + 1] = clampByte(g);
      d[idx + 2] = clampByte(b);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticRoofTileUnderCanvas = canvas;
  return canvas;
}

/**
 * Rich sun-baked Brazilian colonial terracotta clay barrel tiles (top exterior).
 */
function getRealisticRoofTileTopCanvas(): HTMLCanvasElement | null {
  if (realisticRoofTileTopCanvas) return realisticRoofTileTopCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cols = 4;
  const rows = 3;
  const colW = size / cols;
  const rowH = size / rows;
  const hArr = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const inY = (y - row * rowH) / rowH;
    for (let x = 0; x < size; x++) {
      const col = Math.floor(x / colW);
      const inX = (x - col * colW) / colW;
      const barrel = Math.pow(Math.sin(inX * Math.PI), 0.75) * 0.65;
      const overlap = (1 - inY) * 0.24 + (inY > 0.88 ? -0.45 : 0);
      const grit = (pFbm(x, y, 22, 22, size, 2, 1913) - 0.5) * 0.08;
      hArr[y * size + x] = barrel + overlap + grit;
    }
  }

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    const row = Math.floor(y / rowH);
    const inY = (y - row * rowH) / rowH;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const col = Math.floor(x / colW);
      const inX = (x - col * colW) / colW;
      const idx = (y * size + x) * 4;

      const nx = (hArr[y * size + xm] - hArr[y * size + xp]) * 2.1;
      const ny = (hArr[ym * size + x] - hArr[yp * size + x]) * 2.1;
      const invLen = 1 / Math.hypot(nx, ny, 1.0);
      const ndotl = (nx * -0.42 + ny * -0.58 + 0.69) * invLen;
      const relief = Math.max(0.56, Math.min(1.26, ndotl / 0.69));

      const varClay = (pHash(col, row, cols, rows, 1931) - 0.5) * 32;
      const weather = (pFbm(x, y, 10, 10, size, 3, 1949) - 0.5) * 18;
      const groove = inX < 0.06 || inX > 0.94 ? 0.72 : inY > 0.9 ? 0.68 : 1.0;

      d[idx] = clampByte((198 + varClay + weather * 0.7) * relief * groove);
      d[idx + 1] = clampByte((94 + varClay * 0.55 + weather * 0.45) * relief * groove);
      d[idx + 2] = clampByte((60 + varClay * 0.35 + weather * 0.3) * relief * groove);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticRoofTileTopCanvas = canvas;
  return canvas;
}

/**
 * Curved ceramic ridge cap (cumeeira) with weathered cement mortar rim.
 */
function getRealisticRoofRidgeCapCanvas(): HTMLCanvasElement | null {
  if (realisticRoofRidgeCapCanvas) return realisticRoofRidgeCapCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    const seg = (y % (size / 2)) / (size / 2);
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / (size - 1);
      const isMortar = u < 0.1 || u > 0.9;
      const arch = Math.sin(u * Math.PI) * 0.34 + 0.74;
      const joint = seg > 0.91 ? 0.72 : 1.0;
      const noise = (pFbm(x, y, 16, 16, size, 2, 1973) - 0.5) * 18;
      if (isMortar) {
        const m = (176 + noise * 0.8) * (0.85 + Math.sin(v * Math.PI) * 0.08) * joint;
        d[idx] = clampByte(m);
        d[idx + 1] = clampByte(m - 2);
        d[idx + 2] = clampByte(m - 6);
      } else {
        d[idx] = clampByte((196 + noise) * arch * joint);
        d[idx + 1] = clampByte((92 + noise * 0.5) * arch * joint);
        d[idx + 2] = clampByte((58 + noise * 0.35) * arch * joint);
      }
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  realisticRoofRidgeCapCanvas = canvas;
  return canvas;
}

function getRealisticSwitchPlateCanvas(): HTMLCanvasElement | null {
  if (realisticSwitchPlateCanvas) return realisticSwitchPlateCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Glossy white molded thermoplastic Brazilian 4x2 plate
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#fcfdff');
  bg.addColorStop(0.55, '#f2f4f7');
  bg.addColorStop(1, '#e1e5eb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle chamfer rim shadow
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Top module recess + white rocker switch outline
  const rx = 56;
  const ry = 28;
  const rw = 80;
  const rh = 58;
  ctx.fillStyle = '#d5dbe3';
  ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
  const rockerGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  rockerGrad.addColorStop(0, '#e8edf3');
  rockerGrad.addColorStop(0.5, '#f8fafc');
  rockerGrad.addColorStop(1, '#dce2ea');
  ctx.fillStyle = rockerGrad;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, ry, rw, rh);

  // Bottom module: NBR 14136 hexagonal recessed 3-pin outlet
  const ox = size / 2;
  const oy = 136;
  ctx.fillStyle = '#e2e6ec';
  ctx.fillRect(54, 102, 84, 68);
  ctx.strokeStyle = '#bcc5d1';
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 102, 84, 68);

  // Hexagonal recessed well
  const hexPts: [number, number][] = [
    [ox - 24, oy - 20],
    [ox + 24, oy - 20],
    [ox + 36, oy],
    [ox + 24, oy + 20],
    [ox - 24, oy + 20],
    [ox - 36, oy],
  ];
  ctx.beginPath();
  hexPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  const wellGrad = ctx.createLinearGradient(ox, oy - 22, ox, oy + 22);
  wellGrad.addColorStop(0, '#64748b');
  wellGrad.addColorStop(0.28, '#94a3b8');
  wellGrad.addColorStop(1, '#cfd6df');
  ctx.fillStyle = wellGrad;
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Three NBR 14136 round pin sockets (left, right, offset center ground)
  const pins: [number, number][] = [
    [ox - 16, oy + 2],
    [ox + 16, oy + 2],
    [ox, oy - 9],
  ];
  for (const [px, py] of pins) {
    ctx.beginPath();
    ctx.arc(px, py, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  realisticSwitchPlateCanvas = canvas;
  return canvas;
}

function getRealisticBulbGlassCanvas(): HTMLCanvasElement | null {
  if (realisticBulbGlassCanvas) return realisticBulbGlassCanvas;
  if (typeof document === 'undefined') return null;

  const size = INNER_SIZE; // 192
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Soft frosted LED bulb opal glass
  const grad = ctx.createRadialGradient(size * 0.48, size * 0.46, 10, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#fffef7');
  grad.addColorStop(0.45, '#f9f6ea');
  grad.addColorStop(0.85, '#eae6d9');
  grad.addColorStop(1, '#d9d4c6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  realisticBulbGlassCanvas = canvas;
  return canvas;
}

function getHdTileCanvas(tileIdx: number): HTMLCanvasElement | null {
  switch (tileIdx) {
    case TileIndex.BRICKS:
      return getRealisticBricksCanvas();
    case TileIndex.PLASTER:
      return getRealisticPlasterCanvas(false);
    case TileIndex.PLASTER_PAINT_BASE:
      return getRealisticPlasterCanvas(true);
    case TileIndex.GRASS_TOP:
      return getRealisticGrassTopCanvas();
    case TileIndex.DIRT:
      return getRealisticDirtCanvas();
    case TileIndex.GRASS_SIDE:
      return getRealisticGrassSideCanvas();
    case TileIndex.STONE:
      return getRealisticStoneCanvas();
    case TileIndex.COBBLESTONE:
      return getRealisticCobbleCanvas();
    case TileIndex.SAND:
      return getRealisticSandCanvas();
    case TileIndex.PLANKS:
      return getRealisticPlanksCanvas();
    case TileIndex.LOG_SIDE:
      return getRealisticLogSideCanvas();
    case TileIndex.LOG_TOP:
      return getRealisticLogTopCanvas();
    case TileIndex.ROOF_TILES:
      return getRealisticRoofTilesCanvas();
    case TileIndex.CERAMIC_WHITE:
      return getRealisticCeramicWhiteCanvas();
    case TileIndex.CERAMIC_GROUT:
      return getRealisticCeramicGroutCanvas();
    case TileIndex.CERAMIC_MARBLE:
      return getRealisticCeramicMarbleCanvas();
    case TileIndex.CERAMIC_GROUT_DARK:
      return getRealisticCeramicGroutDarkCanvas();
    case TileIndex.ASPHALT:
      return getRealisticAsphaltCanvas();
    case TileIndex.ROAD_LINE_WHITE:
      return getRealisticRoadPaintCanvas(false);
    case TileIndex.ROAD_LINE_YELLOW:
      return getRealisticRoadPaintCanvas(true);
    case TileIndex.IRON_METAL:
      return getRealisticIronMetalCanvas();
    case TileIndex.DOOR_WHITE_PANEL:
      return getRealisticDoorWhitePanelCanvas();
    case TileIndex.DOOR_WHITE_FRAME:
      return getRealisticDoorWhiteFrameCanvas();
    case TileIndex.DOOR_VENEZIANA_WHITE:
      return getRealisticDoorVenezianaWhiteCanvas();
    case TileIndex.DOOR_VENEZIANA_LOUVER:
      return getRealisticDoorVenezianaLouverCanvas();
    case TileIndex.DOOR_VENEZIANA_METAL:
      return getRealisticDoorVenezianaMetalCanvas();
    case TileIndex.ROOF_TIMBER_DARK:
      return getRealisticRoofTimberDarkCanvas();
    case TileIndex.ROOF_TIMBER_END:
      return getRealisticRoofTimberEndCanvas();
    case TileIndex.ROOF_TILE_UNDER:
      return getRealisticRoofTileUnderCanvas();
    case TileIndex.ROOF_TILE_TOP:
      return getRealisticRoofTileTopCanvas();
    case TileIndex.ROOF_RIDGE_CAP:
      return getRealisticRoofRidgeCapCanvas();
    case TileIndex.SWITCH_PLATE:
      return getRealisticSwitchPlateCanvas();
    case TileIndex.BULB_GLASS:
      return getRealisticBulbGlassCanvas();
    default:
      return null;
  }
}

export function createVoxelAtlasTexture(scene: Scene, lowMem = false): DynamicTexture {
  const atlasSize = lowMem ? ATLAS_SIZE / 2 : ATLAS_SIZE; // 1024 on mobile/weak GPU, 2048 on desktop
  const cellSize = lowMem ? CELL_SIZE / 2 : CELL_SIZE;
  const innerOffset = lowMem ? INNER_OFFSET / 2 : INNER_OFFSET;
  const innerSize = lowMem ? INNER_SIZE / 2 : INNER_SIZE;
  const pixelScale = innerSize / 16;

  const tex = new DynamicTexture(
    'voxel-atlas',
    { width: atlasSize, height: atlasSize },
    scene,
    !lowMem,
    lowMem ? Texture.BILINEAR_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE
  );
  tex.hasAlpha = true;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = lowMem ? 1 : 4;

  const ctx = tex.getContext() as CanvasRenderingContext2D;
  if ('imageSmoothingEnabled' in ctx) {
    ctx.imageSmoothingEnabled = false;
  }
  ctx.clearRect(0, 0, atlasSize, atlasSize);

  const allTileIndices = Object.values(TileIndex);
  for (const tileIdx of allTileIndices) {
    const col = tileIdx % ATLAS_GRID;
    const row = Math.floor(tileIdx / ATLAS_GRID);
    const cellX = col * cellSize;
    const cellY = row * cellSize;

    const hdCanvas = getHdTileCanvas(tileIdx);
    if (hdCanvas) {
      if (lowMem) {
        const ix = cellX + innerOffset;
        const iy = cellY + innerOffset;
        ctx.drawImage(hdCanvas, 0, 0, INNER_SIZE, INNER_SIZE, ix, iy, innerSize, innerSize);
        ctx.drawImage(hdCanvas, 0, 0, INNER_SIZE, 1, ix, cellY, innerSize, innerOffset);
        ctx.drawImage(hdCanvas, 0, INNER_SIZE - 1, INNER_SIZE, 1, ix, iy + innerSize, innerSize, innerOffset);
        ctx.drawImage(hdCanvas, 0, 0, 1, INNER_SIZE, cellX, iy, innerOffset, innerSize);
        ctx.drawImage(hdCanvas, INNER_SIZE - 1, 0, 1, INNER_SIZE, ix + innerSize, iy, innerOffset, innerSize);
        ctx.drawImage(hdCanvas, 0, 0, 1, 1, cellX, cellY, innerOffset, innerOffset);
        ctx.drawImage(hdCanvas, INNER_SIZE - 1, 0, 1, 1, ix + innerSize, cellY, innerOffset, innerOffset);
        ctx.drawImage(hdCanvas, 0, INNER_SIZE - 1, 1, 1, cellX, iy + innerSize, innerOffset, innerOffset);
        ctx.drawImage(hdCanvas, INNER_SIZE - 1, INNER_SIZE - 1, 1, 1, ix + innerSize, iy + innerSize, innerOffset, innerOffset);
      } else {
        drawHdTileToAtlas(ctx, hdCanvas, cellX, cellY);
      }
      continue;
    }

    const pixels = getTilePixels(tileIdx);

    // Draw inner 16x16 + clamp outer edge padding to eliminate mip/bleed seams
    for (let py = 0; py < 16; py++) {
      for (let px = 0; px < 16; px++) {
        ctx.fillStyle = pixels[py][px];
        ctx.fillRect(
          cellX + innerOffset + px * pixelScale,
          cellY + innerOffset + py * pixelScale,
          pixelScale,
          pixelScale
        );
      }
    }

    // Top & bottom edge padding
    for (let px = 0; px < 16; px++) {
      ctx.fillStyle = pixels[0][px];
      ctx.fillRect(cellX + innerOffset + px * pixelScale, cellY, pixelScale, innerOffset);
      ctx.fillStyle = pixels[15][px];
      ctx.fillRect(cellX + innerOffset + px * pixelScale, cellY + innerOffset + innerSize, pixelScale, innerOffset);
    }

    // Left & right edge padding
    for (let py = 0; py < 16; py++) {
      ctx.fillStyle = pixels[py][0];
      ctx.fillRect(cellX, cellY + innerOffset + py * pixelScale, innerOffset, pixelScale);
      ctx.fillStyle = pixels[py][15];
      ctx.fillRect(cellX + innerOffset + innerSize, cellY + innerOffset + py * pixelScale, innerOffset, pixelScale);
    }

    // 4 corners padding
    ctx.fillStyle = pixels[0][0];
    ctx.fillRect(cellX, cellY, innerOffset, innerOffset);
    ctx.fillStyle = pixels[0][15];
    ctx.fillRect(cellX + innerOffset + innerSize, cellY, innerOffset, innerOffset);
    ctx.fillStyle = pixels[15][0];
    ctx.fillRect(cellX, cellY + innerOffset + innerSize, innerOffset, innerOffset);
    ctx.fillStyle = pixels[15][15];
    ctx.fillRect(cellX + innerOffset + innerSize, cellY + innerOffset + innerSize, innerOffset, innerOffset);
  }

  tex.update(true);
  return tex;
}

const previewUrlCache = new Map<BlockIdType, string>();

/**
 * Renders a crisp 2D isometric cube preview data URL for the hotbar and catalog UI.
 */
export function getBlockPreviewUrl(blockId: BlockIdType): string {
  if (blockId === BlockId.AIR) return '';
  const cached = previewUrlCache.get(blockId);
  if (cached) return cached;

  const def = BLOCKS[blockId];
  if (!def || typeof document === 'undefined') return '';

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Dedicated realistic 2D icons for special architectural items & tools
  if (blockId === BlockId.CHISEL) {
    ctx.imageSmoothingEnabled = false;
    // Wooden handle (bottom-left) + brass collar + angled steel chisel blade (top-right)
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(-Math.PI / 4);
    // Oak handle
    ctx.fillStyle = '#78441c';
    ctx.fillRect(-24, -5, 22, 10);
    ctx.fillStyle = '#a86734';
    ctx.fillRect(-22, -4, 18, 6);
    // Brass ferrule
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-2, -6, 6, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-1, -5, 4, 8);
    // Steel shaft & beveled tip
    ctx.fillStyle = '#64748b';
    ctx.fillRect(4, -4, 16, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(4, -3, 16, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(20, -6);
    ctx.lineTo(27, -2);
    ctx.lineTo(27, 2);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.TROWEL) {
    // Realistic Mason's Trowel (Colher de Pedreiro)
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(-Math.PI / 4);
    // Wooden handle
    ctx.fillStyle = '#783f1a';
    ctx.beginPath();
    ctx.roundRect(-26, -5, 17, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#b46936';
    ctx.fillRect(-24, -3.5, 13, 4);
    // Brass ferrule
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-9, -4.5, 4, 9);
    // Curved steel shank
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-5, -2, 8, 4);
    // Flat pointed trowel steel blade
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.lineTo(26, 0);
    ctx.lineTo(2, 13);
    ctx.lineTo(-1, 6);
    ctx.lineTo(-1, -6);
    ctx.closePath();
    ctx.fill();
    // Blade specular highlight
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(3, -10);
    ctx.lineTo(22, 0);
    ctx.lineTo(3, 1);
    ctx.closePath();
    ctx.fill();
    // Edge shadow
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.PAINT_ROLLER) {
    // Realistic Paint Roller (Rolo de Pintura)
    ctx.save();
    ctx.translate(32, 32);
    ctx.rotate(-Math.PI / 4);
    // Ergonomic grip handle
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.roundRect(-26, -4.5, 18, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(-24, -3, 14, 3.5);
    // Chrome wire frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(4, 0);
    ctx.lineTo(4, -12);
    ctx.lineTo(14, -12);
    ctx.stroke();
    // Plush paint roller cylinder
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(8, -16, 14, 32, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, -14, 5, 28);
    // End caps
    ctx.fillStyle = '#475569';
    ctx.fillRect(9, -17, 12, 3);
    ctx.fillRect(9, 14, 12, 3);
    ctx.restore();
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.DOOR_WOOD || blockId === BlockId.DOOR_MODERN) {
    const isModern = blockId === BlockId.DOOR_MODERN;
    // Frame
    ctx.fillStyle = isModern ? '#1e293b' : '#4a2b13';
    ctx.fillRect(16, 5, 32, 54);
    // Door leaf
    ctx.fillStyle = isModern ? '#334155' : '#8e5a2c';
    ctx.fillRect(19, 8, 26, 49);
    // Upper window pane
    ctx.fillStyle = isModern ? '#bae6fd' : '#93c5fd';
    ctx.fillRect(23, 12, 18, 17);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(25, 14, 5, 5);
    // Lower inset panel
    ctx.fillStyle = isModern ? '#1e293b' : '#6f421d';
    ctx.fillRect(23, 35, 18, 18);
    // Metallic handle
    ctx.fillStyle = isModern ? '#e2e8f0' : '#facc15';
    ctx.fillRect(39, 30, 5, 3);
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.DOOR_WHITE) {
    // Matching pale ice-blue casing (batente) with subtle bevel edge
    ctx.fillStyle = '#9bb5c1';
    ctx.fillRect(15, 5, 34, 54);
    ctx.fillStyle = '#b2cdd8';
    ctx.fillRect(16, 6, 32, 53);
    // Subtle dark reveal gap around leaf
    ctx.fillStyle = '#6f8994';
    ctx.fillRect(19, 8, 26, 51);
    // Smooth flat pale ice-blue door leaf (no glass, no panels)
    ctx.fillStyle = '#b2cdd8';
    ctx.fillRect(20, 9, 24, 50);
    // Very subtle satin sheen gradient
    ctx.fillStyle = 'rgba(220,240,248,0.45)';
    ctx.fillRect(20, 9, 7, 50);
    // Dark graphite vertical escutcheon plate
    ctx.fillStyle = '#1f242b';
    ctx.fillRect(39, 29, 2.5, 11);
    // Upper lever handle
    ctx.fillRect(35, 32, 6, 2.2);
    // Lower keyhole / privacy thumb-turn
    ctx.fillRect(36.5, 36.5, 4.5, 1.8);
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.DOOR_VENEZIANA) {
    // Full outer pale greenish-blue frame matching the other door with left & right veneziana sidelights
    ctx.fillStyle = '#8faab6';
    ctx.fillRect(4, 3, 56, 58);
    ctx.fillStyle = '#b2cdd8';
    ctx.fillRect(5, 4, 54, 56);

    // Draw slim louvered sidelights so the main door leaf looks wider & bigger
    const drawSide = (sx: number) => {
      // Upper louver vent
      ctx.fillStyle = '#6f8994';
      ctx.fillRect(sx, 7, 7, 13);
      ctx.fillStyle = '#b8d2dd';
      for (let ly = 8; ly < 20; ly += 2) ctx.fillRect(sx + 0.5, ly, 6, 1);
      // Middle flat panel
      ctx.fillStyle = '#99b4c0';
      ctx.fillRect(sx, 22, 7, 10);
      ctx.fillStyle = '#bcd5df';
      ctx.fillRect(sx + 1, 23, 5, 8);
      // Lower louver vent
      ctx.fillStyle = '#6f8994';
      ctx.fillRect(sx, 34, 7, 15);
      ctx.fillStyle = '#b8d2dd';
      for (let ly = 35; ly < 49; ly += 2) ctx.fillRect(sx + 0.5, ly, 6, 1);
      // Bottom solid panel
      ctx.fillStyle = '#99b4c0';
      ctx.fillRect(sx, 51, 7, 6);
      ctx.fillStyle = '#bcd5df';
      ctx.fillRect(sx + 1, 52, 5, 4);
    };
    drawSide(7);
    drawSide(50);

    // Door leaf reveal shadow
    ctx.fillStyle = '#718b96';
    ctx.fillRect(15.5, 5.5, 33, 54);
    // Larger main door leaf in matching pale greenish-blue
    ctx.fillStyle = '#b2cdd8';
    ctx.fillRect(16, 6, 32, 53);

    // Top 3 recessed vertical almofadas
    for (let i = 0; i < 3; i++) {
      const px = 18.5 + i * 9.5;
      ctx.fillStyle = '#92adb8';
      ctx.fillRect(px, 8.5, 7.5, 17);
      ctx.fillStyle = '#abc7d3';
      ctx.fillRect(px + 1, 9.5, 5.5, 15);
    }
    // Raised center hinged postigo shutter window
    ctx.fillStyle = '#5c7580';
    ctx.fillRect(28.5, 9, 8.2, 16.5);
    ctx.fillStyle = '#bed7e1';
    ctx.fillRect(27.8, 8.5, 8, 16);
    ctx.fillStyle = '#93aeb9';
    ctx.fillRect(29.2, 10, 5.2, 13);
    ctx.fillStyle = '#b2cdd8';
    ctx.fillRect(29.9, 10.7, 3.8, 11.6);
    // Postigo tiny silver hinges & latch
    ctx.fillStyle = '#b4bac0';
    ctx.fillRect(27.5, 11, 1, 2);
    ctx.fillRect(27.5, 20, 1, 2);
    ctx.fillRect(35, 16.5, 2, 1);

    // Wide middle recessed horizontal panel band
    ctx.fillStyle = '#92adb8';
    ctx.fillRect(18.5, 28, 27, 8);
    ctx.fillStyle = '#acc7d3';
    ctx.fillRect(19.5, 29, 25, 6);

    // Bottom 3 tall recessed vertical almofadas
    for (let i = 0; i < 3; i++) {
      const px = 18.5 + i * 9.5;
      ctx.fillStyle = '#92adb8';
      ctx.fillRect(px, 39, 7.5, 17.5);
      ctx.fillStyle = '#abc7d3';
      ctx.fillRect(px + 1, 40, 5.5, 15.5);
    }

    // Ornate silver escutcheon lock plate + lever + keyhole
    ctx.fillStyle = '#8b9299';
    ctx.fillRect(43.5, 28.5, 3, 9.5);
    ctx.fillStyle = '#cbd0d5';
    ctx.fillRect(43.9, 29.5, 2.2, 7.5);
    ctx.fillStyle = '#62686f';
    ctx.fillRect(41.5, 31.2, 4, 1.5);
    ctx.fillRect(44.7, 34.5, 1, 1.8);

    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.WINDOW_FRAME) {
    // Outer sash
    ctx.fillStyle = '#4a3120';
    ctx.fillRect(10, 10, 44, 44);
    ctx.fillStyle = '#734f35';
    ctx.fillRect(13, 13, 38, 38);
    // Glass pane
    ctx.fillStyle = 'rgba(147, 217, 250, 0.55)';
    ctx.fillRect(16, 16, 32, 32);
    // Mullion crossbars
    ctx.fillStyle = '#5c3d28';
    ctx.fillRect(30, 15, 4, 34);
    ctx.fillRect(15, 30, 34, 4);
    // Sill
    ctx.fillStyle = '#8b6142';
    ctx.fillRect(7, 50, 50, 6);
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.WHITE_CERAMIC) {
    // 2.5D preview of white ceramic floor tiles with visible grout lines + wall baseboard (rodapé)
    ctx.fillStyle = '#9ea6b0';
    ctx.beginPath();
    ctx.moveTo(32, 22);
    ctx.lineTo(58, 36);
    ctx.lineTo(32, 52);
    ctx.lineTo(6, 36);
    ctx.closePath();
    ctx.fill();

    // Grout side edge thickness
    ctx.fillStyle = '#828a94';
    ctx.beginPath();
    ctx.moveTo(6, 36);
    ctx.lineTo(32, 52);
    ctx.lineTo(32, 56);
    ctx.lineTo(6, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6c747e';
    ctx.beginPath();
    ctx.moveTo(58, 36);
    ctx.lineTo(32, 52);
    ctx.lineTo(32, 56);
    ctx.lineTo(58, 40);
    ctx.closePath();
    ctx.fill();

    // 4 glossy white ceramic tiles separated by crisp gray grout lines
    const drawQuad = (pts: [number, number][], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };
    drawQuad([[32, 24], [43, 30], [32, 36], [21, 30]], '#ffffff');
    drawQuad([[19, 31], [30, 37], [19, 43], [9, 36]], '#f8fafc');
    drawQuad([[45, 31], [55, 36], [45, 43], [34, 37]], '#f1f5f9');
    drawQuad([[32, 38], [43, 44], [32, 50], [21, 44]], '#ffffff');

    // Raised rectangular wall baseboard (rodapé) along the back-left edge with center grout seam
    drawQuad([[8, 26], [19, 19], [19, 28], [8, 35]], '#e2e8f0');
    drawQuad([[21, 18], [32, 11], [32, 20], [21, 27]], '#f8fafc');
    // Grout cap behind baseboard
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 26);
    ctx.lineTo(32, 11);
    ctx.stroke();

    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.DIAGONAL_CERAMIC) {
    // 2.5D 3/4 preview matching diagonal marbled ceramic tiles ("quadrado de ponta em pé") + dark grout + 3-piece rodapé
    const drawPoly = (pts: [number, number][], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    // Dark charcoal mortar bed & front thickness edge
    drawPoly([[12, 23], [52, 23], [58, 52], [6, 52]], '#353c47');
    drawPoly([[6, 52], [58, 52], [58, 56], [6, 56]], '#272c35');

    // Segmented rectangular marbled rodapé along the back wall (3 pieces with dark mortar backing)
    drawPoly([[12, 12], [52, 12], [52, 23], [12, 23]], '#3b424d');
    drawPoly([[13, 14], [24, 14], [24, 22], [13, 22]], '#edeef0');
    drawPoly([[26, 14], [38, 14], [38, 22], [26, 22]], '#e5e7eb');
    drawPoly([[40, 14], [51, 14], [51, 22], [40, 22]], '#f3f4f6');

    // Clip to floor slab surface and draw rotated standing-on-tip marbled diamonds (♦)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(12.5, 23.5);
    ctx.lineTo(51.5, 23.5);
    ctx.lineTo(57.2, 51.2);
    ctx.lineTo(6.8, 51.2);
    ctx.closePath();
    ctx.clip();

    // Diamond grid rotated 45 deg
    const diamonds: Array<{ cx: number; cy: number; rx: number; ry: number; col: string }> = [
      { cx: 18, cy: 26, rx: 10.2, ry: 7.4, col: '#eceef1' },
      { cx: 40, cy: 26, rx: 10.2, ry: 7.4, col: '#f5f6f8' },
      { cx: 62, cy: 26, rx: 10.2, ry: 7.4, col: '#e6e9ed' },
      { cx: 7, cy: 35, rx: 10.8, ry: 7.8, col: '#e9ecef' },
      { cx: 29, cy: 35, rx: 10.8, ry: 7.8, col: '#f7f8fa' },
      { cx: 51, cy: 35, rx: 10.8, ry: 7.8, col: '#eceff2' },
      { cx: 18, cy: 44.5, rx: 11.4, ry: 8.2, col: '#f3f4f6' },
      { cx: 40, cy: 44.5, rx: 11.4, ry: 8.2, col: '#eaedf1' },
      { cx: 62, cy: 44.5, rx: 11.4, ry: 8.2, col: '#f6f7f9' },
      { cx: 7, cy: 54, rx: 12.0, ry: 8.6, col: '#eff1f4' },
      { cx: 29, cy: 54, rx: 12.0, ry: 8.6, col: '#e7eaee' },
      { cx: 51, cy: 54, rx: 12.0, ry: 8.6, col: '#f4f5f7' },
    ];
    for (const d of diamonds) {
      drawPoly(
        [
          [d.cx, d.cy - d.ry],
          [d.cx + d.rx, d.cy],
          [d.cx, d.cy + d.ry],
          [d.cx - d.rx, d.cy],
        ],
        d.col
      );
    }

    // Subtle smoky marble mineral veins across diamonds
    ctx.strokeStyle = 'rgba(100, 112, 128, 0.36)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(23, 33);
    ctx.lineTo(28, 36);
    ctx.lineTo(35, 34);
    ctx.moveTo(13, 43);
    ctx.lineTo(19, 46);
    ctx.lineTo(24, 42);
    ctx.moveTo(45, 35);
    ctx.lineTo(52, 37);
    ctx.moveTo(35, 45);
    ctx.lineTo(42, 47);
    ctx.stroke();

    ctx.restore();

    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.ASPHALT) {
    // 2.5D curved asphalt carpet slab with white shoulder edges and curved yellow center dashes
    ctx.fillStyle = '#1f2329';
    ctx.beginPath();
    ctx.moveTo(6, 48);
    ctx.lineTo(58, 48);
    ctx.lineTo(58, 54);
    ctx.lineTo(6, 54);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2d333c';
    ctx.beginPath();
    ctx.moveTo(14, 16);
    ctx.quadraticCurveTo(48, 18, 56, 48);
    ctx.lineTo(8, 48);
    ctx.quadraticCurveTo(10, 30, 14, 16);
    ctx.closePath();
    ctx.fill();

    // Outer white shoulder curve
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 47);
    ctx.quadraticCurveTo(14, 29, 18, 18);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(52, 47);
    ctx.quadraticCurveTo(44, 22, 22, 17);
    ctx.stroke();

    // Dashed curved yellow centerline
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(32, 47);
    ctx.quadraticCurveTo(30, 29, 20, 18);
    ctx.stroke();
    ctx.setLineDash([]);

    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  if (blockId === BlockId.IRON_BARS) {
    // Wrought iron grille icon with vertical spears and horizontal crossbars
    ctx.fillStyle = '#1e242c';
    ctx.fillRect(8, 18, 48, 4);
    ctx.fillRect(8, 34, 48, 4);
    ctx.fillRect(8, 49, 48, 4);
    const barXs = [12, 22, 32, 42, 52];
    for (const bx of barXs) {
      ctx.fillStyle = '#2b3440';
      ctx.fillRect(bx - 2, 12, 4, 44);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx - 1, 13, 1.5, 42);
      // Spear finial
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(bx, 6);
      ctx.lineTo(bx + 3.5, 13);
      ctx.lineTo(bx - 3.5, 13);
      ctx.closePath();
      ctx.fill();
    }
    const url = canvas.toDataURL();
    previewUrlCache.set(blockId, url);
    return url;
  }

  const renderTile = (tileIdx: number, shade: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    const hdTile = getHdTileCanvas(tileIdx);

    const tileDim = hdTile ? 48 : 16;
    c.width = tileDim;
    c.height = tileDim;
    const tctx = c.getContext('2d')!;
    if (hdTile) {
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(hdTile, 0, 0, tileDim, tileDim);
    } else {
      const grid = getTilePixels(tileIdx);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          tctx.fillStyle = grid[y][x];
          tctx.fillRect(x, y, 1, 1);
        }
      }
    }
    if (shade < 1) {
      tctx.globalCompositeOperation = 'source-atop';
      tctx.fillStyle = `rgba(0, 0, 0, ${1 - shade})`;
      tctx.fillRect(0, 0, tileDim, tileDim);
    }
    return c;
  };

  const topTile = renderTile(def.faces.top, 1);
  const leftTile = renderTile(def.faces.front ?? def.faces.side, 0.88);
  const rightTile = renderTile(def.faces.side, 0.68);

  const hasHdFace = topTile.width > 16 || leftTile.width > 16 || rightTile.width > 16;
  ctx.imageSmoothingEnabled = hasHdFace;

  // Isometric diamond/cube projection in 64x64
  const cx = 32;
  const topY = 6;
  const w = 24; // half width
  const h = 13; // isometric quarter height
  const height = 27;

  // Top face
  const topDim = topTile.width;
  ctx.save();
  ctx.translate(cx, topY);
  ctx.transform(w / topDim, h / topDim, -w / topDim, h / topDim, 0, 0);
  ctx.drawImage(topTile, 0, 0);
  ctx.restore();

  // Left face
  const leftDim = leftTile.width;
  ctx.save();
  ctx.translate(cx - w, topY + h);
  ctx.transform(w / leftDim, h / leftDim, 0, height / leftDim, 0, 0);
  ctx.drawImage(leftTile, 0, 0);
  ctx.restore();

  // Right face
  const rightDim = rightTile.width;
  ctx.save();
  ctx.translate(cx, topY + h * 2);
  ctx.transform(w / rightDim, -h / rightDim, 0, height / rightDim, 0, 0);
  ctx.drawImage(rightTile, 0, 0);
  ctx.restore();

  const url = canvas.toDataURL();
  previewUrlCache.set(blockId, url);
  return url;
}

/**
 * Creates 5 progressive pixel-art crack overlay textures (Minecraft destroy_stage style).
 */
export function createCrackTextures(scene: Scene): DynamicTexture[] {
  const crackBranches: [number, number][][] = [
    // Stage 0: small center fissure
    [[7, 7], [8, 7], [7, 8], [8, 8], [6, 8], [9, 6]],
    // Stage 1: short diagonals
    [[6, 6], [5, 5], [9, 7], [10, 6], [7, 9], [6, 10], [8, 9]],
    // Stage 2: branching cracks
    [[5, 6], [4, 4], [3, 4], [10, 5], [11, 4], [12, 4], [6, 11], [5, 12], [9, 10], [10, 11]],
    // Stage 3: deep fractures
    [[3, 3], [2, 2], [4, 6], [3, 8], [2, 9], [11, 7], [13, 6], [14, 7], [11, 12], [12, 13], [4, 13], [3, 14]],
    // Stage 4: heavy shatter web
    [[1, 1], [1, 2], [13, 2], [14, 1], [1, 10], [0, 11], [14, 11], [15, 12], [7, 3], [8, 2], [8, 13], [7, 14], [9, 14]],
  ];

  const textures: DynamicTexture[] = [];
  for (let stage = 0; stage < 5; stage++) {
    const tex = new DynamicTexture(
      `crack-stage-${stage}`,
      { width: 32, height: 32 },
      scene,
      false,
      Texture.NEAREST_SAMPLINGMODE
    );
    tex.hasAlpha = true;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 32, 32);

    for (let s = 0; s <= stage; s++) {
      ctx.fillStyle = s === stage ? 'rgba(10, 12, 16, 0.72)' : 'rgba(10, 12, 16, 0.85)';
      for (const [px, py] of crackBranches[s]) {
        ctx.fillRect(px * 2, py * 2, 2, 2);
      }
    }

    tex.update(true);
    textures.push(tex);
  }
  return textures;
}

