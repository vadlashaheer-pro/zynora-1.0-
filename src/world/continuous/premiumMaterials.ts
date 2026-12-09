import * as THREE from 'three';

/**
 * ZYNORA WORLD 7.0 — PROCEDURAL PBR TEXTURE & MATERIAL LIBRARY
 *
 * Generates crisp, zero-404 CanvasTexture albedo maps (SRGBColorSpace) with realistic
 * surface variation, grain, weave, tile grout, and calibrated roughness/metalness so
 * interiors, furniture, houses, and shopping malls look authentically detailed.
 */

export interface PremiumInteriorMaterialSet {
  oakFloor: THREE.MeshStandardMaterial;
  marbleTile: THREE.MeshStandardMaterial;
  bathroomTile: THREE.MeshStandardMaterial;
  wovenRug: THREE.MeshStandardMaterial;
  sofaFabric: THREE.MeshStandardMaterial;
  pillowFabric: THREE.MeshStandardMaterial;
  duvetFabric: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
  lightOakWood: THREE.MeshStandardMaterial;
  stuccoCream: THREE.MeshStandardMaterial;
  stoneCladding: THREE.MeshStandardMaterial;
  counterMarble: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  brassAccent: THREE.MeshStandardMaterial;
  glassPanel: THREE.MeshPhysicalMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  screenGloss: THREE.MeshStandardMaterial;
  artCanvasA: THREE.MeshStandardMaterial;
  artCanvasB: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankTexture(baseHex: string, grainHex: string, maxAniso: number, repX = 4, repY = 4): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // 8 horizontal planks with subtle tone variation and staggered end joints
  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const toneShift = ((row * 37) % 18) - 9;
    ctx.fillStyle = toneShift > 0 ? 'rgba(255,244,225,0.08)' : 'rgba(28,16,8,0.08)';
    ctx.fillRect(0, y, 256, plankH);

    // Fine wood grain fibers
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1;
    for (let g = 0; g < 10; g++) {
      const gy = y + 3 + g * 2.9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + ((row + g) % 3) - 1, 170, gy - ((row + g) % 3) + 1, 256, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Plank seam + staggered vertical joint
    ctx.fillStyle = 'rgba(22,12,6,0.42)';
    ctx.fillRect(0, y, 256, 1.5);
    const jointX = ((row * 97 + 44) % 210) + 20;
    ctx.fillRect(jointX, y, 1.5, plankH);
  }
  return finalizeTexture(canvas, repX, repY, maxAniso);
}

function createTileTexture(bgHex: string, groutHex: string, cells: number, maxAniso: number, rep = 4, veined = false): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  const step = 256 / cells;
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const shade = ((gx * 29 + gy * 47) % 10) - 5;
      ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
      ctx.fillRect(gx * step, gy * step, step, step);
      if (veined) {
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(gx * step + 4, gy * step + step * 0.25);
        ctx.quadraticCurveTo(gx * step + step * 0.55, gy * step + step * 0.65, gx * step + step - 4, gy * step + step * 0.8);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  return finalizeTexture(canvas, rep, rep, maxAniso);
}

function createFabricWeaveTexture(baseHex: string, threadHex: string, maxAniso: number, rep = 5): THREE.CanvasTexture | null {
  const c = makeCanvas(128, 128);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = threadHex;
  ctx.globalAlpha = 0.22;
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillRect(x, 0, 1, 128);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, rep, rep, maxAniso);
}

function createWovenRugTexture(maxAniso: number): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = '#EFE7DA';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle geometric border & warm woven stripes
  ctx.strokeStyle = '#9A6B4C';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 200, 200);
  ctx.fillStyle = 'rgba(154,107,76,0.16)';
  for (let y = 40; y < 216; y += 16) {
    ctx.fillRect(36, y, 184, 4);
  }
  return finalizeTexture(canvas, 1, 1, maxAniso);
}

function createStoneCladdingTexture(maxAniso: number): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const { canvas, ctx } = c;
  ctx.fillStyle = '#64748B';
  ctx.fillRect(0, 0, 256, 256);
  const tones = ['#94A3B8', '#CBD5E1', '#7C8798', '#B0B9C6', '#8694A6'];
  const rowH = 32;
  for (let r = 0; r < 8; r++) {
    let x = (r % 2) * -28;
    let idx = r * 5;
    while (x < 256) {
      const w = 44 + ((idx * 19) % 36);
      ctx.fillStyle = tones[idx % tones.length];
      ctx.fillRect(x + 2, r * rowH + 2, w - 3, rowH - 3);
      x += w;
      idx++;
    }
  }
  return finalizeTexture(canvas, 3, 2, maxAniso);
}

function createArtPaintingTexture(variant: 'citadel' | 'coast', maxAniso: number): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 160);
  if (!c) return null;
  const { canvas, ctx } = c;
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  if (variant === 'citadel') {
    grad.addColorStop(0, '#1D4ED8');
    grad.addColorStop(0.55, '#F59E0B');
    grad.addColorStop(1, '#1E293B');
  } else {
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(0.58, '#FDE68A');
    grad.addColorStop(1, '#0284C7');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);
  // Stylized distant mountain / horizon silhouette
  ctx.fillStyle = variant === 'citadel' ? '#312E81' : '#0F766E';
  ctx.beginPath();
  ctx.moveTo(0, 130);
  ctx.lineTo(68, 72);
  ctx.lineTo(136, 102);
  ctx.lineTo(196, 56);
  ctx.lineTo(256, 118);
  ctx.lineTo(256, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();
  // Golden sun disc
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(variant === 'citadel' ? 176 : 74, 44, 18, 0, Math.PI * 2);
  ctx.fill();
  return finalizeTexture(canvas, 1, 1, maxAniso);
}

export function createPremiumInteriorMaterials(maxAniso = 4): PremiumInteriorMaterialSet {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const trackTex = (t: THREE.CanvasTexture | null) => {
    if (t) textures.push(t);
    return t ?? undefined;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const oakTex = trackTex(createWoodPlankTexture('#B68652', '#6B4423', maxAniso, 4, 4));
  const walnutTex = trackTex(createWoodPlankTexture('#5B3A24', '#2F1B0E', maxAniso, 2, 2));
  const marbleTex = trackTex(createTileTexture('#F1F5F9', '#CBD5E1', 4, maxAniso, 4, true));
  const bathTileTex = trackTex(createTileTexture('#E0F2FE', '#94A3B8', 6, maxAniso, 3, false));
  const rugTex = trackTex(createWovenRugTexture(maxAniso));
  const sofaTex = trackTex(createFabricWeaveTexture('#3B4B63', '#CBD5E1', maxAniso, 6));
  const duvetTex = trackTex(createFabricWeaveTexture('#2563EB', '#DBEAFE', maxAniso, 5));
  const stoneTex = trackTex(createStoneCladdingTexture(maxAniso));
  const artATex = trackTex(createArtPaintingTexture('citadel', maxAniso));
  const artBTex = trackTex(createArtPaintingTexture('coast', maxAniso));

  return {
    oakFloor: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: oakTex, roughness: 0.62, metalness: 0.04 })),
    marbleTile: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: marbleTex, roughness: 0.24, metalness: 0.08 })),
    bathroomTile: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: bathTileTex, roughness: 0.28, metalness: 0.06 })),
    wovenRug: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: rugTex, roughness: 0.94, metalness: 0.0 })),
    sofaFabric: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: sofaTex, roughness: 0.88, metalness: 0.02 })),
    pillowFabric: trackMat(new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.86, metalness: 0.0 })),
    duvetFabric: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: duvetTex, roughness: 0.86, metalness: 0.0 })),
    walnutWood: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: walnutTex, roughness: 0.56, metalness: 0.05 })),
    lightOakWood: trackMat(new THREE.MeshStandardMaterial({ color: '#D4A574', map: oakTex, roughness: 0.58, metalness: 0.04 })),
    stuccoCream: trackMat(new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.84, metalness: 0.02 })),
    stoneCladding: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: stoneTex, roughness: 0.88, metalness: 0.04 })),
    counterMarble: trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', map: marbleTex, roughness: 0.18, metalness: 0.1 })),
    brushedSteel: trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.26, metalness: 0.86 })),
    brassAccent: trackMat(new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.24, metalness: 0.88 })),
    glassPanel: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#E0F2FE',
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    ),
    mirrorGlass: trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.04, metalness: 0.96 })),
    screenGloss: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        emissive: '#1E3A8A',
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.45,
      })
    ),
    artCanvasA: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: artATex, roughness: 0.78 })),
    artCanvasB: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: artBTex, roughness: 0.78 })),
    dispose() {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
