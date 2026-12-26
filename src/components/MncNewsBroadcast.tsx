import { MutableRefObject, useEffect, useRef, useState } from 'react';
import type { CrimeSceneReport } from '../game/crimeScene3D';
import {
  drawMinecraftFacePixels,
  drawMinecraftTorsoPixels,
  getMinecraftSkinById,
  isCitySkinId,
} from '../game/minecraftSkins';
import { drawFaceTexture, drawShirtTexture, PlayerSkinConfig } from '../game/skins';

import { generateHistoricalContextLine } from '../game/realisticDialogue';
import { worldSim } from '../game/worldSimulation';
import { isSpeechActive, speakText, stopAllSpeech, type VoiceRole } from '../game/voiceEngine';

type MouthShape = 'closed' | 'small' | 'open' | 'wide' | 'round';
type SpeakerRole = 'anchor' | 'victim' | 'family' | 'delegado' | 'samu' | 'iml' | 'witness';

interface BroadcastTurn {
  key: string;
  speaker: SpeakerRole;
  speakerName: string;
  gender: 'm' | 'f';
  text: string;
}

function normalizeTurnText(t: string): string {
  return t.toLowerCase().replace(/\s+/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, '').trim();
}

interface MncNewsBroadcastProps {
  crimeReport: CrimeSceneReport;
  clock: string;
  effectiveAudioVolume: number;
  muted: boolean;
  playerSkin?: PlayerSkinConfig;
  playerName?: string;
  liveFeedCanvasRef: MutableRefObject<HTMLCanvasElement | null>;
  onVoiceActiveChange?: (active: boolean) => void;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function shapeFromWord(fragment: string): MouthShape {
  const s = fragment.toLowerCase();
  const vowelMatch = s.match(/[aáàâãeéêiíoóôõuú]/);
  if (!vowelMatch) return 'small';
  const ch = vowelMatch[0];
  if ('aáàâã'.includes(ch)) return 'open';
  if ('eéêií'.includes(ch)) return 'wide';
  if ('oóôõuú'.includes(ch)) return 'round';
  return 'small';
}

function drawBlockyMouth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  my: number,
  shape: MouthShape,
  scale: number,
  lipColor = '#7f3f36',
  innerColor = '#3a1114'
): void {
  const s = (v: number) => Math.round(v * scale);
  if (shape === 'closed') {
    ctx.fillStyle = lipColor;
    ctx.fillRect(cx - s(10), my, s(20), s(4));
    return;
  }
  if (shape === 'small') {
    ctx.fillStyle = innerColor;
    ctx.fillRect(cx - s(9), my - s(1), s(18), s(7));
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - s(7), my - s(1), s(14), s(2));
    return;
  }
  if (shape === 'wide') {
    ctx.fillStyle = innerColor;
    ctx.fillRect(cx - s(13), my - s(2), s(26), s(9));
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - s(10), my - s(2), s(20), s(3));
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(cx - s(6), my + s(4), s(12), s(3));
    return;
  }
  if (shape === 'round') {
    ctx.fillStyle = innerColor;
    ctx.fillRect(cx - s(8), my - s(3), s(16), s(13));
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(cx - s(5), my + s(6), s(10), s(4));
    return;
  }
  // 'open'
  ctx.fillStyle = innerColor;
  ctx.fillRect(cx - s(11), my - s(3), s(22), s(14));
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - s(9), my - s(3), s(18), s(3));
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - s(6), my + s(6), s(12), s(5));
}

function drawNewsAnchorFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mouthShape: MouthShape,
  blinking: boolean,
  bobY: number,
  micBobY: number,
  speaking: boolean
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  const cx = Math.round(w * 0.52);
  const headY = Math.round(h * 0.14 + bobY);

  // Subtle shoulder/suit shadow behind
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(cx - 88, headY + 118, 176, 150);

  // === SUIT TORSO (black tailored jacket, white shirt, red tie, pocket square) ===
  const ty = headY + 112;
  ctx.fillStyle = '#18181b';
  ctx.fillRect(cx - 72, ty, 144, 155);
  // Subtle suit shading
  ctx.fillStyle = '#09090b';
  ctx.fillRect(cx - 72, ty, 18, 155);
  ctx.fillRect(cx + 54, ty, 18, 155);
  // Arms / sleeves
  ctx.fillStyle = '#1f1f23';
  ctx.fillRect(cx - 102, ty + 6, 34, 145);
  ctx.fillRect(cx + 68, ty + 6, 34, 145);
  ctx.fillStyle = '#2c2c33';
  ctx.fillRect(cx - 98, ty + 6, 10, 145);
  ctx.fillRect(cx + 72, ty + 6, 10, 145);

  // Crisp white shirt V-front
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 26, ty, 52, 18);
  ctx.fillRect(cx - 20, ty + 18, 40, 22);
  ctx.fillRect(cx - 13, ty + 40, 26, 28);
  ctx.fillRect(cx - 7, ty + 68, 14, 16);

  // Jacket lapels
  ctx.fillStyle = '#27272a';
  ctx.fillRect(cx - 34, ty, 14, 48);
  ctx.fillRect(cx + 20, ty, 14, 48);
  ctx.fillRect(cx - 26, ty + 44, 14, 34);
  ctx.fillRect(cx + 12, ty + 44, 14, 34);
  ctx.fillStyle = '#111114';
  ctx.fillRect(cx - 36, ty, 6, 52);
  ctx.fillRect(cx + 30, ty, 6, 52);

  // Crimson red tie
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(cx - 9, ty + 2, 18, 16);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - 6, ty + 4, 12, 10);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(cx - 10, ty + 18, 20, 62);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(cx - 6, ty + 80, 12, 14);
  ctx.fillRect(cx - 3, ty + 94, 6, 8);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(cx - 6, ty + 24, 5, 42);

  // White pocket square on viewer's right chest
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(cx + 28, ty + 48, 28, 9);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx + 30, ty + 46, 22, 4);

  // === HEAD (Minecraft blocky proportions matching MNC reference) ===
  const hs = 112;
  const hx = cx - hs / 2;

  // Neck shadow
  ctx.fillStyle = '#c89268';
  ctx.fillRect(cx - 18, headY + hs - 4, 36, 14);

  // Head base skin
  ctx.fillStyle = '#f1c7a1';
  ctx.fillRect(hx, headY, hs, hs);
  // Subtle pixel skin shading
  ctx.fillStyle = '#e0af86';
  ctx.fillRect(hx, headY + hs - 14, hs, 14);
  ctx.fillRect(hx, headY, 8, hs);
  ctx.fillRect(hx + hs - 8, headY, 8, hs);

  // Hair layered top + bangs + side locks
  ctx.fillStyle = '#3b1f10';
  ctx.fillRect(hx - 6, headY - 14, hs + 12, 34);
  ctx.fillRect(hx - 8, headY + 12, 16, 46);
  ctx.fillRect(hx + hs - 8, headY + 12, 16, 44);
  // Bangs fringe
  ctx.fillRect(hx + 6, headY + 18, 28, 16);
  ctx.fillRect(hx + 34, headY + 14, 18, 12);
  ctx.fillRect(hx + 52, headY + 18, 30, 18);
  ctx.fillRect(hx + 82, headY + 16, 26, 20);
  // Hair highlights
  ctx.fillStyle = '#5a321b';
  ctx.fillRect(hx + 10, headY - 8, 22, 12);
  ctx.fillRect(hx + 46, headY - 10, 26, 14);
  ctx.fillRect(hx + 80, headY - 6, 18, 10);
  // Hair shadows
  ctx.fillStyle = '#241208';
  ctx.fillRect(hx - 6, headY + 4, 10, 18);
  ctx.fillRect(hx + hs - 4, headY + 4, 10, 18);

  // Expressive eyebrows
  ctx.fillStyle = '#2f180b';
  const browLift = speaking ? -2 : 0;
  ctx.fillRect(hx + 18, headY + 40 + browLift, 28, 7);
  ctx.fillRect(hx + 66, headY + 40 + browLift, 28, 7);

  // Eyes (natural blink!)
  if (blinking) {
    ctx.fillStyle = '#241208';
    ctx.fillRect(hx + 20, headY + 60, 24, 5);
    ctx.fillRect(hx + 68, headY + 60, 24, 5);
  } else {
    // Whites
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hx + 18, headY + 50, 26, 22);
    ctx.fillRect(hx + 68, headY + 50, 26, 22);
    // Dark pupils
    ctx.fillStyle = '#111827';
    ctx.fillRect(hx + 28, headY + 50, 16, 22);
    ctx.fillRect(hx + 68, headY + 50, 16, 22);
    // Tiny eye glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx + 30, headY + 52, 4, 4);
    ctx.fillRect(hx + 70, headY + 52, 4, 4);
  }

  // Animated lip-sync mouth!
  drawBlockyMouth(ctx, cx, headY + 86, mouthShape, 1.15);

  // === RIGHT HAND HOLDING BLUE "MNC" MICROPHONE ===
  const mx = cx - 44;
  const my = ty + 4 + micBobY;
  // White cuff + blocky hand
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(mx - 20, my + 78, 34, 10);
  ctx.fillStyle = '#f1c7a1';
  ctx.fillRect(mx - 18, my + 42, 34, 38);
  ctx.fillStyle = '#e0af86';
  ctx.fillRect(mx - 18, my + 42, 8, 38);
  // Mic handle
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(mx - 8, my - 10, 18, 62);
  // Mic blue MNC flag cube
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(mx - 22, my + 12, 46, 30);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(mx - 22, my + 36, 46, 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MNC', mx + 1, my + 26);
  // Foam mic wind-shield top
  ctx.fillStyle = '#18181b';
  ctx.fillRect(mx - 17, my - 38, 36, 30);
  ctx.fillStyle = '#27272a';
  ctx.fillRect(mx - 13, my - 42, 28, 6);
  ctx.fillRect(mx - 13, my - 34, 10, 18);
}

function drawVictimInterviewFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  gender: 'm' | 'f',
  mouthShape: MouthShape,
  blinking: boolean,
  bobY: number,
  t: number,
  role: SpeakerRole = 'family'
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  // Dramatic night street bokeh backdrop behind interviewee
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#071124');
  bg.addColorStop(0.58, '#14233d');
  bg.addColorStop(1, '#0b0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Alternating red/blue police/ambulance/IML light wash
  const flash = Math.sin(t * 9.5) > 0;
  if (role === 'samu') {
    ctx.fillStyle = flash ? 'rgba(234,88,12,0.34)' : 'rgba(220,38,38,0.28)';
  } else if (role === 'iml') {
    ctx.fillStyle = flash ? 'rgba(56,189,248,0.32)' : 'rgba(37,99,235,0.25)';
  } else {
    ctx.fillStyle = flash ? 'rgba(220,38,38,0.28)' : 'rgba(37,99,235,0.24)';
  }
  ctx.beginPath();
  ctx.arc(flash ? w * 0.16 : w * 0.84, h * 0.32, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250,204,21,0.16)';
  ctx.fillRect(0, h * 0.72, w, 14);

  // Building silhouettes
  ctx.fillStyle = 'rgba(6,10,18,0.72)';
  ctx.fillRect(8, 52, 46, 130);
  ctx.fillRect(w - 58, 38, 50, 144);

  // Palette derived deterministically from speaker name & role uniform
  const skinTones = ['#f0c6a4', '#dfad86', '#c68a61', '#9c6340'];
  const hairColors = gender === 'f' ? ['#3b1f10', '#854d0e', '#1c1917', '#7c2d12'] : ['#1f1916', '#3f2718', '#09090b', '#57534e'];
  const shirtColors = gender === 'f' ? ['#db2777', '#0f766e', '#7c3aed', '#0284c7'] : ['#2563eb', '#16a34a', '#d97706', '#475569'];

  const skin = skinTones[seed % skinTones.length];
  const hair = hairColors[(seed >> 2) % hairColors.length];
  const shirt =
    role === 'delegado'
      ? '#0f172a'
      : role === 'samu'
        ? '#ea580c'
        : role === 'iml'
          ? '#f1f5f9'
          : shirtColors[(seed >> 4) % shirtColors.length];

  const cx = Math.round(w * 0.5);
  const headY = Math.round(h * 0.2 + bobY);

  // Torso
  ctx.fillStyle = shirt;
  ctx.fillRect(cx - 56, headY + 96, 112, 120);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(cx - 56, headY + 96, 16, 120);
  ctx.fillRect(cx + 40, headY + 96, 16, 120);
  // Role uniform accents (gold badge / SAMU stripe / IML stripe)
  if (role === 'delegado') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 14, headY + 96, 28, 36);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx + 18, headY + 114, 16, 18);
  } else if (role === 'samu') {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(cx - 56, headY + 122, 112, 10);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(cx + 18, headY + 106, 18, 12);
  } else if (role === 'iml') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(cx - 56, headY + 118, 112, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 22, headY + 120, 44, 10);
  }
  // Collar
  ctx.fillStyle = skin;
  ctx.fillRect(cx - 18, headY + 96, 36, 12);

  // Head
  const hs = 94;
  const hx = cx - hs / 2;
  ctx.fillStyle = skin;
  ctx.fillRect(hx, headY, hs, hs);

  // Hair
  ctx.fillStyle = hair;
  ctx.fillRect(hx - 4, headY - 10, hs + 8, 28);
  ctx.fillRect(hx - 6, headY + 10, 14, gender === 'f' ? 84 : 34);
  ctx.fillRect(hx + hs - 8, headY + 10, 14, gender === 'f' ? 84 : 34);

  // Worried eyebrows
  ctx.fillStyle = '#1f1612';
  ctx.fillRect(hx + 16, headY + 34, 22, 5);
  ctx.fillRect(hx + 56, headY + 34, 22, 5);

  // Eyes
  if (blinking) {
    ctx.fillStyle = '#1f1612';
    ctx.fillRect(hx + 18, headY + 50, 20, 4);
    ctx.fillRect(hx + 56, headY + 50, 20, 4);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hx + 16, headY + 42, 22, 18);
    ctx.fillRect(hx + 56, headY + 42, 22, 18);
    ctx.fillStyle = '#111827';
    ctx.fillRect(hx + 22, headY + 42, 13, 18);
    ctx.fillRect(hx + 59, headY + 42, 13, 18);
  }

  // Victim's animated lip-synced mouth!
  drawBlockyMouth(ctx, cx, headY + 72, mouthShape, 0.96, '#8b4a42');

  // Reporter microphone held near the victim on viewer's right
  ctx.fillStyle = '#18181b';
  ctx.fillRect(cx + 42, headY + 86, 22, 22);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(cx + 40, headY + 108, 26, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MNC', cx + 53, headY + 120);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx + 48, headY + 126, 10, 50);
}

function drawPlayerMugshot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  playerSkin: PlayerSkinConfig | undefined,
  customImg: HTMLImageElement | null
): void {
  ctx.imageSmoothingEnabled = false;
  // Mugshot height-chart backdrop
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#a1a1aa';
  for (let y = 12; y < h; y += 16) {
    ctx.fillRect(0, y, w, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 18, w, 18);

  const skinId = playerSkin?.skinId ?? 'builder';
  const colors = playerSkin?.colors ?? {
    skin: '#d9a47f',
    hair: '#4a2e1a',
    shirt: '#02a8b8',
    pants: '#34479b',
    shoes: '#52525b',
    eyes: '#1e3a8a',
  };

  // Draw head & torso centered inside the mugshot frame
  const headSize = Math.round(w * 0.54);
  const hx = Math.round((w - headSize) / 2);
  const hy = Math.round(h * 0.16);

  // Shoulders / torso
  const tw = Math.round(w * 0.68);
  const tx = Math.round((w - tw) / 2);
  const ty = hy + headSize - 2;
  const th = h - ty;

  // Arms + torso canvas
  const armW = Math.round(tw * 0.22);
  const chestW = tw - armW * 2;
  const tc = document.createElement('canvas');
  tc.width = 64;
  tc.height = 96;
  const tctx = tc.getContext('2d');
  if (tctx) {
    tctx.imageSmoothingEnabled = false;
    if (!playerSkin?.imageUrl && isCitySkinId(skinId)) {
      drawMinecraftTorsoPixels(tctx, getMinecraftSkinById(skinId), 64);
    } else {
      drawShirtTexture(tctx, colors, 64);
    }
    ctx.drawImage(tc, tx + armW, ty, chestW, th);
  } else {
    ctx.fillStyle = colors.shirt;
    ctx.fillRect(tx + armW, ty, chestW, th);
  }
  ctx.fillStyle = colors.shirt;
  ctx.fillRect(tx, ty, armW, th);
  ctx.fillRect(tx + tw - armW, ty, armW, th);

  // Slight dark border separating arms & torso
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(tx + armW - 1, ty, 2, th);
  ctx.fillRect(tx + tw - armW - 1, ty, 2, th);

  // Head hair side depth
  ctx.fillStyle = colors.hair;
  ctx.fillRect(hx - 4, hy - 4, headSize + 8, headSize * 0.45);

  if (customImg) {
    ctx.drawImage(customImg, hx, hy, headSize, headSize);
  } else {
    const fc = document.createElement('canvas');
    fc.width = 64;
    fc.height = 64;
    const fctx = fc.getContext('2d');
    if (fctx) {
      fctx.imageSmoothingEnabled = false;
      if (isCitySkinId(skinId)) {
        drawMinecraftFacePixels(fctx, getMinecraftSkinById(skinId), 64);
      } else {
        drawFaceTexture(fctx, colors, 64);
      }
      ctx.drawImage(fc, hx, hy, headSize, headSize);
    }
  }

  // Crisp subtle mugshot outline shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(hx, hy, headSize, headSize);
}

function drawFallenPolicePortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  officerName: string,
  rankLabel: string,
  t: number
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  // Somber dark navy memorial backdrop with subtle glow
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#040a18');
  bg.addColorStop(0.5, '#0b1e42');
  bg.addColorStop(1, '#02060f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const pulse = 0.14 + Math.sin(t * 1.4) * 0.05;
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.36, 12, w * 0.5, h * 0.36, w * 0.52);
  halo.addColorStop(0, `rgba(147,197,253,${pulse.toFixed(3)})`);
  halo.addColorStop(0.55, `rgba(30,58,138,${(pulse * 0.65).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal scanlines / dignified frame border
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }

  // Officer deterministic look
  const skinTones = ['#f0c6a4', '#dfad86', '#c68a61', '#9c6340'];
  const hairColors = ['#1c1917', '#2f1b10', '#09090b', '#3f3f46'];
  const skin = skinTones[seed % skinTones.length];
  const hair = hairColors[(seed >> 3) % hairColors.length];
  const hasMustache = (seed % 3) === 0;

  const cx = Math.round(w * 0.5);
  const headSize = Math.round(Math.min(w * 0.31, h * 0.38));
  const headY = Math.round(h * 0.21);
  const hx = Math.round(cx - headSize / 2);

  // === UNIFORMED PM TORSO & TACTICAL VEST ===
  const ty = headY + headSize + 2;
  const tw = Math.round(headSize * 1.56);
  const tx = Math.round(cx - tw / 2);
  const th = Math.max(40, h - ty - 28);

  // Uniform base shirt (dark blue PM)
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(tx, ty, tw, th);
  ctx.fillStyle = '#172554';
  ctx.fillRect(tx, ty, Math.round(tw * 0.16), th);
  ctx.fillRect(tx + Math.round(tw * 0.84), ty, Math.round(tw * 0.16), th);

  // White undershirt collar V
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(cx - 10, ty, 20, 10);
  ctx.fillRect(cx - 6, ty + 10, 12, 8);

  // Shoulder epaulettes (divisa)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(tx + 6, ty - 2, 26, 7);
  ctx.fillRect(tx + tw - 32, ty - 2, 26, 7);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(tx + 12, ty, 4, 3);
  ctx.fillRect(tx + 20, ty, 4, 3);
  ctx.fillRect(tx + tw - 26, ty, 4, 3);
  ctx.fillRect(tx + tw - 18, ty, 4, 3);

  // Tactical black vest over uniform
  const vx = tx + Math.round(tw * 0.18);
  const vw = Math.round(tw * 0.64);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(vx, ty + 10, vw, th);
  ctx.fillRect(vx + 2, ty, 12, 12);
  ctx.fillRect(vx + vw - 14, ty, 12, 12);
  ctx.fillStyle = '#27272a';
  ctx.fillRect(vx + 6, ty + 28, Math.round(vw * 0.4), 16);
  ctx.fillRect(vx + vw - Math.round(vw * 0.4) - 6, ty + 28, Math.round(vw * 0.4), 16);

  // Golden PM badge + red-white-blue service bar
  ctx.fillStyle = '#facc15';
  ctx.fillRect(vx + vw - 22, ty + 14, 12, 12);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(vx + vw - 19, ty + 17, 6, 6);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(vx + 8, ty + 16, 6, 4);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(vx + 14, ty + 16, 6, 4);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(vx + 20, ty + 16, 6, 4);

  // Radio shoulder antenna/mic
  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(vx - 1, ty + 8, 8, 12);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(vx + 2, ty + 10, 2, 2);

  // Neck
  ctx.fillStyle = skin;
  ctx.fillRect(cx - 12, headY + headSize - 2, 24, 6);

  // === HEAD ===
  ctx.fillStyle = skin;
  ctx.fillRect(hx, headY, headSize, headSize);
  // Subtle lower face shade
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(hx, headY + headSize - 8, headSize, 8);

  // Hair on sides
  ctx.fillStyle = hair;
  ctx.fillRect(hx - 2, headY + 4, 6, Math.round(headSize * 0.48));
  ctx.fillRect(hx + headSize - 4, headY + 4, 6, Math.round(headSize * 0.48));

  // Dignified eyebrows & calm eyes
  ctx.fillStyle = hair;
  ctx.fillRect(hx + Math.round(headSize * 0.16), headY + Math.round(headSize * 0.38), Math.round(headSize * 0.22), 4);
  ctx.fillRect(hx + Math.round(headSize * 0.62), headY + Math.round(headSize * 0.38), Math.round(headSize * 0.22), 4);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(hx + Math.round(headSize * 0.18), headY + Math.round(headSize * 0.47), Math.round(headSize * 0.2), Math.round(headSize * 0.17));
  ctx.fillRect(hx + Math.round(headSize * 0.62), headY + Math.round(headSize * 0.47), Math.round(headSize * 0.2), Math.round(headSize * 0.17));
  ctx.fillStyle = '#111827';
  ctx.fillRect(hx + Math.round(headSize * 0.24), headY + Math.round(headSize * 0.47), Math.round(headSize * 0.11), Math.round(headSize * 0.17));
  ctx.fillRect(hx + Math.round(headSize * 0.66), headY + Math.round(headSize * 0.47), Math.round(headSize * 0.11), Math.round(headSize * 0.17));

  if (hasMustache) {
    ctx.fillStyle = hair;
    ctx.fillRect(cx - 12, headY + Math.round(headSize * 0.72), 24, 5);
  }
  ctx.fillStyle = '#7f3f36';
  ctx.fillRect(cx - 8, headY + Math.round(headSize * 0.8), 16, 3);

  // === POLICE CAP (Quepe / Boina PM) ===
  const capW = headSize + 14;
  const capX = cx - Math.round(capW / 2);
  ctx.fillStyle = '#0b193d';
  ctx.fillRect(capX, headY - 16, capW, 24);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(capX + 4, headY - 14, capW - 8, 8);
  // Cap gold band & emblem
  ctx.fillStyle = '#facc15';
  ctx.fillRect(capX + 4, headY + 4, capW - 8, 3);
  ctx.fillRect(cx - 5, headY - 9, 10, 10);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - 2, headY - 6, 4, 4);
  // Visor
  ctx.fillStyle = '#09090b';
  ctx.fillRect(hx - 2, headY + 7, headSize + 4, 7);

  // === DIAGONAL BLACK MOURNING RIBBON ("LUTO") ===
  ctx.save();
  ctx.translate(w - 22, 24);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#020617';
  ctx.fillRect(-52, -10, 104, 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-52, -10, 104, 20);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LUTO', 0, 0.5);
  ctx.restore();

  // === BOTTOM MEMORIAL NAMEPLATE ===
  ctx.fillStyle = 'rgba(2,6,23,0.94)';
  ctx.fillRect(0, h - 46, w, 46);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, h - 46, w, 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 7px sans-serif';
  ctx.fillText('EM MEMÓRIA • HONRAS MILITARES', cx, h - 36);

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText((rankLabel || 'POLICIAL MILITAR • 7º BPM').toUpperCase().slice(0, 34), cx, h - 24);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText((officerName || 'POLICIAL MILITAR').toUpperCase().slice(0, 22), cx, h - 10);

  // Subtle gold inner border
  ctx.strokeStyle = 'rgba(250,204,21,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

export function MncNewsBroadcast({
  crimeReport,
  clock,
  effectiveAudioVolume,
  muted,
  playerSkin,
  playerName,
  liveFeedCanvasRef,
  onVoiceActiveChange,
}: MncNewsBroadcastProps) {
  const anchorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const victimCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mugshotCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const policePortraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tributeIframeRef = useRef<HTMLIFrameElement | null>(null);

  const [activeSpeaker, setActiveSpeaker] = useState<SpeakerRole>('anchor');
  const [activeSpeakerName, setActiveSpeakerName] = useState<string>(crimeReport.reporterName || 'Repórter MNC');
  const [activeSpeakerGender, setActiveSpeakerGender] = useState<'m' | 'f'>('m');
  const [currentSubtitle, setCurrentSubtitle] = useState<string>(crimeReport.reporterLine || crimeReport.headline);

  // Lip-sync animation refs (zero React re-renders per frame!)
  const speakingRef = useRef(false);
  const activeSpeakerRef = useRef<SpeakerRole>('anchor');
  const activeSpeakerNameRef = useRef<string>(crimeReport.reporterName || 'Repórter MNC');
  const activeSpeakerGenderRef = useRef<'m' | 'f'>('m');
  const mouthShapeRef = useRef<MouthShape>('closed');
  const lastBoundaryTsRef = useRef(0);
  const voiceActiveCbRef = useRef(onVoiceActiveChange);
  voiceActiveCbRef.current = onVoiceActiveChange;

  // Live audio volume refs so toggling mute/volume NEVER resets or restarts the broadcast queue!
  const effectiveVolRef = useRef(effectiveAudioVolume);
  effectiveVolRef.current = effectiveAudioVolume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Organized FIFO Broadcast Queue (NEVER interrupts mid-sentence, NEVER repeats a line!)
  const incidentIdRef = useRef<number>(-1);
  const queueRef = useRef<BroadcastTurn[]>([]);
  const enqueuedKeysRef = useRef<Set<string>>(new Set());
  const spokenTextsRef = useRef<Set<string>>(new Set());
  const isPlayingRef = useRef(false);
  const cancelActiveRef = useRef<(() => void) | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const pumpRef = useRef<() => void>(() => {});
  const mountedRef = useRef(true);

  const isWanted = crimeReport.type === 'procurado';
  const isPoliceTribute = Boolean(!isWanted && crimeReport.victimIsPolice && !crimeReport.victimWounded);
  const policeMetaRef = useRef({
    name: crimeReport.victimName,
    rank: crimeReport.policeRankLabel || 'PM • 7º BPM',
  });
  policeMetaRef.current = {
    name: crimeReport.victimName,
    rank: crimeReport.policeRankLabel || 'PM • 7º BPM',
  };
  const hasAliveInterview = Boolean(
    !isWanted &&
      crimeReport.victimAlive &&
      (crimeReport.victimInterviewLines?.length ?? 0) > 0
  );
  const hasFamilyInterview = Boolean(
    !isWanted &&
      !hasAliveInterview &&
      crimeReport.hasFamilyOnScene !== false &&
      (crimeReport.familyInterviewLines?.length ?? 0) > 0
  );
  const hasDelegadoInterview = Boolean(!isWanted && (crimeReport.delegadoInterviewLines?.length ?? 0) > 0);
  const hasSamuInterview = Boolean(!isWanted && (crimeReport.samuInterviewLines?.length ?? 0) > 0);
  const hasImlInterview = Boolean(!isWanted && (crimeReport.imlInterviewLines?.length ?? 0) > 0);
  const hasRealWitnessInterview = Boolean(
    !isWanted && crimeReport.realWitnessName && (crimeReport.realWitnessLines?.length ?? 0) > 0
  );
  const hasAnyInterview =
    hasAliveInterview ||
    hasFamilyInterview ||
    hasDelegadoInterview ||
    hasSamuInterview ||
    hasImlInterview ||
    hasRealWitnessInterview;

  // Keep latest report ref for waiting status text
  const latestReportRef = useRef(crimeReport);
  latestReportRef.current = crimeReport;

  // Core queue pump: plays strictly ONE complete turn at a time, with natural pause between speakers
  const stopQueuePlayback = () => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (cancelActiveRef.current) {
      cancelActiveRef.current();
      cancelActiveRef.current = null;
    }
    isPlayingRef.current = false;
    speakingRef.current = false;
    mouthShapeRef.current = 'closed';
    voiceActiveCbRef.current?.(false);
  };

  pumpRef.current = () => {
    if (!mountedRef.current || isPlayingRef.current) return;
    const next = queueRef.current.shift();
    if (!next) {
      // Broadcast finished cleanly — stop speaking, close mouth, stay quiet until real new update!
      speakingRef.current = false;
      mouthShapeRef.current = 'closed';
      activeSpeakerRef.current = 'anchor';
      setActiveSpeaker('anchor');
      setActiveSpeakerName(latestReportRef.current.reporterName || 'Repórter MNC');
      setCurrentSubtitle(`Aguardando atualização oficial • ${latestReportRef.current.streetName}`);
      voiceActiveCbRef.current?.(false);
      return;
    }

    isPlayingRef.current = true;
    activeSpeakerRef.current = next.speaker;
    activeSpeakerNameRef.current = next.speakerName;
    activeSpeakerGenderRef.current = next.gender;
    setActiveSpeaker(next.speaker);
    setActiveSpeakerName(next.speakerName);
    setActiveSpeakerGender(next.gender);
    setCurrentSubtitle(next.text);

    const finishTurn = () => {
      cancelActiveRef.current = null;
      speakingRef.current = false;
      mouthShapeRef.current = 'closed';
      voiceActiveCbRef.current?.(false);
      if (!mountedRef.current) return;
      pauseTimerRef.current = window.setTimeout(() => {
        pauseTimerRef.current = null;
        isPlayingRef.current = false;
        pumpRef.current();
      }, 850);
    };

    const vol = mutedRef.current ? 0 : Math.max(0, Math.min(1, effectiveVolRef.current / 100));
    if (vol <= 0.02) {
      // Silent subtitle reading time scaled naturally by text length
      const readMs = Math.max(3800, Math.min(9500, next.text.length * 55));
      pauseTimerRef.current = window.setTimeout(() => {
        pauseTimerRef.current = null;
        finishTurn();
      }, readMs);
      return;
    }

    const voiceRole: VoiceRole =
      next.speaker === 'delegado'
        ? 'delegado'
        : next.speaker === 'samu'
          ? 'samu'
          : next.speaker === 'iml'
            ? 'iml'
            : next.speaker === 'family'
              ? 'family'
              : next.speaker === 'victim'
                ? 'victim'
                : next.speaker === 'witness'
                  ? 'pedestrian'
                  : 'anchor';

    cancelActiveRef.current = speakText(
      next.text,
      {
        role: voiceRole,
        gender: next.gender,
        seedKey: `${latestReportRef.current.id}:${next.speakerName}`,
        volume: vol,
      },
      {
        onStart: () => {
          if (!mountedRef.current) return;
          speakingRef.current = true;
          lastBoundaryTsRef.current = 0;
          mouthShapeRef.current = 'open';
          voiceActiveCbRef.current?.(true);
        },
        onWord: (charIndex, fullText) => {
          if (!mountedRef.current) return;
          speakingRef.current = true;
          lastBoundaryTsRef.current = performance.now();
          mouthShapeRef.current = shapeFromWord(fullText.slice(charIndex, charIndex + 12));
        },
        onEnd: finishTurn,
      }
    );
  };

  // Cleanup on unmount only
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopQueuePlayback();
      stopAllSpeech();
    };
  }, []);

  // Mute immediately silences current speaker without wiping or stalling the queue
  useEffect(() => {
    if (muted || effectiveAudioVolume <= 2) {
      if (speakingRef.current && cancelActiveRef.current) {
        cancelActiveRef.current();
        cancelActiveRef.current = null;
        speakingRef.current = false;
        mouthShapeRef.current = 'closed';
        voiceActiveCbRef.current?.(false);
        if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          isPlayingRef.current = false;
          pumpRef.current();
        }, 4200);
      }
    }
  }, [muted, effectiveAudioVolume]);

  // Soft background tribute music volume sync for fallen police officer broadcast
  const sendTributeYtCommand = (func: string, args: (string | number)[] = []) => {
    const win = tributeIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
    } catch {
      // Ignore cross-origin frame timing issues
    }
  };

  useEffect(() => {
    if (!isPoliceTribute) return;
    const targetVol = muted ? 0 : Math.max(8, Math.min(24, Math.round(effectiveAudioVolume * 0.25)));
    if (muted || effectiveAudioVolume <= 2) {
      sendTributeYtCommand('mute');
    } else {
      sendTributeYtCommand('unMute');
      sendTributeYtCommand('setVolume', [targetVol]);
      sendTributeYtCommand('playVideo');
    }
  }, [isPoliceTribute, muted, effectiveAudioVolume]);

  // Enqueue helper with strict key + normalized-text deduplication
  const enqueueTurn = (turn: BroadcastTurn, front = false) => {
    const clean = turn.text.trim();
    if (!clean) return;
    if (enqueuedKeysRef.current.has(turn.key)) return;
    const norm = normalizeTurnText(clean);
    if (!norm || spokenTextsRef.current.has(norm)) return;
    enqueuedKeysRef.current.add(turn.key);
    spokenTextsRef.current.add(norm);
    if (front) {
      queueRef.current.unshift({ ...turn, text: clean });
    } else {
      queueRef.current.push({ ...turn, text: clean });
    }
  };

  // Organized Journalism Ingestion — NEVER cuts off the speaker mid-sentence on phase changes!
  useEffect(() => {
    const anchorName = crimeReport.reporterName || 'Repórter MNC';
    const isNewIncident = incidentIdRef.current !== crimeReport.id;

    if (isNewIncident) {
      incidentIdRef.current = crimeReport.id;
      queueRef.current = [];
      enqueuedKeysRef.current.clear();
      spokenTextsRef.current.clear();
      stopQueuePlayback();
    }

    // 1. Urgent PROCURADO broadcast
    if (isWanted) {
      const lines = crimeReport.reporterLines?.length
        ? crimeReport.reporterLines
        : [
            `Atenção, plantão urgente! Foragido é procurado pela polícia na região de ${crimeReport.streetName}. ${
              crimeReport.wantedClothes ? `Suspeito veste ${crimeReport.wantedClothes}.` : ''
            }`,
          ];
      lines.forEach((txt, i) => {
        enqueueTurn({ key: `wanted:${i}`, speaker: 'anchor', speakerName: anchorName, gender: 'm', text: txt });
      });
      pumpRef.current();
      return;
    }

    // 2. Urgent breaking news: wounded victim executed with new shots (allowed once to interrupt!)
    const isExecutionUpdate = /EXECUTAD/i.test(crimeReport.headline || '');
    if (!isNewIncident && isExecutionUpdate && !enqueuedKeysRef.current.has('breaking:executed')) {
      stopQueuePlayback();
      const lines = crimeReport.reporterLines?.length ? crimeReport.reporterLines : [crimeReport.reporterLine || crimeReport.headline];
      lines.slice(0, 2).forEach((txt, i) => {
        enqueueTurn({ key: i === 0 ? 'breaking:executed' : `breaking:executed:${i}`, speaker: 'anchor', speakerName: anchorName, gender: 'm', text: txt });
      });
      pumpRef.current();
      return;
    }

    // 3. Extra victim escalated same incident to double/triple homicídio — queue behind current line
    const vCount = crimeReport.victimCount ?? 1;
    if (!isNewIncident && vCount >= 2 && !enqueuedKeysRef.current.has(`multi:${vCount}`)) {
      enqueueTurn({
        key: `multi:${vCount}`,
        speaker: 'anchor',
        speakerName: anchorName,
        gender: 'm',
        text: `Atualização grave na ${crimeReport.streetName}: já são ${vCount} vítimas confirmadas nesta mesma ocorrência.`,
      });
    }

    // 4. Organized opening package (queued ONLY once at the start of the incident!)
    if (isNewIncident) {
      const rLines = crimeReport.reporterLines?.length
        ? crimeReport.reporterLines
        : [crimeReport.detail || crimeReport.headline];

      // Abertura factual
      if (rLines[0]) enqueueTurn({ key: 'open:0', speaker: 'anchor', speakerName: anchorName, gender: 'm', text: rLines[0] });
      if (rLines[1]) enqueueTurn({ key: 'open:1', speaker: 'anchor', speakerName: anchorName, gender: 'm', text: rLines[1] });

      // Entrevista real: vítima viva (assalto) OU familiar presente na cena
      if (hasAliveInterview && crimeReport.victimInterviewLines) {
        crimeReport.victimInterviewLines.forEach((vLine, i) => {
          enqueueTurn({
            key: `victim:${i}`,
            speaker: 'victim',
            speakerName: crimeReport.victimName,
            gender: crimeReport.victimGender ?? 'm',
            text: vLine,
          });
        });
      } else if (hasFamilyInterview && crimeReport.familyInterviewLines) {
        crimeReport.familyInterviewLines.forEach((fLine, i) => {
          enqueueTurn({
            key: `family:${i}`,
            speaker: 'family',
            speakerName: crimeReport.familyRoleLabel || crimeReport.familyName || 'FAMILIAR',
            gender: crimeReport.familyGender ?? 'f',
            text: fLine,
          });
        });
      }

      // Comentário / transição do âncora
      if (rLines[2]) enqueueTurn({ key: 'open:2', speaker: 'anchor', speakerName: anchorName, gender: 'm', text: rLines[2] });

      // Testemunha real presente
      if (hasRealWitnessInterview && crimeReport.realWitnessLines && crimeReport.realWitnessName) {
        crimeReport.realWitnessLines.forEach((wl, i) => {
          enqueueTurn({
            key: `witness:${i}`,
            speaker: 'witness',
            speakerName: `TESTEMUNHA • ${crimeReport.realWitnessName}`,
            gender: crimeReport.realWitnessGender ?? 'm',
            text: wl,
          });
        });
      }

      // Posição oficial da Polícia Civil (Delegado / Delegada) — SOMENTE UMA VEZ!
      if (hasDelegadoInterview && crimeReport.delegadoInterviewLines) {
        crimeReport.delegadoInterviewLines.forEach((dl, i) => {
          enqueueTurn({
            key: `delegado:${i}`,
            speaker: 'delegado',
            speakerName: crimeReport.delegadoName || 'Delegado',
            gender: crimeReport.delegadoGender ?? 'm',
            text: dl,
          });
        });
      }

      // Histórico real da cidade (fatos confirmados vs desconhecidos)
      const histStats = worldSim.getStreetCrimeStats(crimeReport.streetName);
      const histLine = generateHistoricalContextLine(
        histStats,
        vCount,
        Boolean(crimeReport.wantedClothes || crimeReport.realWitnessName)
      );
      enqueueTurn({ key: 'history:closing', speaker: 'anchor', speakerName: anchorName, gender: 'm', text: histLine });
    }

    // 5. Real witness attached later during active scene -> queue cleanly behind current speaker
    if (!isNewIncident && hasRealWitnessInterview && crimeReport.realWitnessLines && crimeReport.realWitnessName) {
      crimeReport.realWitnessLines.forEach((wl, i) => {
        enqueueTurn({
          key: `witness:${i}`,
          speaker: 'witness',
          speakerName: `TESTEMUNHA • ${crimeReport.realWitnessName}`,
          gender: crimeReport.realWitnessGender ?? 'm',
          text: wl,
        });
      });
    }

    // 6. Phase-specific updates (strictly queued ONCE per phase, NEVER cutting off mid-sentence, ZERO fallthrough!)
    const phase = crimeReport.phase;
    const phaseKey = `phase:${phase}`;
    if (
      phase === 'ambulance_arriving' ||
      phase === 'ambulance_treating' ||
      phase === 'ambulance_transporting' ||
      phase === 'pronounced_dead' ||
      phase === 'iml_arriving' ||
      phase === 'iml_bagging' ||
      phase === 'iml_leaving' ||
      phase === 'cleanup_arriving' ||
      phase === 'cleanup_washing' ||
      phase === 'scene_clearing'
    ) {
      if (!enqueuedKeysRef.current.has(phaseKey)) {
        enqueuedKeysRef.current.add(phaseKey);
        const leadLine = crimeReport.reporterLines?.[0] || crimeReport.reporterLine;
        if (leadLine) {
          enqueueTurn({
            key: `${phaseKey}:lead`,
            speaker: 'anchor',
            speakerName: anchorName,
            gender: 'm',
            text: leadLine,
          });
        }

        // SAMU physician speaks ONCE when treating/transporting/pronouncing death
        if (
          (phase === 'ambulance_treating' || phase === 'ambulance_transporting' || phase === 'pronounced_dead') &&
          hasSamuInterview &&
          crimeReport.samuInterviewLines
        ) {
          crimeReport.samuInterviewLines.forEach((sl, i) => {
            enqueueTurn({
              key: `samu:${i}`,
              speaker: 'samu',
              speakerName: crimeReport.samuDoctorName || 'Médico SAMU 192',
              gender: crimeReport.samuGender ?? 'm',
              text: sl,
            });
          });
        }

        // IML forensic expert speaks ONCE during bagging/arrival
        if ((phase === 'iml_arriving' || phase === 'iml_bagging') && hasImlInterview && crimeReport.imlInterviewLines) {
          crimeReport.imlInterviewLines.forEach((il, i) => {
            enqueueTurn({
              key: `iml:${i}`,
              speaker: 'iml',
              speakerName: crimeReport.imlExpertName || 'Perito IML',
              gender: crimeReport.imlGender ?? 'm',
              text: il,
            });
          });
        }
      }
    }

    pumpRef.current();
  }, [
    crimeReport.id,
    crimeReport.phase,
    crimeReport.victimCount,
    crimeReport.realWitnessName,
    crimeReport.headline,
  ]);

  // Render the player's actual skin portrait on the parchment PROCURADO poster!
  useEffect(() => {
    if (!isWanted) return;
    const canvas = mugshotCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (playerSkin?.imageUrl) {
      const img = new Image();
      img.onload = () => drawPlayerMugshot(ctx, canvas.width, canvas.height, playerSkin, img);
      img.onerror = () => drawPlayerMugshot(ctx, canvas.width, canvas.height, playerSkin, null);
      img.src = playerSkin.imageUrl;
      return;
    }
    drawPlayerMugshot(ctx, canvas.width, canvas.height, playerSkin, null);
  }, [isWanted, playerSkin, crimeReport.id]);

  // Smooth 60fps animation loop for journalist anchor AND interviewed speakers!
  useEffect(() => {
    let raf = 0;
    const startTs = performance.now();
    const shapesCycle: MouthShape[] = ['open', 'small', 'wide', 'round', 'open', 'closed'];

    const loop = (now: number) => {
      const t = (now - startTs) / 1000;
      const anchorBlink = (t % 4.1) > 3.94;
      const victimBlink = ((t + 1.4) % 3.7) > 3.55;

      const isActuallySpeaking = speakingRef.current && isSpeechActive();

      let liveShape: MouthShape = 'closed';
      if (isActuallySpeaking) {
        const sinceBoundary = now - lastBoundaryTsRef.current;
        if (lastBoundaryTsRef.current > 0 && sinceBoundary < 230) {
          liveShape = mouthShapeRef.current;
        } else {
          liveShape = shapesCycle[Math.floor(t * 9.5) % shapesCycle.length];
        }
      }

      const curSpeaker = activeSpeakerRef.current;
      const anchorSpeaking = isActuallySpeaking && curSpeaker === 'anchor';
      const intervieweeSpeaking = isActuallySpeaking && curSpeaker !== 'anchor';

      const anchorCanvas = anchorCanvasRef.current;
      if (anchorCanvas) {
        const actx = anchorCanvas.getContext('2d');
        if (actx) {
          const bobY = anchorSpeaking ? Math.sin(t * 7.2) * 2.2 : Math.sin(t * 1.9) * 1.0;
          const micBobY = anchorSpeaking ? Math.sin(t * 7.2 + 0.8) * 3.0 : Math.sin(t * 1.9) * 1.0;
          drawNewsAnchorFrame(
            actx,
            anchorCanvas.width,
            anchorCanvas.height,
            anchorSpeaking ? liveShape : 'closed',
            anchorBlink,
            bobY,
            micBobY,
            anchorSpeaking
          );
        }
      }

      const victimCanvas = victimCanvasRef.current;
      if (victimCanvas) {
        const vctx = victimCanvas.getContext('2d');
        if (vctx) {
          const vSeed = hashString(activeSpeakerNameRef.current || 'entrevistado');
          const vBob = intervieweeSpeaking ? Math.sin(t * 8.1) * 2.5 : Math.sin(t * 2.2) * 1.1;
          drawVictimInterviewFrame(
            vctx,
            victimCanvas.width,
            victimCanvas.height,
            vSeed,
            activeSpeakerGenderRef.current,
            intervieweeSpeaking ? liveShape : 'closed',
            victimBlink,
            vBob,
            t,
            curSpeaker
          );
        }
      }

      const policeCanvas = policePortraitCanvasRef.current;
      if (policeCanvas) {
        const pctx = policeCanvas.getContext('2d');
        if (pctx) {
          const pSeed = hashString(policeMetaRef.current.name || 'policial');
          drawFallenPolicePortrait(
            pctx,
            policeCanvas.width,
            policeCanvas.height,
            pSeed,
            policeMetaRef.current.name,
            policeMetaRef.current.rank,
            t
          );
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const titleMap: Record<CrimeSceneReport['type'], string> = {
    homicidio: 'HOMICÍDIO NA CIDADE',
    tiroteio: 'TROCA DE TIROS',
    trafico: 'APREENSÃO DE DROGAS',
    armas: 'APREENSÃO DE ARMAS',
    assalto: 'ASSALTO À MÃO ARMADA',
    procurado: 'FORAGIDO É PROCURADO PELA POLÍCIA',
  };

  const count = crimeReport.victimCount ?? 1;
  const headlineText =
    activeSpeaker === 'family' && hasFamilyInterview
      ? `${(crimeReport.familyRoleLabel || 'FAMILIAR').toUpperCase()} DESABAFA AO VIVO`
      : activeSpeaker === 'delegado'
        ? activeSpeakerGender === 'f'
          ? 'DELEGADA FALA AO VIVO SOBRE O CASO'
          : 'DELEGADO FALA AO VIVO SOBRE O CASO'
        : activeSpeaker === 'samu'
          ? activeSpeakerGender === 'f'
            ? 'MÉDICA DO SAMU 192 ATUALIZA O ESTADO'
            : 'MÉDICO DO SAMU 192 ATUALIZA O ESTADO'
          : activeSpeaker === 'iml'
            ? activeSpeakerGender === 'f'
              ? 'PERITA DO IML EXPLICA A REMOÇÃO'
              : 'PERITO DO IML EXPLICA A REMOÇÃO'
            : activeSpeaker === 'witness'
              ? 'TESTEMUNHA RELATA O QUE VIU'
              : activeSpeaker === 'victim' && hasAliveInterview
                ? 'VÍTIMA RELATA O OCORRIDO AO VIVO'
                : crimeReport.phase === 'ambulance_arriving'
                  ? 'AMBULÂNCIA DO SAMU A CAMINHO'
                  : crimeReport.phase === 'ambulance_treating'
                    ? 'SAMU SOCORRE VÍTIMA NO LOCAL'
                    : crimeReport.phase === 'ambulance_transporting'
                      ? 'LEVADA ÀS PRESSAS AO HOSPITAL'
                      : crimeReport.phase === 'pronounced_dead'
                        ? 'ÓBITO CONSTATADO NO LOCAL'
                        : crimeReport.phase === 'iml_arriving'
                          ? 'IML E PERÍCIA CHEGAM AO LOCAL'
                          : crimeReport.phase === 'iml_bagging'
                            ? 'IML RECOLHE O CORPO NA MACA'
                            : crimeReport.phase === 'iml_leaving'
                              ? 'IML DEIXA O LOCAL'
                              : crimeReport.phase === 'cleanup_arriving'
                                ? 'LIMPEZA URBANA CHEGA AO LOCAL'
                                : crimeReport.phase === 'cleanup_washing'
                                  ? 'EQUIPE HIGIENIZA O ASFALTO'
                                  : crimeReport.phase === 'scene_clearing'
                                    ? 'EQUIPES LIBERAM A VIA'
                                    : isPoliceTribute
                                      ? 'NOTA DE PESAR • POLICIAL MORTO EM SERVIÇO'
                                      : crimeReport.victimIsPolice && crimeReport.victimWounded
                                        ? 'POLICIAL MILITAR BALEADO EM SERVIÇO'
                                        : count >= 2
                                          ? crimeReport.headline
                                          : crimeReport.victimWounded
                                            ? 'TENTATIVA DE HOMICÍDIO • VÍTIMA RESPIRA'
                                            : titleMap[crimeReport.type] ?? 'PLANTÃO MNC NOTÍCIAS';

  const crimesList = crimeReport.crimesList?.length
    ? crimeReport.crimesList
    : isWanted
      ? ['ROUBO', 'ASSALTO', 'FUGA DA POLÍCIA']
      : [headlineText];

  const rewardStr = `R$ ${(crimeReport.wantedReward ?? 100000).toLocaleString('pt-BR')}`;
  const displayWantedName =
    crimeReport.wantedClothes || crimeReport.suspectDesc
      ? 'DESCONHECIDO'
      : (playerName || 'DESCONHECIDO').toUpperCase().slice(0, 14);

  const showVictimPanel = hasAnyInterview && activeSpeaker !== 'anchor';
  const intervieweeName = activeSpeakerName;
  void activeSpeakerGender;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#061229] select-none font-sans">
      {/* Hidden soft background tribute song when a police officer dies in service */}
      {isPoliceTribute && !muted && effectiveAudioVolume > 2 && (
        <iframe
          ref={tributeIframeRef}
          title="Homenagem ao Policial Militar"
          src="https://www.youtube.com/embed/kcoKg2cbouU?autoplay=1&loop=1&playlist=kcoKg2cbouU&controls=0&modestbranding=1&rel=0&enablejsapi=1"
          allow="autoplay; encrypted-media"
          onLoad={() => {
            const targetVol = mutedRef.current
              ? 0
              : Math.max(8, Math.min(24, Math.round(effectiveVolRef.current * 0.25)));
            sendTributeYtCommand('unMute');
            sendTributeYtCommand('setVolume', [targetVol]);
            sendTributeYtCommand('playVideo');
          }}
          className="pointer-events-none absolute w-px h-px opacity-0 -left-full -top-full border-0"
        />
      )}
      {/* Studio World Map Glowing Backdrop (matching MNC Notícias screenshot) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 68% 42%, #1d4ed8 0%, #0b2459 42%, #050d20 82%, #020611 100%)',
        }}
      />
      <svg
        viewBox="0 0 800 450"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="mnc-grid" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#3b82f6" strokeWidth="0.6" strokeOpacity="0.45" />
          </pattern>
        </defs>
        <rect width="800" height="450" fill="url(#mnc-grid)" />
        {/* Stylized pixel world map silhouettes behind the journalist */}
        <g fill="#38bdf8" fillOpacity="0.42">
          <rect x="430" y="95" width="46" height="36" />
          <rect x="444" y="131" width="38" height="32" />
          <rect x="468" y="163" width="28" height="62" />
          <rect x="524" y="88" width="96" height="34" />
          <rect x="518" y="122" width="52" height="68" />
          <rect x="576" y="122" width="98" height="42" />
          <rect x="612" y="164" width="68" height="28" />
          <rect x="668" y="198" width="52" height="32" />
          <rect x="330" y="110" width="58" height="40" />
          <rect x="355" y="150" width="42" height="66" />
        </g>
        <rect x="0" y="290" width="800" height="3" fill="#60a5fa" fillOpacity="0.45" />
      </svg>

      {/* Top-Left Red AO VIVO Badge */}
      <div className="pointer-events-none absolute top-2.5 left-3 z-20 flex items-center gap-1.5 bg-[#b91c1c] px-2.5 py-1 shadow-[0_3px_10px_rgba(0,0,0,0.55)] border border-red-300/30">
        <span className="w-2.5 h-2.5 rounded-full bg-red-300 animate-pulse" />
        <span className="text-[11px] sm:text-xs font-black tracking-wider text-white uppercase">
          AO VIVO
        </span>
      </div>

      {/* Top-Right Blue/Red MNC NOTÍCIAS Logo */}
      <div className="pointer-events-none absolute top-2.5 right-3 z-20 bg-[#0044cc] px-3 py-1 border-b-[4px] border-[#dc2626] shadow-[0_4px_14px_rgba(0,0,0,0.65)] text-center leading-none">
        <div className="text-lg sm:text-2xl font-black tracking-tight text-white">MNC</div>
        <div className="text-[8px] sm:text-[9px] font-bold tracking-[0.2em] text-white/95 uppercase mt-0.5">
          NOTÍCIAS
        </div>
      </div>

      {/* Main Split Broadcast Stage */}
      <div className="absolute inset-x-0 top-0 bottom-[74px] flex items-center px-3 pt-9 pb-2 gap-2">
        {/* LEFT MONITOR: Wanted Poster (with player's actual skin!) OR Live Victim Interview OR Live 3D Crime Scene */}
        <div className="relative w-[54%] h-full flex items-center justify-center">
          {isWanted ? (
            <div className="w-full h-[94%] max-w-[330px] bg-gradient-to-br from-[#e2cc9e] via-[#d2b482] to-[#b5925d] border-[3px] border-[#523b1e] shadow-[0_10px_28px_rgba(0,0,0,0.72)] -rotate-[1deg] p-2 flex flex-col">
              {/* Crimson PROCURADO Header */}
              <div className="bg-[#991b1b] text-[#f5e7cb] text-center font-black tracking-[0.12em] text-lg sm:text-2xl leading-none py-1.5 border border-[#450a0a]">
                PROCURADO
              </div>
              <div className="flex-1 min-h-0 flex gap-2 pt-2">
                {/* Mugshot Inset with REAL Player Skin */}
                <div className="w-[46%] h-full bg-[#d4d4d8] border-[3px] border-[#3f3f46] overflow-hidden shrink-0">
                  <canvas
                    ref={mugshotCanvasRef}
                    width={128}
                    height={160}
                    className="w-full h-full block [image-rendering:pixelated]"
                  />
                </div>
                {/* Crimes & Reward Column */}
                <div className="flex-1 min-w-0 flex flex-col justify-between text-[#2b1f12] leading-tight">
                  <div>
                    <div className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-[#3f2c16]">
                      NOME:
                    </div>
                    <div className="text-[11px] sm:text-xs font-black text-[#991b1b] uppercase truncate">
                      {displayWantedName}
                    </div>
                    <div className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-[#3f2c16] mt-1.5">
                      CRIMES:
                    </div>
                    <ul className="mt-0.5 space-y-0.5">
                      {crimesList.slice(0, 3).map((c) => (
                        <li key={c} className="text-[8px] sm:text-[9.5px] font-black uppercase text-[#1f160c] truncate">
                          - {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[#991b1b] text-white px-1.5 py-1 text-center border border-[#450a0a]">
                    <div className="text-[7px] sm:text-[8px] font-bold uppercase tracking-wider opacity-90">
                      RECOMPENSA:
                    </div>
                    <div className="text-[10px] sm:text-xs font-black leading-none mt-0.5">
                      {rewardStr}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative w-full h-[94%] rounded-sm overflow-hidden border-2 border-[#3b82f6]/70 bg-[#070b14] shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
              {/* Fallback scene snapshot underneath */}
              {crimeReport.snapshotUrl && (
                <img
                  src={crimeReport.snapshotUrl}
                  alt={headlineText}
                  className="absolute inset-0 w-full h-full object-cover bg-[#070b14]"
                />
              )}

              {/* Live real-time 3D ENG camera feed */}
              <canvas
                key={`live-feed-${crimeReport.id}`}
                ref={liveFeedCanvasRef}
                width={320}
                height={180}
                className={`absolute inset-0 w-full h-full object-cover bg-transparent transition-opacity duration-200 ${
                  showVictimPanel ? 'opacity-0' : 'opacity-100'
                }`}
              />

              {/* Fallen Uniformed Police Officer Portrait (when a PM officer dies in service) */}
              {isPoliceTribute && (
                <canvas
                  ref={policePortraitCanvasRef}
                  width={260}
                  height={200}
                  className={`absolute inset-0 w-full h-full object-cover [image-rendering:pixelated] transition-opacity duration-300 ${
                    showVictimPanel ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                />
              )}

              {/* Live Victim / Family Interview Closeup */}
              {hasAnyInterview && (
                <canvas
                  ref={victimCanvasRef}
                  width={260}
                  height={200}
                  className={`absolute inset-0 w-full h-full object-cover [image-rendering:pixelated] transition-opacity duration-200 ${
                    showVictimPanel ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              )}

              {/* Monitor corner label */}
              <div className="pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1 bg-black/75 px-1.5 py-0.5 text-[8px] sm:text-[9px] font-black text-white uppercase tracking-wider">
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                    isPoliceTribute && !showVictimPanel ? 'bg-blue-400' : 'bg-red-500'
                  }`}
                />
                <span>
                  {showVictimPanel
                    ? `ENTREVISTA • ${intervieweeName}`
                    : isPoliceTribute
                      ? 'LUTO • POLÍCIA MILITAR'
                      : 'CAM 14 HD'}
                </span>
              </div>
              {isPoliceTribute && !showVictimPanel ? (
                <div className="pointer-events-none absolute top-1.5 right-1.5 bg-blue-950/90 border border-yellow-400/70 px-1.5 py-0.5 text-[7px] sm:text-[8px] font-black text-yellow-200 uppercase tracking-wider">
                  HONRAS • 7º BPM
                </div>
              ) : crimeReport.caseCodes && crimeReport.caseCodes.length > 0 ? (
                <div className="pointer-events-none absolute top-1.5 right-1.5 bg-blue-950/90 border border-blue-400/60 px-1.5 py-0.5 text-[7px] sm:text-[8px] font-black text-blue-100 uppercase tracking-wider">
                  {crimeReport.caseCodes[0]}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* RIGHT HALF: Animated MNC Minecraft News Anchor with Lip-Synced Mouth */}
        <div className="relative w-[46%] h-full flex items-end justify-center overflow-hidden">
          <canvas
            ref={anchorCanvasRef}
            width={256}
            height={256}
            className="h-[104%] w-auto max-w-none block [image-rendering:pixelated] drop-shadow-[0_10px_24px_rgba(0,0,0,0.72)]"
          />
        </div>
      </div>

      {/* BOTTOM MNC BROADCAST LOWER-THIRD GC (exact match to screenshot!) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col">
        {/* Red Tab */}
        <div className="flex">
          <div
            className={`px-3 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-wider text-white ${
              showVictimPanel
                ? 'bg-[#d97706]'
                : isPoliceTribute
                  ? 'bg-[#1e3a8a]'
                  : 'bg-[#b91c1c]'
            }`}
          >
            {showVictimPanel
              ? 'ENTREVISTA EXCLUSIVA'
              : isPoliceTribute
                ? 'LUTO OFICIAL • POLÍCIA MILITAR'
                : 'ÚLTIMAS NOTÍCIAS'}
          </div>
        </div>

        {/* White Headline Bar + Red Clock */}
        <div className="flex items-stretch h-[30px] sm:h-[34px] shadow-[0_-2px_12px_rgba(0,0,0,0.6)]">
          <div className="flex-1 min-w-0 bg-[#f4f4f5] flex items-center px-3">
            <span className="text-[13px] sm:text-[17px] font-black uppercase tracking-tight text-[#09090b] truncate">
              {headlineText}
            </span>
          </div>
          <div className="w-[58px] sm:w-[68px] shrink-0 bg-[#b91c1c] flex items-center justify-center text-white text-xs sm:text-sm font-black tracking-wide">
            {crimeReport.timeLabel || clock}
          </div>
        </div>

        {/* Black Live Spoken Subtitle Bar */}
        <div className="bg-[#09090b] px-3 py-1 border-t border-white/10">
          <div className="text-[9.5px] sm:text-[11px] font-semibold text-white/95 truncate">
            {showVictimPanel ? `${intervieweeName}: "${currentSubtitle}"` : currentSubtitle}
          </div>
        </div>

        {/* Bottom Red MNC + Scrolling Ticker Strip */}
        <div className="flex items-center h-[19px] bg-[#0f172a] border-t border-white/15 overflow-hidden">
          <div
            className={`h-full px-2.5 flex items-center justify-center text-[9px] font-black tracking-wider text-white shrink-0 ${
              isPoliceTribute ? 'bg-[#1e3a8a]' : 'bg-[#991b1b]'
            }`}
          >
            {isPoliceTribute ? 'LUTO' : 'MNC'}
          </div>
          <div className="flex-1 overflow-hidden px-2.5 text-[9px] sm:text-[9.5px] font-semibold text-white/90 whitespace-nowrap truncate">
            {isPoliceTribute
              ? `NOTA DE PESAR • Homenagem e continência ao policial militar ${crimeReport.victimName} (${crimeReport.policeRankLabel || '7º BPM'}) • Coroa de flores, velas e bandeira a meio-mastro em ${crimeReport.streetName}`
              : `Autoridades pedem ajuda da população para localizar o suspeito | Qualquer informação ligue: 190 | Local: ${crimeReport.streetName}`}
          </div>
        </div>
      </div>
    </div>
  );
}
