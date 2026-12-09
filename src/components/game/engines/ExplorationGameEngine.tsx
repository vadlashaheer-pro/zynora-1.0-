import React, { useEffect, useRef, useState } from 'react';
import { Compass, KeyRound, RotateCcw, Trophy } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

const W = 720;
const H = 430;
const MAP_W = 1100;
const MAP_H = 780;

export function ExplorationGameEngine({ spec, muted, onScoreChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = spec.explorationConfig ?? {
    realmName: spec.environment || 'Ancient Ruins',
    relicTarget: 4,
    shrineTitle: 'Inner Shrine',
    biome: 'ancient-ruins',
    loreClues: ['Explore the glowing ruins to find the Gate Key and 4 Relics.'],
  };

  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState({
    relics: 0,
    totalRelics: 4,
    hasKey: false,
    clue: cfg.loreClues[0] || 'Use WASD to uncover the fog-shrouded ruins.',
    status: 'playing' as 'playing' | 'won',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const walls = [
      { x: 260, y: 120, w: 30, h: 280 },
      { x: 520, y: 260, w: 280, h: 30 },
      { x: 760, y: 460, w: 30, h: 240 },
      { x: 320, y: 540, w: 260, h: 30 },
    ];
    const gate = { x: 760, y: 390, w: 30, h: 72, unlocked: false };
    const keyItem = { x: 520, y: 120, taken: false };
    const relics = [
      { x: 160, y: 650, taken: false, name: 'Verdant Seal' },
      { x: 430, y: 410, taken: false, name: 'Sunstone Shard' },
      { x: 930, y: 160, taken: false, name: 'Moonlit Glyph' },
      { x: 960, y: 640, taken: false, name: 'Astral Core' },
    ];
    const shrine = { x: 980, y: 450 };

    const visitedCells = new Set<string>();
    const player = { x: 140, y: 160 };
    const keys: Record<string, boolean> = {};

    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
        }
      }
      keys[k] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let clueText = cfg.loreClues[0] || 'Chart the fog-shrouded ruins to discover all 4 relics.';
    let status: 'playing' | 'won' = 'playing';
    let prev = performance.now();
    let raf = 0;

    const hitsWall = (nx: number, ny: number) => {
      const boxes = gate.unlocked ? walls : [...walls, gate];
      for (const b of boxes) {
        if (nx + 13 > b.x && nx - 13 < b.x + b.w && ny + 13 > b.y && ny - 13 < b.y + b.h) {
          return true;
        }
      }
      return false;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;

      if (status === 'playing') {
        const dx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
        const dy = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
        const len = Math.hypot(dx, dy);
        if (len > 0) {
          const spd = 215;
          const tx = Math.max(24, Math.min(MAP_W - 24, player.x + (dx / len) * spd * dt));
          const ty = Math.max(24, Math.min(MAP_H - 24, player.y + (dy / len) * spd * dt));
          if (!hitsWall(tx, player.y)) player.x = tx;
          if (!hitsWall(player.x, ty)) player.y = ty;
        }

        // Reveal fog-of-war cells around player
        const cx = Math.floor(player.x / 55);
        const cy = Math.floor(player.y / 55);
        for (let ox = -2; ox <= 2; ox++) {
          for (let oy = -2; oy <= 2; oy++) {
            visitedCells.add(`${cx + ox},${cy + oy}`);
          }
        }

        if (!keyItem.taken && Math.hypot(player.x - keyItem.x, player.y - keyItem.y) < 28) {
          keyItem.taken = true;
          playGameSfx('unlock', muted);
          clueText = 'Sanctum Key found! Approach the golden gate on the eastern wall to unlock it.';
        }

        if (keyItem.taken && !gate.unlocked && Math.hypot(player.x - (gate.x + 15), player.y - (gate.y + 36)) < 56) {
          gate.unlocked = true;
          playGameSfx('unlock', muted);
          clueText = 'Eastern Sanctum Gate unsealed! Proceed to the Inner Shrine.';
        }

        let found = 0;
        for (const r of relics) {
          if (!r.taken && Math.hypot(player.x - r.x, player.y - r.y) < 28) {
            r.taken = true;
            playGameSfx('coin', muted);
            clueText = `Discovered ${r.name}! (${relics.filter((x) => x.taken).length}/4 Relics)`;
          }
          if (r.taken) found += 1;
        }

        if (found >= relics.length && Math.hypot(player.x - shrine.x, player.y - shrine.y) < 40) {
          status = 'won';
          playGameSfx('victory', muted);
          onScoreChange?.(1500 + visitedCells.size * 5);
        }

        setHud({
          relics: found,
          totalRelics: relics.length,
          hasKey: keyItem.taken,
          clue: clueText,
          status,
        });
      }

      const camX = Math.max(0, Math.min(MAP_W - W, player.x - W / 2));
      const camY = Math.max(0, Math.min(MAP_H - H, player.y - H / 2));

      // Background biome floor
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, spec.palette.bgTop);
      bg.addColorStop(1, spec.palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(-camX, -camY);

      // Stone paving tiles
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x < MAP_W; x += 55) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, MAP_H);
        ctx.stroke();
      }
      for (let y = 0; y < MAP_H; y += 55) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(MAP_W, y);
        ctx.stroke();
      }

      // Walls & Gate
      ctx.fillStyle = '#293748';
      for (const w of walls) {
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }
      if (!gate.unlocked) {
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
      }

      // Key
      if (!keyItem.taken) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(keyItem.x, keyItem.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Relics
      for (const r of relics) {
        if (r.taken) continue;
        ctx.fillStyle = spec.palette.accent;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 11 + Math.sin(now * 0.006) * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner Shrine
      ctx.strokeStyle = spec.palette.primary;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(shrine.x, shrine.y, 26, 0, Math.PI * 2);
      ctx.stroke();

      // Player Explorer + Torchlight Halo
      const glow = ctx.createRadialGradient(player.x, player.y, 10, player.x, player.y, 155);
      glow.addColorStop(0, 'rgba(52,211,153,0.22)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 155, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = spec.palette.primary;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
      ctx.fill();

      // Fog of War overlay over unexplored tiles
      for (let gx = 0; gx < Math.ceil(MAP_W / 55); gx++) {
        for (let gy = 0; gy < Math.ceil(MAP_H / 55); gy++) {
          if (!visitedCells.has(`${gx},${gy}`)) {
            ctx.fillStyle = 'rgba(5,9,20,0.86)';
            ctx.fillRect(gx * 55, gy * 55, 55, 55);
          }
        }
      }
      ctx.restore();

      // Mini-Map (top-right corner)
      const mmW = 122;
      const mmH = 86;
      const mmX = W - mmW - 12;
      const mmY = 12;
      ctx.fillStyle = 'rgba(7,11,26,0.88)';
      ctx.fillRect(mmX, mmY, mmW, mmH);
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.strokeRect(mmX, mmY, mmW, mmH);

      visitedCells.forEach((cell) => {
        const [gx, gy] = cell.split(',').map(Number);
        ctx.fillStyle = 'rgba(52,211,153,0.28)';
        ctx.fillRect(mmX + (gx * 55 / MAP_W) * mmW, mmY + (gy * 55 / MAP_H) * mmH, 6, 6);
      });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(mmX + (player.x / MAP_W) * mmW - 2, mmY + (player.y / MAP_H) * mmH - 2, 4, 4);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [cfg.loreClues, muted, onScoreChange, runId, spec.palette]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-emerald-300 font-semibold inline-flex items-center gap-1">
            <Compass className="w-3.5 h-3.5" />
            RELICS {hud.relics}/{hud.totalRelics}
          </span>
          <span
            className={`font-mono inline-flex items-center gap-1 ${
              hud.hasKey ? 'text-amber-300' : 'text-[#7E89A9]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {hud.hasKey ? 'SANCTUM KEY HELD' : 'FIND GATE KEY'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setRunId((r) => r + 1)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Expedition</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/[0.12]">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
        {hud.status === 'won' && (
          <div className="absolute inset-0 bg-[#070B1E]/86 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy className="w-10 h-10 text-emerald-300" />
            <h3 className="font-display text-xl font-semibold text-white">
              {cfg.shrineTitle} Awakened!
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              All 4 Ancient Relics returned across {cfg.realmName}.
            </p>
            <button
              type="button"
              onClick={() => setRunId((r) => r + 1)}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-[#051014] text-xs font-semibold cursor-pointer"
            >
              Explore Again
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-[#D8DFF2] bg-white/[0.03] border border-white/[0.08] rounded-xl px-3 py-2">
        <span className="text-emerald-300 font-semibold">Expedition Log: </span>
        {hud.clue}
      </p>
    </div>
  );
}
