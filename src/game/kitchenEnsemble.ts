import {
  Color3,
  Mesh,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';

export const RED_KITCHEN_SET_ID = 'red_kitchen_set';

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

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

export interface KitchenPartRig {
  key: string;
  label: string;
  kind: 'hingeY' | 'hingeX' | 'slideZ';
  pivot: TransformNode;
  mesh: Mesh;
  closedValue: number;
  openValue: number;
  open: boolean;
  progress: number;
  soundType: 'fridge' | 'cabinet' | 'drawer';
}

export interface KitchenInteractiveHandle {
  parts: Map<string, KitchenPartRig>;
  fridgeLight: PointLight;
  dispose: () => void;
}

// Palette matching the user's real kitchen photo
const RED_DOOR = '#b23644';
const RED_TRIM = '#982c38';
const TAUPE = '#8e847b';
const TAUPE_DARK = '#6d645d';
const TAUPE_LIGHT = '#b4aaa0';
const BACKSPLASH = '#d4cabd';
const GRANITE = '#241d1c';
const CHROME = '#cfd4da';
const INTERIOR_CAB = '#ece7e1';
const FRIDGE_WHITE = '#f1f4f8';
const FRIDGE_SIDE = '#e4e8ee';
const FRIDGE_HANDLE = '#34383d';
const FRIDGE_INSIDE = '#e7f4fb';
const FREEZER_INSIDE = '#dff0fa';
const GLASS_TINT = '#c9d7dc';
const BLACK_APP = '#1e2024';
const DARK_GRAY_APP = '#373b40';

/**
 * Exact dimensions of the complete kitchen + fridge ensemble:
 *   Width:  5.00m (EXACTLY 5 voxel blocks wide, x in [-2.50, +2.50])
 *   Height: 2.28m (~0.53m taller than the 1.75m player!)
 *   Depth:  0.68m (z in [-0.34, +0.34], front faces +Z)
 *
 * Layout (Left -> Right looking from front +Z; remember facing +Z, viewer's left is +X and right is -X!
 * Wait: let's match the photo from a viewer STANDING IN FRONT looking at the cabinet:
 * Looking at +Z front from z=+3 looking toward z=0: viewer's LEFT is +X, viewer's RIGHT is -X!
 * OR easier: build in standard photo X where viewer stands at z=+3 looking toward -Z:
 *   At z=+3 looking toward (0,0,0), right-handed Babylon.js (+Y up):
 *   forward = (0,0,-1), right = forward × up = (-1,0,0)!
 *   In left-handed Babylon.js (+Y up, left-handed default):
 *   forward = (0,0,-1), left = (+1,0,0)? Actually let's check:
 *   Camera at (0, 1, 3) looking at (0, 1, 0): X=+1 is to the viewer's LEFT, X=-1 is to the viewer's RIGHT in left-handed!
 *   So to match the photo when standing in front looking at the cabinet:
 *     LEFT in photo (+X side): Tall Red Pantry Tower   x in [+1.45, +2.50] (1.05m)
 *     MIDDLE in photo:         Red Cabinet + Counter   x in [-1.25, +1.45] (2.70m)
 *     RIGHT in photo (-X side): White Duplex Fridge    x in [-2.50, -1.25] (1.25m)
 */
const D_BACK = -0.34;
const D_FRONT_DEEP = 0.31; // main base & pantry & fridge front before doors
const D_FRONT_UPPER = 0.04; // upper cabinet front before doors (0.38m deep)

function addPantryAndCabinetCarcass(b: BoxBuilder): void {
  // === 1. LEFT TALL RED PANTRY TOWER (x: +1.45 .. +2.50, w: 1.05m, h: 2.28m) ===
  const px0 = 1.45;
  const px1 = 2.5;
  const pw = px1 - px0;
  const pcx = (px0 + px1) * 0.5;
  // Base plinth (rodapé)
  b.addBox(pcx, 0.04, -0.02, pw, 0.08, 0.62, TAUPE_DARK);
  // Outer walls + back + top
  b.addBox(px1 - 0.02, 1.18, -0.015, 0.04, 2.2, 0.65, TAUPE); // left outer panel
  b.addBox(px0 + 0.02, 1.18, -0.015, 0.04, 2.2, 0.65, TAUPE); // divider wall
  b.addBox(pcx, 1.18, D_BACK + 0.015, pw, 2.2, 0.03, INTERIOR_CAB); // back
  b.addBox(pcx, 2.26, -0.015, pw, 0.04, 0.65, TAUPE); // top trim
  b.addBox(pcx, 0.1, -0.015, pw - 0.04, 0.04, 0.64, INTERIOR_CAB); // bottom floor
  b.addBox(pcx, 0.86, -0.015, pw - 0.04, 0.04, 0.64, TAUPE); // divider between lower & upper pantry
  // Upper pantry interior shelves & food items
  b.addBox(pcx, 1.25, -0.04, pw - 0.08, 0.03, 0.56, INTERIOR_CAB);
  b.addBox(pcx, 1.62, -0.04, pw - 0.08, 0.03, 0.56, INTERIOR_CAB);
  b.addBox(pcx, 1.96, -0.04, pw - 0.08, 0.03, 0.56, INTERIOR_CAB);
  // Items inside upper pantry
  b.addBox(pcx + 0.22, 1.36, -0.08, 0.16, 0.19, 0.14, '#e5983b'); // cereal box
  b.addBox(pcx - 0.15, 1.34, -0.05, 0.14, 0.15, 0.14, '#4b9cd3'); // blue jar
  b.addBox(pcx + 0.12, 1.72, -0.06, 0.2, 0.16, 0.16, '#f6f2eb'); // white canister
  b.addBox(pcx - 0.2, 1.72, -0.08, 0.14, 0.18, 0.14, '#cf4d4d'); // tomato sauce jar
  b.addBox(pcx, 2.05, -0.05, 0.28, 0.14, 0.2, '#d9cbb8'); // basket
  // Lower pantry shelf & pots
  b.addBox(pcx, 0.48, -0.04, pw - 0.08, 0.03, 0.56, INTERIOR_CAB);
  b.addBox(pcx + 0.16, 0.22, -0.04, 0.24, 0.2, 0.24, '#8d99ae'); // stockpot
  b.addBox(pcx - 0.16, 0.57, -0.02, 0.22, 0.15, 0.22, '#f1f5f9'); // bowl stack

  // === 2. MIDDLE RED KITCHEN CABINET & COUNTER (x: -1.25 .. +1.45, w: 2.70m, h: 2.28m) ===
  const mx0 = -1.25;
  const mx1 = 1.45;
  const mw = mx1 - mx0;
  const mcx = (mx0 + mx1) * 0.5;

  // 2a. Backsplash wall panel + power outlet (tomada)
  b.addBox(mcx, 1.07, D_BACK + 0.015, mw, 0.39, 0.03, BACKSPLASH);
  b.addBox(0.18, 1.08, D_BACK + 0.035, 0.1, 0.14, 0.018, '#f1eee8'); // outlet plate
  b.addBox(0.18, 1.1, D_BACK + 0.046, 0.03, 0.02, 0.008, '#2b2d30'); // upper socket
  b.addBox(0.18, 1.055, D_BACK + 0.046, 0.03, 0.02, 0.008, '#2b2d30'); // lower socket

  // 2b. Upper Wall Cabinet (y: 1.48 .. 2.28, depth back-aligned to z: 0.04)
  const uDepth = D_FRONT_UPPER - D_BACK; // 0.38m
  const uCz = (D_BACK + D_FRONT_UPPER) * 0.5;
  b.addBox(mcx, 2.26, uCz, mw, 0.04, uDepth, TAUPE); // top trim
  b.addBox(mcx, 1.5, uCz, mw, 0.04, uDepth, TAUPE); // bottom floor
  b.addBox(mcx, 1.88, D_BACK + 0.015, mw, 0.76, 0.03, INTERIOR_CAB); // back
  b.addBox(mx1 - 0.02, 1.88, uCz, 0.04, 0.76, uDepth, TAUPE); // left side
  b.addBox(mx0 + 0.02, 1.88, uCz, 0.04, 0.76, uDepth, TAUPE); // right side
  // Vertical divider splitting closed left doors (+1.45 .. -0.35) and open right glass niche (-0.35 .. -1.25)
  b.addBox(-0.35, 1.88, uCz, 0.04, 0.76, uDepth, TAUPE);
  // Shelf inside closed upper doors (+1.45 .. -0.35)
  b.addBox(0.55, 1.88, uCz - 0.01, 1.72, 0.03, uDepth - 0.04, INTERIOR_CAB);
  // Dishes inside closed upper doors
  b.addBox(0.95, 1.61, uCz, 0.24, 0.17, 0.2, '#f8fafc');
  b.addBox(0.55, 1.59, uCz, 0.22, 0.13, 0.22, '#e2e8f0');
  b.addBox(0.15, 1.6, uCz, 0.18, 0.15, 0.18, '#fef3c7');
  b.addBox(0.85, 1.97, uCz, 0.2, 0.14, 0.18, '#cbd5e1');
  b.addBox(0.25, 1.98, uCz, 0.16, 0.16, 0.16, '#93c5fd');

  // Open Right Niche (-1.25 .. -0.35, 2 shelves with clear glass jars & cups!)
  b.addBox(-0.8, 1.88, uCz - 0.01, 0.84, 0.03, uDepth - 0.04, TAUPE);
  // Top open niche glasses/jars
  b.addBox(-0.6, 2.01, uCz + 0.03, 0.12, 0.2, 0.12, GLASS_TINT);
  b.addBox(-0.8, 1.99, uCz + 0.04, 0.11, 0.16, 0.11, '#dce7ec');
  b.addBox(-1.0, 2.02, uCz + 0.02, 0.13, 0.22, 0.13, GLASS_TINT);
  // Bottom open niche mugs/cups
  b.addBox(-0.58, 1.6, uCz + 0.04, 0.09, 0.12, 0.09, '#f8fafc');
  b.addBox(-0.78, 1.6, uCz + 0.04, 0.09, 0.12, 0.09, '#f8fafc');
  b.addBox(-0.98, 1.6, uCz + 0.04, 0.1, 0.13, 0.1, '#f8fafc');

  // 2c. Full-width Open Lower Cup/Goblet Shelf (y: 1.24 .. 1.48)
  b.addBox(mcx, 1.255, uCz - 0.02, mw, 0.03, uDepth - 0.04, TAUPE);
  b.addBox(mx1 - 0.02, 1.37, uCz - 0.02, 0.04, 0.23, uDepth - 0.04, TAUPE);
  b.addBox(mx0 + 0.02, 1.37, uCz - 0.02, 0.04, 0.23, uDepth - 0.04, TAUPE);
  b.addBox(mcx, 1.37, D_BACK + 0.015, mw, 0.23, 0.03, TAUPE_DARK);
  // Cute row of goblets/taças matching the photo
  for (let i = 0; i < 5; i++) {
    const gx = 1.05 - i * 0.52;
    b.addBox(gx, 1.29, uCz + 0.04, 0.06, 0.035, 0.06, GLASS_TINT);
    b.addBox(gx, 1.35, uCz + 0.04, 0.02, 0.08, 0.02, '#e8f1f5');
    b.addBox(gx, 1.41, uCz + 0.04, 0.08, 0.07, 0.08, GLASS_TINT);
  }

  // 2d. Dark Granite Countertop (y: 0.84 .. 0.88, full depth 0.68m)
  b.addBox(mcx, 0.86, 0.0, mw, 0.045, 0.68, GRANITE);

  // 2e. Countertop Appliances matching the photo!
  // Air Fryer (left side: x ≈ +0.96)
  b.addBox(0.96, 1.05, 0.02, 0.28, 0.34, 0.28, BLACK_APP);
  b.addBox(0.96, 1.15, 0.165, 0.18, 0.1, 0.02, CHROME); // silver panel
  b.addBox(0.96, 1.01, 0.18, 0.05, 0.13, 0.04, CHROME); // vertical handle
  b.addBox(0.96, 1.225, 0.01, 0.22, 0.02, 0.22, DARK_GRAY_APP);
  // Sandwich Maker / Grill (front center-left: x ≈ +0.42)
  b.addBox(0.42, 0.935, 0.11, 0.26, 0.1, 0.24, BLACK_APP);
  b.addBox(0.42, 0.99, 0.11, 0.24, 0.02, 0.22, DARK_GRAY_APP);
  b.addBox(0.42, 0.955, 0.235, 0.14, 0.025, 0.025, CHROME);
  // Liquidificador / Blender (center: x ≈ -0.10)
  b.addBox(-0.1, 0.965, 0.08, 0.19, 0.17, 0.19, BLACK_APP);
  b.addBox(-0.1, 0.975, 0.18, 0.07, 0.07, 0.015, CHROME); // iconic bright ring dial
  b.addBox(-0.1, 0.975, 0.19, 0.04, 0.04, 0.01, BLACK_APP);
  b.addBox(-0.1, 1.15, 0.08, 0.15, 0.22, 0.15, '#c8d6db'); // clear jar
  b.addBox(-0.1, 1.27, 0.08, 0.16, 0.03, 0.16, BLACK_APP); // lid
  // Batedeira / Cafeteira with white cloth draped on top (right: x ≈ -0.78)
  b.addBox(-0.78, 1.06, -0.02, 0.34, 0.35, 0.28, BLACK_APP);
  b.addBox(-0.78, 1.18, 0.03, 0.26, 0.18, 0.28, '#f8fafc'); // white draped cloth

  // 2f. Lower Base Cabinet (y: 0.08 .. 0.84, plinth + interior + divider)
  b.addBox(mcx, 0.04, -0.02, mw, 0.08, 0.62, TAUPE_DARK);
  b.addBox(mx1 - 0.02, 0.46, -0.015, 0.04, 0.76, 0.65, TAUPE); // left side
  b.addBox(mx0 + 0.02, 0.46, -0.015, 0.04, 0.76, 0.65, TAUPE); // right side
  b.addBox(-0.35, 0.46, -0.015, 0.04, 0.76, 0.64, TAUPE); // divider between doors & drawers
  b.addBox(mcx, 0.46, D_BACK + 0.015, mw, 0.76, 0.03, INTERIOR_CAB); // back
  b.addBox(mcx, 0.1, -0.015, mw - 0.04, 0.04, 0.64, INTERIOR_CAB); // floor
  // Shelf inside left base doors (+1.45 .. -0.35)
  b.addBox(0.55, 0.46, -0.04, 1.72, 0.03, 0.56, INTERIOR_CAB);
  // Pots & pans inside lower base doors
  b.addBox(0.95, 0.23, -0.02, 0.28, 0.22, 0.28, '#475569');
  b.addBox(0.5, 0.2, 0.02, 0.24, 0.16, 0.24, '#cbd5e1');
  b.addBox(0.1, 0.56, -0.02, 0.22, 0.16, 0.22, '#94a3b8');
  b.addBox(0.8, 0.55, -0.04, 0.26, 0.14, 0.26, '#e2e8f0');
  // Trim rail under drawers
  b.addBox(-0.8, 0.82, 0.29, 0.86, 0.04, 0.04, TAUPE);
  b.addBox(-0.8, 0.47, 0.29, 0.86, 0.03, 0.04, TAUPE_DARK);

  // === 3. RIGHT WHITE DUPLEX REFRIGERATOR + RED BRIDGE CABINET (x: -2.50 .. -1.25, w: 1.25m) ===
  const rx0 = -2.5;
  const rx1 = -1.25;
  const rw = rx1 - rx0;
  const rcx = (rx0 + rx1) * 0.5;

  // 3a. Red Over-Fridge Bridge Cabinet (y: 1.92 .. 2.28, depth 0.52m back-aligned)
  const bDepth = 0.5;
  const bCz = D_BACK + bDepth * 0.5;
  b.addBox(rcx, 2.26, bCz, rw, 0.04, bDepth, TAUPE);
  b.addBox(rcx, 1.94, bCz, rw, 0.04, bDepth, TAUPE);
  b.addBox(rx1 - 0.02, 2.1, bCz, 0.04, 0.34, bDepth, TAUPE);
  b.addBox(rx0 + 0.02, 2.1, bCz, 0.04, 0.34, bDepth, TAUPE);
  b.addBox(rcx, 2.1, D_BACK + 0.015, rw, 0.34, 0.03, INTERIOR_CAB);
  // Subtle box stored inside bridge cabinet
  b.addBox(rcx + 0.2, 2.04, bCz, 0.26, 0.16, 0.24, '#e2c9a6');

  // 3b. White Duplex Refrigerator Body (y: 0.04 .. 1.88, width: 1.14m, centered in alcove)
  const fx0 = -2.44;
  const fx1 = -1.3;
  const fw = fx1 - fx0; // 1.14m
  const fcx = (fx0 + fx1) * 0.5;
  const fDepth = 0.62;
  const fCz = D_BACK + fDepth * 0.5; // back at -0.34, cavity front at +0.28

  // Leveling feet
  b.addBox(fx0 + 0.12, 0.02, fCz + 0.2, 0.1, 0.04, 0.1, '#1e2024');
  b.addBox(fx1 - 0.12, 0.02, fCz + 0.2, 0.1, 0.04, 0.1, '#1e2024');
  b.addBox(fx0 + 0.12, 0.02, fCz - 0.2, 0.1, 0.04, 0.1, '#1e2024');
  b.addBox(fx1 - 0.12, 0.02, fCz - 0.2, 0.1, 0.04, 0.1, '#1e2024');

  // Fridge outer shell (hollow front!)
  b.addBox(fcx, 1.86, fCz, fw, 0.05, fDepth, FRIDGE_WHITE); // top
  b.addBox(fcx, 0.06, fCz, fw, 0.05, fDepth, FRIDGE_WHITE); // bottom
  b.addBox(fx1 - 0.03, 0.96, fCz, 0.06, 1.84, fDepth, FRIDGE_SIDE); // left side
  b.addBox(fx0 + 0.03, 0.96, fCz, 0.06, 1.84, fDepth, FRIDGE_SIDE); // right side
  b.addBox(fcx, 0.96, D_BACK + 0.03, fw, 1.84, 0.06, FRIDGE_INSIDE); // back
  // Split insulated divider between Freezer (top) & Fridge (bottom)
  b.addBox(fcx, 1.24, fCz, fw - 0.04, 0.06, fDepth - 0.02, FRIDGE_WHITE);

  // Freezer Interior (y: 1.27 .. 1.83)
  b.addBox(fcx, 1.55, fCz - 0.05, fw - 0.14, 0.025, fDepth - 0.16, '#b8dcf0'); // icy shelf
  b.addBox(fcx + 0.24, 1.38, fCz - 0.04, 0.28, 0.18, 0.26, '#e0f2fe'); // frozen box
  b.addBox(fcx - 0.18, 1.37, fCz - 0.05, 0.26, 0.15, 0.22, '#93c5fd'); // ice tray / pack
  b.addBox(fcx + 0.1, 1.65, fCz - 0.05, 0.3, 0.15, 0.22, '#f8fafc'); // meat pack

  // Main Fridge Interior (y: 0.09 .. 1.21)
  b.addBox(fcx, 0.92, fCz - 0.04, fw - 0.14, 0.025, fDepth - 0.14, '#cfe6f2'); // top glass shelf
  b.addBox(fcx, 0.62, fCz - 0.04, fw - 0.14, 0.025, fDepth - 0.14, '#cfe6f2'); // mid glass shelf
  b.addBox(fcx, 0.34, fCz - 0.04, fw - 0.14, 0.025, fDepth - 0.14, '#cfe6f2'); // crisper lid
  // Clear veggie crisper drawer at bottom
  b.addBox(fcx, 0.2, fCz - 0.01, fw - 0.16, 0.24, fDepth - 0.16, '#d9f0fa');
  b.addBox(fcx + 0.22, 0.19, fCz + 0.04, 0.18, 0.1, 0.18, '#4ade80'); // lettuce/veggies
  b.addBox(fcx - 0.16, 0.18, fCz + 0.04, 0.16, 0.1, 0.16, '#fb923c'); // carrots/oranges
  // Milk, juice, water, apples & bowls
  b.addBox(fcx + 0.3, 1.06, fCz - 0.04, 0.11, 0.24, 0.11, '#f8fafc'); // milk carton
  b.addBox(fcx + 0.14, 1.05, fCz - 0.04, 0.1, 0.22, 0.1, '#22c55e'); // juice bottle
  b.addBox(fcx - 0.16, 1.02, fCz - 0.06, 0.24, 0.14, 0.2, '#fbbf24'); // cheese/butter dish
  b.addBox(fcx + 0.22, 0.74, fCz - 0.05, 0.22, 0.18, 0.22, '#ef4444'); // pot / red container
  b.addBox(fcx - 0.12, 0.72, fCz - 0.02, 0.14, 0.12, 0.14, '#38bdf8'); // water bottle
  b.addBox(fcx - 0.32, 0.45, fCz - 0.03, 0.12, 0.18, 0.12, '#ec4899'); // yogurt
  b.addBox(fcx + 0.16, 0.45, fCz - 0.02, 0.26, 0.14, 0.22, '#f8fafc'); // egg carton
  // LED light strip on fridge ceiling
  b.addBox(fcx, 1.2, fCz + 0.08, 0.32, 0.02, 0.08, '#ffffff');
}

interface PartSpec {
  key: string;
  label: string;
  kind: 'hingeY' | 'hingeX' | 'slideZ';
  pivotPos: [number, number, number];
  openValue: number;
  soundType: 'fridge' | 'cabinet' | 'drawer';
  build: (b: BoxBuilder) => void;
}

const KITCHEN_PARTS: PartSpec[] = [
  // 1. Pantry Upper Door (left hinge at x=+2.47, swings outward!)
  {
    key: 'pantry_top',
    label: 'Despensa Superior',
    kind: 'hingeY',
    pivotPos: [2.46, 1.56, D_FRONT_DEEP],
    openValue: Math.PI * 0.56,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(-0.49, 0, 0.02, 0.98, 1.36, 0.035, RED_DOOR);
      b.addBox(-0.49, -0.66, 0.036, 0.98, 0.03, 0.008, RED_TRIM);
      b.addBox(-0.49, -0.58, 0.055, 0.24, 0.022, 0.025, CHROME); // horizontal handle
    },
  },
  // 2. Pantry Lower Door (left hinge at x=+2.47)
  {
    key: 'pantry_bot',
    label: 'Despensa Inferior',
    kind: 'hingeY',
    pivotPos: [2.46, 0.46, D_FRONT_DEEP],
    openValue: Math.PI * 0.56,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(-0.49, 0, 0.02, 0.98, 0.72, 0.035, RED_DOOR);
      b.addBox(-0.49, 0.28, 0.055, 0.24, 0.022, 0.025, CHROME);
    },
  },
  // 3. Upper Left Red Cabinet Door (left hinge at x=+1.42)
  {
    key: 'upper_left',
    label: 'Armário Superior Esq.',
    kind: 'hingeY',
    pivotPos: [1.41, 1.88, D_FRONT_UPPER],
    openValue: Math.PI * 0.58,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(-0.43, 0, 0.018, 0.86, 0.72, 0.032, RED_DOOR);
      b.addBox(-0.43, -0.28, 0.05, 0.22, 0.02, 0.022, CHROME);
    },
  },
  // 4. Upper Right Red Cabinet Door (right hinge at x=-0.36)
  {
    key: 'upper_right',
    label: 'Armário Superior Dir.',
    kind: 'hingeY',
    pivotPos: [-0.36, 1.88, D_FRONT_UPPER],
    openValue: -Math.PI * 0.58,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(0.43, 0, 0.018, 0.86, 0.72, 0.032, RED_DOOR);
      b.addBox(0.43, -0.28, 0.05, 0.22, 0.02, 0.022, CHROME);
    },
  },
  // 5. Lower Base Left Door (left hinge at x=+1.41)
  {
    key: 'base_left',
    label: 'Balcão Porta Esq.',
    kind: 'hingeY',
    pivotPos: [1.41, 0.46, D_FRONT_DEEP],
    openValue: Math.PI * 0.58,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(-0.43, 0, 0.02, 0.86, 0.72, 0.034, RED_DOOR);
      b.addBox(-0.43, 0.28, 0.055, 0.22, 0.02, 0.024, CHROME);
    },
  },
  // 6. Lower Base Right Door (right hinge at x=-0.36)
  {
    key: 'base_right',
    label: 'Balcão Porta Dir.',
    kind: 'hingeY',
    pivotPos: [-0.36, 0.46, D_FRONT_DEEP],
    openValue: -Math.PI * 0.58,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(0.43, 0, 0.02, 0.86, 0.72, 0.034, RED_DOOR);
      b.addBox(0.43, 0.28, 0.055, 0.22, 0.02, 0.024, CHROME);
    },
  },
  // 7. Top Sliding Red Drawer (x: -1.21 .. -0.39, y: 0.50 .. 0.80)
  {
    key: 'drawer_top',
    label: 'Gaveta Superior',
    kind: 'slideZ',
    pivotPos: [-0.8, 0.65, D_FRONT_DEEP],
    openValue: 0.36,
    soundType: 'drawer',
    build: (b) => {
      // Front face + handle
      b.addBox(0, 0, 0.02, 0.82, 0.29, 0.034, RED_DOOR);
      b.addBox(0, 0.08, 0.055, 0.22, 0.02, 0.024, CHROME);
      // Drawer box interior extending backward
      b.addBox(0, -0.11, -0.22, 0.74, 0.02, 0.44, INTERIOR_CAB);
      b.addBox(-0.36, -0.02, -0.22, 0.02, 0.2, 0.44, INTERIOR_CAB);
      b.addBox(0.36, -0.02, -0.22, 0.02, 0.2, 0.44, INTERIOR_CAB);
      b.addBox(0, -0.02, -0.43, 0.74, 0.2, 0.02, INTERIOR_CAB);
      // Cute cutlery items inside!
      b.addBox(-0.18, -0.08, -0.18, 0.14, 0.04, 0.26, '#94a3b8');
      b.addBox(0.05, -0.08, -0.16, 0.12, 0.04, 0.24, '#cbd5e1');
      b.addBox(0.22, -0.08, -0.2, 0.1, 0.04, 0.22, '#e2b887');
    },
  },
  // 8. Bottom Deep Sliding Red Drawer (x: -1.21 .. -0.39, y: 0.10 .. 0.46)
  {
    key: 'drawer_bot',
    label: 'Gaveta Inferior',
    kind: 'slideZ',
    pivotPos: [-0.8, 0.28, D_FRONT_DEEP],
    openValue: 0.38,
    soundType: 'drawer',
    build: (b) => {
      b.addBox(0, 0, 0.02, 0.82, 0.34, 0.034, RED_DOOR);
      b.addBox(0, 0.1, 0.055, 0.22, 0.02, 0.024, CHROME);
      // Deeper drawer box
      b.addBox(0, -0.13, -0.22, 0.74, 0.02, 0.44, INTERIOR_CAB);
      b.addBox(-0.36, -0.02, -0.22, 0.02, 0.24, 0.44, INTERIOR_CAB);
      b.addBox(0.36, -0.02, -0.22, 0.02, 0.24, 0.44, INTERIOR_CAB);
      b.addBox(0, -0.02, -0.43, 0.74, 0.24, 0.02, INTERIOR_CAB);
      // Containers / towels
      b.addBox(-0.16, -0.05, -0.2, 0.24, 0.14, 0.24, '#f8fafc');
      b.addBox(0.16, -0.06, -0.2, 0.22, 0.12, 0.22, '#ef4444');
    },
  },
  // 9. Over-Fridge Red Bridge Door (top-hinged lift-up door!)
  {
    key: 'bridge_door',
    label: 'Armário sobre Geladeira',
    kind: 'hingeX',
    pivotPos: [-1.875, 2.25, D_BACK + 0.5],
    openValue: -Math.PI * 0.44,
    soundType: 'cabinet',
    build: (b) => {
      b.addBox(0, -0.15, 0.018, 1.18, 0.29, 0.032, RED_DOOR);
      b.addBox(0, -0.25, 0.045, 0.08, 0.022, 0.022, CHROME);
    },
  },
  // 10. White Duplex FREEZER Door (right hinge at x=-2.43, swings outward!)
  {
    key: 'freezer_door',
    label: 'Freezer',
    kind: 'hingeY',
    pivotPos: [-2.43, 1.56, D_BACK + 0.62],
    openValue: -Math.PI * 0.58,
    soundType: 'fridge',
    build: (b) => {
      b.addBox(0.56, 0, 0.03, 1.12, 0.59, 0.058, FRIDGE_WHITE);
      // Recessed dark gray bottom pocket handle matching the photo!
      b.addBox(0.56, -0.24, 0.062, 0.56, 0.08, 0.018, FRIDGE_HANDLE);
      // Energy efficiency label sticker (on left side of door)
      b.addBox(0.95, 0.12, 0.063, 0.14, 0.2, 0.008, '#d4d8de');
      // Inner door gasket + icy rack
      b.addBox(0.56, 0, -0.015, 1.0, 0.5, 0.025, FREEZER_INSIDE);
      b.addBox(0.56, -0.15, -0.06, 0.92, 0.06, 0.08, '#d4eaf8');
    },
  },
  // 11. White Duplex FRIDGE Main Door (right hinge at x=-2.43, swings outward!)
  {
    key: 'fridge_door',
    label: 'Geladeira',
    kind: 'hingeY',
    pivotPos: [-2.43, 0.65, D_BACK + 0.62],
    openValue: -Math.PI * 0.58,
    soundType: 'fridge',
    build: (b) => {
      b.addBox(0.56, 0, 0.03, 1.12, 1.12, 0.058, FRIDGE_WHITE);
      // Dark recessed upper handle accent band matching the photo
      b.addBox(0.56, 0.5, 0.062, 0.56, 0.08, 0.018, FRIDGE_HANDLE);
      // Inner door gasket & door shelves with bottles!
      b.addBox(0.56, 0, -0.015, 1.0, 1.02, 0.025, FRIDGE_INSIDE);
      b.addBox(0.56, 0.3, -0.06, 0.92, 0.06, 0.09, '#d7ebf5');
      b.addBox(0.56, -0.02, -0.06, 0.92, 0.06, 0.09, '#d7ebf5');
      b.addBox(0.56, -0.34, -0.06, 0.92, 0.06, 0.09, '#d7ebf5');
      // Door condiments/bottles
      b.addBox(0.32, 0.11, -0.07, 0.08, 0.2, 0.06, '#22c55e');
      b.addBox(0.56, 0.09, -0.07, 0.08, 0.16, 0.06, '#f97316');
      b.addBox(0.78, -0.2, -0.07, 0.09, 0.22, 0.06, '#38bdf8');
    },
  },
];

/** Builds the carcass (hollow interior + appliances + open shelves) for live placed instances. */
export function buildKitchenCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addPantryAndCabinetCarcass(b);
  return b.build('tpl_red_kitchen_carcass', scene, material);
}

/** Builds the FULL closed silhouette (carcass + all closed doors/drawers) for ghost placement preview. */
export function buildKitchenFullTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addPantryAndCabinetCarcass(b);
  for (const spec of KITCHEN_PARTS) {
    const temp = new BoxBuilder();
    spec.build(temp);
    // Re-add translated by pivotPos directly into b
    const tmpMesh = temp.build(`tmp_${spec.key}`, scene, material);
    const pos = tmpMesh.getVerticesData('position');
    const norm = tmpMesh.getVerticesData('normal');
    const col = tmpMesh.getVerticesData('color');
    const ind = tmpMesh.getIndices();
    if (pos && norm && col && ind) {
      const [px, py, pz] = spec.pivotPos;
      // Directly append into b's internal buffers via helper
      (b as unknown as {
        positions: number[];
        normals: number[];
        colors: number[];
        indices: number[];
      }).positions.push(
        ...Array.from(pos).map((v, i) => v + (i % 3 === 0 ? px : i % 3 === 1 ? py : pz))
      );
      const tgt = b as unknown as {
        positions: number[];
        normals: number[];
        colors: number[];
        indices: number[];
      };
      const offset = (tgt.positions.length - pos.length) / 3;
      tgt.normals.push(...Array.from(norm));
      tgt.colors.push(...Array.from(col));
      tgt.indices.push(...Array.from(ind).map((idx) => idx + offset));
    }
    tmpMesh.dispose();
  }
  return b.build('tpl_red_kitchen_set', scene, material);
}

/** Attaches all 11 individually clickable doors & drawers + cool LED interior fridge light! */
export function attachKitchenInteractiveParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): KitchenInteractiveHandle {
  const parts = new Map<string, KitchenPartRig>();

  for (const spec of KITCHEN_PARTS) {
    const pivot = new TransformNode(`kpart_pivot_${uid}_${spec.key}`, scene);
    pivot.parent = parent;
    pivot.position.set(spec.pivotPos[0], spec.pivotPos[1], spec.pivotPos[2]);

    const b = new BoxBuilder();
    spec.build(b);
    const mesh = b.build(`kpart_${uid}_${spec.key}`, scene, material);
    mesh.parent = pivot;
    mesh.isPickable = true;
    mesh.receiveShadows = true;
    mesh.metadata = {
      furnitureUid: uid,
      furnitureId,
      partKey: spec.key,
      partLabel: spec.label,
    };

    const closedValue = spec.kind === 'slideZ' ? spec.pivotPos[2] : 0;
    parts.set(spec.key, {
      key: spec.key,
      label: spec.label,
      kind: spec.kind,
      pivot,
      mesh,
      closedValue,
      openValue: spec.kind === 'slideZ' ? spec.pivotPos[2] + spec.openValue : spec.openValue,
      open: false,
      progress: 0,
      soundType: spec.soundType,
    });
  }

  // Interior LED fridge light (only active when freezer or fridge door is open!)
  const fridgeLight = new PointLight(`kfridge_light_${uid}`, new Vector3(-1.87, 0.95, 0.08), scene);
  fridgeLight.parent = parent;
  fridgeLight.diffuse = new Color3(0.84, 0.95, 1.0);
  fridgeLight.specular = new Color3(0.5, 0.7, 0.9);
  fridgeLight.intensity = 0;
  fridgeLight.range = 3.2;
  fridgeLight.setEnabled(false);

  return {
    parts,
    fridgeLight,
    dispose: () => {
      for (const rig of parts.values()) {
        rig.mesh.dispose();
        rig.pivot.dispose();
      }
      parts.clear();
      fridgeLight.dispose();
    },
  };
}

/** Crisp 2D thumbnail preview rendered for the Furniture Catalog card */
export function renderKitchenPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 160, 120);
  // Subtle backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 120);

  // Floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(8, 98, 144, 6);

  // Left tall red pantry tower
  ctx.fillStyle = RED_DOOR;
  ctx.fillRect(10, 22, 28, 76);
  ctx.strokeStyle = TAUPE_DARK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 22, 28, 76);
  ctx.fillStyle = TAUPE;
  ctx.fillRect(10, 68, 28, 2);
  ctx.fillStyle = CHROME;
  ctx.fillRect(18, 63, 12, 2);
  ctx.fillRect(18, 73, 12, 2);

  // Middle upper red cabinet + open glass niche
  ctx.fillStyle = RED_DOOR;
  ctx.fillRect(39, 22, 50, 32);
  ctx.fillStyle = TAUPE;
  ctx.fillRect(89, 22, 22, 32);
  ctx.fillStyle = '#47423e';
  ctx.fillRect(91, 24, 18, 13);
  ctx.fillRect(91, 39, 18, 13);
  ctx.fillStyle = GLASS_TINT;
  ctx.fillRect(94, 28, 5, 8);
  ctx.fillRect(101, 29, 5, 7);
  ctx.fillRect(94, 43, 5, 8);
  ctx.fillRect(101, 43, 5, 8);
  ctx.fillStyle = CHROME;
  ctx.fillRect(48, 49, 10, 2);
  ctx.fillRect(72, 49, 10, 2);
  // Divider between doors
  ctx.fillStyle = RED_TRIM;
  ctx.fillRect(63.5, 22, 1.5, 32);

  // Lower open goblet shelf
  ctx.fillStyle = TAUPE_LIGHT;
  ctx.fillRect(39, 54, 72, 7);
  ctx.fillStyle = '#d4cabd';
  ctx.fillRect(39, 61, 72, 11);

  // Countertop + mini appliances
  ctx.fillStyle = GRANITE;
  ctx.fillRect(39, 71, 72, 4);
  ctx.fillStyle = BLACK_APP;
  ctx.fillRect(44, 62, 10, 10); // air fryer
  ctx.fillRect(58, 66, 9, 5); // grill
  ctx.fillRect(71, 65, 7, 6); // blender base
  ctx.fillStyle = GLASS_TINT;
  ctx.fillRect(72, 58, 5, 7); // jar
  ctx.fillStyle = BLACK_APP;
  ctx.fillRect(88, 61, 13, 10); // mixer
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(90, 59, 9, 6); // white cloth

  // Lower red base cabinet & 2 drawers
  ctx.fillStyle = RED_DOOR;
  ctx.fillRect(39, 75, 72, 23);
  ctx.fillStyle = RED_TRIM;
  ctx.fillRect(63.5, 75, 1.5, 23);
  ctx.fillRect(89, 75, 1.5, 23);
  ctx.fillRect(90, 86, 21, 1.5);
  ctx.fillStyle = CHROME;
  ctx.fillRect(47, 79, 10, 2);
  ctx.fillRect(71, 79, 10, 2);
  ctx.fillRect(96, 79, 10, 2);
  ctx.fillRect(96, 90, 10, 2);

  // Right over-fridge red bridge + White Duplex Refrigerator
  ctx.fillStyle = RED_DOOR;
  ctx.fillRect(112, 22, 38, 12);
  ctx.fillStyle = FRIDGE_WHITE;
  ctx.fillRect(113, 35, 36, 63);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(113, 59, 36, 2);
  ctx.fillStyle = FRIDGE_HANDLE;
  ctx.fillRect(121, 56, 20, 6);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(116, 40, 5, 8); // energy label

  // 5m badge
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(6, 5, 42, 13);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('5 BLOCOS', 9, 14);

  return c.toDataURL('image/png');
}
