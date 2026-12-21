import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
} from '@babylonjs/core';
import { RemotePlayerState } from './multiplayerTypes';
import {
  drawFaceTexture,
  drawShirtTexture,
  PlayerSkinConfig,
  sanitizeSkinImageUrl,
} from './skins';

interface RemoteAvatar {
  playerId: string;
  root: TransformNode;
  bodyGroup: TransformNode;
  headPivot: TransformNode;
  leftArmPivot: TransformNode;
  rightArmPivot: TransformNode;
  leftLegPivot: TransformNode;
  rightLegPivot: TransformNode;
  tagPlane: Mesh;
  tagTex: DynamicTexture;
  faceTex: DynamicTexture;
  shirtTex: DynamicTexture;
  mats: StandardMaterial[];
  customTex: Texture | null;
  skinKey: string;
  displayName: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  curX: number;
  curY: number;
  curZ: number;
  curYaw: number;
  curPitch: number;
  walkPhase: number;
  swingSeq: number;
  swingTimer: number;
  flying: boolean;
  speaking: boolean;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function hexToColor3(hex: string): Color3 {
  try {
    return Color3.FromHexString(hex);
  } catch {
    return new Color3(0.8, 0.8, 0.8);
  }
}

export class RemotePlayersManager {
  private scene: Scene;
  private avatars = new Map<string, RemoteAvatar>();
  private speakingIds = new Set<string>();

  constructor(scene: Scene) {
    this.scene = scene;
  }

  public setSpeakingPlayers(ids: Set<string>): void {
    this.speakingIds = ids;
    for (const [id, av] of this.avatars.entries()) {
      const nowSpeaking = ids.has(id);
      if (av.speaking !== nowSpeaking) {
        av.speaking = nowSpeaking;
        this.drawNametag(av.tagTex, av.displayName, av.flying, nowSpeaking);
      }
    }
  }

  private getSkinKey(skin: PlayerSkinConfig): string {
    const c = skin.colors;
    return `${skin.skinId}|${c.skin}|${c.hair}|${c.shirt}|${c.pants}|${c.shoes}|${c.eyes}|${(skin.imageUrl || '').slice(0, 64)}`;
  }

  private drawNametag(tex: DynamicTexture, name: string, flying: boolean, speaking = false): void {
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const w = 256;
    const h = 56;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = speaking ? 'rgba(6, 78, 59, 0.88)' : 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = speaking ? '#4ade80' : flying ? '#38bdf8' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = speaking ? 4 : 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.font = 'bold 24px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = speaking ? `🔊 ${name.slice(0, 14)}` : name.slice(0, 16);
    ctx.fillStyle = '#000000';
    ctx.fillText(label, w / 2 + 1.5, h / 2 + 1.5);
    ctx.fillStyle = speaking ? '#86efac' : flying ? '#7dd3fc' : '#f8fafc';
    ctx.fillText(label, w / 2, h / 2);
    tex.update();
  }

  private createAvatar(p: RemotePlayerState): RemoteAvatar {
    const root = new TransformNode(`rp_root_${p.playerId}`, this.scene);
    const bodyGroup = new TransformNode(`rp_body_${p.playerId}`, this.scene);
    bodyGroup.parent = root;

    const headPivot = new TransformNode(`rp_head_p_${p.playerId}`, this.scene);
    headPivot.parent = bodyGroup;
    headPivot.position.set(0, 1.42, 0);

    const skinMat = new StandardMaterial(`rp_skin_${p.playerId}`, this.scene);
    const hairMat = new StandardMaterial(`rp_hair_${p.playerId}`, this.scene);
    const faceMat = new StandardMaterial(`rp_face_${p.playerId}`, this.scene);
    const shirtMat = new StandardMaterial(`rp_shirt_${p.playerId}`, this.scene);
    const pantsMat = new StandardMaterial(`rp_pants_${p.playerId}`, this.scene);
    const shoesMat = new StandardMaterial(`rp_shoes_${p.playerId}`, this.scene);

    const faceTex = new DynamicTexture(`rp_facetex_${p.playerId}`, 64, this.scene, false, Texture.NEAREST_SAMPLINGMODE);
    const shirtTex = new DynamicTexture(`rp_shirttex_${p.playerId}`, 64, this.scene, false, Texture.NEAREST_SAMPLINGMODE);

    faceMat.diffuseTexture = faceTex;
    shirtMat.diffuseTexture = shirtTex;

    const allMats = [skinMat, hairMat, faceMat, shirtMat, pantsMat, shoesMat];
    for (const m of allMats) {
      m.specularColor = Color3.Black();
    }

    // Head block (0.48 x 0.48 x 0.48)
    const headBase = MeshBuilder.CreateBox(`rp_head_${p.playerId}`, { size: 0.48 }, this.scene);
    headBase.parent = headPivot;
    headBase.position.set(0, 0.24, 0);
    headBase.material = hairMat;
    headBase.isPickable = false;

    // Front face overlay slightly in front of head (+Z forward in Babylon default)
    const facePlane = MeshBuilder.CreatePlane(`rp_face_${p.playerId}`, { size: 0.47 }, this.scene);
    facePlane.parent = headPivot;
    facePlane.position.set(0, 0.24, 0.244);
    facePlane.rotation.y = Math.PI;
    facePlane.material = faceMat;
    facePlane.isPickable = false;

    // Torso (0.48 x 0.68 x 0.24)
    const torso = MeshBuilder.CreateBox(
      `rp_torso_${p.playerId}`,
      { width: 0.48, height: 0.68, depth: 0.24 },
      this.scene
    );
    torso.parent = bodyGroup;
    torso.position.set(0, 1.08, 0);
    torso.material = shirtMat;
    torso.isPickable = false;

    // Left Arm Pivot
    const leftArmPivot = new TransformNode(`rp_la_p_${p.playerId}`, this.scene);
    leftArmPivot.parent = bodyGroup;
    leftArmPivot.position.set(-0.35, 1.38, 0);
    const leftSleeve = MeshBuilder.CreateBox(
      `rp_ls_${p.playerId}`,
      { width: 0.2, height: 0.34, depth: 0.2 },
      this.scene
    );
    leftSleeve.parent = leftArmPivot;
    leftSleeve.position.set(0, -0.17, 0);
    leftSleeve.material = shirtMat;
    leftSleeve.isPickable = false;
    const leftHand = MeshBuilder.CreateBox(
      `rp_lh_${p.playerId}`,
      { width: 0.2, height: 0.34, depth: 0.2 },
      this.scene
    );
    leftHand.parent = leftArmPivot;
    leftHand.position.set(0, -0.5, 0);
    leftHand.material = skinMat;
    leftHand.isPickable = false;

    // Right Arm Pivot
    const rightArmPivot = new TransformNode(`rp_ra_p_${p.playerId}`, this.scene);
    rightArmPivot.parent = bodyGroup;
    rightArmPivot.position.set(0.35, 1.38, 0);
    const rightSleeve = MeshBuilder.CreateBox(
      `rp_rs_${p.playerId}`,
      { width: 0.2, height: 0.34, depth: 0.2 },
      this.scene
    );
    rightSleeve.parent = rightArmPivot;
    rightSleeve.position.set(0, -0.17, 0);
    rightSleeve.material = shirtMat;
    rightSleeve.isPickable = false;
    const rightHand = MeshBuilder.CreateBox(
      `rp_rh_${p.playerId}`,
      { width: 0.2, height: 0.34, depth: 0.2 },
      this.scene
    );
    rightHand.parent = rightArmPivot;
    rightHand.position.set(0, -0.5, 0);
    rightHand.material = skinMat;
    rightHand.isPickable = false;

    // Left Leg Pivot
    const leftLegPivot = new TransformNode(`rp_ll_p_${p.playerId}`, this.scene);
    leftLegPivot.parent = bodyGroup;
    leftLegPivot.position.set(-0.125, 0.74, 0);
    const leftLeg = MeshBuilder.CreateBox(
      `rp_ll_${p.playerId}`,
      { width: 0.23, height: 0.58, depth: 0.23 },
      this.scene
    );
    leftLeg.parent = leftLegPivot;
    leftLeg.position.set(0, -0.29, 0);
    leftLeg.material = pantsMat;
    leftLeg.isPickable = false;
    const leftShoe = MeshBuilder.CreateBox(
      `rp_lsh_${p.playerId}`,
      { width: 0.24, height: 0.16, depth: 0.24 },
      this.scene
    );
    leftShoe.parent = leftLegPivot;
    leftShoe.position.set(0, -0.66, 0);
    leftShoe.material = shoesMat;
    leftShoe.isPickable = false;

    // Right Leg Pivot
    const rightLegPivot = new TransformNode(`rp_rl_p_${p.playerId}`, this.scene);
    rightLegPivot.parent = bodyGroup;
    rightLegPivot.position.set(0.125, 0.74, 0);
    const rightLeg = MeshBuilder.CreateBox(
      `rp_rl_${p.playerId}`,
      { width: 0.23, height: 0.58, depth: 0.23 },
      this.scene
    );
    rightLeg.parent = rightLegPivot;
    rightLeg.position.set(0, -0.29, 0);
    rightLeg.material = pantsMat;
    rightLeg.isPickable = false;
    const rightShoe = MeshBuilder.CreateBox(
      `rp_rsh_${p.playerId}`,
      { width: 0.24, height: 0.16, depth: 0.24 },
      this.scene
    );
    rightShoe.parent = rightLegPivot;
    rightShoe.position.set(0, -0.66, 0);
    rightShoe.material = shoesMat;
    rightShoe.isPickable = false;

    // Floating nametag billboard above head
    const tagTex = new DynamicTexture(`rp_tagtex_${p.playerId}`, { width: 256, height: 56 }, this.scene, false);
    tagTex.hasAlpha = true;
    const tagMat = new StandardMaterial(`rp_tagmat_${p.playerId}`, this.scene);
    tagMat.diffuseTexture = tagTex;
    tagMat.emissiveTexture = tagTex;
    tagMat.useAlphaFromDiffuseTexture = true;
    tagMat.disableLighting = true;
    tagMat.backFaceCulling = false;
    allMats.push(tagMat);

    const tagPlane = MeshBuilder.CreatePlane(
      `rp_tag_${p.playerId}`,
      { width: 1.4, height: 0.31 },
      this.scene
    );
    tagPlane.parent = root;
    tagPlane.position.set(0, 2.28, 0);
    tagPlane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    tagPlane.material = tagMat;
    tagPlane.isPickable = false;

    const avatar: RemoteAvatar = {
      playerId: p.playerId,
      root,
      bodyGroup,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      tagPlane,
      tagTex,
      faceTex,
      shirtTex,
      mats: allMats,
      customTex: null,
      skinKey: '',
      displayName: '',
      targetX: p.x,
      targetY: p.y,
      targetZ: p.z,
      targetYaw: p.yaw,
      targetPitch: p.pitch,
      curX: p.x,
      curY: p.y,
      curZ: p.z,
      curYaw: p.yaw,
      curPitch: p.pitch,
      walkPhase: 0,
      swingSeq: p.swingSeq,
      swingTimer: 0,
      flying: p.flying,
      speaking: this.speakingIds.has(p.playerId),
    };

    root.position.set(p.x, p.y, p.z);
    this.applySkin(avatar, p.skin);
    this.drawNametag(tagTex, p.displayName, p.flying, avatar.speaking);
    avatar.displayName = p.displayName;
    return avatar;
  }

  private applySkin(avatar: RemoteAvatar, skin: PlayerSkinConfig): void {
    const key = this.getSkinKey(skin);
    if (avatar.skinKey === key) return;
    avatar.skinKey = key;

    const [skinMat, hairMat, faceMat, shirtMat, pantsMat, shoesMat] = avatar.mats;
    skinMat.diffuseColor = hexToColor3(skin.colors.skin);
    hairMat.diffuseColor = hexToColor3(skin.colors.hair);
    pantsMat.diffuseColor = hexToColor3(skin.colors.pants);
    shoesMat.diffuseColor = hexToColor3(skin.colors.shoes);

    const faceCtx = avatar.faceTex.getContext() as CanvasRenderingContext2D;
    drawFaceTexture(faceCtx, skin.colors, 64);
    avatar.faceTex.update();

    const shirtCtx = avatar.shirtTex.getContext() as CanvasRenderingContext2D;
    drawShirtTexture(shirtCtx, skin.colors, 64);
    avatar.shirtTex.update();

    if (avatar.customTex) {
      avatar.customTex.dispose();
      avatar.customTex = null;
    }

    const safeImg = sanitizeSkinImageUrl(skin.imageUrl);
    if (safeImg) {
      const tex = new Texture(safeImg, this.scene, true, false, Texture.NEAREST_SAMPLINGMODE);
      avatar.customTex = tex;
      faceMat.diffuseTexture = tex;
      shirtMat.diffuseTexture = tex;
    } else {
      faceMat.diffuseTexture = avatar.faceTex;
      shirtMat.diffuseTexture = avatar.shirtTex;
    }
  }

  private activeIdSet = new Set<string>();

  public sync(players: RemotePlayerState[], dt: number): void {
    if (players.length === 0 && this.avatars.size === 0) return;
    const activeIds = this.activeIdSet;
    activeIds.clear();
    const moveAlpha = 1 - Math.exp(-14 * dt);

    for (const p of players) {
      activeIds.add(p.playerId);
      let av = this.avatars.get(p.playerId);
      if (!av) {
        av = this.createAvatar(p);
        this.avatars.set(p.playerId, av);
      }

      av.targetX = p.x;
      av.targetY = p.y;
      av.targetZ = p.z;
      av.targetYaw = p.yaw;
      av.targetPitch = p.pitch;

      if (p.swingSeq !== av.swingSeq) {
        av.swingSeq = p.swingSeq;
        av.swingTimer = 0.28;
      }

      if (av.displayName !== p.displayName || av.flying !== p.flying) {
        av.displayName = p.displayName;
        av.flying = p.flying;
        this.drawNametag(av.tagTex, p.displayName, p.flying, this.speakingIds.has(p.playerId));
      }
      this.applySkin(av, p.skin);

      const dx = av.targetX - av.curX;
      const dy = av.targetY - av.curY;
      const dz = av.targetZ - av.curZ;
      const distSq = dx * dx + dz * dz;

      if (distSq + dy * dy > 144) {
        av.curX = av.targetX;
        av.curY = av.targetY;
        av.curZ = av.targetZ;
        av.root.position.set(av.curX, av.curY, av.curZ);
      } else if (distSq > 0.00001 || Math.abs(dy) > 0.001) {
        av.curX += dx * moveAlpha;
        av.curY += dy * moveAlpha;
        av.curZ += dz * moveAlpha;
        av.root.position.set(av.curX, av.curY, av.curZ);
      }

      const nextYaw = lerpAngle(av.curYaw, av.targetYaw, moveAlpha);
      const nextPitch = av.curPitch + (av.targetPitch - av.curPitch) * moveAlpha;
      if (Math.abs(nextYaw - av.curYaw) > 0.0005) {
        av.curYaw = nextYaw;
        av.bodyGroup.rotation.y = av.curYaw;
      }
      if (Math.abs(nextPitch - av.curPitch) > 0.0005) {
        av.curPitch = nextPitch;
        av.headPivot.rotation.x = Math.max(-0.95, Math.min(0.95, av.curPitch));
      }

      const movingSpeed = Math.min(1, Math.sqrt(distSq) * 8);
      if (movingSpeed > 0.05) {
        av.walkPhase += dt * (av.flying ? 4 : 11);
      } else if (av.walkPhase > 0.01) {
        av.walkPhase *= 0.86;
      }

      const legSwing = Math.sin(av.walkPhase) * 0.65 * movingSpeed;
      av.leftLegPivot.rotation.x = av.flying ? 0.12 : legSwing;
      av.rightLegPivot.rotation.x = av.flying ? -0.12 : -legSwing;
      av.leftArmPivot.rotation.x = av.flying ? -0.35 : -legSwing * 0.85;

      if (av.swingTimer > 0) {
        av.swingTimer = Math.max(0, av.swingTimer - dt);
        const sProg = 1 - av.swingTimer / 0.28;
        av.rightArmPivot.rotation.x = -1.4 * Math.sin(sProg * Math.PI);
        av.rightArmPivot.rotation.z = 0.22 * Math.sin(sProg * Math.PI);
      } else {
        av.rightArmPivot.rotation.x = av.flying ? -0.35 : legSwing * 0.85;
        av.rightArmPivot.rotation.z = 0;
      }
    }

    for (const [id, av] of this.avatars.entries()) {
      if (!activeIds.has(id)) {
        this.disposeAvatar(av);
        this.avatars.delete(id);
      }
    }
  }

  private disposeAvatar(av: RemoteAvatar): void {
    av.root.dispose();
    av.tagTex.dispose();
    av.faceTex.dispose();
    av.shirtTex.dispose();
    av.customTex?.dispose();
    for (const m of av.mats) {
      m.dispose();
    }
  }

  public clear(): void {
    for (const av of this.avatars.values()) {
      this.disposeAvatar(av);
    }
    this.avatars.clear();
  }

  public dispose(): void {
    this.clear();
  }
}
