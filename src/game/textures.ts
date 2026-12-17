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
  }

  return g;
}

const tileCache = new Map<number, PixelGrid>();
let realisticBricksCanvas: HTMLCanvasElement | null = null;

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

export function createVoxelAtlasTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture(
    'voxel-atlas',
    { width: ATLAS_SIZE, height: ATLAS_SIZE },
    scene,
    false,
    Texture.NEAREST_SAMPLINGMODE
  );
  tex.hasAlpha = true;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;

  const ctx = tex.getContext();
  if ('imageSmoothingEnabled' in ctx) {
    (ctx as CanvasRenderingContext2D).imageSmoothingEnabled = false;
  }
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const bricksCanvas = getRealisticBricksCanvas();

  const allTileIndices = Object.values(TileIndex);
  for (const tileIdx of allTileIndices) {
    const col = tileIdx % ATLAS_GRID;
    const row = Math.floor(tileIdx / ATLAS_GRID);
    const cellX = col * CELL_SIZE;
    const cellY = row * CELL_SIZE;

    if (tileIdx === TileIndex.BRICKS && bricksCanvas) {
      // Draw photorealistic 192x192 seamless ceramic bricks + 32px clamp edge padding
      const ix = cellX + INNER_OFFSET;
      const iy = cellY + INNER_OFFSET;
      ctx.drawImage(bricksCanvas, ix, iy, INNER_SIZE, INNER_SIZE);

      // Top & bottom edge strips
      ctx.drawImage(bricksCanvas, 0, 0, INNER_SIZE, 1, ix, cellY, INNER_SIZE, INNER_OFFSET);
      ctx.drawImage(bricksCanvas, 0, INNER_SIZE - 1, INNER_SIZE, 1, ix, iy + INNER_SIZE, INNER_SIZE, INNER_OFFSET);
      // Left & right edge strips
      ctx.drawImage(bricksCanvas, 0, 0, 1, INNER_SIZE, cellX, iy, INNER_OFFSET, INNER_SIZE);
      ctx.drawImage(bricksCanvas, INNER_SIZE - 1, 0, 1, INNER_SIZE, ix + INNER_SIZE, iy, INNER_OFFSET, INNER_SIZE);
      // 4 corners
      ctx.drawImage(bricksCanvas, 0, 0, 1, 1, cellX, cellY, INNER_OFFSET, INNER_OFFSET);
      ctx.drawImage(bricksCanvas, INNER_SIZE - 1, 0, 1, 1, ix + INNER_SIZE, cellY, INNER_OFFSET, INNER_OFFSET);
      ctx.drawImage(bricksCanvas, 0, INNER_SIZE - 1, 1, 1, cellX, iy + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
      ctx.drawImage(bricksCanvas, INNER_SIZE - 1, INNER_SIZE - 1, 1, 1, ix + INNER_SIZE, iy + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
      continue;
    }

    const pixels = getTilePixels(tileIdx);

    // Draw inner 16x16 at 12x scale (192x192) + clamp 32px outer edge padding to eliminate mip/bleed seams
    for (let py = 0; py < 16; py++) {
      for (let px = 0; px < 16; px++) {
        ctx.fillStyle = pixels[py][px];
        ctx.fillRect(
          cellX + INNER_OFFSET + px * PIXEL_SCALE,
          cellY + INNER_OFFSET + py * PIXEL_SCALE,
          PIXEL_SCALE,
          PIXEL_SCALE
        );
      }
    }

    // Top & bottom edge padding
    for (let px = 0; px < 16; px++) {
      ctx.fillStyle = pixels[0][px];
      ctx.fillRect(cellX + INNER_OFFSET + px * PIXEL_SCALE, cellY, PIXEL_SCALE, INNER_OFFSET);
      ctx.fillStyle = pixels[15][px];
      ctx.fillRect(cellX + INNER_OFFSET + px * PIXEL_SCALE, cellY + INNER_OFFSET + INNER_SIZE, PIXEL_SCALE, INNER_OFFSET);
    }

    // Left & right edge padding
    for (let py = 0; py < 16; py++) {
      ctx.fillStyle = pixels[py][0];
      ctx.fillRect(cellX, cellY + INNER_OFFSET + py * PIXEL_SCALE, INNER_OFFSET, PIXEL_SCALE);
      ctx.fillStyle = pixels[py][15];
      ctx.fillRect(cellX + INNER_OFFSET + INNER_SIZE, cellY + INNER_OFFSET + py * PIXEL_SCALE, INNER_OFFSET, PIXEL_SCALE);
    }

    // 4 corners padding
    ctx.fillStyle = pixels[0][0];
    ctx.fillRect(cellX, cellY, INNER_OFFSET, INNER_OFFSET);
    ctx.fillStyle = pixels[0][15];
    ctx.fillRect(cellX + INNER_OFFSET + INNER_SIZE, cellY, INNER_OFFSET, INNER_OFFSET);
    ctx.fillStyle = pixels[15][0];
    ctx.fillRect(cellX, cellY + INNER_OFFSET + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
    ctx.fillStyle = pixels[15][15];
    ctx.fillRect(cellX + INNER_OFFSET + INNER_SIZE, cellY + INNER_OFFSET + INNER_SIZE, INNER_OFFSET, INNER_OFFSET);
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

  const renderTile = (tileIdx: number, shade: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    const hdBricks = tileIdx === TileIndex.BRICKS ? getRealisticBricksCanvas() : null;
    const tileDim = hdBricks ? 48 : 16;
    c.width = tileDim;
    c.height = tileDim;
    const tctx = c.getContext('2d')!;
    if (hdBricks) {
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(hdBricks, 0, 0, tileDim, tileDim);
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

