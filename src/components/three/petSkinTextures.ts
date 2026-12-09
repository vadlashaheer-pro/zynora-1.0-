import * as THREE from 'three';
import type { PetSkinPresetId } from '../../types/characters';

export type PetSkinPatternType =
  | 'none'
  | 'crystal'
  | 'galaxy'
  | 'neon'
  | 'ice'
  | 'fire'
  | 'nature'
  | 'golden'
  | 'shadow'
  | 'pastel'
  | 'robotic';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function normalizePetSkinId(skin: PetSkinPresetId): PetSkinPatternType {
  switch (skin) {
    case 'crystal':
      return 'crystal';
    case 'galaxy':
    case 'midnight-velvet':
      return 'galaxy';
    case 'neon':
      return 'neon';
    case 'ice':
    case 'glacier-frost':
      return 'ice';
    case 'fire':
    case 'solar-amber':
      return 'fire';
    case 'nature':
      return 'nature';
    case 'golden':
      return 'golden';
    case 'shadow':
      return 'shadow';
    case 'pastel':
    case 'sakura-bloom':
      return 'pastel';
    case 'robotic':
    case 'obsidian-chrome':
      return 'robotic';
    default:
      return 'none';
  }
}

/**
 * Generates crisp procedural HTML5 2D CanvasTextures for each distinct AI Pet skin theme.
 * Every theme produces genuine surface detailing (Voronoi crystal facets, starfield nebula,
 * cyber neon circuitry, glacial frost, molten fire veins, botanical veins, brushed gold,
 * shadow wisps, iridescent pastel, or robotic titanium panel seams).
 */
export function getPetSkinTexture(
  pattern: PetSkinPatternType,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string
): THREE.CanvasTexture | null {
  if (pattern === 'none') return null;
  const key = `${pattern}_${primaryHex}_${secondaryHex}_${accentHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deterministic pseudo-random helper so every skin renders consistently
  let seed = pattern.split('').reduce((acc, c) => acc + c.charCodeAt(0) * 31, 17);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  if (pattern === 'crystal') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#67E8F9');
    grad.addColorStop(0.5, '#818CF8');
    grad.addColorStop(1, '#E0E7FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 42; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 18 + rand() * 44;
      ctx.beginPath();
      for (let v = 0; v < 5; v++) {
        const a = (v / 5) * Math.PI * 2 + rand() * 0.4;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(255,255,255,${(0.14 + rand() * 0.28).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (pattern === 'galaxy') {
    const grad = ctx.createRadialGradient(size * 0.4, size * 0.35, 12, size * 0.5, size * 0.5, size * 0.8);
    grad.addColorStop(0, '#3B1E7A');
    grad.addColorStop(0.45, '#191445');
    grad.addColorStop(1, '#090B1E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Nebula ribbons
    for (let i = 0; i < 6; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ng = ctx.createRadialGradient(x, y, 4, x, y, 65 + rand() * 55);
      ng.addColorStop(0, i % 2 === 0 ? 'rgba(168,85,247,0.42)' : 'rgba(34,211,238,0.34)');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, size, size);
    }

    // Crisp starfield
    for (let i = 0; i < 110; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 0.7 + rand() * 1.9;
      ctx.fillStyle = i % 5 === 0 ? '#67E8F9' : i % 7 === 0 ? '#FDE047' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'neon') {
    ctx.fillStyle = '#0B1024';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2.4;
    for (let y = 16; y < size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size * 0.35, y);
      ctx.lineTo(size * 0.45, y + 12);
      ctx.lineTo(size, y + 12);
      ctx.stroke();
    }
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 2;
    for (let x = 24; x < size; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(x, (x * 1.5) % size, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'ice') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#ECFEFF');
    grad.addColorStop(0.55, '#A5F3FC');
    grad.addColorStop(1, '#38BDF8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const len = 10 + rand() * 20;
      for (let spoke = 0; spoke < 6; spoke++) {
        const a = (spoke / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
        ctx.stroke();
      }
    }
  } else if (pattern === 'fire') {
    const grad = ctx.createLinearGradient(0, size, 0, 0);
    grad.addColorStop(0, '#450A0A');
    grad.addColorStop(0.45, '#DC2626');
    grad.addColorStop(0.8, '#F97316');
    grad.addColorStop(1, '#FDE047');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 36; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(254,240,138,0.68)' : 'rgba(251,146,60,0.52)';
      ctx.lineWidth = 2 + rand() * 3;
      ctx.beginPath();
      let x = rand() * size;
      let y = size;
      ctx.moveTo(x, y);
      for (let step = 0; step < 5; step++) {
        x += (rand() - 0.5) * 32;
        y -= size / 5;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (pattern === 'nature') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#064E3B');
    grad.addColorStop(0.5, '#10B981');
    grad.addColorStop(1, '#6EE7B7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Organic leaf veins & bioluminescent spores
    ctx.strokeStyle = 'rgba(167,243,208,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 22, 9, rand() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = 'rgba(254,240,138,0.65)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 1.5 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'golden') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#92400E');
    grad.addColorStop(0.35, '#F59E0B');
    grad.addColorStop(0.65, '#FEF08A');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Brushed gold anisotropic grain
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(120,53,15,0.12)';
      ctx.fillRect(0, y, size, 1.5);
    }
    ctx.strokeStyle = 'rgba(254,249,195,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, size - 36, size - 36);
  } else if (pattern === 'shadow') {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.75);
    grad.addColorStop(0, '#1E1B4B');
    grad.addColorStop(0.6, '#0F1020');
    grad.addColorStop(1, '#05060D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = 'rgba(139,92,246,0.34)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 16 + rand() * 42, 0, Math.PI * 1.4);
      ctx.stroke();
    }
  } else if (pattern === 'pastel') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#FBCFE8');
    grad.addColorStop(0.33, '#DDD6FE');
    grad.addColorStop(0.66, '#BAE6FD');
    grad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 6 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'robotic') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.5, '#64748B');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Titanium armor panel seams & rivets
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    for (let x = 0; x < size; x += 64) {
      for (let y = 0; y < size; y += 64) {
        ctx.strokeRect(x + 2, y + 2, 60, 60);
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(x + 10, y + 10, 2.5, 0, Math.PI * 2);
        ctx.arc(x + 54, y + 54, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = accentHex || '#22D3EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getPetSurfacePatternTexture(
  surfacePattern: 'solid' | 'spotted' | 'striped' | 'celestial-runes' | 'crystalline' | 'cyber-circuit' | undefined,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string
): THREE.CanvasTexture | null {
  if (!surfacePattern || surfacePattern === 'solid') return null;
  const key = `pat_${surfacePattern}_${primaryHex}_${secondaryHex}_${accentHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, size, size);

  let seed = surfacePattern.split('').reduce((a, c) => a + c.charCodeAt(0) * 41, 13);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  if (surfacePattern === 'spotted') {
    for (let i = 0; i < 38; i++) {
      ctx.fillStyle = i % 3 === 0 ? accentHex : secondaryHex;
      ctx.globalAlpha = i % 3 === 0 ? 0.8 : 0.65;
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 6 + rand() * 14, 5 + rand() * 11, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (surfacePattern === 'striped') {
    ctx.fillStyle = secondaryHex;
    ctx.globalAlpha = 0.72;
    for (let y = 0; y < size; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(size * 0.5, y + 14, size, y);
      ctx.lineTo(size, y + 10);
      ctx.quadraticCurveTo(size * 0.5, y + 24, 0, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (surfacePattern === 'celestial-runes') {
    ctx.strokeStyle = accentHex;
    ctx.fillStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 16; i++) {
      const cx = 24 + rand() * (size - 48);
      const cy = 24 + rand() * (size - 48);
      const r = 8 + rand() * 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.3, cy);
      ctx.lineTo(cx + r * 1.3, cy);
      ctx.moveTo(cx, cy - r * 1.3);
      ctx.lineTo(cx, cy + r * 1.3);
      ctx.stroke();
    }
  } else if (surfacePattern === 'crystalline') {
    for (let i = 0; i < 36; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 16 + rand() * 28;
      ctx.beginPath();
      for (let v = 0; v < 4; v++) {
        const a = (v / 4) * Math.PI * 2 + 0.3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? accentHex : secondaryHex;
      ctx.globalAlpha = 0.32;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (surfacePattern === 'cyber-circuit') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.88;
    for (let y = 18; y < size; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size * 0.38, y);
      ctx.lineTo(size * 0.48, y + 12);
      ctx.lineTo(size, y + 12);
      ctx.stroke();
      ctx.fillStyle = secondaryHex;
      ctx.beginPath();
      ctx.arc(size * 0.38, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}
